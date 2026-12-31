import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { inspectCache } from '../../engine/cache'
import { getLanguage, languagesFor } from '../../engine/languages'
import { getSpeechModel } from '../../engine/speech/models'
import { isModelCached } from '../../engine/speech/storage'
import { addTurn, clearAll, deleteConversation, getTurns, listConversations } from '../converse/history'
import {
  classifyError,
  formatExport,
  hfIdsFor,
  idleRun,
  isLowEnd,
  other,
  pairSupported,
  pickEngine,
  runReducer,
  stageMs,
  type ConvSummary,
  type ErrorKind,
  type Side,
  type Stage,
  type Turn,
  type VoiceMode,
} from '../converse/logic'
import { useVoiceOut, type VoiceUsed } from '../converse/useVoiceOut'
import { useT } from '../i18n/useI18n'
import { formatClock } from '../speech/audioInput'
import { pickAsrTier, recommendedAsrTier, type AsrTier } from '../onboarding/pack'
import { useOnline } from '../shell/useHashRoute'
import { useCachedAsrTier } from '../speech/useCachedAsrTier'
import { LanguagePicker } from '../speech/LanguagePicker'
import { ModelGate } from '../speech/ModelGate'
import { loadPref, savePref } from '../speech/handoff'
import { useMicRecorder } from '../speech/useMicRecorder'
import { useCapabilities } from '../useCapabilities'
import { useSpeech } from '../useSpeech'

const PREF = 'ov.converse'
const LANGS = languagesFor('whisper')
const STAGES: Stage[] = ['listening', 'understanding', 'translating', 'speaking']
const clock = () => performance.now()
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

type Mode = 'f2f' | 'list'
interface Pref {
  a: string
  b: string
  tier: AsrTier | ''
  global: boolean
  voice: VoiceMode
  mode: Mode
}

const dm = (navigator as Navigator & { deviceMemory?: number }).deviceMemory

