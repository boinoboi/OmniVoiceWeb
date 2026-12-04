import { env } from '@huggingface/transformers'
import { IdleReleaser } from '../engine/memory'
import { asrLoaded, disposeAsr, loadAsr, transcribe, type AsrOptions, type AsrResult } from '../engine/speech/asr'
import type { MtEngine, SpeechDevice } from '../engine/speech/models'
import { configureTransformers } from '../engine/speech/transformersEnv'
import { disposeTranslators, translate, translatorsLoaded } from '../engine/speech/translate'

export type SpeechRequest =
  | { type: 'load'; id: number; modelId: string }
  | { type: 'transcribe'; id: number; modelId: string; audio: Float32Array; options?: AsrOptions }
  | { type: 'translate'; id: number; text: string; src: string; tgt: string; engine: MtEngine }
  | { type: 'dispose'; id?: number }
  | { type: 'cancel'; id: number }

export interface SpeechProgress {
  file: string
  loaded: number
  total: number
  status: string
}

export type SpeechResponse =
  | ({ type: 'progress'; id: number } & SpeechProgress)
  | { type: 'ready'; id: number; device: SpeechDevice }
  | ({ type: 'transcript'; id: number } & AsrResult)
  | { type: 'translation'; id: number; text: string }
  | { type: 'error'; id: number; message: string }
  | { type: 'notice'; message: string }

interface WorkerScope {
  postMessage(message: unknown, transfer?: Transferable[]): void
  onmessage: ((event: MessageEvent) => void) | null
}

const scope = self as unknown as WorkerScope
configureTransformers(env as never, import.meta.env.BASE_URL)

const post = (m: SpeechResponse) => scope.postMessage(m)
const cancelled = new Set<number>()
let devicePromise: Promise<SpeechDevice> | undefined
let webgpuFailed = false

const pickDevice = async (): Promise<SpeechDevice> =>
  webgpuFailed ? 'wasm' : (devicePromise ??= (async () => {
    try {
      const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
      return gpu && (await gpu.requestAdapter()) ? 'webgpu' : 'wasm'
    } catch {
      return 'wasm'
    }
  })())

const idle = new IdleReleaser({
  timeoutMs: 5 * 60_000,
  onRelease: async () => {
    if (asrLoaded()) await disposeAsr()
    if (translatorsLoaded()) await disposeTranslators()
  },
})

const progressFor = (id: number) => (p: unknown) => {
  const { file = '', loaded = 0, total = 0, status = '' } = p as Partial<SpeechProgress>
  post({ type: 'progress', id, file, loaded, total, status })
}

const run = async (m: Exclude<SpeechRequest, { type: 'cancel' }>, device: SpeechDevice) => {
  if (m.type === 'dispose') {
    await disposeAsr()
    await disposeTranslators()
    return
  }
  const { id } = m
  if (cancelled.has(id)) throw new Error('cancelled')
  if (m.type === 'load') {
    await loadAsr(m.modelId, device, progressFor(id))
    if (!cancelled.delete(id)) post({ type: 'ready', id, device })
    else throw new Error('cancelled')
  } else if (m.type === 'transcribe') {
    await loadAsr(m.modelId, device, progressFor(id))
    const result = await transcribe(m.audio, m.options)
    if (cancelled.delete(id)) throw new Error('cancelled')
    post({ type: 'transcript', id, ...result })
  } else {
    const text = await translate(m.text, m.src, m.tgt, m.engine, progressFor(id), device)
    if (cancelled.delete(id)) throw new Error('cancelled')
    post({ type: 'translation', id, text })
  }
}

let queue: Promise<void> = Promise.resolve()
let queued = 0

const handle = async (m: Exclude<SpeechRequest, { type: 'cancel' }>) => {
  idle.cancel()
  try {
    let device = await pickDevice()
    try {
      await run(m, device)
    } catch (error) {
      if (device !== 'webgpu' || (error instanceof Error && error.message === 'cancelled')) throw error
      const detail = error instanceof Error ? error.message : String(error)
      post({ type: 'notice', message: `WebGPU failed (${detail.slice(0, 160)}) - falling back to WASM` })
      await disposeAsr()
      await disposeTranslators()
      webgpuFailed = true
      device = 'wasm'
      await run(m, device)
    }
  } catch (error) {
    if (m.type !== 'dispose') {
      cancelled.delete(m.id)
      post({ type: 'error', id: m.id, message: error instanceof Error ? error.message : String(error) })
    }
  } finally {
    if (--queued === 0) idle.touch()
  }
}

scope.onmessage = (event: MessageEvent<SpeechRequest>) => {
  const m = event.data
  if (m.type === 'cancel') {
    cancelled.add(m.id)
    return
  }
  queued++
  queue = queue.then(() => handle(m))
}
