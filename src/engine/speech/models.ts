import { getLanguage } from '../languages'

export type SpeechModelKind = 'asr' | 'mt'
export type SpeechDevice = 'webgpu' | 'wasm'
export type SpeechDtype = string | Record<string, string>

export interface SpeechModel {
  id: string
  kind: SpeechModelKind
  label: string
  hfId: string
  dtype: Partial<Record<SpeechDevice, SpeechDtype>>
  approxMB: number
  webgpuOnly: boolean
  license: string
}

const q8 = { webgpu: 'q8', wasm: 'q8' }

// Large-v3-turbo: fp16 encoder merges segments (transformers.js #1590), so encoder is q4f16, never fp16.
const turbo: SpeechDtype = { encoder_model: 'q4f16', decoder_model_merged: 'q4f16' }

export const SPEECH_MODELS: readonly SpeechModel[] = [
  { id: 'asr-tiny', kind: 'asr', label: 'Whisper Base (fast)', hfId: 'onnx-community/whisper-base', dtype: q8, approxMB: 77, webgpuOnly: false, license: 'MIT' },
  { id: 'asr-standard', kind: 'asr', label: 'Whisper Small (balanced)', hfId: 'onnx-community/whisper-small', dtype: q8, approxMB: 250, webgpuOnly: false, license: 'MIT' },
  { id: 'asr-best', kind: 'asr', label: 'Whisper Large v3 Turbo (best)', hfId: 'onnx-community/whisper-large-v3-turbo', dtype: { webgpu: turbo }, approxMB: 564, webgpuOnly: true, license: 'MIT' },
  { id: 'mt-lite', kind: 'mt', label: 'Opus-MT (lite, per pair)', hfId: 'Xenova/opus-mt-{src}-{tgt}', dtype: q8, approxMB: 80, webgpuOnly: false, license: 'CC-BY-4.0' },
  { id: 'mt-global', kind: 'mt', label: 'NLLB-200 600M (200 languages)', hfId: 'Xenova/nllb-200-distilled-600M', dtype: { webgpu: 'quantized', wasm: 'quantized' }, approxMB: 895, webgpuOnly: false, license: 'CC-BY-NC-4.0' },
]

export const getSpeechModel = (id: string): SpeechModel | undefined =>
  SPEECH_MODELS.find((m) => m.id === id)

export type MtEngine = 'opus' | 'nllb'

// Verified 1:1 against huggingface.co/api/models/Xenova/opus-mt-<pair> (200). Value = repo suffix.
const OPUS_PAIRS: Record<string, string> = Object.fromEntries(
  [
    'en-zh', 'zh-en', 'fr-en', 'en-fr', 'es-en', 'en-es', 'de-en', 'en-de', 'ru-en', 'en-ru',
    'ar-en', 'en-ar', 'ko-en', 'nl-en', 'en-nl', 'it-en', 'en-it', 'pl-en', 'cs-en', 'en-cs',
    'fi-en', 'en-fi', 'sv-en', 'en-sv', 'da-en', 'en-da', 'tr-en', 'id-en', 'en-id', 'et-en',
    'th-en', 'vi-en', 'en-vi', 'hi-en', 'en-hi', 'uk-en', 'en-uk', 'hu-en', 'en-hu', 'af-en',
    'en-af', 'en-ro', 'xh-en', 'en-xh', 'ja-en',
  ].map((p) => [p, p]),
)
OPUS_PAIRS['en-ja'] = 'en-jap'

export interface TranslationLeg {
  hfId: string
  src: string
  tgt: string
}

const opusLeg = (src: string, tgt: string): TranslationLeg | null => {
  const s = getLanguage(src)?.opus
  const t = getLanguage(tgt)?.opus
  const suffix = s && t ? OPUS_PAIRS[`${s}-${t}`] : undefined
  return suffix ? { hfId: `Xenova/opus-mt-${suffix}`, src, tgt } : null
}

export const routeTranslation = (
  src: string,
  tgt: string,
  engine: MtEngine,
): TranslationLeg[] | null => {
  if (src === tgt) return []
  if (engine === 'nllb') {
    const s = getLanguage(src)?.flores
    const t = getLanguage(tgt)?.flores
    return s && t ? [{ hfId: 'Xenova/nllb-200-distilled-600M', src, tgt }] : null
  }
  const direct = opusLeg(src, tgt)
  if (direct) return [direct]
  const a = opusLeg(src, 'en')
  const b = opusLeg('en', tgt)
  return a && b ? [a, b] : null
}
