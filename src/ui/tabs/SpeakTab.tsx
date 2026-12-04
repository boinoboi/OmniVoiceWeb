import { useEffect, useState } from 'react'
import { Synthesizer } from '../Synthesizer'
import { useT } from '../i18n/useI18n'
import { clearHandoff, peekHandoff } from '../speech/handoff'
import { hasSystemSpeech, useOffline } from '../onboarding/useOffline'
import { useOnline } from '../shell/useHashRoute'
import { SystemVoice } from './SystemVoice'

export function SpeakTab({ device }: { device: 'webgpu' | 'wasm' }) {
  const t = useT()
  const online = useOnline()
  const { view, checked } = useOffline()
  const [prefill, setPrefill] = useState<string>()
  const [pick, setPick] = useState<'natural' | 'system' | null>(null)
  useEffect(() => {
    const take = () => {
      const h = peekHandoff('speak')
      if (!h) return
      clearHandoff('speak')
      setPrefill(h.text)
    }
    take()
    window.addEventListener('hashchange', take)
    return () => window.removeEventListener('hashchange', take)
  }, [])

  const system = hasSystemSpeech()
  const naturalOk = device === 'webgpu' && (view.cached.has('omni') || online)
  const mode = pick ?? (naturalOk || !system ? 'natural' : 'system')
  return (
    <>
      <div className="hero">
        <h2 className="display">{t('speak.headline')}</h2>
        <p className="lead">{t('speak.lead')}</p>
      </div>
      {system && checked && (
        <div className="pk-seg" role="group" aria-label={t('sv.choose')}>
          {(['natural', 'system'] as const).map((m) => (
            <button key={m} type="button" className="pk-chip" aria-pressed={mode === m} onClick={() => setPick(m)}>
              {t(m === 'natural' ? 'sv.natural' : 'sv.system')}
            </button>
          ))}
        </div>
      )}
      {mode === 'system' ? (
        <SystemVoice initialText={prefill} />
      ) : (
        <>
          {!naturalOk && system && <p className="notice warn">{t('sv.slow')}</p>}
          <p className="muted small">{t('sv.usedNatural')}</p>
          <Synthesizer device={device} initialText={prefill} />
        </>
      )}
    </>
  )
}
