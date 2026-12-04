import { estimateStorage } from '../../engine/cache'
import type { GpuInfo } from '../../engine/capabilities'
import type { DeviceSnapshot } from './types'

export function parseUa(ua: string): { browser: string; os: string; model: string } {
  const major = (re: RegExp) => ua.match(re)?.[1]
  let browser = 'Unknown'
  const edge = major(/Edg\/(\d+)/)
  const opera = major(/OPR\/(\d+)/)
  const samsung = major(/SamsungBrowser\/(\d+)/)
  const firefox = major(/(?:Firefox|FxiOS)\/(\d+)/)
  const chrome = major(/(?:Chrome|CriOS)\/(\d+)/)
  const safari = major(/Version\/(\d+)/)
  if (edge) browser = `Edge ${edge}`
  else if (opera) browser = `Opera ${opera}`
  else if (samsung) browser = `Samsung Internet ${samsung}`
  else if (firefox) browser = `Firefox ${firefox}`
  else if (chrome) browser = `Chrome ${chrome}`
  else if (safari) browser = `Safari ${safari}`

  const android = ua.match(/Android ([\d.]+)(?:; ([^;)]+))?/)
  const ios = ua.match(/OS (\d+)_(\d+)/)
  if (android) return { browser, os: `Android ${android[1]}`, model: android[2]?.trim() || 'Android device' }
  if (/iPhone|iPad|iPod/.test(ua))
    return { browser, os: ios ? `iOS ${ios[1]}.${ios[2]}` : 'iOS', model: ua.match(/iPhone|iPad|iPod/)![0] }
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown'
  return { browser, os, model: 'Desktop' }
}

interface UasmResult {
  bytes: number
}
type PerfExt = Performance & {
  measureUserAgentSpecificMemory?: () => Promise<UasmResult>
  memory?: { usedJSHeapSize: number }
}

export const memMethod = (): string => {
  const p = performance as PerfExt
  if (self.crossOriginIsolated && p.measureUserAgentSpecificMemory) return 'measureUserAgentSpecificMemory (whole page incl. workers)'
  if (p.memory) return 'performance.memory.usedJSHeapSize (main-thread JS heap only, excludes workers/WASM/GPU)'
  return 'n/a'
}

export async function sampleMemoryMB(): Promise<number | undefined> {
  const p = performance as PerfExt
  try {
    if (self.crossOriginIsolated && p.measureUserAgentSpecificMemory)
      return (await p.measureUserAgentSpecificMemory()).bytes / 1048576
  } catch {
    // falls through to the heap counter
  }
  return p.memory ? p.memory.usedJSHeapSize / 1048576 : undefined
}

export async function snapshotDevice(gpu: GpuInfo | null): Promise<DeviceSnapshot> {
  const ua = navigator.userAgent
  const nav = navigator as Navigator & { deviceMemory?: number }
  const storage = await estimateStorage()
  const gpuLabel = gpu?.available
    ? [gpu.vendor, gpu.architecture, gpu.description].filter(Boolean).join(' ') || 'WebGPU adapter'
    : 'none'
  return {
    ua,
    ...parseUa(ua),
    gpu: gpuLabel,
    gpuAvailable: Boolean(gpu?.available),
    backend: gpu?.available ? 'webgpu' : 'wasm',
    deviceMemoryGB: nav.deviceMemory,
    cores: navigator.hardwareConcurrency,
    storageUsedMB: storage ? Math.round(storage.usage / 1048576) : undefined,
    memMethod: memMethod(),
    crossOriginIsolated: self.crossOriginIsolated,
  }
}
