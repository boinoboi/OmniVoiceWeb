import { afterEach, describe, expect, it, vi } from 'vitest'
import { sampleMemoryMB } from './device'

afterEach(() => vi.unstubAllGlobals())

describe('sampleMemoryMB', () => {
  it('does not wait for a slow browser measurement', async () => {
    let finish: (r: { bytes: number }) => void = () => {}
    const measure = vi.fn(() => new Promise<{ bytes: number }>((r) => (finish = r)))
    vi.stubGlobal('self', { crossOriginIsolated: true })
    vi.stubGlobal('performance', { measureUserAgentSpecificMemory: measure })
    expect(await sampleMemoryMB(1)).toBeUndefined()
    expect(await sampleMemoryMB(1)).toBeUndefined()
    expect(measure).toHaveBeenCalledTimes(1)
    finish({ bytes: 2 * 1048576 })
    expect(await sampleMemoryMB(1)).toBe(2)
  })
})
