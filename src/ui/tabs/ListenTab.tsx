import { useRef, useState } from 'react'
import { getLanguage, languagesFor } from '../../engine/languages'
import { getSpeechModel } from '../../engine/speech/models'
import { LanguagePicker } from '../speech/LanguagePicker'
import { ModelGate } from '../speech/ModelGate'
import { pickAsrTier, recommendedAsrTier, type AsrTier } from '../onboarding/pack'
import { useOnline } from '../shell/useHashRoute'
import { useCachedAsrTier } from '../speech/useCachedAsrTier'
import { formatClock, MAX_RECORD_SECONDS } from '../speech/audioInput'
import { goTo, loadPref, savePref, setHandoff } from '../speech/handoff'
import { useMicRecorder } from '../speech/useMicRecorder'
import { useCapabilities } from '../useCapabilities'
import { useBytes, useT } from '../i18n/useI18n'
import { useEngineText } from '../engineText'
import { useSpeech } from '../useSpeech'

type Task = 'transcribe' | 'translate'
const TIERS = [
  { id: 'asr-tiny', name: 'listen.tiny' },
  { id: 'asr-standard', name: 'listen.standard' },
  { id: 'asr-best', name: 'listen.best' },
] as const
const PREF = 'ov.listen'
const LANGS = languagesFor('whisper')
const dm = (navigator as Navigator & { deviceMemory?: number }).deviceMemory

