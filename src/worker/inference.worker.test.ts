import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  device: 'webgpu' as 'webgpu' | 'wasm',
  generateStream: vi.fn(async (_text: string, _opts: { numSteps?: number }) => ({
    samples: new Float32Array(4),
    sampleRate: 24000,
    frames: 1,
    textTokens: [],
    milliseconds: 1,
  })),
}))

vi.mock('../engine/pipeline', () => ({
  Synthesizer: class {
    loaded = true
    precision = 'int4'
    safeDecoder = false
    get device() {
      return h.device
    }
    load = vi.fn(async () => {})
    dispose = vi.fn(async () => {})
    generateStream = h.generateStream
  },
}))
vi.mock('../engine/ort', () => ({ getAdapterStrategy: () => null }))

// Boots the real worker module against a fake scope and returns the options the engine received.
async function enginePayload(message: Record<string, unknown>) {
  const scope = { postMessage: vi.fn(), onmessage: null as null | ((e: MessageEvent) => Promise<void>) }
  vi.stubGlobal('self', scope)
  vi.resetModules()
  await import('./inference.worker')
  await scope.onmessage!({ data: { type: 'generate', text: 'hi', ...message } } as MessageEvent)
  return h.generateStream.mock.calls.at(-1)?.[1] as { numSteps?: number }
}

beforeEach(() => {
  h.generateStream.mockClear()
  h.device = 'webgpu'
})

describe('numSteps reaches the engine', () => {
  it('16 steps on webgpu', async () => {
    expect((await enginePayload({ numSteps: 16 })).numSteps).toBe(16)
  })

  it('32 steps on webgpu', async () => {
    expect((await enginePayload({ numSteps: 32 })).numSteps).toBe(32)
  })

  it('wasm ignores numSteps, keeping the engine CPU default', async () => {
    h.device = 'wasm'
    expect((await enginePayload({ numSteps: 16 })).numSteps).toBeUndefined()
  })
})

describe('cancel', () => {
  it('survives from model load to generate', async () => {
    const scope = { postMessage: vi.fn(), onmessage: null as null | ((e: MessageEvent) => Promise<void>) }
    vi.stubGlobal('self', scope)
    vi.resetModules()
    await import('./inference.worker')
    const send = (data: Record<string, unknown>) => scope.onmessage!({ data } as MessageEvent)
    await send({ type: 'load', device: 'webgpu' })
    await send({ type: 'cancel' })
    await send({ type: 'generate', text: 'hi' })
    const shouldCancel = (h.generateStream.mock.calls.at(-1) as unknown[])[4] as () => boolean
    expect(shouldCancel()).toBe(true)
  })
})
