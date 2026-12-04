import { useCallback, useEffect, useRef, useState } from 'react'
import { decodeAudioFile, MAX_RECORD_SECONDS, rms, toMono16k } from './audioInput'

const WORKLET = `class R extends AudioWorkletProcessor{constructor(){super();this.b=[];this.n=0}process(i){const c=i[0]&&i[0][0];if(c){this.b.push(c.slice());this.n+=c.length;if(this.n>=2048){const o=new Float32Array(this.n);let p=0;for(const x of this.b){o.set(x,p);p+=x.length}this.b=[];this.n=0;this.port.postMessage(o,[o.buffer])}}return true}}registerProcessor('ov-rec',R)`

export type MicState = 'idle' | 'starting' | 'recording' | 'reading'

const micError = (e: unknown): string => {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Microphone permission denied. Allow it in your browser settings, then try again.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'No microphone found on this device.'
  return e instanceof Error ? e.message : 'Could not start the microphone.'
}

interface Session {
  stream: MediaStream
  context: AudioContext
  node: AudioNode
  chunks: Float32Array[]
  total: number
}

export function useMicRecorder(onAudio: (audio: Float32Array) => void) {
  const [state, setState] = useState<MicState>('idle')
  const [level, setLevel] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const session = useRef<Session | null>(null)
  const cb = useRef(onAudio)
  useEffect(() => {
    cb.current = onAudio
  })

  const teardown = useCallback(async () => {
    const s = session.current
    session.current = null
    if (!s) return
    s.node.disconnect()
    if (s.node instanceof ScriptProcessorNode) s.node.onaudioprocess = null
    else (s.node as AudioWorkletNode).port.onmessage = null
    for (const t of s.stream.getTracks()) t.stop()
    const rate = s.context.sampleRate
    await s.context.close().catch(() => undefined)
    return { chunks: s.chunks, rate }
  }, [])

  const stop = useCallback(async () => {
    const done = await teardown()
    setLevel(0)
    setState('idle')
    if (!done) return
    const audio = toMono16k(done.chunks, done.rate)
    if (audio.length < 8000) setError('Recording too short. Hold on a little longer.')
    else cb.current(audio)
  }, [teardown])

  const start = useCallback(async () => {
    setError(null)
    setSeconds(0)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone is not available here. It needs a secure (https) page.')
      return
    }
    setState('starting')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      })
    } catch (e) {
      setError(micError(e))
      setState('idle')
      return
    }
    try {
      const context = new AudioContext()
      if (context.state === 'suspended') await context.resume()
      const source = context.createMediaStreamSource(stream)
      const sink = context.createGain()
      sink.gain.value = 0
      const s: Session = { stream, context, node: sink, chunks: [], total: 0 }
      const push = (chunk: Float32Array) => {
        s.chunks.push(chunk)
        s.total += chunk.length
        setLevel(Math.min(1, rms(chunk) * 6))
        setSeconds(s.total / context.sampleRate)
        if (s.total >= MAX_RECORD_SECONDS * context.sampleRate) void stop()
      }
      let node: AudioNode
      try {
        const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))
        await context.audioWorklet.addModule(url)
        URL.revokeObjectURL(url)
        const w = new AudioWorkletNode(context, 'ov-rec', { numberOfOutputs: 1, channelCount: 1 })
        w.port.onmessage = (e: MessageEvent<Float32Array>) => push(e.data)
        node = w
      } catch {
        const p = context.createScriptProcessor(4096, 1, 1)
        p.onaudioprocess = (e) => push(new Float32Array(e.inputBuffer.getChannelData(0)))
        node = p
      }
      source.connect(node)
      node.connect(sink)
      sink.connect(context.destination)
      s.node = node
      session.current = s
      setState('recording')
    } catch (e) {
      for (const t of stream.getTracks()) t.stop()
      setError(micError(e))
      setState('idle')
    }
  }, [stop])

  const loadFile = useCallback(async (file: Blob) => {
    setError(null)
    setState('reading')
    try {
      cb.current(await decodeAudioFile(file))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this audio file.')
    } finally {
      setState('idle')
    }
  }, [])

  useEffect(() => () => void teardown(), [teardown])

  return { state, level, seconds, error, start, stop, loadFile }
}
