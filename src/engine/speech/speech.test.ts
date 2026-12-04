import { describe, expect, it } from 'vitest'
import { LANGUAGES, getLanguage, languagesFor } from '../languages'
import { SPEECH_MODELS, routeTranslation } from './models'
import { splitSentences } from './translate'

describe('languages', () => {
  it('unique codes', () => {
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length)
  })
  it('flores format', () => {
    for (const l of LANGUAGES) if (l.flores) expect(l.flores).toMatch(/^[a-z]{3}_[A-Z][a-z]{3}$/)
  })
  it('lookup and per-engine', () => {
    expect(getLanguage('hi')?.flores).toBe('hin_Deva')
    expect(getLanguage('ur')?.rtl).toBe(true)
    expect(languagesFor('opus').every((l) => l.opus)).toBe(true)
  })
})

describe('routeTranslation', () => {
  it('direct', () => {
    expect(routeTranslation('en', 'hi', 'opus')).toEqual([
      { hfId: 'Xenova/opus-mt-en-hi', src: 'en', tgt: 'hi' },
    ])
    expect(routeTranslation('en', 'ja', 'opus')?.[0].hfId).toBe('Xenova/opus-mt-en-jap')
  })
  it('pivot via en', () => {
    const legs = routeTranslation('fr', 'hi', 'opus')
    expect(legs?.map((l) => l.hfId)).toEqual(['Xenova/opus-mt-fr-en', 'Xenova/opus-mt-en-hi'])
  })
  it('none', () => {
    expect(routeTranslation('en', 'ta', 'opus')).toBeNull()
    expect(routeTranslation('en', 'brx', 'nllb')).toBeNull()
  })
  it('nllb single leg', () => {
    expect(routeTranslation('en', 'hi', 'nllb')).toHaveLength(1)
  })
})

describe('opus ja', () => {
  it('both ways', () => {
    expect(routeTranslation('ja', 'en', 'opus')?.[0].hfId).toBe('Xenova/opus-mt-ja-en')
    expect(routeTranslation('en', 'ja', 'opus')?.[0].hfId).toBe('Xenova/opus-mt-en-jap')
  })
})

describe('splitSentences', () => {
  it('keeps terminators incl danda', () => {
    expect(splitSentences('एक। दो॥ तीन?', 5)).toEqual(['एक।', 'दो॥', 'तीन?'])
  })
  it('hard-splits long part', () => {
    const parts = splitSentences('aaa bbb ccc ddd', 8)
    expect(parts.every((p) => p.length <= 8)).toBe(true)
    expect(parts.join(' ')).toBe('aaa bbb ccc ddd')
  })
})

describe('catalog dtypes', () => {
  const valid = new Set(['fp32', 'fp16', 'int8', 'uint8', 'q8', 'q4', 'q4f16', 'bnb4'])
  it('uses only dtypes transformers.js v4 knows (unknown ones silently fall back to fp32)', () => {
    for (const m of SPEECH_MODELS)
      for (const d of Object.values(m.dtype))
        for (const v of typeof d === 'string' ? [d] : Object.values(d ?? {})) expect(valid, `${m.id}: ${v}`).toContain(v)
  })
})
