import { describe, expect, it } from 'vitest'
import {
  classifyError,
  formatExport,
  groupConversations,
  idleRun,
  isLowEnd,
  lastTextFor,
  pairSupported,
  pickEngine,
  pickVoice,
  resolveVoice,
  runReducer,
  stageMs,
  type Turn,
} from './logic'

const turn = (o: Partial<Turn>): Turn => ({
  id: 'x', conv: 'c1', at: 0, side: 'a', src: 'en', tgt: 'hi', text: 'hi', translation: 'नमस्ते', voice: 'none', ms: {}, ...o,
})

describe('run reducer', () => {
  it('walks stages and records elapsed', () => {
    let r = runReducer(idleRun, { type: 'start', side: 'a', now: 100 })
    r = runReducer(r, { type: 'stage', stage: 'understanding', now: 600 })
    r = runReducer(r, { type: 'stage', stage: 'translating', now: 1100 })
    expect(r.done.listening).toBe(500)
    expect(stageMs(r, 'understanding', 0)).toBe(500)
    expect(stageMs(r, 'translating', 1400)).toBe(300)
    expect(stageMs(r, 'speaking', 1400)).toBeNull()
  })
  it('fail keeps timings, clears stage', () => {
    const r = runReducer(runReducer(idleRun, { type: 'start', side: 'b', now: 0 }), { type: 'fail', kind: 'empty' })
    expect(r.stage).toBe('idle')
    expect(r.error).toBe('empty')
    expect(r.side).toBe('b')
  })
})

describe('voice', () => {
  const v = [
    { lang: 'hi_IN', name: 'net', localService: false },
    { lang: 'hi-IN', name: 'local', localService: true },
    { lang: 'en-US', name: 'en', localService: true },
  ]
  it('prefers local voice, normalises tags', () => {
    expect(pickVoice(v, 'hi')?.name).toBe('local')
    expect(pickVoice(v, 'fr')).toBeNull()
  })
  it('resolves', () => {
    expect(resolveVoice('natural', true, null)).toBe('natural')
    expect(resolveVoice('natural', false, v[0])).toBe('system')
    expect(resolveVoice('system', true, null)).toBe('none')
  })
})

describe('routing', () => {
  it('opus for en-hi, nllb for pairs without opus', () => {
    expect(pickEngine('en', 'hi', false)).toBe('opus')
    expect(pickEngine('en', 'hi', true)).toBe('nllb')
    expect(pickEngine('en', 'mr', false)).toBe('nllb')
    expect(pairSupported('en', 'hi', 'opus')).toBe(true)
    expect(pairSupported('en', 'mr', 'opus')).toBe(false)
  })
  it('low end', () => {
    expect(isLowEnd(4, true)).toBe(true)
    expect(isLowEnd(8, false)).toBe(true)
    expect(isLowEnd(undefined, true)).toBe(false)
  })
  it('classifies errors', () => {
    expect(classifyError('Failed to fetch', true)).toBe('offline')
    expect(classifyError('boom', false)).toBe('offline')
    expect(classifyError('boom', true)).toBe('other')
  })
})

describe('transcript', () => {
  const turns = [turn({ at: 1 }), turn({ at: 2, side: 'b', src: 'hi', tgt: 'en', text: 'ठीक', translation: 'fine' })]
  it('last text per side', () => {
    expect(lastTextFor(turns, 'a', 'en')).toEqual({ text: 'fine', own: false })
    expect(lastTextFor(turns, 'b', 'hi')).toEqual({ text: 'ठीक', own: true })
    expect(lastTextFor([], 'a', 'en')).toBeNull()
  })
  it('exports txt', () => {
    const out = formatExport(turns)
    expect(out).toContain('English: hi')
    expect(out).toContain('English: fine')
    expect(formatExport([])).toBe('')
  })
  it('groups newest first', () => {
    const g = groupConversations([turn({ conv: 'a', at: 5 }), turn({ conv: 'b', at: 9 }), turn({ conv: 'a', at: 6 })])
    expect(g.map((c) => c.conv)).toEqual(['b', 'a'])
    expect(g[1].count).toBe(2)
  })
})
