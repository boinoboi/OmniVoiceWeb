import { useRef, useState } from 'react'
import { languagesFor } from '../../engine/languages'
import { getSpeechModel } from '../../engine/speech/models'
import { LanguagePicker } from '../speech/LanguagePicker'
import { ModelGate } from '../speech/ModelGate'
import { formatClock, MAX_RECORD_SECONDS } from '../speech/audioInput'
import { goTo, loadPref, savePref, setHandoff } from '../speech/handoff'
import { useMicRecorder } from '../speech/useMicRecorder'
import { useCapabilities } from '../useCapabilities'
import { useSpeech } from '../useSpeech'

type Task = 'transcribe' | 'translate'
const TIERS = [
  { id: 'asr-tiny', name: 'Tiny' },
  { id: 'asr-standard', name: 'Standard' },
  { id: 'asr-best', name: 'Best' },
] as const
const PREF = 'ov.listen'
const LANGS = languagesFor('whisper')

export function ListenTab() {
  const speech = useSpeech()
  const { gpu } = useCapabilities()
  const webgpu = !!gpu?.navigatorGpu
  const [pref, setPref] = useState(() => loadPref(PREF, { tier: 'asr-tiny', lang: '', task: 'transcribe' as Task }))
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [stopping, setStopping] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const update = (patch: Partial<typeof pref>) => {
    const next = { ...pref, ...patch }
    setPref(next)
    savePref(PREF, next)
  }
  const tier = pref.tier === 'asr-best' && !webgpu ? 'asr-tiny' : pref.tier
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
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      if (m !== 'cancelled') setLocalError(m)
    } finally {
      setStopping(false)
    }
  }

  const mic = useMicRecorder((a) => void run(a))
  const recording = mic.state === 'recording'
  const err = mic.error ?? localError ?? (speech.error !== 'cancelled' ? speech.error : null)
  const idle = mic.state === 'idle' && !busy

  const copy = async () => {
    await navigator.clipboard?.writeText(text).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const send = (to: 'translate' | 'speak') => {
    setHandoff(to, { text, lang: pref.task === 'translate' ? 'en' : pref.lang || undefined })
    goTo(to)
  }

  return (
    <div className="grid">
      <section className="card" aria-labelledby="listen-h">
        <div className="card-head">
          <h2 id="listen-h">Speech to text</h2>
          <span className="badge">{speech.device ?? (webgpu ? 'webgpu' : 'wasm')}</span>
        </div>

        <div className="sp-field" role="group" aria-label="Model size">
          <span className="label">Model</span>
          <div className="segmented three">
            {TIERS.map((t) => {
              const m = getSpeechModel(t.id)!
              const off = m.webgpuOnly && !webgpu
              return (
                <button
                  key={t.id}
                  type="button"
                  className={tier === t.id ? 'active' : ''}
                  aria-pressed={tier === t.id}
                  disabled={off || !idle}
                  onClick={() => update({ tier: t.id })}
                >
                  <strong>{t.name}</strong>
                  <span className="muted">{m.approxMB} MB</span>
                </button>
              )
            })}
          </div>
          {!webgpu && <p className="muted small">Best needs WebGPU, which this browser does not have.</p>}
        </div>

        <div className="sp-two">
          <LanguagePicker
            label="Spoken language"
            value={pref.lang}
            onChange={(lang) => update({ lang })}
            languages={LANGS}
            autoLabel="Auto-detect"
            disabled={!idle}
          />
          <div className="sp-field">
            <span className="label" id="task-l">Output</span>
            <div className="segmented" role="group" aria-labelledby="task-l">
              {(
                [
                  ['transcribe', 'Transcribe'],
                  ['translate', 'To English'],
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
            <button
              type="button"
              className={`btn primary sp-rec-btn${recording ? ' on' : ''}`}
              disabled={busy || mic.state === 'starting' || mic.state === 'reading'}
              onClick={() => void (recording ? mic.stop() : mic.start())}
            >
              {recording
                ? `Stop · ${formatClock(mic.seconds)}`
                : mic.state === 'starting'
                  ? 'Starting microphone…'
                  : 'Record'}
            </button>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${Math.round(mic.level * 100)}%`, transition: 'none' }} />
            </div>
            <p className="muted small" role="status">
              {recording
                ? `Recording, up to ${MAX_RECORD_SECONDS} seconds. Tap Stop when done.`
                : 'Tap Record, speak, tap Stop. Audio stays on this device.'}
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
              Upload audio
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
                {mic.state === 'reading' ? 'Reading audio…' : stopping ? 'Stopping…' : 'Transcribing…'}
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
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}
        {speech.notice && <p className="notice" role="status">{speech.notice}</p>}
        {err && <p className="notice err" role="alert">{err}</p>}

        <div className="sp-result">
          <span className="label">Transcript</span>
          {text ? (
            <>
              <p className="sp-out" lang={pref.task === 'translate' ? 'en' : pref.lang || undefined} dir="auto">{text}</p>
              <div className="actions">
                <button className="btn tiny" type="button" onClick={() => void copy()}>
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button className="btn tiny" type="button" onClick={() => send('translate')}>
                  Translate this
                </button>
                <button className="btn tiny" type="button" onClick={() => send('speak')}>
                  Speak this
                </button>
              </div>
            </>
          ) : (
            <p className="muted small">Your transcript appears here.</p>
          )}
        </div>
      </section>
    </div>
  )
}
