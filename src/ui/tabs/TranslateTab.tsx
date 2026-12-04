import { useEffect, useMemo, useState } from 'react'
import { getLanguage, languagesFor } from '../../engine/languages'
import { getSpeechModel, routeTranslation, type MtEngine } from '../../engine/speech/models'
import { LanguagePicker } from '../speech/LanguagePicker'
import { ModelGate } from '../speech/ModelGate'
import { clearHandoff, goTo, loadPref, peekHandoff, savePref, setHandoff } from '../speech/handoff'
import { useSpeech } from '../useSpeech'

const PREF = 'ov.translate'
const listFor = (e: MtEngine) => languagesFor(e === 'nllb' ? 'nllb' : 'opus')

export function TranslateTab() {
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
  const sizeNote = pref.engine === 'nllb' ? undefined : `about ${sizeMB} MB`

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
      if (m !== 'cancelled') setLocalError(m)
    } finally {
      setStopping(false)
    }
  }

  const copy = async () => {
    await navigator.clipboard?.writeText(out).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const err = localError ?? (speech.error !== 'cancelled' ? speech.error : null)
  const src = getLanguage(pref.src)
  const tgt = getLanguage(outLang)

  return (
    <div className="grid">
      <section className="card" aria-labelledby="tr-h">
        <div className="card-head">
          <h2 id="tr-h">Text translation</h2>
          <span className="badge">{speech.device ?? 'on device'}</span>
        </div>

        <div className="sp-field" role="group" aria-label="Translation engine">
          <span className="label">Engine</span>
          <div className="segmented">
            {(
              [
                ['opus', 'Lite', 'Opus-MT, about 80 MB per pair'],
                ['nllb', 'Global', 'NLLB-200, about 895 MB, 200 languages'],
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

        <div className="sp-langs">
          <LanguagePicker label="From" value={pref.src} onChange={(src) => update({ src })} languages={langs} disabled={busy} />
          <button
            type="button"
            className="btn sp-swap"
            aria-label="Swap languages"
            disabled={busy}
            onClick={() => update({ src: pref.tgt, tgt: pref.src })}
          >
            Swap
          </button>
          <LanguagePicker label="To" value={pref.tgt} onChange={(tgt) => update({ tgt })} languages={langs} disabled={busy} />
        </div>

        {legs === null && (
          <p className="notice warn" role="status">
            {pref.engine === 'opus' ? 'Pair not available in Lite. Use Global.' : 'This pair is not available.'}
          </p>
        )}
        {same && <p className="notice" role="status">Pick two different languages.</p>}
        {legs && legs.length === 2 && (
          <p className="muted small">Routed via English: two models, so it takes longer and loses some nuance.</p>
        )}

        {legs && !same ? (
          <ModelGate
            key={`${pref.engine}:${hfIds.join('|')}`}
            label={model.label}
            sizeMB={sizeMB}
            sizeNote={sizeNote}
            license={model.license}
            hfIds={hfIds}
            progress={speech.progress}
            onDownload={() => speech.translate('Hello.', pref.src, pref.tgt, pref.engine).then(() => undefined)}
          >
            <div className="sp-field">
              <label className="label" htmlFor="tr-in">Text</label>
              <textarea
                id="tr-in"
                className="textarea sp-text"
                rows={5}
                value={text}
                disabled={busy}
                lang={pref.src}
                dir={src?.rtl ? 'rtl' : 'ltr'}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type or paste text to translate…"
              />
              <p className="muted small" aria-live="polite">{text.length.toLocaleString()} characters</p>
            </div>
            <div className="actions">
              <button className="btn primary" type="button" disabled={busy || !text.trim()} onClick={() => void go()}>
                {busy ? 'Translating…' : 'Translate'}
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
                  {stopping ? 'Stopping…' : 'Cancel'}
                </button>
              )}
            </div>
          </ModelGate>
        ) : null}

        {busy && (
          <div className="sp-busy" role="status">
            <div className="progress">
              <span style={{ width: speech.progress?.total ? `${Math.round((speech.progress.loaded / speech.progress.total) * 100)}%` : '0%' }} />
            </div>
            <span className="muted small">{speech.progress ? 'Loading model…' : 'Translating…'}</span>
          </div>
        )}
        {speech.notice && <p className="notice" role="status">{speech.notice}</p>}
        {err && <p className="notice err" role="alert">{err}</p>}

        <div className="sp-result">
          <span className="label">Translation</span>
          {out ? (
            <>
              <p className="sp-out" data-testid="translation" lang={outLang} dir={tgt?.rtl ? 'rtl' : 'ltr'}>{out}</p>
              <div className="actions">
                <button className="btn tiny" type="button" onClick={() => void copy()}>
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  className="btn tiny"
                  type="button"
                  onClick={() => {
                    setHandoff('speak', { text: out, lang: outLang })
                    goTo('speak')
                  }}
                >
                  Speak this
                </button>
              </div>
            </>
          ) : (
            <p className="muted small">The translation appears here.</p>
          )}
        </div>
      </section>
    </div>
  )
}
