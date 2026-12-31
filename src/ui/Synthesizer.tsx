import { useEffect, useMemo, useRef, useState } from 'react'
import { encodeWav } from '../engine/audio'
import type { Precision } from '../engine/manifest'
import { sanitizeForTts } from '../engine/sanitize'
import { chunkText } from '../engine/streaming'
import type { transliterate as transliterateFn } from '../engine/transliterate'
import { SUPPORTED_SCRIPTS } from '../engine/translitLanguages'
import { loadVoices, type PrecomputedVoice } from '../engine/voices'
import { useSynthesizer } from './useSynthesizer'
import { useT } from './i18n/useI18n'
import { Rich } from './i18n/Rich'
import { useEngineText } from './engineText'
import type { Device } from '../engine/ort'
import { getSteps, loadSpeed, saveSpeed, type Speed } from './speed'

const TARGET_RATE = 24000
const MAX_REFERENCE_SECONDS = 30

const EXAMPLES = [
  'आज मौसम बहुत अच्छा है, let us go for a walk.',
  'Hello, kaise ho tum? Let us test the system.',
  'मला भूक लागली आहे, so let us eat something.',
]

async function decodeToMono(file: File): Promise<{ samples: Float32Array; seconds: number }> {
  const data = await file.arrayBuffer()
  const context = new AudioContext()
  try {
    const decoded = await context.decodeAudioData(data)
    const seconds = Math.min(decoded.duration, MAX_REFERENCE_SECONDS)
    const length = Math.max(1, Math.ceil(seconds * TARGET_RATE))
    const offline = new OfflineAudioContext(1, length, TARGET_RATE)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    const rendered = await offline.startRendering()
    return { samples: rendered.getChannelData(0), seconds }
  } finally {
    await context.close()
  }
}

