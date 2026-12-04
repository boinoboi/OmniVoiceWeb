import { describe, expect, it } from 'vitest'
import { computeReadiness, offlineStatus, packComplete, planPack, type PackChoice } from './pack'

const choice = (o: Partial<PackChoice> = {}): PackChoice => ({
  langs: ['en', 'hi'],
  features: ['speak', 'listen', 'translate'],
  acceptNllb: false,
  ...o,
})

describe('planPack', () => {
  it('low-end: system voice, small whisper, opus pairs', () => {
    const p = planPack({ webgpu: false, memoryGB: 2 }, choice())
    expect(p.lowEnd).toBe(true)
    expect(p.items.map((i) => i.id)).toEqual(['system', 'asr-tiny', 'Xenova/opus-mt-en-hi', 'Xenova/opus-mt-hi-en'])
    expect(p.totalMB).toBe(77 + 80 + 80)
  })
  it('<=4GB with webgpu is still low-end', () => {
    expect(planPack({ webgpu: true, memoryGB: 4 }, choice()).lowEnd).toBe(true)
  })
  it('capable: omni lite + standard whisper', () => {
    const p = planPack({ webgpu: true, memoryGB: 8 }, choice({ features: ['speak', 'listen'] }))
    expect(p.items.map((i) => i.id)).toEqual(['omni', 'asr-standard'])
    expect(p.totalMB).toBeGreaterThan(250)
  })
  it('converse implies listen + translate + voice', () => {
    const p = planPack({ webgpu: false }, choice({ features: ['converse'] }))
    expect(p.items.map((i) => i.kind)).toEqual(['system', 'asr', 'mt', 'mt'])
  })
  it('missing opus pair only adds nllb when accepted', () => {
    const c = choice({ langs: ['en', 'mr'] })
    const no = planPack({ webgpu: false }, c)
    expect(no.missing).toEqual(['mr'])
    expect(no.items.some((i) => i.kind === 'nllb')).toBe(false)
    const yes = planPack({ webgpu: false }, { ...c, acceptNllb: true })
    expect(yes.items.at(-1)?.kind).toBe('nllb')
    expect(yes.totalMB).toBe(77 + 895)
  })
  it('flags >80% of free quota', () => {
    expect(planPack({ webgpu: false, freeMB: 200 }, choice()).overQuota).toBe(true)
    expect(planPack({ webgpu: false, freeMB: 2000 }, choice()).overQuota).toBe(false)
  })
})

describe('readiness', () => {
  const plan = planPack({ webgpu: false }, choice())
  const all = new Set(plan.items.map((i) => i.cacheKey))
  it('complete when every item cached', () => {
    expect(packComplete(plan, { cached: all, systemVoice: true })).toBe(true)
    expect(packComplete(plan, { cached: new Set(), systemVoice: true })).toBe(false)
    expect(packComplete(null, { cached: all, systemVoice: true })).toBe(false)
  })
  it('per feature', () => {
    const r = computeReadiness(plan, { cached: new Set(['onnx-community/whisper-base', 'Xenova/opus-mt-en-hi']), systemVoice: true })
    expect(r).toEqual({ speak: 'ready', listen: 'ready', translate: 'partial', converse: 'partial' })
    expect(computeReadiness(null, { cached: new Set(), systemVoice: false }).converse).toBe('none')
  })
  it('status', () => {
    expect(offlineStatus(true, false)).toBe('ready')
    expect(offlineStatus(false, true)).toBe('online')
    expect(offlineStatus(false, false)).toBe('offline')
  })
})
