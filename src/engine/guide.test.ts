import { describe, expect, it } from 'vitest'
import { guideFor } from './guide'

const kind = (text: string, frames: number) => {
  const t = guideFor(text, frames).refText
  return t === undefined ? 'none' : /[a-z]/.test(t) ? 'latin' : 'devanagari'
}

describe('guideFor', () => {
  it('picks the guide by script and length', () => {
    expect(kind('Hello.', 29)).toBe('latin')
    expect(kind('A much longer English sentence, ¿verdad?', 300)).toBe('latin')
    expect(kind('Meeting कब है?', 50)).toBe('devanagari')
    expect(kind('Привет.', 30)).toBe('devanagari')
    expect(kind('नमस्ते।', 30)).toBe('none')
    expect(kind('कल मेरी office में एक important meeting है।', 90)).toBe('none')
  })

  it('decodes to eight rows of valid codec ids', () => {
    for (const [text, frames] of [['Hello', 71], ['Bus late है', 76]] as const) {
      const { refCodes } = guideFor(text, 30)
      expect(refCodes!.frames).toBe(frames)
      expect(refCodes!.data).toHaveLength(8 * frames)
      expect(refCodes!.data.every((c) => c >= 0 && c < 1024)).toBe(true)
    }
  })
})
