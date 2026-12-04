import { env } from '@huggingface/transformers'
import { IdleReleaser } from '../engine/memory'
import { asrLoaded, disposeAsr, loadAsr, transcribe, type AsrOptions, type AsrResult } from '../engine/speech/asr'
import { pickSpeechDevice } from '../engine/speech/devicePolicy'
import { getSpeechModel, type MtEngine, type SpeechDevice } from '../engine/speech/models'
import { requestWebGpuAdapter } from '../engine/webgpu'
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
  | ({ type: 'transcript'; id: number; device: SpeechDevice } & AsrResult)
  | { type: 'translation'; id: number; text: string; device: SpeechDevice }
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
const webgpuFailed = new Set<string>()
let gpuProbe: Promise<{ hasWebGpu: boolean; hasF16: boolean }> | undefined

const probeGpu = () =>
  (gpuProbe ??= (async () => {
    try {
      const { adapter } = await requestWebGpuAdapter()
      const onnx = env.backends.onnx as unknown as { webgpu?: { adapter?: object } }
      if (onnx.webgpu) onnx.webgpu.adapter = adapter
      return { hasWebGpu: true, hasF16: !!adapter.features?.has('shader-f16') }
    } catch {
      return { hasWebGpu: false, hasF16: false }
    }
  })())

const modelIdOf = (m: Exclude<SpeechRequest, { type: 'cancel' }>): string | null =>
  m.type === 'dispose' ? null : m.type === 'translate' ? (m.engine === 'nllb' ? 'mt-global' : 'mt-lite') : m.modelId

const pickDevice = async (modelId: string): Promise<SpeechDevice> => {
  const gpu = await probeGpu()
  const model = getSpeechModel(modelId)
  const r = pickSpeechDevice(modelId, model?.dtype.webgpu, gpu.hasWebGpu && !webgpuFailed.has(modelId), gpu.hasF16)
  if ('error' in r) throw new Error(`${model?.label ?? modelId} ${r.error}`)
  return r.device
}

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
    post({ type: 'transcript', id, device, ...result })
  } else {
    const text = await translate(m.text, m.src, m.tgt, m.engine, progressFor(id), device)
    if (cancelled.delete(id)) throw new Error('cancelled')
    post({ type: 'translation', id, text, device })
  }
}

let queue: Promise<void> = Promise.resolve()
let queued = 0

const handle = async (m: Exclude<SpeechRequest, { type: 'cancel' }>) => {
  idle.cancel()
  try {
    const modelId = modelIdOf(m)
    let device: SpeechDevice = modelId ? await pickDevice(modelId) : 'wasm'
    try {
      await run(m, device)
    } catch (error) {
      if (!modelId || device !== 'webgpu' || (error instanceof Error && error.message === 'cancelled')) throw error
      const detail = error instanceof Error ? error.message : String(error)
      post({ type: 'notice', message: `WebGPU failed (${detail.slice(0, 160)}) - falling back to WASM` })
      await disposeAsr()
      await disposeTranslators()
      webgpuFailed.add(modelId)
      device = await pickDevice(modelId)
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
