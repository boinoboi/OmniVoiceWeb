import { describe, expect, it } from 'vitest'
import { LANGUAGES, languagesFor } from '../../engine/languages'
import { formatClock, mixToMono, rms, toMono16k } from './audioInput'
import { groupLanguages } from './languageGroups'

describe('audioInput', () => {
  it('resamples 48k chunks to 16k', () => {
    const out = toMono16k([new Float32Array(24000), new Float32Array(24000)], 48000)
    expect(out.length).toBe(16000)
  })
  it('rms', () => {
    expect(rms(new Float32Array(0))).toBe(0)
    expect(rms(new Float32Array([0.5, -0.5]))).toBeCloseTo(0.5)
  })
  it('mixes channels', () => {
    const m = mixToMono([new Float32Array([1, 0]), new Float32Array([0, 1])])
    expect(Array.from(m)).toEqual([0.5, 0.5])
  })
  it('clock', () => {
    expect(formatClock(75.9)).toBe('1:15')
  })
})

describe('groupLanguages', () => {
  it('splits Indian and world, losing nothing', () => {
    const g = groupLanguages(LANGUAGES)
    expect(g.indian.length + g.world.length).toBe(LANGUAGES.length)
    expect(g.indian.map((l) => l.code)).toContain('mr')
    expect(g.world.map((l) => l.code)).toContain('en')
  })
  it('respects engine filter', () => {
    const g = groupLanguages(languagesFor('opus'))
    expect(g.indian.map((l) => l.code)).toEqual(['hi'])
  })
})