export function ListenTab() {
  const t = useT()
  const tr = useEngineText()
  const bytes = useBytes()
  const speech = useSpeech()
  const { gpu } = useCapabilities()
  const webgpu = !!gpu?.available
  const [pref, setPref] = useState(() => loadPref(PREF, { tier: '' as AsrTier | '', lang: '', task: 'transcribe' as Task }))
  const [text, setText] = useState('')
  const [heard, setHeard] = useState<string>()
  const [copied, setCopied] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [stopping, setStopping] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const update = (patch: Partial<typeof pref>) => {
    const next = { ...pref, ...patch }
    setPref(next)
    savePref(PREF, next)
  }
  const caps = { webgpu, shaderF16: gpu?.shaderF16, memoryGB: dm }
  const langs = [pref.lang || 'auto']
  const cachedTier = useCachedAsrTier(webgpu)
  const online = useOnline()
  const picked = pickAsrTier(pref.tier, caps, langs, cachedTier, online)
  const tier = picked === 'asr-best' && !webgpu ? recommendedAsrTier(caps, langs) : picked
  const weak = pref.lang && pref.lang !== 'en' ? getLanguage(pref.lang)?.name ?? pref.lang : ''
  const model = getSpeechModel(tier)!
  const busy = speech.status === 'busy'

  const run = async (audio: Float32Array) => {
    setText('')
    setLocalError(null)
    setStopping(false)
    try {
      const r = await speech.transcribe(tier, audio, {
        language: pref.lang || undefined,
        task: pref.task,
      })
      setText(r.text)
      setHeard(languagesFor('whisper').find((l) => l.whisper === r.language)?.code)
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      if (m !== 'cancelled') setLocalError(tr(m))
    } finally {
      setStopping(false)
    }
  }

  const mic = useMicRecorder((a) => void run(a))
  const recording = mic.state === 'recording'
  const raw = mic.error ?? localError ?? (speech.error !== 'cancelled' ? speech.error : null)
  const err = raw && tr(raw)
  const idle = mic.state === 'idle' && !busy

  const copy = async () => {
    await navigator.clipboard?.writeText(text).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const send = (to: 'translate' | 'speak') => {
    setHandoff(to, { text, lang: pref.task === 'translate' ? 'en' : pref.lang || heard })
    goTo(to)
  }

  return (
    <div className="grid">
      <section className="card" aria-labelledby="listen-h">
        <div className="card-head">
          <h2 id="listen-h">{t('listen.title')}</h2>
          <span className="badge">{t('common.onDevice')}</span>
        </div>

        <div className="sp-row2">
          <div className="sp-field">
            <label className="label" htmlFor="listen-tier">{t('listen.model')}</label>
            <select
              id="listen-tier"
              className="select"
              value={tier}
              disabled={!idle}
              onChange={(e) => update({ tier: e.target.value as AsrTier })}
            >
              {TIERS.map((x) => {
                const m = getSpeechModel(x.id)!
                return (
                  <option key={x.id} value={x.id} disabled={m.webgpuOnly && !webgpu}>
                    {t(x.name)} · {bytes(m.approxMB * 1024 * 1024)}
                  </option>
                )
              })}
            </select>
            {tier === 'asr-tiny' && weak && (
              <p className="muted small" role="status">{t('listen.tinyWeak', { language: weak })}</p>
            )}
          </div>
          <LanguagePicker
            label={t('listen.lang')}
            value={pref.lang}
            onChange={(lang) => update({ lang })}
            languages={LANGS}
            autoLabel={t('listen.auto')}
            disabled={!idle}
          />
        </div>
        {!webgpu && <p className="muted small">{t('listen.needGpu')}</p>}

        <div className="sp-field">
          <span className="label" id="task-l">{t('listen.output')}</span>
          <div className="segmented" role="group" aria-labelledby="task-l">
            {(
              [
                ['transcribe', t('listen.transcribe')],
                ['translate', t('listen.toEnglish')],
              ] as const
            ).map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={pref.task === id ? 'active' : ''}
                aria-pressed={pref.task === id}
                disabled={!idle}
                onClick={() => update({ task: id })}
              >
                <strong>{name}</strong>
              </button>
            ))}
          </div>
        </div>

        <ModelGate
          key={tier}
          label={model.label}
          sizeMB={model.approxMB}
          license={model.license}
          hfIds={[model.hfId]}
          progress={speech.progress}
          onDownload={() => speech.load(tier)}
        >
          <div className="sp-rec">
            <div className="actions speak-actions sp-rec-bar">
              <button
                type="button"
                className={`btn primary sp-rec-btn${recording ? ' on' : ''}`}
                disabled={busy || mic.state === 'starting' || mic.state === 'reading'}
                onClick={() => void (recording ? mic.stop() : mic.start())}
              >
                {recording
                  ? t('listen.stop', { time: formatClock(mic.seconds) })
                  : mic.state === 'starting'
                    ? t('listen.starting')
                    : t('listen.record')}
              </button>
              <div className="progress" aria-hidden="true">
                <span style={{ width: `${Math.round(mic.level * 100)}%`, transition: 'none' }} />
              </div>
            </div>
            <p className="muted small" role="status">
              {recording ? t('listen.recording', { seconds: MAX_RECORD_SECONDS }) : t('listen.hint')}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void mic.loadFile(f)
              }}
            />
            <button
              type="button"
              className="btn"
              disabled={!idle || recording || mic.state !== 'idle'}
              onClick={() => fileRef.current?.click()}
            >
              {t('listen.upload')}
            </button>
          </div>
        </ModelGate>

        {(busy || mic.state === 'reading') && (
          <div className="sp-busy" role="status">
            <div className="progress">
              <span style={{ width: speech.progress?.total ? `${Math.round((speech.progress.loaded / speech.progress.total) * 100)}%` : '0%' }} />
            </div>
            <div className="actions">
              <span className="muted small">
                {mic.state === 'reading' ? t('listen.reading') : stopping ? t('listen.stopping') : t('listen.working')}
              </span>
              {busy && (
                <button
                  className="btn tiny danger"
                  type="button"
                  disabled={stopping}
                  onClick={() => {
                    setStopping(true)
                    speech.cancel()
                  }}
                >
                  {t('common.cancel')}
                </button>
              )}
            </div>
          </div>
        )}
        {speech.notice && <p className="notice" role="status">{tr(speech.notice)}</p>}
        {err && <p className="notice err" role="alert">{err}</p>}

        <div className="sp-result">
          <span className="label">{t('listen.transcript')}</span>
          {text ? (
            <>
              <p className="sp-out" lang={pref.task === 'translate' ? 'en' : pref.lang || undefined} dir="auto">{text}</p>
              <div className="actions">
                <button className="btn tiny" type="button" onClick={() => void copy()}>
                  {copied ? t('common.copied') : t('common.copy')}
                </button>
                <button className="btn tiny" type="button" onClick={() => send('translate')}>
                  {t('common.translateThis')}
                </button>
                <button className="btn tiny" type="button" onClick={() => send('speak')}>
                  {t('common.speakThis')}
                </button>
              </div>
            </>
          ) : (
            <p className="muted small">{t('listen.empty')}</p>
          )}
        </div>
      </section>
    </div>
  )
}
