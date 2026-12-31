import type { Device } from '../engine/ort'

export type Speed = 'fast' | 'best'

export const SPEED_KEY = 'ov.speed'
const STEPS: Record<Speed, number> = { fast: 16, best: 32 }

export function defaultSpeed(): Speed {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } }
  const mobile = nav.userAgentData?.mobile ?? /Mobi|Android|iPhone/.test(nav.userAgent)
  return mobile ? 'fast' : 'best'
}

export function loadSpeed(): Speed {
  const saved = localStorage.getItem(SPEED_KEY)
  return saved === 'fast' || saved === 'best' ? saved : defaultSpeed()
}

export function saveSpeed(speed: Speed): void {
  try {
    localStorage.setItem(SPEED_KEY, speed)
  } catch {
    // storage blocked: the choice still applies for this page load
  }
}

// undefined = engine default. CPU (wasm) keeps its own 10-step path, so only WebGPU gets a count.
export function getSteps(device: Device, speed: Speed = loadSpeed()): number | undefined {
  return device === 'webgpu' ? STEPS[speed] : undefined
}
