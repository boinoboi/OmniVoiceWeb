export type BenchTest = 'tts' | 'asr' | 'mt'
export type BenchStatus = 'ok' | 'skipped' | 'error'

export interface BenchRow {
  test: BenchTest
  model: string
  sentence: string
  status: BenchStatus
  note?: string
  backend?: string
  loadMs?: number
  ttfaMs?: number
  totalMs?: number
  audioS?: number
  rtf?: number
  wer?: number
  peakMB?: number
  text?: string
}

export interface DeviceSnapshot {
  ua: string
  browser: string
  os: string
  model: string
  gpu: string
  gpuAvailable: boolean
  backend: string
  deviceMemoryGB?: number
  cores?: number
  storageUsedMB?: number
  memMethod: string
  crossOriginIsolated: boolean
}

export interface BenchRun {
  id: string
  at: string
  device: DeviceSnapshot
  peakMB?: number
  rows: BenchRow[]
  cancelled?: boolean
}

export const BENCH_SENTENCES = [
  { id: 'en', text: 'The quick brown fox jumps over the lazy dog.', lang: 'en' },
  { id: 'hi-en', text: 'कल मेरी meeting है, please मुझे reminder भेज देना।', lang: 'hi' },
  { id: 'mr-en', text: 'आज आमची team मीटिंग आहे, please वेळेवर या.', lang: 'mr' },
] as const

export const BENCH_MT = [
  'The quick brown fox jumps over the lazy dog.',
  'Where is the nearest railway station?',
  'Please send me the report by tomorrow evening.',
] as const

export const SKIP = {
  notDownloaded: 'Not downloaded',
  needGpu: 'Needs WebGPU',
  noAudio: 'No audio to recognise',
} as const
