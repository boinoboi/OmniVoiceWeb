import { concatFloat32, resample } from '../../engine/audio'

export const ASR_RATE = 16000
export const MAX_RECORD_SECONDS = 60

export const rms = (block: Float32Array): number => {
  if (block.length === 0) return 0
  let sum = 0
  for (let i = 0; i < block.length; i++) sum += block[i] * block[i]
  return Math.sqrt(sum / block.length)
}

export const toMono16k = (chunks: readonly Float32Array[], rate: number): Float32Array =>
  resample(concatFloat32(chunks), rate, ASR_RATE)

export const mixToMono = (channels: readonly Float32Array[]): Float32Array => {
  if (channels.length === 1) return channels[0]
  const out = new Float32Array(channels[0]?.length ?? 0)
  for (const c of channels) for (let i = 0; i < out.length; i++) out[i] += c[i] / channels.length
  return out
}

export const formatClock = (seconds: number): string => {
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export async function decodeAudioFile(file: Blob): Promise<Float32Array> {
  const data = await file.arrayBuffer()
  const context = new AudioContext()
  try {
    const decoded = await context.decodeAudioData(data)
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i))
    return resample(mixToMono(channels), decoded.sampleRate, ASR_RATE)
  } catch {
    throw new Error('Could not read this audio file. Try WAV, MP3 or M4A.')
  } finally {
    await context.close()
  }
}
