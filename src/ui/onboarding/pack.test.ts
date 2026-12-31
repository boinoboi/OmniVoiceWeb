import { describe, expect, it, vi } from 'vitest'
import {
  computeReadiness,
  offlineStatus,
  packAsrTier,
  packComplete,
  pickAsrTier,
  planPack,
  recommendedAsrTier,
  type PackChoice,
} from './pack'

const choice = (o: Partial<PackChoice> = {}): PackChoice => ({
  langs: ['en', 'hi'],
  features: ['speak', 'listen', 'translate'],
  acceptNllb: false,
  ...o,
})

describe('planPack', () => {
  it('low-end: system voice, standard whisper for Hindi, opus pairs', () => {
    const p = planPack({ webgpu: false, memoryGB: 2 }, choice())
    expect(p.lowEnd).toBe(true)
    expect(p.items.map((i) => i.id)).toEqual(['system', 'asr-standard', 'Xenova/opus-mt-en-hi', 'Xenova/opus-mt-hi-en'])
    expect(p.totalMB).toBe(250 + 80 + 80)
  })
  it('capable with shader-f16 and Hindi: best whisper', () => {
    const p = planPack({ webgpu: true, shaderF16: true, memoryGB: 8 }, choice({ features: ['speak', 'listen'] }))
    expect(p.items.map((i) => i.id)).toEqual(['omni', 'asr-best'])
    expect(p.items[1].mb).toBe(564)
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
    expect(yes.totalMB).toBe(250 + 895)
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
    const r = computeReadiness(plan, { cached: new Set(['onnx-community/whisper-small', 'Xenova/opus-mt-en-hi']), systemVoice: true })
    expect(r).toEqual({ speak: 'ready', listen: 'ready', translate: 'partial', converse: 'partial' })
    expect(computeReadiness(null, { cached: new Set(), systemVoice: false }).converse).toBe('none')
  })
  it('status', () => {
    expect(offlineStatus(true, false)).toBe('ready')
    expect(offlineStatus(false, true)).toBe('online')
    expect(offlineStatus(false, false)).toBe('offline')
  })
})

describe('recommendedAsrTier', () => {
  it('best: webgpu + f16 on a capable device', () => {
    expect(recommendedAsrTier({ webgpu: true, shaderF16: true, memoryGB: 8 }, ['en'])).toBe('asr-best')
  })
  it('standard: a non-English language, without best', () => {
    expect(recommendedAsrTier({ webgpu: true, shaderF16: false }, ['en', 'hi'])).toBe('asr-standard')
    expect(recommendedAsrTier({ webgpu: true, shaderF16: true, memoryGB: 4 }, ['hi'])).toBe('asr-standard')
  })
  it('tiny: English only, without best', () => {
    expect(recommendedAsrTier({ webgpu: true, shaderF16: false }, ['en'])).toBe('asr-tiny')
    expect(recommendedAsrTier({ webgpu: false }, [])).toBe('asr-tiny')
  })
})

describe('packAsrTier', () => {
  const stored = (id: string) => JSON.stringify({ state: 'done', plan: { items: [{ id }] } })
  it('follows the model in the downloaded pack', () => {
    vi.stubGlobal('localStorage', { getItem: () => stored('asr-best') })
    expect(packAsrTier()).toBe('asr-best')
    vi.stubGlobal('localStorage', { getItem: () => stored('asr-standard') })
    expect(packAsrTier()).toBe('asr-standard')
    vi.stubGlobal('localStorage', { getItem: () => null })
    expect(packAsrTier()).toBeNull()
    vi.unstubAllGlobals()
  })
  it('saved choice wins over the pack and the recommendation', () => {
    const caps = { webgpu: true, shaderF16: true, memoryGB: 8 }
    vi.stubGlobal('localStorage', { getItem: () => stored('asr-best') })
    expect(pickAsrTier('asr-tiny', caps, ['hi'])).toBe('asr-tiny')
    expect(pickAsrTier('', caps, ['en'])).toBe('asr-best')
    vi.stubGlobal('localStorage', { getItem: () => null })
    expect(pickAsrTier(undefined, { webgpu: false }, ['hi'])).toBe('asr-standard')
    vi.unstubAllGlobals()
  })
})

describe('pickAsrTier with models already on the device', () => {
  const gpu = { webgpu: true, shaderF16: true, memoryGB: 8 }
  it('prefers a downloaded model over a new download', () => {
    expect(pickAsrTier('', gpu, ['hi'], 'asr-standard')).toBe('asr-standard')
    expect(pickAsrTier('', gpu, ['hi'], null)).toBe('asr-best')
  })
  it('uses a lone tiny model for Hindi only when offline', () => {
    expect(pickAsrTier('', gpu, ['hi'], 'asr-tiny', true)).toBe('asr-best')
    expect(pickAsrTier('', gpu, ['hi'], 'asr-tiny', false)).toBe('asr-tiny')
  })
})
