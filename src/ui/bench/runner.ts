import { resample } from '../../engine/audio'
import { inspectCache } from '../../engine/cache'
import type { GpuInfo } from '../../engine/capabilities'
import { isModelCached } from '../../engine/speech/storage'
import { getSpeechModel, routeTranslation } from '../../engine/speech/models'
import type { useSpeech } from '../useSpeech'
import { sampleMemoryMB, snapshotDevice } from './device'
import { BENCH_MT, BENCH_SENTENCES, SKIP, type BenchRow, type BenchRun } from './types'
import { wer } from './wer'

type Speech = Pick<ReturnType<typeof useSpeech>, 'loadWithDevice' | 'transcribe' | 'translateWithDevice' | 'cancel' | 'dispose'>

export interface Progress {
  done: number
  total: number
  label: string
}

export interface BenchOptions {
  gpu: GpuInfo | null
  speech: Speech
  signal: AbortSignal
  onProgress: (p: Progress) => void
  onRow: (row: BenchRow) => void
}

interface TtsMsg {
  type: string
  samples?: Float32Array
  sampleRate?: number
  message?: string
}

const TTS_MODEL = 'omnivoice-int4'
const STEP_TIMEOUT_MS = 180_000
const ASR_IDS = ['asr-tiny', 'asr-standard', 'asr-best']
const MT_IDS = ['mt-lite', 'mt-global']
const sleep0 = () => new Promise((r) => setTimeout(r, 0))
const err = (e: unknown) => (e instanceof Error ? e.message : String(e))

