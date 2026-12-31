import { getSpeechModel, type SpeechDevice, type SpeechDtype } from './models'

const F16_CAST_MODELS = new Set(['mt-global'])

export const dtypeNeedsF16 = (dtype: SpeechDtype | undefined): boolean =>
  dtype !== undefined && Object.values(typeof dtype === 'string' ? { d: dtype } : dtype).some((d) => /f16/.test(d))

const isInt8 = (dtype: SpeechDtype | undefined): boolean =>
  dtype !== undefined && Object.values(typeof dtype === 'string' ? { d: dtype } : dtype).every((d) => /^(q8|int8|uint8)$/.test(d))

export type DevicePick = { device: SpeechDevice } | { error: string }

export const pickSpeechDevice = (
  modelId: string,
  dtype: SpeechDtype | undefined,
  hasWebGpu: boolean,
  hasF16: boolean,
): DevicePick => {
  const model = getSpeechModel(modelId)
  const needsF16 = dtypeNeedsF16(dtype) || F16_CAST_MODELS.has(modelId)
  // Measured on RTX 5060 Ti (eval/backend/results.csv): int8 models run 2.8-8x faster on wasm with 4 threads than on webgpu.
  if (isInt8(dtype) && !model?.webgpuOnly) return { device: 'wasm' }
  if (hasWebGpu && (!needsF16 || hasF16)) return { device: 'webgpu' }
  if (model?.webgpuOnly)
    return { error: hasWebGpu ? 'needs a GPU with 16-bit float support' : 'needs WebGPU, which is unavailable' }
  return { device: 'wasm' }
}
