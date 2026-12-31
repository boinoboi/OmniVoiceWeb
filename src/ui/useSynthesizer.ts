import { useCallback, useEffect, useRef, useState } from 'react'
import { concatFloat32, encodeWav } from '../engine/audio'
import type { Precision } from '../engine/manifest'
import { analyzeAudio, type AudioMetrics } from '../engine/metrics'
import type { Device } from '../engine/ort'

export type SynthPhase = 'idle' | 'loading' | 'ready' | 'generating' | 'error'

export interface VoiceReference {
  data: Int32Array
  frames: number
  rms: number
  text?: string
  name?: string
}

export interface SynthView {
  phase: SynthPhase
  stage: string
  ratio: number
  detail: string
  audioUrl: string | null
  frames: number
  milliseconds: number
  error: string | null
  notice: string | null
  metrics: AudioMetrics | null
  ttfa: number | null
  rtf: number | null
}

const initial: SynthView = {
  phase: 'idle',
  stage: '',
  ratio: 0,
  detail: '',
  audioUrl: null,
  frames: 0,
  milliseconds: 0,
  error: null,
  notice: null,
  metrics: null,
  ttfa: null,
  rtf: null,
}

interface WorkerMessage {
  type: string
  progress?: { stage: string; ratio: number; detail?: string }
  message?: string
  samples?: Float32Array
  sampleRate?: number
  frames?: number
  milliseconds?: number
  index?: number
  total?: number
  codes?: Int32Array
  rms?: number
}

interface Pending {
  resolve: (value: WorkerMessage | 'loaded') => void
  reject: (error: Error) => void
}

