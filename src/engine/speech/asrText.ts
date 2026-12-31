// Whisper invents words ("you") for silence, so near-silent audio is not sent to it.
export const isSilent = (audio: Float32Array): boolean => !audio.some((v) => Math.abs(v) >= 0.01)

// Whisper can get stuck repeating a syllable or word; keep one copy.
export const collapseLoops = (text: string): string => text.replace(/\uFFFD/g, '').replace(/(.{1,30}?)\1{5,}/gsu, '$1').trim()

export const pickLanguage = (token: number, ids: Record<string, number>): string | undefined =>
  Object.keys(ids)
    .find((key) => ids[key] === token)
    ?.slice(2, -2)
