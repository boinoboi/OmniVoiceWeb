import { useCallback, useEffect, useRef, useState } from 'react'
import type { AsrOptions, AsrResult } from '../engine/speech/asr'
import type { MtEngine, SpeechDevice } from '../engine/speech/models'
import type { SpeechProgress, SpeechRequest, SpeechResponse } from '../worker/speech.worker'

export type SpeechStatus = 'idle' | 'loading' | 'busy' | 'error'

interface Pending {
  resolve: (value: SpeechResponse) => void
  reject: (error: Error) => void
}

type Distribute<T> = T extends { id: number } ? Omit<T, 'id'> : never

export function useSpeech() {
  const workerRef = useRef<Worker | null>(null)
  const pending = useRef(new Map<number, Pending>())
  const nextId = useRef(1)
  const [status, setStatus] = useState<SpeechStatus>('idle')
  const [progress, setProgress] = useState<SpeechProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [device, setDevice] = useState<SpeechDevice | null>(null)

  const ensureWorker = useCallback((): Worker => {
    if (workerRef.current) return workerRef.current
    const worker = new Worker(new URL('../worker/speech.worker.ts', import.meta.url), {
      type: 'module',
    })
    workerRef.current = worker
    const map = pending.current
    worker.onmessage = (event: MessageEvent<SpeechResponse>) => {
      const m = event.data
      if (m.type === 'progress') {
        setProgress({ file: m.file, loaded: m.loaded, total: m.total, status: m.status })
        return
      }
      if (m.type === 'notice') {
        setNotice(m.message)
        return
      }
      const p = map.get(m.id)
      if (!p) return
      map.delete(m.id)
      if (m.type === 'error') {
        setError(m.message)
        p.reject(new Error(m.message))
      } else {
        if (m.type === 'ready' || m.type === 'transcript' || m.type === 'translation') setDevice(m.device)
        p.resolve(m)
      }
      if (map.size === 0) setStatus('idle')
    }
    const fail = (message: string) => {
      setError(message)
      setStatus('idle')
      for (const p of map.values()) p.reject(new Error(message))
      map.clear()
    }
    worker.onerror = (e) => fail(e.message || 'Speech worker crashed')
    worker.onmessageerror = () => fail('Speech worker message error')
    return worker
  }, [])

  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
      for (const p of pending.current.values()) p.reject(new Error('Speech worker terminated'))
      pending.current.clear()
    },
    [],
  )

  const request = useCallback(
    (message: Distribute<SpeechRequest>, kind: SpeechStatus, transfer?: Transferable[]) => {
      const worker = ensureWorker()
      const id = nextId.current++
      setStatus(kind)
      setError(null)
      setProgress(null)
      return new Promise<SpeechResponse>((resolve, reject) => {
        pending.current.set(id, { resolve, reject })
        worker.postMessage({ ...message, id }, transfer ?? [])
      })
    },
    [ensureWorker],
  )

  const loadWithDevice = useCallback(
    async (modelId: string): Promise<SpeechDevice> => {
      const r = await request({ type: 'load', modelId }, 'loading')
      if (r.type !== 'ready') throw new Error('Unexpected response')
      return r.device
    },
    [request],
  )

  const load = useCallback(
    async (modelId: string): Promise<void> => {
      await loadWithDevice(modelId)
    },
    [loadWithDevice],
  )

  const transcribe = useCallback(
    async (modelId: string, audio: Float32Array, options?: AsrOptions): Promise<AsrResult & { device: SpeechDevice }> => {
      const r = await request({ type: 'transcribe', modelId, audio, options }, 'busy', [audio.buffer])
      if (r.type !== 'transcript') throw new Error('Unexpected response')
      return { text: r.text, chunks: r.chunks, language: r.language, device: r.device }
    },
    [request],
  )

  const translateWithDevice = useCallback(
    async (text: string, src: string, tgt: string, engine: MtEngine) => {
      const r = await request({ type: 'translate', text, src, tgt, engine }, 'busy')
      if (r.type !== 'translation') throw new Error('Unexpected response')
      return { text: r.text, device: r.device }
    },
    [request],
  )

  const translate = useCallback(
    async (text: string, src: string, tgt: string, engine: MtEngine): Promise<string> =>
      (await translateWithDevice(text, src, tgt, engine)).text,
    [translateWithDevice],
  )

  const cancel = useCallback(() => {
    for (const id of pending.current.keys()) workerRef.current?.postMessage({ type: 'cancel', id })
  }, [])

  const dispose = useCallback(() => workerRef.current?.postMessage({ type: 'dispose' }), [])

  return { status, progress, error, notice, device, load, loadWithDevice, transcribe, translate, translateWithDevice, cancel, dispose }
}