export function useSynthesizer(
  device: Device,
  precision: Precision = 'int4',
  safeDecoder = false,
) {
  const workerRef = useRef<Worker | null>(null)
  const pendingRef = useRef<Pending | null>(null)
  const urlRef = useRef<string | null>(null)
  const chunksRef = useRef<Float32Array[]>([])
  const startedRef = useRef(0)
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const referenceRef = useRef<VoiceReference | null>(null)
  const [reference, setReferenceState] = useState<VoiceReference | null>(null)
  const [view, setView] = useState<SynthView>(initial)

  const armWatchdog = useCallback(() => {
    if (watchdogRef.current) clearTimeout(watchdogRef.current)
    watchdogRef.current = setTimeout(() => {
      workerRef.current?.terminate()
      workerRef.current = null
      pendingRef.current?.reject(
        new Error(
          'Generation stalled. This device exposes no WebGPU adapter, and the CPU fallback cannot run the diffusion loop in reasonable time. Use Chrome or Edge (desktop/Android) or Safari 18+ (iOS), which provide WebGPU.',
        ),
      )
      setView((v) => ({
        ...v,
        phase: 'error',
        error:
          'Generation stalled on the CPU fallback. WebGPU is required for on-device generation — try Chrome/Edge or Safari 18+.',
      }))
    }, 120_000)
  }, [])

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current) clearTimeout(watchdogRef.current)
    watchdogRef.current = undefined
  }, [])

  const publish = useCallback((parts: Float32Array[], sampleRate: number): string => {
    const wav = encodeWav(concatFloat32(parts), sampleRate)
    const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = url
    return url
  }, [])

  const getWorker = useCallback((): Worker => {
    if (!workerRef.current) {
      const worker = new Worker(new URL('../worker/inference.worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.onerror = (event) => {
        const message = `worker error: ${event.message || 'failed to load'}`
        setView((v) => ({ ...v, phase: 'error', error: message }))
        pendingRef.current?.reject(new Error(message))
      }
      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data
        if (message.type === 'progress' && message.progress) {
          armWatchdog()
          setView((v) => ({
            ...v,
            stage: message.progress!.stage,
            ratio: message.progress!.ratio,
            detail: message.progress!.detail ?? '',
          }))
        } else if (message.type === 'chunk') {
          armWatchdog()
          if (message.samples) chunksRef.current.push(message.samples)
          const url = publish(chunksRef.current, message.sampleRate ?? 24000)
          setView((v) => ({
            ...v,
            phase: 'generating',
            audioUrl: url,
            frames: v.frames + (message.frames ?? 0),
            ttfa: v.ttfa ?? (performance.now() - startedRef.current) / 1000,
            detail:
              message.index !== undefined && message.total !== undefined
                ? `part ${message.index + 1}/${message.total}`
                : v.detail,
          }))
        } else if (message.type === 'notice') {
          setView((v) => ({ ...v, notice: message.message ?? null }))
        } else if (message.type === 'loaded') {
          pendingRef.current?.resolve('loaded')
        } else if (message.type === 'result' || message.type === 'encoded') {
          clearWatchdog()
          pendingRef.current?.resolve(message)
        } else if (message.type === 'cancelled') {
          clearWatchdog()
          pendingRef.current?.reject(new DOMException('Cancelled', 'AbortError'))
        } else if (message.type === 'error') {
          clearWatchdog()
          pendingRef.current?.reject(new Error(message.message ?? 'Worker error'))
        }
      }
      workerRef.current = worker
    }
    return workerRef.current
  }, [publish, armWatchdog, clearWatchdog])

  const send = useCallback(
    (message: unknown): Promise<WorkerMessage | 'loaded'> => {
      const worker = getWorker()
      return new Promise((resolve, reject) => {
        pendingRef.current = { resolve, reject }
        worker.postMessage(message)
      })
    },
    [getWorker],
  )

  const generate = useCallback(
    async (text: string, numSteps?: number) => {
      if (!text.trim()) return
      chunksRef.current = []
      startedRef.current = performance.now()
      armWatchdog()
      setView((v) => ({
        ...v,
        phase: 'loading',
        error: null,
        notice: null,
        ratio: 0,
        detail: '',
        ttfa: null,
        rtf: null,
      }))
      try {
        await send({ type: 'load', device, precision, safeDecoder })
        setView((v) => ({ ...v, phase: 'generating', stage: 'generate', ratio: 0, detail: '' }))
        const ref = referenceRef.current
        const result = (await send({
          type: 'generate',
          text,
          numSteps,
          refCodes: ref?.data,
          refFrames: ref?.frames,
          refRms: ref?.rms,
          refText: ref?.text,
        })) as WorkerMessage
        const samples = result.samples ?? concatFloat32(chunksRef.current)
        if (!samples || samples.length === 0) throw new Error('No audio returned')
        const rate = result.sampleRate ?? 24000
        const url = publish([samples], rate)
        const metrics = analyzeAudio(samples, rate)
        const milliseconds = result.milliseconds ?? 0
        setView((v) => ({
          ...v,
          phase: 'ready',
          audioUrl: url,
          frames: result.frames ?? v.frames,
          milliseconds,
          ratio: 1,
          metrics,
          ttfa: v.ttfa ?? (performance.now() - startedRef.current) / 1000,
          rtf: metrics.durationMs > 0 ? milliseconds / metrics.durationMs : null,
        }))
      } catch (error) {
        clearWatchdog()
        if (error instanceof DOMException && error.name === 'AbortError') {
          setView((v) => ({ ...v, phase: 'idle', stage: '', detail: '', ratio: 0 }))
          return
        }
        setView((v) => ({
          ...v,
          phase: 'error',
          error: error instanceof Error ? error.message : String(error),
        }))
      }
    },
    [device, precision, safeDecoder, send, publish, armWatchdog, clearWatchdog],
  )

  const cancel = useCallback(() => {
    workerRef.current?.postMessage({ type: 'cancel' })
  }, [])

  const encodeReference = useCallback(
    async (samples: Float32Array, name?: string, text?: string): Promise<VoiceReference> => {
      armWatchdog()
      setView((v) => ({
        ...v,
        phase: 'loading',
        stage: 'clone',
        ratio: 0,
        detail: 'encoding reference…',
        error: null,
      }))
      try {
        const result = (await send({ type: 'encode', samples, device })) as WorkerMessage
        if (!result.codes) throw new Error('Reference encoding returned no codes')
        const ref: VoiceReference = {
          data: result.codes,
          frames: result.frames ?? 0,
          rms: result.rms ?? 1,
          text: text?.trim() || undefined,
          name,
        }
        referenceRef.current = ref
        setReferenceState(ref)
        clearWatchdog()
        setView((v) => ({ ...v, phase: 'ready', stage: '', ratio: 1, detail: '' }))
        return ref
      } catch (error) {
        clearWatchdog()
        setView((v) => ({
          ...v,
          phase: 'error',
          error: error instanceof Error ? error.message : String(error),
        }))
        throw error
      }
    },
    [device, send, armWatchdog, clearWatchdog],
  )

  const setReference = useCallback((ref: VoiceReference) => {
    referenceRef.current = ref
    setReferenceState(ref)
  }, [])

  const selfTest = useCallback(async () => {
    setView((v) => ({ ...v, phase: 'loading', stage: 'load', ratio: 0, detail: 'self-test', error: null }))
    try {
      armWatchdog()
      await send({ type: 'load', device, precision, safeDecoder })
      const result = (await send({ type: 'selftest' })) as WorkerMessage
      if (!result.samples) throw new Error('Decoder self-test returned no audio')
      const rate = result.sampleRate ?? 24000
      const url = publish([result.samples], rate)
      const metrics = analyzeAudio(result.samples, rate)
      clearWatchdog()
      setView((v) => ({
        ...v,
        phase: 'ready',
        audioUrl: url,
        frames: result.frames ?? 0,
        milliseconds: 0,
        ratio: 1,
        metrics,
        ttfa: null,
        rtf: null,
        detail: 'decoder self-test',
      }))
    } catch (error) {
      clearWatchdog()
      setView((v) => ({
        ...v,
        phase: 'error',
        error: error instanceof Error ? error.message : String(error),
      }))
    }
  }, [device, precision, safeDecoder, send, publish, armWatchdog, clearWatchdog])

  const clearReference = useCallback(() => {
    referenceRef.current = null
    setReferenceState(null)
  }, [])

  useEffect(() => {
    return () => {
      clearWatchdog()
      workerRef.current?.terminate()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [clearWatchdog])

  return {
    view,
    generate,
    cancel,
    encodeReference,
    setReference,
    reference,
    clearReference,
    selfTest,
  }
}
