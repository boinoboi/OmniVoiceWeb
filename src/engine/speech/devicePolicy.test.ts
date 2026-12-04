import { describe, expect, it } from 'vitest'
import { pickSpeechDevice } from './devicePolicy'

describe('pickSpeechDevice', () => {
  it('webgpu when available and no f16 need', () => {
    expect(pickSpeechDevice('asr-tiny', 'fp32', true, false)).toEqual({ device: 'webgpu' })
  })
  it('int8 models prefer wasm even with webgpu', () => {
    expect(pickSpeechDevice('asr-tiny', 'q8', true, true)).toEqual({ device: 'wasm' })
    expect(pickSpeechDevice('mt-lite', { webgpu: 'q8', wasm: 'q8' }, true, true)).toEqual({ device: 'wasm' })
  })
  it('wasm when no webgpu', () => {
    expect(pickSpeechDevice('asr-tiny', 'q8', false, false)).toEqual({ device: 'wasm' })
  })
  it('f16 dtype without f16 falls to wasm', () => {
    expect(pickSpeechDevice('x', { a: 'q4f16' }, true, false)).toEqual({ device: 'wasm' })
  })
  it('nllb without f16 falls to wasm', () => {
    expect(pickSpeechDevice('mt-global', 'fp32', true, false)).toEqual({ device: 'wasm' })
    expect(pickSpeechDevice('mt-global', 'fp32', true, true)).toEqual({ device: 'webgpu' })
  })
  it('webgpuOnly model errors precisely', () => {
    const d = { encoder_model: 'q4f16' }
    expect(pickSpeechDevice('asr-best', d, true, false)).toEqual({ error: 'needs a GPU with 16-bit float support' })
    expect(pickSpeechDevice('asr-best', d, false, false)).toEqual({ error: 'needs WebGPU, which is unavailable' })
    expect(pickSpeechDevice('asr-best', d, true, true)).toEqual({ device: 'webgpu' })
  })
})