export function Synthesizer({ device, initialText }: { device: Device; initialText?: string }) {
  const t = useT()
  const tr = useEngineText()
  const [text, setText] = useState(initialText ?? EXAMPLES[1])
  const [seenInitial, setSeenInitial] = useState(initialText)
  if (initialText !== seenInitial) {
    setSeenInitial(initialText)
    if (initialText !== undefined) setText(initialText)
  }
  const [speed, setSpeed] = useState<Speed>(loadSpeed)
  const chooseSpeed = (next: Speed) => {
    setSpeed(next)
    saveSpeed(next)
  }
  const [precision, setPrecision] = useState<Precision>('int4')
  const [safeDecoder, setSafeDecoder] = useState(false)
  const { view, generate, cancel, encodeReference, setReference, reference, clearReference, selfTest } =
    useSynthesizer(device, precision, safeDecoder)

  const playTone = (): void => {
    const rate = 24000
    const samples = new Float32Array(rate)
    for (let i = 0; i < samples.length; i++) samples[i] = 0.3 * Math.sin((2 * Math.PI * 440 * i) / rate)
    const url = URL.createObjectURL(new Blob([encodeWav(samples, rate)], { type: 'audio/wav' }))
    void new Audio(url).play()
  }
  const [refText, setRefText] = useState('')
  const [refStatus, setRefStatus] = useState<string | null>(null)
  const [consented, setConsented] = useState(false)
  const [translit, setTranslit] = useState(true)
  const [cleanup, setCleanup] = useState(true)
  const [script, setScript] = useState('devanagari')
  const [voices, setVoices] = useState<PrecomputedVoice[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [transliterate, setTransliterate] = useState<typeof transliterateFn | null>(null)
  const prepared = useMemo(() => {
    const sanitized = cleanup ? sanitizeForTts(text) : text
    return translit && transliterate ? transliterate(sanitized, { keepEnglish: true, script }) : sanitized
  }, [text, cleanup, translit, script, transliterate])
  const parts = useMemo(() => chunkText(prepared, { maxChars: 200 }).length, [prepared])
  const busy = view.phase === 'loading' || view.phase === 'generating'
  const preparing = translit && !transliterate
  const fileRef = useRef<HTMLInputElement>(null)
  const speakRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const wasBusy = useRef(false)

  // Speak is disabled while busy, which drops focus to <body>: hold it on Cancel, then return it to Speak.
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body
    if (busy) cancelRef.current?.focus()
    else if (wasBusy.current && lost) speakRef.current?.focus()
    wasBusy.current = busy
  }, [busy])

  useEffect(() => {
    if (!busy) return
    const start = performance.now()
    const id = setInterval(() => setElapsed((performance.now() - start) / 1000), 200)
    return () => clearInterval(id)
  }, [busy])

  useEffect(() => {
    void loadVoices(`${import.meta.env.BASE_URL}voices.json`).then(setVoices)
    void import('../engine/transliterate').then((m) => setTransliterate(() => m.transliterate))
  }, [])

  const onPickFile = async (file: File): Promise<void> => {
    setRefStatus(t('synth.decoding', { name: file.name }))
    try {
      const { samples, seconds } = await decodeToMono(file)
      setRefStatus(t('synth.encoding', { seconds: seconds.toFixed(1) }))
      await encodeReference(samples, file.name, refText)
      setRefStatus(null)
    } catch (error) {
      setRefStatus(
        t('synth.decodeFail', { name: file.name, type: file.type || t('synth.unknownType') }),
      )
      void error
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>{t('synth.heading')}</h2>
        {view.phase === 'ready' && <span className="badge ok" role="status">{t('synth.done')}</span>}
      </div>

      <textarea
        className="textarea"
        aria-label={t('synth.heading')}
        rows={4}
        value={text}
        dir={text ? 'auto' : undefined}
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('synth.placeholder')}
      />

      <div className="try">
        <span className="label">{t('synth.try')}</span>
        <div className="chips">
          {EXAMPLES.map((example, i) => (
            <button
              key={i}
              type="button"
              className="chip"
              dir="auto"
              disabled={busy}
              onClick={() => setText(example)}
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      <div className="lang-row">
        <label className="consent">
          <input type="checkbox" checked={translit} onChange={(e) => setTranslit(e.target.checked)} />
          <span>{t('synth.translit')}</span>
        </label>
        <select
          className="select"
          value={script}
          disabled={!translit}
          onChange={(e) => setScript(e.target.value)}
          aria-label={t('synth.script')}
        >
          {SUPPORTED_SCRIPTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      {parts > 3 && (
        <p className="muted small">
          {t('synth.long', { count: parts })}
        </p>
      )}
      {view.metrics && view.metrics.rms < 0.005 && (
        <p className="notice warn">
          {t('synth.silence')}
        </p>
      )}
      {prepared !== text && (
        <div className="preview">
          <span className="preview-label">{t('synth.preview')}</span>
          <p dir="auto">{prepared}</p>
        </div>
      )}

      {device === 'wasm' && (
        <p className="notice caution">{t('synth.cpu')}</p>
      )}

      <div className="progress" role="progressbar" aria-label={t('a11y.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(view.ratio * 100)}>
        <span style={{ width: `${Math.round(view.ratio * 100)}%` }} />
      </div>

      <span className="muted small">{t('synth.speed')}</span>
      <div className="segmented" role="group" aria-label={t('synth.speed')}>
        {(['fast', 'best'] as const).map((id) => (
          <button
            key={id}
            type="button"
            className={speed === id ? 'active' : ''}
            aria-pressed={speed === id}
            onClick={() => chooseSpeed(id)}
          >
            <strong>{t(id === 'fast' ? 'synth.fast' : 'synth.best')}</strong>
          </button>
        ))}
      </div>

      <div className="actions speak-actions">
        <button
          ref={speakRef}
          className="btn primary"
          disabled={busy || preparing || !/[\p{L}\p{N}]/u.test(prepared)}
          onClick={() => void generate(prepared, getSteps(device, speed))}
        >
          {busy ? t('synth.working') : t('synth.speak')}
        </button>
        {preparing && <span className="muted small" role="status">{t('synth.preparing')}</span>}
        {busy && (
          <button ref={cancelRef} className="btn danger" type="button" onClick={cancel}>
            {t('common.cancel')}
          </button>
        )}
        {busy && (
          <span className="muted small">
            <span role="status">
              {tr(view.stage)}
              {view.detail ? ` · ${tr(view.detail)}` : ''}
            </span>
            <span aria-hidden="true"> · {elapsed.toFixed(1)}s</span>
          </span>
        )}
      </div>

      {view.audioUrl && (
        <div className="result">
          <audio className="player" controls src={view.audioUrl} />
          <a className="btn" href={view.audioUrl} download="omnivoice.wav">
            {t('synth.download')}
          </a>
        </div>
      )}

      <details className="advanced">
        <summary>{t('synth.advanced')}</summary>
        <label className="consent">
          <input type="checkbox" checked={cleanup} onChange={(e) => setCleanup(e.target.checked)} />
          <span>{t('synth.sanitize')}</span>
        </label>
        <select
          className="select"
          value={precision}
          disabled={busy}
          onChange={(e) => setPrecision(e.target.value as Precision)}
          aria-label={t('synth.precision')}
        >
          <option value="int4">{t('synth.int4')}</option>
          <option value="fp16">{t('synth.fp16')}</option>
          <option value="fp32">{t('synth.fp32')}</option>
        </select>
        <label className="consent">
          <input
            type="checkbox"
            checked={safeDecoder}
            onChange={(e) => setSafeDecoder(e.target.checked)}
          />
          <span>{t('synth.safeDecoder')}</span>
        </label>
        <div className="actions">
          <button className="btn" type="button" onClick={playTone}>
            {t('synth.testSound')}
          </button>
          <button className="btn" type="button" disabled={busy} onClick={() => void selfTest()}>
            {t('synth.testDecoder')}
          </button>
        </div>
        <p className="muted small">
          {t('synth.runningOn', { device: device === 'webgpu' ? t('synth.devGpu') : t('synth.devCpu') })}
        </p>
        {device === 'wasm' && (
          <p className="muted small">
            <Rich text={t('synth.wasmHelpRich')} />
          </p>
        )}
      </details>

      <details className="cloner">
        <summary>{t('synth.clone')}</summary>
        <p className="muted small">
          <Rich text={t('synth.cloneInfoRich')} />
        </p>
        {voices.length > 0 && (
          <div className="chips">
            {voices.map((voice) => (
              <button
                key={voice.id}
                type="button"
                className="chip"
                disabled={busy}
                onClick={() =>
                  setReference({
                    data: voice.codes,
                    frames: voice.frames,
                    rms: voice.rms,
                    text: voice.text,
                    name: voice.name,
                  })
                }
              >
                {t('synth.use', { name: voice.name })}
              </button>
            ))}
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.opus,.m4a,.aac,.flac,.webm"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void onPickFile(file)
            e.target.value = ''
          }}
        />
        <input
          className="textarea"
          aria-label={t('synth.refText')}
          placeholder={t('synth.refText')}
          value={refText}
          disabled={busy}
          onChange={(e) => setRefText(e.target.value)}
        />
        <label className="consent">
          <input
            type="checkbox"
            checked={consented}
            onChange={(e) => setConsented(e.target.checked)}
          />
          <span>{t('synth.consent')}</span>
        </label>
        <div className="actions">
          <button
            className="btn"
            type="button"
            disabled={busy || !consented}
            onClick={() => fileRef.current?.click()}
          >
            {t('synth.chooseClip')}
          </button>
          {reference && (
            <button className="btn" type="button" onClick={clearReference}>
              {t('synth.clearVoice')}
            </button>
          )}
        </div>
        {reference && (
          <p className="muted small">
            {t('synth.active', { name: reference.name ?? t('synth.refDefault') })} ·{' '}
            {t('synth.frames', { count: reference.frames })}
          </p>
        )}
        {refStatus && <p className="muted small">{refStatus}</p>}
      </details>

      {view.phase === 'ready' && (
        <p className="muted small">
          {t('synth.generated', {
            frames: t('synth.frames', { count: view.frames }),
            time: (view.milliseconds / 1000).toFixed(2),
            device: device === 'webgpu' ? t('synth.devGpu') : t('synth.devCpu'),
          })}
          {view.ttfa !== null && ` TTFA ${view.ttfa.toFixed(2)}s.`}
          {view.rtf !== null &&
            ` RTF ${view.rtf.toFixed(2)}× (${view.rtf < 1 ? t('synth.faster') : t('synth.slower')}).`}
          {view.metrics &&
            ` RMS ${view.metrics.rms.toFixed(3)} · peak ${view.metrics.peak.toFixed(3)} · speech band ${(view.metrics.speechBand * 100).toFixed(0)}%.`}{' '}
          {t('synth.never')}
        </p>
      )}
      {view.notice && <p className="notice caution" role="status">{tr(view.notice)}</p>}
      {view.error && <p className="notice err" role="alert">{tr(view.error)}</p>}
    </section>
  )
}
