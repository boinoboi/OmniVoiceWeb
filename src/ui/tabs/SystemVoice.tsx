import { useEffect, useMemo, useState } from 'react'
import { getLanguage } from '../../engine/languages'
import { pickVoice } from '../converse/logic'
import { useT } from '../i18n/useI18n'

export function SystemVoice({ initialText }: { initialText?: string }) {
  const t = useT()
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [text, setText] = useState(initialText ?? 'Hello, how are you?')
  const [lang, setLang] = useState(() => navigator.language.split('-')[0])
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    const read = () => setVoices(speechSynthesis.getVoices())
    read()
    speechSynthesis.addEventListener('voiceschanged', read)
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', read)
      speechSynthesis.cancel()
    }
  }, [])

  const langs = useMemo(() => [...new Set(voices.map((v) => v.lang.split(/[-_]/)[0].toLowerCase()))].sort(), [voices])
  const voice = pickVoice(voices, lang)

  const speak = () => {
    const u = new SpeechSynthesisUtterance(text)
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? lang
    u.onend = u.onerror = () => setSpeaking(false)
    speechSynthesis.cancel()
    setSpeaking(true)
    speechSynthesis.speak(u)
  }
  const stop = () => {
    speechSynthesis.cancel()
    setSpeaking(false)
  }

  return (
    <section className="card" aria-labelledby="sv-h">
      <div className="card-head">
        <h2 id="sv-h">{t('sv.title')}</h2>
      </div>
      <label className="field">
        <span className="label">{t('sv.lang')}</span>
        <select className="select" value={lang} onChange={(e) => setLang(e.target.value)}>
          {!langs.includes(lang) && <option value={lang}>{getLanguage(lang)?.native ?? lang}</option>}
          {langs.map((c) => (
            <option key={c} value={c}>{getLanguage(c)?.native ?? c}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="label">{t('sv.text')}</span>
        <textarea className="textarea" rows={4} value={text} dir={text ? 'auto' : undefined} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="muted small" role="status">
        {voice ? t('sv.used', { voice: `${voice.name} (${voice.lang})` }) : t('sv.none')}
      </p>
      <div className="actions">
        <button type="button" className="btn primary" disabled={!text.trim() || !voice} onClick={speak}>
          {t('common.speakThis')}
        </button>
        {speaking && <button type="button" className="btn" onClick={stop}>{t('sv.stop')}</button>}
      </div>
    </section>
  )
}
