import { pipeline, type ProgressCallback } from '@huggingface/transformers'
import { getLanguage } from '../languages'
import { getSpeechModel, type SpeechDevice } from './models'

export interface AsrOptions {
  language?: string
  task?: 'transcribe' | 'translate'
  timestamps?: boolean
}

export interface AsrChunk {
  text: string
  timestamp: [number, number | null]
}

export interface AsrResult {
  text: string
  chunks?: AsrChunk[]
}

type AsrPipe = Awaited<ReturnType<typeof createPipe>>

const createPipe = (hfId: string, dtype: unknown, device: SpeechDevice, cb?: ProgressCallback) =>
  pipeline('automatic-speech-recognition', hfId, {
    dtype: dtype as never,
    device: device as never,
    progress_callback: cb,
  })

let current: { key: string; pipe: AsrPipe } | null = null
let inflight: { key: string; p: Promise<void> } | null = null

export const loadAsr = (
  modelId: string,
  device: SpeechDevice,
  onProgress?: ProgressCallback,
): Promise<void> => {
  const model = getSpeechModel(modelId)
  if (!model || model.kind !== 'asr') return Promise.reject(new Error(`Unknown ASR model: ${modelId}`))
  if (model.webgpuOnly && device !== 'webgpu')
    return Promise.reject(new Error(`${model.label} needs WebGPU, which is unavailable`))
  const key = `${modelId}:${device}`
  if (current?.key === key) return Promise.resolve()
  if (inflight?.key === key) return inflight.p
  const p = (async () => {
    await disposeAsr()
    current = { key, pipe: await createPipe(model.hfId, model.dtype[device], device, onProgress) }
  })().finally(() => {
    if (inflight?.p === p) inflight = null
  })
  inflight = { key, p }
  return p
}

export const transcribe = async (
  audio: Float32Array,
  options: AsrOptions = {},
): Promise<AsrResult> => {
  if (!current) throw new Error('ASR model not loaded')
  const task = options.task ?? 'transcribe'
  if (options.language && !getLanguage(options.language)?.whisper)
    throw new Error(`Whisper does not support language: ${options.language}`)
  const language = options.language && getLanguage(options.language)!.whisper
  const out = await current.pipe(audio, {
    chunk_length_s: 30,
    stride_length_s: 5,
    task,
    ...(language ? { language } : {}),
    ...(options.timestamps ? { return_timestamps: true } : {}),
  } as never)
  const r = (Array.isArray(out) ? out[0] : out) as AsrResult
  return options.timestamps ? { text: r.text.trim(), chunks: r.chunks } : { text: r.text.trim() }
}

export const disposeAsr = async (): Promise<void> => {
  const c = current
  current = null
  await c?.pipe.dispose()
}

export const asrLoaded = (): boolean => current !== null
