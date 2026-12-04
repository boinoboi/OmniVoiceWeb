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
  // Measured on RTX 3090 (eval/bench/desktop-rtx3090.csv): int8 kernels run 1.4-5x faster on wasm than webgpu.
  if (isInt8(dtype) && !model?.webgpuOnly) return { device: 'wasm' }
  if (hasWebGpu && (!needsF16 || hasF16)) return { device: 'webgpu' }
  if (model?.webgpuOnly)
    return { error: hasWebGpu ? 'needs a GPU with 16-bit float support' : 'needs WebGPU, which is unavailable' }
  return { device: 'wasm' }
}
