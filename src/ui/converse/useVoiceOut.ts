import { useCallback, useEffect, useRef, useState } from 'react'
import { useSynthesizer } from '../useSynthesizer'
import { getSteps } from '../speed'
import { pickVoice, resolveVoice, type VoiceMode } from './logic'

export type VoiceUsed = 'natural' | 'system' | 'none'

interface Waiter {
  resolve: () => void
  reject: (e: Error) => void
}

const hasSystem = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'

export function useVoiceOut() {
  const synth = useSynthesizer('webgpu')
  const { generate, cancel } = synth
  const { phase, audioUrl, error } = synth.view
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const waiter = useRef<Waiter | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (!hasSystem()) return
    const read = () => setVoices(speechSynthesis.getVoices())
    read()
    speechSynthesis.addEventListener('voiceschanged', read)
    return () => speechSynthesis.removeEventListener('voiceschanged', read)
  }, [])

  useEffect(() => {
    const w = waiter.current
    if (!w) return
    if (phase === 'error') {
      waiter.current = null
      w.reject(new Error(error ?? 'Voice failed'))
    } else if (phase === 'ready' && audioUrl) {
      waiter.current = null
      const a = new Audio(audioUrl)
      audio.current = a
      a.onended = () => w.resolve()
      a.onerror = () => w.reject(new Error('Playback failed'))
      a.play().catch((e: unknown) => w.reject(e instanceof Error ? e : new Error('Playback failed')))
    }
  }, [phase, audioUrl, error])

  const systemVoice = useCallback((lang: string) => pickVoice(voices, lang), [voices])

  const speakSystem = (text: string, lang: string) =>
    new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(text)
      const v = pickVoice(speechSynthesis.getVoices(), lang)
      if (v) u.voice = v
      u.lang = v?.lang ?? lang
      u.onend = u.onerror = () => resolve()
      speechSynthesis.cancel()
      speechSynthesis.speak(u)
    })

  const speak = useCallback(
    async (text: string, lang: string, mode: VoiceMode, naturalReady: boolean): Promise<VoiceUsed> => {
      let use = resolveVoice(mode, naturalReady, hasSystem() ? pickVoice(voices, lang) : null)
      if (use === 'natural') {
        try {
          await new Promise<void>((resolve, reject) => {
            waiter.current = { resolve, reject }
            void generate(text, getSteps('webgpu'))
          })
          return 'natural'
        } catch (e) {
          if (e instanceof Error && e.message === 'cancelled') return 'none'
          use = hasSystem() && pickVoice(voices, lang) ? 'system' : 'none'
        }
      }
      if (use === 'system') await speakSystem(text, lang)
      return use
    },
    [voices, generate],
  )

  const stop = useCallback(() => {
    waiter.current?.reject(new Error('cancelled'))
    waiter.current = null
    cancel()
    audio.current?.pause()
    if (hasSystem()) speechSynthesis.cancel()
  }, [cancel])

  useEffect(
    () => () => {
      audio.current?.pause()
      if (hasSystem()) speechSynthesis.cancel()
    },
    [],
  )

  return { speak, stop, systemVoice, voices }
}
