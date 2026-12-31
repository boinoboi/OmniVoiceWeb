import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSteps, loadSpeed, saveSpeed } from './speed'

const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0'
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'

function env(userAgent: string, mobile?: boolean) {
  vi.stubGlobal('navigator', { userAgent, userAgentData: mobile === undefined ? undefined : { mobile } })
}

function storage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init))
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  })
  return m
}

afterEach(() => vi.unstubAllGlobals())

describe('speed default', () => {
  it('desktop defaults to best', () => {
    env(DESKTOP)
    storage()
    expect(loadSpeed()).toBe('best')
  })

  it('phone UA defaults to fast', () => {
    env(PHONE)
    storage()
    expect(loadSpeed()).toBe('fast')
  })

  it('userAgentData.mobile wins over the UA string', () => {
    env(DESKTOP, true)
    storage()
    expect(loadSpeed()).toBe('fast')
    env(PHONE, false)
    expect(loadSpeed()).toBe('best')
  })
})

describe('saved speed', () => {
  it('saved value wins over the phone default', () => {
    env(PHONE)
    storage({ 'ov.speed': 'best' })
    expect(loadSpeed()).toBe('best')
  })

  it('invalid saved value is ignored', () => {
    env(PHONE)
    storage({ 'ov.speed': 'turbo' })
    expect(loadSpeed()).toBe('fast')
  })

  it('saveSpeed writes ov.speed', () => {
    const m = storage()
    saveSpeed('fast')
    expect(m.get('ov.speed')).toBe('fast')
  })
})

describe('getSteps', () => {
  it('webgpu: fast is 16, best is 32', () => {
    expect(getSteps('webgpu', 'fast')).toBe(16)
    expect(getSteps('webgpu', 'best')).toBe(32)
  })

  it('wasm sends no count, keeping the CPU default', () => {
    expect(getSteps('wasm', 'fast')).toBeUndefined()
    expect(getSteps('wasm', 'best')).toBeUndefined()
  })

  it('no speed argument reads the saved or default speed', () => {
    env(DESKTOP)
    storage({ 'ov.speed': 'fast' })
    expect(getSteps('webgpu')).toBe(16)
  })
})
