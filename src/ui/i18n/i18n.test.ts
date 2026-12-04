import { describe, expect, it } from 'vitest'
import { en, type Dict } from './en'
import { LOCALES, formatBytes, parseRich, pickLocale, translate } from './core'

const mods = import.meta.glob<{ default: Dict }>('./locales/*.ts', { eager: true })
const strip = (k: string) => k.replace(/\.(zero|one|two|few|many|other)$/, '')
const enKeys = new Set(Object.keys(en).map(strip))
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('locales', () => {
  it('has a file for every non-English locale', () => {
    const files = Object.keys(mods).map((p) => p.replace('./locales/', '').replace('.ts', ''))
    expect(files.sort()).toEqual(LOCALES.map((l) => l.code).filter((c) => c !== 'en').sort())
  })

  for (const [path, mod] of Object.entries(mods)) {
    it(`${path} keys are a subset of en and keep placeholders`, () => {
      for (const [k, v] of Object.entries(mod.default)) {
        expect(enKeys.has(strip(k)), `${k} not in en`).toBe(true)
        const ref = (en as Record<string, string>)[k]
        if (ref && strip(k) === k) expect(placeholders(v as string), k).toEqual(placeholders(ref))
      }
    })
  }
})

const OWNED = /^(speak|speech|listen|tr|msg)\.|Rich$|^(common\.(remove|change|onDevice|speakThis|translateThis)|synth\.(heading|done|runningOn|devGpu|devCpu))$/

describe('polish keys', () => {
  const owned = Object.keys(en).filter((k) => OWNED.test(k))
  it('exist', () => expect(owned.length).toBeGreaterThan(100))
  for (const [path, mod] of Object.entries(mods)) {
    it(`${path} covers the polish keys with the same markup`, () => {
      const d = mod.default as Record<string, string>
      const markup = (s: string) => (s.match(/<\/?(b|code)>/g) ?? []).join()
      for (const k of owned) {
        expect(d[k], k).toBeTruthy()
        expect(markup(d[k]), k).toBe(markup((en as Record<string, string>)[k]))
      }
    })
  }
})

describe('parseRich', () => {
  it('splits bold and code, leaves plain text', () => {
    expect(parseRich('a <b>b</b> c <code>x.y</code>')).toEqual([
      { tag: null, text: 'a ' },
      { tag: 'b', text: 'b' },
      { tag: null, text: ' c ' },
      { tag: 'code', text: 'x.y' },
    ])
    expect(parseRich('plain')).toEqual([{ tag: null, text: 'plain' }])
    expect(parseRich('')).toEqual([])
  })
  it('never treats other tags as markup', () => {
    expect(parseRich('<i>x</i>')).toEqual([{ tag: null, text: '<i>x</i>' }])
  })
})

describe('translate', () => {
  it('interpolates', () => {
    expect(translate('en', {}, 'models.download', { size: '5 MB' })).toBe('Download 5 MB')
  })
  it('falls back to English for missing keys', () => {
    expect(translate('hi', {}, 'common.cancel')).toBe('Cancel')
    expect(translate('hi', { 'common.cancel': 'रद्द करें' }, 'common.cancel')).toBe('रद्द करें')
  })
  it('keeps unknown placeholders', () => {
    expect(translate('en', {}, 'models.download', {})).toBe('Download {size}')
  })
  it('pluralizes', () => {
    expect(translate('en', {}, 'synth.frames', { count: 1 })).toBe('1 frame')
    expect(translate('en', {}, 'synth.frames', { count: 5 })).toBe('5 frames')
    const ru: Dict = {
      'synth.frames.one': '{count} кадр',
      'synth.frames.few': '{count} кадра',
      'synth.frames.many': '{count} кадров',
      'synth.frames.other': '{count} кадра',
    }
    expect(translate('ru', ru, 'synth.frames', { count: 2 })).toBe('2 кадра')
    expect(translate('ru', ru, 'synth.frames', { count: 5 })).toBe('5 кадров')
    expect(translate('ru', ru, 'synth.frames', { count: 21 })).toBe('21 кадр')
  })
})

describe('pickLocale', () => {
  it('matches exact, primary subtag, and falls back to en', () => {
    expect(pickLocale(['mr-IN', 'en'])).toBe('mr')
    expect(pickLocale(['zh-CN'])).toBe('zh-Hans')
    expect(pickLocale(['xx', 'ur-PK'])).toBe('ur')
    expect(pickLocale(['xx'])).toBe('en')
  })
})

describe('formatBytes', () => {
  it('formats sizes', () => {
    expect(formatBytes('en', 280_000_000)).toMatch(/267(\.\d)? ?MB|267 ?MB/)
    expect(formatBytes('en', 500)).toMatch(/500/)
  })
})