export async function runBench(o: BenchOptions): Promise<BenchRun> {
  const { gpu, speech, signal } = o
  const device = await snapshotDevice(gpu)
  const rows: BenchRow[] = []
  let peak: number | undefined
  const note = (v: number | undefined) => {
    if (v !== undefined && (peak === undefined || v > peak)) peak = v
    return v === undefined ? undefined : Math.round(v)
  }
  const poll = setInterval(() => {
    const m = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    if (m && !self.crossOriginIsolated) note(m.usedJSHeapSize / 1048576)
  }, 250)
  const push = async (row: BenchRow) => {
    row.peakMB = row.status === 'ok' ? note(await sampleMemoryMB()) : undefined
    rows.push(row)
    o.onRow(row)
    await sleep0()
  }
  const skip = (test: BenchRow['test'], model: string, reason: string) =>
    push({ test, model, sentence: '-', status: 'skipped', note: reason })

  const ttsCached = (await inspectCache('lite', 'webgpu')).every((s) => s.cached)
  const ttsOk = ttsCached && device.gpuAvailable
  const asrIds = await Promise.all(
    ASR_IDS.map(async (id) => ({ id, ok: await isModelCached(getSpeechModel(id)!.hfId).catch(() => false) })),
  )
  const mtIds = await Promise.all(
    MT_IDS.map(async (id) => {
      const engine = id === 'mt-global' ? 'nllb' : 'opus'
      const leg = routeTranslation('en', 'hi', engine)?.[0]
      return { id, engine: engine as 'opus' | 'nllb', ok: leg ? await isModelCached(leg.hfId).catch(() => false) : false }
    }),
  )
  const asrRun = asrIds.filter((a) => a.ok && (device.gpuAvailable || !getSpeechModel(a.id)!.webgpuOnly))
  const mtRun = mtIds.filter((m) => m.ok)
  const total =
    (ttsOk ? 1 + BENCH_SENTENCES.length : 1) +
    ASR_IDS.length +
    asrRun.length * (ttsOk ? 1 + BENCH_SENTENCES.length : 0) +
    MT_IDS.length +
    mtRun.length * (1 + BENCH_MT.length)
  let done = 0
  const step = (label: string) => o.onProgress({ done: ++done, total, label })
  const stopped = () => signal.aborted

  const audio: { id: string; text: string; lang: string; samples: Float32Array }[] = []
  let worker: Worker | undefined
  try {
    note(await sampleMemoryMB())

    if (!ttsCached) await skip('tts', TTS_MODEL, SKIP.notDownloaded)
    else if (!device.gpuAvailable) await skip('tts', TTS_MODEL, SKIP.needGpu)
    else {
      worker = new Worker(new URL('../../worker/inference.worker.ts', import.meta.url), { type: 'module' })
      const w = worker
      const call = (msg: unknown, onFirst?: () => void) =>
        new Promise<TtsMsg>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('timeout')), STEP_TIMEOUT_MS)
          const fail = (m: string) => {
            clearTimeout(timer)
            reject(new Error(m))
          }
          w.onerror = (e) => fail(e.message || 'worker error')
          w.onmessage = (e: MessageEvent<TtsMsg>) => {
            const m = e.data
            if (m.type === 'chunk') onFirst?.()
            else if (m.type === 'loaded' || m.type === 'result') {
              clearTimeout(timer)
              resolve(m)
            } else if (m.type === 'error') fail(m.message ?? 'worker error')
            else if (m.type === 'cancelled') fail('cancelled')
          }
          w.postMessage(msg)
        })
      signal.addEventListener('abort', () => w.terminate(), { once: true })
      let loadMs: number | undefined
      try {
        step('tts load')
        const t0 = performance.now()
        await call({ type: 'load', device: 'webgpu', precision: 'int4', safeDecoder: false })
        loadMs = performance.now() - t0
      } catch (e) {
        await push({ test: 'tts', model: TTS_MODEL, sentence: '-', status: 'error', note: err(e), backend: 'webgpu' })
      }
      if (loadMs !== undefined) {
        for (const [i, s] of BENCH_SENTENCES.entries()) {
          if (stopped()) break
          step(`tts ${s.id}`)
          try {
            const t0 = performance.now()
            let ttfa: number | undefined
            const r = await call({ type: 'generate', text: s.text, numSteps: 32 }, () => (ttfa ??= performance.now() - t0))
            const totalMs = performance.now() - t0
            if (!r.samples?.length) throw new Error('no audio')
            const audioS = r.samples.length / (r.sampleRate ?? 24000)
            audio.push({ id: s.id, text: s.text, lang: s.lang, samples: resample(r.samples, r.sampleRate ?? 24000, 16000) })
            await push({
              test: 'tts', model: TTS_MODEL, sentence: s.id, status: 'ok', backend: 'webgpu',
              note: ttfa === undefined ? 'time to first audio (whole clip, no streaming)' : undefined,
              loadMs: i === 0 ? loadMs : undefined, ttfaMs: ttfa ?? totalMs, totalMs, audioS, rtf: totalMs / 1000 / audioS,
            })
          } catch (e) {
            if (stopped()) break
            await push({ test: 'tts', model: TTS_MODEL, sentence: s.id, status: 'error', note: err(e), backend: 'webgpu' })
          }
        }
      }
      w.terminate()
      worker = undefined
    }

    for (const a of asrIds) {
      if (stopped()) break
      const label = getSpeechModel(a.id)!.label
      if (!a.ok) {
        step(`asr ${a.id}`)
        await skip('asr', a.id, SKIP.notDownloaded)
        continue
      }
      if (!asrRun.includes(a)) {
        step(`asr ${a.id}`)
        await skip('asr', a.id, SKIP.needGpu)
        continue
      }
      if (audio.length === 0) {
        step(`asr ${label}`)
        await skip('asr', a.id, SKIP.noAudio)
        continue
      }
      let loadMs: number
      let backend: string | undefined
      try {
        step(`asr ${a.id} load`)
        const t0 = performance.now()
        backend = await speech.loadWithDevice(a.id)
        loadMs = performance.now() - t0
      } catch (e) {
        if (stopped()) break
        await push({ test: 'asr', model: a.id, sentence: '-', status: 'error', note: err(e), backend })
        continue
      }
      for (const [i, s] of audio.entries()) {
        if (stopped()) break
        step(`asr ${a.id} ${s.id}`)
        try {
          const t0 = performance.now()
          const r = await speech.transcribe(a.id, s.samples.slice(), { language: s.lang })
          backend = r.device
          const totalMs = performance.now() - t0
          const audioS = s.samples.length / 16000
          await push({
            test: 'asr', model: a.id, sentence: s.id, status: 'ok', backend,
            loadMs: i === 0 ? loadMs : undefined, totalMs, audioS, rtf: totalMs / 1000 / audioS,
            wer: wer(s.text, r.text), text: r.text,
          })
        } catch (e) {
          if (stopped()) break
          await push({ test: 'asr', model: a.id, sentence: s.id, status: 'error', note: err(e), backend })
        }
      }
      await speech.dispose()
    }

    for (const m of mtIds) {
      if (stopped()) break
      if (!m.ok) {
        step(`mt ${m.id}`)
        await skip('mt', m.id, SKIP.notDownloaded)
        continue
      }
      let loadMs: number
      let backend: string | undefined
      try {
        step(`mt ${m.id} load`)
        const t0 = performance.now()
        backend = (await speech.translateWithDevice('Hello.', 'en', 'hi', m.engine)).device
        loadMs = performance.now() - t0
      } catch (e) {
        if (stopped()) break
        await push({ test: 'mt', model: m.id, sentence: '-', status: 'error', note: err(e) })
        continue
      }
      for (const [i, text] of BENCH_MT.entries()) {
        if (stopped()) break
        step(`mt ${m.id} ${i + 1}`)
        try {
          const t0 = performance.now()
          const { text: out, device: used } = await speech.translateWithDevice(text, 'en', 'hi', m.engine)
          backend = used
          await push({
            test: 'mt', model: m.id, sentence: `en${i + 1}`, status: 'ok', backend,
            loadMs: i === 0 ? loadMs : undefined, totalMs: performance.now() - t0, text: out,
          })
        } catch (e) {
          if (stopped()) break
          await push({ test: 'mt', model: m.id, sentence: `en${i + 1}`, status: 'error', note: err(e) })
        }
      }
      await speech.dispose()
    }
  } finally {
    clearInterval(poll)
    worker?.terminate()
    speech.cancel()
    speech.dispose()
  }
  return {
    id: new Date().toISOString().replace(/\D/g, '').slice(0, 14),
    at: new Date().toISOString(),
    device,
    peakMB: peak === undefined ? undefined : Math.round(peak),
    rows,
    cancelled: signal.aborted || undefined,
  }
}
