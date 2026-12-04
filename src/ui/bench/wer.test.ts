import { describe, expect, it } from 'vitest'
import { tokenize, wer } from './wer'

describe('wer', () => {
  it('is 0 for identical text ignoring case and punctuation', () => {
    expect(wer('The quick brown fox.', 'the QUICK, brown fox')).toBe(0)
  })
  it('counts substitution, deletion, insertion', () => {
    expect(wer('a b c d', 'a x c d')).toBe(0.25)
    expect(wer('a b c d', 'a c d')).toBe(0.25)
    expect(wer('a b c d', 'a b x c d')).toBe(0.25)
  })
  it('handles empty sides', () => {
    expect(wer('', '')).toBe(0)
    expect(wer('', 'a')).toBe(1)
    expect(wer('a b', '')).toBe(1)
  })
  it('can exceed 1', () => {
    expect(wer('a', 'x y z')).toBe(3)
  })
  it('Devanagari: strips danda, keeps matras', () => {
    expect(tokenize('आज मौसम अच्छा है।')).toEqual(['आज', 'मौसम', 'अच्छा', 'है'])
    expect(wer('आज मौसम अच्छा है।', 'आज मौसम अच्छा है')).toBe(0)
    expect(wer('आज मौसम अच्छा है', 'आज मौसम अच्छी है')).toBe(0.25)
  })
  it('Devanagari: NFC makes composed and decomposed equal', () => {
    const composed = 'क़'
    const decomposed = 'क़'
    expect(wer(composed, decomposed)).toBe(0)
  })
  it('code-switched mixes scripts', () => {
    expect(wer('कल meeting है', 'कल Meeting है।')).toBe(0)
    expect(wer('कल meeting है', 'कल मीटिंग है')).toBeCloseTo(1 / 3)
  })
})