export function ConverseTab() {
  const t = useT()
  const speech = useSpeech()
  const voice = useVoiceOut()
  const { gpu } = useCapabilities()
  const webgpu = !!gpu?.available
  const lowEnd = isLowEnd(dm, webgpu)
  const lowMem = dm !== undefined && dm <= 4

  const [pref, setPref] = useState<Pref>(() =>
    loadPref<Pref>(PREF, {
      a: 'en',
      b: 'hi',
      tier: '',
      global: false,
      voice: 'system',
      mode: matchMedia('(min-width: 768px)').matches ? 'list' : 'f2f',
    }),
  )
  const update = (patch: Partial<Pref>) => {
    const next = { ...pref, ...patch }
    setPref(next)
    savePref(PREF, next)
  }

  const [run, dispatch] = useReducer(runReducer, idleRun)
  const [now, setNow] = useState(0)
  const [conv, setConv] = useState(newId)
  const [turns, setTurns] = useState<Turn[]>([])
  const [past, setPast] = useState<ConvSummary[]>([])
  const [used, setUsed] = useState<VoiceUsed | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const [asrOk, setAsrOk] = useState<boolean | null>(null)
  const [mtOk, setMtOk] = useState<boolean | null>(null)
  const [omniOk, setOmniOk] = useState(false)
  const [activeSide, setActiveSide] = useState<Side>('a')
  const recheck = () => setTick((n) => n + 1)
  const [sheet, setSheet] = useState(false)
  const [narrow, setNarrow] = useState(() => !matchMedia('(min-width: 768px)').matches)
  const [edge, setEdge] = useState({ top: 88, bottom: 56 })
  useEffect(() => {
    const measure = () => {
      setNarrow(!matchMedia('(min-width: 768px)').matches)
      const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 56
      const bar = document.querySelector('.tablist')?.getBoundingClientRect().height ?? 56
      setEdge({ top: Math.round(top), bottom: Math.round(bar) })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const sheetRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sheetRef.current
    if (!sheet || !el) return
    const opener = document.activeElement as HTMLElement | null
    const others: Element[] = []
    for (let n: Element = el; n.parentElement; n = n.parentElement)
      others.push(...[...n.parentElement.children].filter((e) => e !== n))
    others.forEach((e) => e.setAttribute('inert', ''))
    el.focus()
    return () => {
      others.forEach((e) => e.removeAttribute('inert'))
      opener?.focus()
    }
  }, [sheet])

  const engine = pickEngine(pref.a, pref.b, pref.global)
  const supported = pref.a !== pref.b && pairSupported(pref.a, pref.b, engine)
  const caps = { webgpu, shaderF16: gpu?.shaderF16, memoryGB: dm }
  const cachedTier = useCachedAsrTier(webgpu)
  const online = useOnline()
  const picked = pickAsrTier(pref.tier, caps, [pref.a, pref.b], cachedTier, online)
  const tier = picked === 'asr-best' && !webgpu ? recommendedAsrTier(caps, [pref.a, pref.b]) : picked
  const recommended = recommendedAsrTier(caps, [pref.a, pref.b])
  const weak = [pref.a, pref.b].filter((l) => l !== 'en').map((l) => getLanguage(l)?.name ?? l).join(', ')
  const asr = getSpeechModel(tier)!
  const mt = getSpeechModel(engine === 'nllb' ? 'mt-global' : 'mt-lite')!
  const mtIds = useMemo(() => hfIdsFor(pref.a, pref.b, engine), [pref.a, pref.b, engine])
  const mtMB = engine === 'nllb' ? mt.approxMB : mt.approxMB * Math.max(1, mtIds.length)
  const mtKey = mtIds.join('|')

  useEffect(() => {
    let live = true
    void isModelCached(asr.hfId).then((v) => live && setAsrOk(v), () => live && setAsrOk(false))
    void Promise.all(mtKey ? mtKey.split('|').map(isModelCached) : [Promise.resolve(false)]).then(
      (r) => live && setMtOk(r.every(Boolean)),
      () => live && setMtOk(false),
    )
    void inspectCache('lite', 'webgpu').then(
      (r) => live && setOmniOk(r.every((x) => x.cached)),
      () => live && setOmniOk(false),
    )
    return () => {
      live = false
    }
  }, [asr.hfId, mtKey, tick, speech.status])

  const naturalReady = webgpu && omniOk
  const effectiveMode: VoiceMode = pref.voice === 'natural' && naturalReady ? 'natural' : 'system'
  const missingMB = (asrOk === false ? asr.approxMB : 0) + (mtOk === false ? mtMB : 0)
  const ready = asrOk === true && mtOk === true && supported

  useEffect(() => {
    void listConversations().then(setPast)
  }, [turns.length, conv])

  const busy = run.stage !== 'idle' && run.stage !== 'listening'
  useEffect(() => {
    if (run.stage === 'idle') return
    const id = setInterval(() => setNow(performance.now()), 100)
    return () => clearInterval(id)
  }, [run.stage])

  const fail = useCallback((kind: ErrorKind, detail = '') => dispatch({ type: 'fail', kind, detail }), [])

  const speak = async (text: string, lang: string) => {
    if (lowMem && effectiveMode === 'natural') speech.dispose()
    const u = await voice.speak(text, lang, effectiveMode, naturalReady)
    setUsed(u)
    return u
  }

  const handleAudio = async (audio: Float32Array) => {
    const side = activeSide
    const src = pref[side]
    const tgt = pref[other(side)]
    const ms: Turn['ms'] = {}
    let t0 = performance.now()
    dispatch({ type: 'stage', stage: 'understanding', now: t0 })
    try {
      const r = await speech.transcribe(tier, audio, { language: src })
      const text = r.text.trim()
      ms.understanding = performance.now() - t0
      if (!text) return fail('empty')
      t0 = performance.now()
      dispatch({ type: 'stage', stage: 'translating', now: t0 })
      const translation = await speech.translate(text, src, tgt, engine)
      ms.translating = performance.now() - t0
      const turn: Turn = { id: newId(), conv, at: Date.now(), side, src, tgt, text, translation, voice: 'none', ms }
      setTurns((p) => [...p, turn])
      dispatch({ type: 'stage', stage: 'speaking', now: performance.now() })
      const u = await speak(translation, tgt)
      const done = { ...turn, voice: u }
      setTurns((p) => p.map((x) => (x.id === turn.id ? done : x)))
      void addTurn(done)
      dispatch({ type: 'stage', stage: 'idle', now: performance.now() })
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      if (m === 'cancelled') dispatch({ type: 'reset' })
      else fail(classifyError(m, navigator.onLine), m)
    }
  }

  const mic = useMicRecorder((a) => void handleAudio(a))
  const recording = mic.state === 'recording'
  useEffect(() => {
    if (!mic.error) return
    const m = mic.error.toLowerCase()
    fail(m.includes('too short') ? 'empty' : 'mic', mic.error)
  }, [mic.error, fail])

  const tap = (side: Side) => {
    if (recording) return void mic.stop()
    setActiveSide(side)
    setNow(clock())
    dispatch({ type: 'start', side, now: clock() })
    void mic.start()
  }
  const stopAll = () => {
    speech.cancel()
    voice.stop()
    dispatch({ type: 'reset' })
  }

  const replay = (turn: Turn) => void speak(turn.translation, turn.tgt)
  const copy = async (id: string, text: string) => {
    await navigator.clipboard?.writeText(text).catch(() => undefined)
    setCopied(id)
    setTimeout(() => setCopied(null), 1500)
  }
  const exportTxt = (list: readonly Turn[]) => {
    const url = URL.createObjectURL(new Blob([formatExport(list)], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `conversation-${new Date(list[0]?.at ?? Date.now()).toISOString().slice(0, 10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }
  const fresh = () => {
    setConv(newId())
    setTurns([])
    dispatch({ type: 'reset' })
  }
  const openConv = async (id: string) => {
    setTurns(await getTurns(id))
    setConv(id)
  }

  const stageLabel: Record<Stage, string> = {
    idle: '',
    listening: t('converse.stage.listening'),
    understanding: t('converse.stage.understanding'),
    translating: t('converse.stage.translating'),
    speaking: t('converse.stage.speaking'),
  }
  const errText = (): string | null => {
    const k = run.error
    if (!k) return null
    if (k === 'mic') return t('converse.err.mic')
    if (k === 'empty') return t('converse.err.empty')
    if (k === 'pair') return t('converse.err.pair')
    if (k === 'offline') return t('converse.err.offline')
    return t('converse.err.generic', { detail: run.detail })
  }
  const err = pref.a === pref.b || !supported ? t('converse.err.pair') : errText()

  const voiceNote = (() => {
    const sys = voice.systemVoice(pref[other(activeSide)])
    if (used === 'natural' || (effectiveMode === 'natural' && !used)) return t('converse.voice.useNatural')
    if (used === 'none') return t('converse.voice.useNone')
    if (used === 'system' || sys) return t('converse.voice.useSystem', { name: sys?.name ?? '' })
    return t('converse.voice.useNone')
  })()

  const status = (
    <div className="cv-status" role="status" aria-live="polite">
      {run.stage === 'idle' && Object.keys(run.done).length === 0 ? null : (
        <ul className="cv-stages">
          {STAGES.map((s) => {
            const v = stageMs(run, s, now)
            return (
              <li key={s} className={run.stage === s ? 'on' : ''} data-stage={s}>
                <span>{stageLabel[s]}</span>
                <span className="mono">{v === null ? '·' : t('converse.stage.ms', { ms: Math.round(v) })}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )

  // A model that just finished downloading still has to start, which stalls the page. Do not record during that.
  const starting = !recording && (speech.status === 'loading' || speech.status === 'busy')
  const micDisabled = (side: Side) =>
    !ready || busy || starting || mic.state === 'starting' || mic.state === 'reading' || (recording && side !== activeSide)
  const micLabel = (side: Side) =>
    recording && side === activeSide
      ? `${t('converse.mic.stop')} · ${formatClock(mic.seconds)}`
      : busy || starting
        ? t('converse.mic.wait')
        : `${t('converse.mic.speak')} · ${getLanguage(pref[side])?.native ?? pref[side]}`

  const picker = (side: Side) => (
    <LanguagePicker
      label={t(pref.mode === 'f2f' ? 'converse.lang.single' : side === 'a' ? 'converse.lang.a' : 'converse.lang.b')}
      value={pref[side]}
      onChange={(code) => update({ [side]: code } as Partial<Pref>)}
      languages={LANGS}
      disabled={busy || recording}
    />
  )
  const micBtn = (side: Side) => (
    <button
      type="button"
      className={`btn primary sp-rec-btn${recording && side === activeSide ? ' on' : ''}`}
      disabled={micDisabled(side)}
      data-testid={`mic-${side}`}
      onClick={() => tap(side)}
    >
      {micLabel(side)}
    </button>
  )

  const miniStatus = run.stage === 'idle' ? '' : `${stageLabel[run.stage]}…`
  const fit = (n: number) => (n < 40 ? 40 : n < 90 ? 32 : n < 160 ? 26 : 20)

  const half = (side: Side, flip: boolean) => {
    const lang = pref[side]
    const info = getLanguage(lang)
    const lastTurn = turns[turns.length - 1]
    const own = lastTurn?.side === side
    const text = lastTurn ? (own ? lastTurn.text : lastTurn.translation) : ''
    const dir = info?.rtl ? 'rtl' : 'ltr'
    return (
      <section className={`cv-half${flip ? ' flip' : ''}`} aria-label={info?.name ?? lang} data-side={side}>
        {micBtn(side)}
        <div className="cv-body">
          {!lastTurn ? (
            <p className="muted cv-hint">{t('converse.turn.empty')}</p>
          ) : own ? (
            <p className="muted cv-own" lang={lang} dir={dir} data-testid={`text-${side}`}>{text}</p>
          ) : (
            <p className="cv-text" style={{ fontSize: fit(text.length) }} lang={lang} dir={dir} data-testid={`text-${side}`}>
              {text}
            </p>
          )}
        </div>
        <p className="muted cv-mini" role="status">{miniStatus}</p>
        {picker(side)}
      </section>
    )
  }

  const gate = (
    <details className="cv-setup" open={!ready}>
      <summary>
        <span className="label">{t('converse.setup.title')}</span>
        <span className="muted small">
          {ready
            ? t('converse.setup.ready')
            : missingMB > 0
              ? t('converse.setup.total', { mb: missingMB })
              : ''}
        </span>
      </summary>
      {lowEnd && <p className="notice" role="status">{t('converse.setup.lowEnd')}</p>}
      <div className="sp-field" role="group" aria-label={t('converse.setup.asr')}>
        <span className="label">{t('converse.setup.asr')}</span>
        <div className="segmented">
          {(
            [
              ['asr-tiny', t('converse.setup.tiny')],
              ['asr-standard', t('converse.setup.standard')],
              ['asr-best', t('listen.best')],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              className={tier === id ? 'active' : ''}
              aria-pressed={tier === id}
              disabled={busy || recording || (id === 'asr-best' && !webgpu)}
              onClick={() => update({ tier: id })}
            >
              <strong>{name}</strong>
              {recommended === id && <span className="muted">{t('converse.setup.recommended')}</span>}
            </button>
          ))}
        </div>
        {tier === 'asr-tiny' && weak && (
          <p className="muted small" role="status">{t('listen.tinyWeak', { language: weak })}</p>
        )}
        <ModelGate
          key={asr.id}
          label={asr.label}
          sizeMB={asr.approxMB}
          license={asr.license}
          hfIds={[asr.hfId]}
          progress={speech.progress}
          onDownload={() => speech.load(asr.id).then(recheck)}
        />
      </div>
      <div className="sp-field" role="group" aria-label={t('converse.setup.mt')}>
        <span className="label">{t('converse.setup.mt')}</span>
        <div className="segmented">
          {(
            [
              [false, t('converse.setup.lite')],
              [true, t('converse.setup.global')],
            ] as const
          ).map(([g, name]) => (
            <button
              key={String(g)}
              type="button"
              className={pref.global === g ? 'active' : ''}
              aria-pressed={pref.global === g}
              disabled={busy || recording}
              onClick={() => update({ global: g })}
            >
              <strong>{name}</strong>
              {lowEnd && !g && <span className="muted">{t('converse.setup.recommended')}</span>}
            </button>
          ))}
        </div>
        {supported && (
          <ModelGate
            key={`${engine}:${mtKey}`}
            label={mt.label}
            sizeMB={mtMB}
            approx={engine !== 'nllb'}
            license={mt.license}
            hfIds={mtIds}
            progress={speech.progress}
            onDownload={async () => {
              await speech.translate('Hello.', pref.a, pref.b, engine)
              await speech.translate('Hello.', pref.b, pref.a, engine)
              recheck()
            }}
          />
        )}
      </div>
      <div className="sp-field" role="group" aria-label={t('converse.setup.voice')}>
        <span className="label">{t('converse.setup.voice')}</span>
        <div className="segmented">
          {(
            [
              ['natural', t('converse.voice.natural')],
              ['system', t('converse.voice.system')],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              className={effectiveMode === id ? 'active' : ''}
              aria-pressed={effectiveMode === id}
              disabled={busy || recording || (id === 'natural' && !naturalReady)}
              onClick={() => update({ voice: id })}
            >
              <strong>{name}</strong>
            </button>
          ))}
        </div>
        {!naturalReady && (
          <p className="muted small">
            {t('converse.setup.omniNo')}{' '}
            <button type="button" className="btn tiny" onClick={() => (window.location.hash = '#/models')}>
              {t('converse.setup.models')}
            </button>
          </p>
        )}
        <p className="muted small" data-testid="voice-note">{voiceNote}</p>
      </div>
    </details>
  )

  const modeToggle = (
    <div className="sp-field" role="group" aria-label={t('converse.mode.label')}>
      <div className="segmented cv-seg">
        {(
          [
            ['f2f', t('converse.mode.f2f')],
            ['list', t('converse.mode.list')],
          ] as const
        ).map(([id, name]) => (
          <button key={id} type="button" className={pref.mode === id ? 'active' : ''} aria-pressed={pref.mode === id} onClick={() => update({ mode: id })}>
            <strong>{name}</strong>
          </button>
        ))}
      </div>
    </div>
  )

  const live = <span className="sr-only" role="status">{copied ? t('converse.turn.copied') : ''}</span>

  const errBlock = err && (
    <p className="notice err" role="alert" data-testid="converse-error">
      {err}
    </p>
  )

  const turnRow = (turn: Turn, i: number) => (
    <li key={turn.id} className={`cv-turn ${turn.side}`} data-testid="turn">
      <span className="label">
        {getLanguage(turn.src)?.name} → {getLanguage(turn.tgt)?.name}
      </span>
      <p className="muted small" lang={turn.src}>{turn.text}</p>
      <p className="cv-text" lang={turn.tgt} data-testid="translation">{turn.translation}</p>
      <div className="actions">
        <button
          className="btn tiny"
          type="button"
          disabled={busy}
          aria-label={t('converse.turn.playN', { n: i + 1, lang: getLanguage(turn.tgt)?.name ?? turn.tgt })}
          onClick={() => replay(turn)}
        >
          {t('converse.turn.play')}
        </button>
        <button
          className="btn tiny"
          type="button"
          aria-label={t('converse.turn.copyN', { n: i + 1, lang: getLanguage(turn.tgt)?.name ?? turn.tgt })}
          onClick={() => void copy(turn.id, turn.translation)}
        >
          {copied === turn.id ? t('converse.turn.copied') : t('converse.turn.copy')}
        </button>
      </div>
    </li>
  )

  const exportRow = (
        <div className="actions">
          <button className="btn tiny" type="button" disabled={turns.length === 0} onClick={() => exportTxt(turns)}>
            {t('converse.hist.export')}
          </button>
          <button className="btn tiny" type="button" disabled={turns.length === 0} onClick={fresh}>
            {t('converse.hist.new')}
          </button>
        </div>
  )

  const histCard = (
      <section className="card" aria-labelledby="cv-hist">
        <div className="card-head">
          <h2 id="cv-hist">{t('converse.hist.title')}</h2>
        </div>
        <p className="muted small">{t('converse.hist.private')}</p>
        {past.length === 0 ? (
          <p className="muted small">{t('converse.hist.empty')}</p>
        ) : (
          <ul className="cv-past">
            {past.map((c) => (
              <li key={c.conv}>
                <div>
                  <strong>{c.langs}</strong>
                  <span className="muted small cv-meta">
                    {new Date(c.at).toLocaleString()} · {t('converse.hist.turns', { count: c.count })}
                  </span>
                  <span className="small cv-meta">{c.preview}</span>
                </div>
                <div className="actions">
                  <button className="btn tiny" type="button" disabled={busy} onClick={() => void openConv(c.conv)}>
                    {t('converse.hist.open')}
                  </button>
                  <button
                    className="btn tiny"
                    type="button"
                    onClick={() => void getTurns(c.conv).then(exportTxt)}
                  >
                    {t('converse.hist.export')}
                  </button>
                  <button
                    className="btn tiny danger"
                    type="button"
                    onClick={() =>
                      void deleteConversation(c.conv).then(() => {
                        if (c.conv === conv) fresh()
                        else void listConversations().then(setPast)
                      })
                    }
                  >
                    {t('converse.hist.delete')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {past.length > 0 && (
          <div className="actions">
            <button
              className="btn danger"
              type="button"
              onClick={() =>
                void clearAll().then(() => {
                  fresh()
                  setPast([])
                })
              }
            >
              {t('converse.hist.clear')}
            </button>
          </div>
        )}
      </section>
  )

  const showHalves = pref.mode === 'f2f' && ready
  if (showHalves && narrow) {
    return (
      <div className="cv-immersive" style={{ top: edge.top, bottom: edge.bottom }}>
        {live}
        <div className="cv-f2f">
          {half('b', true)}
          <div className="cv-mid">
            {modeToggle}
            <button className="btn tiny" type="button" onClick={() => setSheet(true)}>
              {t('converse.manage')}
            </button>
            {busy && (
              <button className="btn tiny danger" type="button" onClick={stopAll}>
                {t('converse.stage.cancel')}
              </button>
            )}
            {err && <p className="cv-err" role="alert" data-testid="converse-error">{err}</p>}
          </div>
          {half('a', false)}
        </div>
        {sheet && (
          <div
            ref={sheetRef}
            className="cv-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={t('converse.hist.title')}
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSheet(false)
            }}
          >
            <div className="actions">
              <button className="btn tiny" type="button" onClick={() => setSheet(false)}>
                {t('converse.close')}
              </button>
            </div>
            {gate}
            {exportRow}
            {histCard}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="grid">
      <section className="card" aria-labelledby="cv-h">
        {live}
        <div className="card-head">
          <h2 id="cv-h">{t('converse.title')}</h2>
        </div>
        {!ready && gate}
        {modeToggle}
        {errBlock}
        {busy && (
          <div className="actions">
            <button className="btn danger" type="button" onClick={stopAll}>
              {t('converse.stage.cancel')}
            </button>
          </div>
        )}
        {showHalves ? (
          <div className="cv-f2f">
            {half('b', true)}
            {half('a', false)}
          </div>
        ) : pref.mode === 'f2f' ? null : (
          <div className="cv-list">
            <div className="sp-two">
              {picker('a')}
              {picker('b')}
            </div>
            <div className="sp-two">
              {micBtn('a')}
              {micBtn('b')}
            </div>
            {status}
            {turns.length === 0 ? (
              <p className="muted small">{t('converse.turn.empty')}</p>
            ) : (
              <ol className="cv-turns">{turns.map(turnRow)}</ol>
            )}
            <p className="muted small">{voiceNote}</p>
          </div>
        )}
        {exportRow}
        {ready && gate}
      </section>

      {histCard}
    </div>
  )
}
