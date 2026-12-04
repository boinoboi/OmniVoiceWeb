import { useEffect, useMemo, useRef, useState } from 'react'
import { getLanguage, languagesFor } from '../../engine/languages'
import { getSpeechModel, routeTranslation, type MtEngine } from '../../engine/speech/models'
import { LanguagePicker } from '../speech/LanguagePicker'
import { ModelGate } from '../speech/ModelGate'
import { clearHandoff, goTo, loadPref, peekHandoff, savePref, setHandoff } from '../speech/handoff'
import { useSpeech } from '../useSpeech'
import { useBytes, useT } from '../i18n/useI18n'
import { useEngineText } from '../engineText'

const PREF = 'ov.translate'
const listFor = (e: MtEngine) => languagesFor(e === 'nllb' ? 'nllb' : 'opus')

export function TranslateTab() {
  const t = useT()
  const tr = useEngineText()
  const bytes = useBytes()
  const speech = useSpeech()
  const [pref, setPref] = useState(() => {
    const p = loadPref(PREF, { engine: 'opus' as MtEngine, src: 'en', tgt: 'hi' })
    const h = peekHandoff('translate')
    return h?.lang && listFor(p.engine).some((l) => l.code === h.lang) ? { ...p, src: h.lang } : p
  })
  const [text, setText] = useState(() => peekHandoff('translate')?.text ?? '')
  const [out, setOut] = useState('')
  const [outLang, setOutLang] = useState(pref.tgt)
  const [copied, setCopied] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [stopping, setStopping] = useState(false)
  const [engineOpen, setEngineOpen] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => clearHandoff('translate'), [])

  const langs = useMemo(() => listFor(pref.engine), [pref.engine])
  const update = (patch: Partial<typeof pref>) => {
    const next = { ...pref, ...patch }
    const ok = listFor(next.engine)
    if (!ok.some((l) => l.code === next.src)) next.src = 'en'
    if (!ok.some((l) => l.code === next.tgt)) next.tgt = 'hi'
    setPref(next)
    savePref(PREF, next)
  }

  const legs = routeTranslation(pref.src, pref.tgt, pref.engine)
  const model = getSpeechModel(pref.engine === 'nllb' ? 'mt-global' : 'mt-lite')!
  const hfIds = useMemo(() => [...new Set((legs ?? []).map((l) => l.hfId))], [legs])
  const same = pref.src === pref.tgt
  const busy = speech.status === 'busy'
  const sizeMB = pref.engine === 'nllb' ? model.approxMB : model.approxMB * Math.max(1, hfIds.length)

  const go = async () => {
    setLocalError(null)
    setStopping(false)
    setOut('')
    try {
      const r = await speech.translate(text, pref.src, pref.tgt, pref.engine)
      setOut(r)
      setOutLang(pref.tgt)
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      if (m !== 'cancelled') setLocalError(tr(m))
    } finally {
      setStopping(false)
    }
  }

  useEffect(() => {
    if (!out) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    resultRef.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })
  }, [out])

  const copy = async () => {
    await navigator.clipboard?.writeText(out).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const raw = localError ?? (speech.error !== 'cancelled' ? speech.error : null)
  const err = raw && tr(raw)
  const src = getLanguage(pref.src)
  const tgt = getLanguage(outLang)
  const engineName = pref.engine === 'nllb' ? t('tr.global') : t('tr.lite')
  const engineSize = bytes(sizeMB * 1024 * 1024)
  const engineLead = t('tr.engine', { name: engineName, size: pref.engine === 'nllb' ? engineSize : t('speech.about', { size: engineSize }) })
  const changeBtn = (
    <button
      type="button"
      className="btn tiny"
      aria-expanded={engineOpen}
      disabled={busy}
      onClick={() => setEngineOpen((v) => !v)}
    >
      {engineOpen ? t('common.hide') : t('tr.change')}
    </button>
  )

  const enginePanel = engineOpen && (
          <div className="sp-field" role="group" aria-label={t('tr.engineAria')}>
            <div className="segmented">
              {(
                [
                  ['opus', t('tr.lite'), t('tr.liteNote', { size: bytes(80 * 1024 * 1024) })],
                  ['nllb', t('tr.global'), t('tr.globalNote', { size: bytes(895 * 1024 * 1024) })],
                ] as const
              ).map(([id, name, note]) => (
                <button
                  key={id}
                  type="button"
                  className={pref.engine === id ? 'active' : ''}
                  aria-pressed={pref.engine === id}
                  disabled={busy}
                  onClick={() => update({ engine: id })}
                >
                  <strong>{name}</strong>
                  <span className="muted">{note}</span>
                </button>
              ))}
            </div>
          </div>
        )

  return (
    <div className="grid">
      <section className="card" aria-labelledby="tr-h">
        <div className="card-head">
          <h2 id="tr-h">{t('tr.title')}</h2>
          <span className="badge">{t('common.onDevice')}</span>
        </div>

        <div className="sp-langs">
          <LanguagePicker label={t('tr.from')} value={pref.src} onChange={(src) => update({ src })} languages={langs} disabled={busy} />
          <button
            type="button"
            className="btn sp-swap"
            aria-label={t('tr.swap')}
            disabled={busy}
            onClick={() => update({ src: pref.tgt, tgt: pref.src })}
          >
            <span aria-hidden="true">⇄</span>
          </button>
          <LanguagePicker label={t('tr.to')} value={pref.tgt} onChange={(tgt) => update({ tgt })} languages={langs} disabled={busy} />
        </div>

        {legs === null && (
          <p className="notice warn" role="status">
            {pref.engine === 'opus' ? t('tr.noLite') : t('tr.noPair')}
          </p>
        )}
        {same && <p className="notice" role="status">{t('tr.same')}</p>}
        {legs && legs.length === 2 && <p className="muted small">{t('tr.routed')}</p>}

        {legs && !same ? (
          <ModelGate
            key={`${pref.engine}:${hfIds.join('|')}`}
            label={model.label}
            sizeMB={sizeMB}
            approx={pref.engine !== 'nllb'}
            lead={engineLead}
            action={changeBtn}
            pre={
              <>
                {enginePanel}
              <div className="sp-field">
                <label className="label" htmlFor="tr-in">{t('tr.text')}</label>
                <textarea
                  id="tr-in"
                  className="textarea sp-text"
                  rows={5}
                  value={text}
                  disabled={busy}
                  lang={pref.src}
                  dir={src?.rtl ? 'rtl' : 'ltr'}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t('tr.placeholder')}
                />
                <p className="muted small" aria-live="polite">{t('tr.chars', { count: text.length })}</p>
              </div>
              </>
            }
            license={model.license}
            hfIds={hfIds}
            progress={speech.progress}
            onDownload={() => speech.translate('Hello.', pref.src, pref.tgt, pref.engine).then(() => undefined)}
          >
            <div className="actions speak-actions">
              <button className="btn primary" type="button" disabled={busy || !text.trim()} onClick={() => void go()}>
                {busy ? t('tr.going') : t('tr.go')}
              </button>
              {busy && (
                <button
                  className="btn danger"
                  type="button"
                  disabled={stopping}
                  onClick={() => {
                    setStopping(true)
                    speech.cancel()
                  }}
                >
                  {stopping ? t('listen.stopping') : t('common.cancel')}
                </button>
              )}
            </div>
          </ModelGate>
        ) : (
          <>
            <div className="sp-gate-head">
              <span className="muted small sp-meta">{engineLead}</span>
              {changeBtn}
            </div>
            {enginePanel}
          </>
        )}

        {busy && (
          <div className="sp-busy" role="status">
            <div className="progress">
              <span style={{ width: speech.progress?.total ? `${Math.round((speech.progress.loaded / speech.progress.total) * 100)}%` : '0%' }} />
            </div>
            <span className="muted small">{speech.progress ? t('tr.loading') : t('tr.going')}</span>
          </div>
        )}
        {speech.notice && <p className="notice" role="status">{tr(speech.notice)}</p>}
        {err && <p className="notice err" role="alert">{err}</p>}

        <div className="sp-result" ref={resultRef}>
          <span className="label">{t('tr.result')}</span>
          {out ? (
            <>
              <p className="sp-out" data-testid="translation" lang={outLang} dir={tgt?.rtl ? 'rtl' : 'ltr'}>{out}</p>
              <div className="actions">
                <button className="btn tiny" type="button" onClick={() => void copy()}>
                  {copied ? t('common.copied') : t('common.copy')}
                </button>
                <button
                  className="btn tiny"
                  type="button"
                  onClick={() => {
                    setHandoff('speak', { text: out, lang: outLang })
                    goTo('speak')
                  }}
                >
                  {t('common.speakThis')}
                </button>
              </div>
            </>
          ) : (
            <p className="muted small">{t('tr.resultEmpty')}</p>
          )}
        </div>
      </section>
    </div>
  )
}
