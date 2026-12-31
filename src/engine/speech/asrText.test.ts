import { describe, expect, it } from 'vitest'
import { collapseLoops, isSilent, pickLanguage } from './asrText'

describe('asr text helpers', () => {
  it('treats near-zero audio as silence', () => {
    expect(isSilent(new Float32Array(100).fill(0.002))).toBe(true)
    expect(isSilent(Float32Array.of(0, 0.2, 0))).toBe(false)
  })
  it('collapses stuck repetition but leaves normal doubles', () => {
    expect(collapseLoops('देख सकें' + ' आप'.repeat(40))).toBe('देख सकें आप')
    expect(collapseLoops('lagaya' + 'ya'.repeat(60))).toBe('lagaya')
    expect(collapseLoops('अलग अलग जगह, very very very good 100000')).toBe('अलग अलग जगह, very very very good 100000')
  })
  it('maps a language token to its code', () => {
    expect(pickLanguage(2, { '<|en|>': 1, '<|hi|>': 2 })).toBe('hi')
    expect(pickLanguage(9, { '<|en|>': 1 })).toBeUndefined()
  })
})
