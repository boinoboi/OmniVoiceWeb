import { useEffect, useState } from 'react'
import { Synthesizer } from '../Synthesizer'
import { useT } from '../i18n/useI18n'
import { clearHandoff, peekHandoff } from '../speech/handoff'

export function SpeakTab({ device }: { device: 'webgpu' | 'wasm' }) {
  const t = useT()
  const [prefill, setPrefill] = useState<string>()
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
  return (
    <>
      <div className="hero">
        <h2 className="display">{t('speak.headline')}</h2>
        <p className="lead">{t('speak.lead')}</p>
      </div>
      <Synthesizer device={device} initialText={prefill} />
    </>
  )
}
