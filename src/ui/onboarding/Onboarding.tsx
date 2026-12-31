import { useEffect, useMemo, useRef, useState } from 'react'
import { LANGUAGES, getLanguage } from '../../engine/languages'
import { InstallButton } from '../install/InstallButton'
import { groupLanguages } from '../speech/languageGroups'
import { useCapabilities } from '../useCapabilities'
import { useBytes, useT } from '../i18n/useI18n'
import { Checklist } from './Checklist'
import { computeReadiness, loadPack, planPack, savePack, type Feature, type PackChoice, type PackItem } from './pack'
import { useOffline } from './useOffline'
import { usePackDownload } from './usePackDownload'

const FEATURES: Feature[] = ['speak', 'listen', 'translate', 'converse']
const ALL = LANGUAGES.filter((l) => l.code !== 'en' && (l.opus || l.flores))
const GROUPS = groupLanguages(ALL.filter((l) => l.opus || groupLanguages([l]).indian.length))
const CHIPS = [getLanguage('en'), ...GROUPS.indian, ...GROUPS.world].flatMap((l) => (l ? [l] : []))

const defaults = (): PackChoice => {
  const known = new Set(CHIPS.map((l) => l.code))
  const mine = navigator.languages.map((l) => l.split('-')[0]).filter((c) => known.has(c))
  return { langs: [...new Set(['en', ...mine])], features: ['speak', 'listen', 'translate'], acceptNllb: false }
}

export function Onboarding() {
  const [open, setOpen] = useState(() => loadPack() === null)
  useEffect(() => {
    const on = () => setOpen(true)
    window.addEventListener('ov:onboard', on)
    return () => window.removeEventListener('ov:onboard', on)
  }, [])
  if (!open) return null
  return <Flow onClose={() => setOpen(false)} />
}

function Flow({ onClose }: { onClose: () => void }) {
  const t = useT()
  const bytes = useBytes()
  const { gpu, device, storage } = useCapabilities()
  const offline = useOffline()
  const dl = usePackDownload()
  const [choice, setChoice] = useState<PackChoice>(() => offline.stored?.choice ?? defaults())
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => head.current?.focus(), [])
  useEffect(() => {
    const dlg = head.current?.closest('.pk')
    const others = [...(dlg?.parentElement?.children ?? [])].filter((e) => e !== dlg)
    others.forEach((e) => e.setAttribute('inert', ''))
    return () => others.forEach((e) => e.removeAttribute('inert'))
  }, [])

  const freeMB = storage ? Math.max(0, (storage.quota - storage.usage) / 1_000_000) : undefined
  const plan = useMemo(
    () => (gpu ? planPack({ webgpu: gpu.available, shaderF16: gpu.shaderF16, memoryGB: device.memoryGB, freeMB }, choice) : null),
    [gpu, device.memoryGB, freeMB, choice],
  )
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const name = (c?: string) => {
    const l = c ? getLanguage(c) : undefined
    return l?.native ?? c ?? ''
  }
  const label = (i: PackItem) =>
    i.kind === 'omni' ? t('pack.i.omni')
    : i.kind === 'system' ? t('pack.i.sys')
    : i.kind === 'asr' ? t(i.id === 'asr-best' ? 'pack.i.asrBest' : i.id === 'asr-tiny' ? 'pack.i.asrFast' : 'pack.i.asrStd')
    : i.kind === 'nllb' ? t('pack.i.nllb')
    : t('pack.i.mt', { from: name(i.src), to: name(i.tgt) })
  const size = (i: PackItem) => (i.mb ? bytes(i.mb * 1_000_000) : t('pack.builtin'))

  const skip = () => {
    if (!loadPack()) savePack({ state: 'skipped' })
    onClose()
  }
  const started = dl.running || dl.finished || dl.stopped || dl.failed
  const ready = dl.finished && plan
  const readiness = ready ? computeReadiness(plan, { cached: new Set(plan.items.map((i) => i.cacheKey)), systemVoice: true }) : null
  const active = plan?.items.find((i) => dl.states[i.id] === 'active')
  const overall = Math.round(
    Math.min(1, dl.pct + (dl.running && plan?.totalMB && active ? (dl.frac * active.mb) / plan.totalMB : 0)) * 100,
  )
  const canGo = plan && plan.items.length > 0 && !dl.running

  return (
    <div
      className="pk"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pk-h"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !dl.running) skip()
      }}
    >
      <div className="pk-inner">
        <p className="eyebrow">{t('pack.eyebrow')}</p>
        <h2 id="pk-h" className="display" tabIndex={-1} ref={head}>
          {ready ? t('pack.ready') : t('pack.title')}
        </h2>
        {!ready && <p className="lead">{t('pack.lead')}</p>}

        {!started && (
          <>
            <h3 className="pk-h">{t('pack.langs')}</h3>
            <div className="pk-chips">
              {CHIPS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  className="pk-chip"
                  aria-pressed={choice.langs.includes(l.code)}
                  onClick={() => setChoice({ ...choice, langs: toggle(choice.langs, l.code) })}
                >
                  {l.native}
                </button>
              ))}
            </div>

            <h3 className="pk-h">{t('pack.features')}</h3>
            <div className="pk-list">
              {FEATURES.map((f) => (
                <label key={f} className="pk-row pk-check">
                  <input
                    type="checkbox"
                    checked={choice.features.includes(f)}
                    onChange={() => setChoice({ ...choice, features: toggle(choice.features, f) })}
                  />
                  <span>{t(`pack.f.${f}`)}</span>
                </label>
              ))}
            </div>
          </>
        )}

        {!plan && <p className="muted" role="status">{t('pack.checking')}</p>}
        {plan && (
          <>
            <h3 className="pk-h">{t('pack.plan')}</h3>
            {!started && (
              <p className="muted small">{plan.lowEnd ? t('pack.whyLow') : t('pack.whyHigh')}</p>
            )}
            {plan.items.length === 0 && <p className="muted small">{t('pack.empty')}</p>}
            <ul className="pk-list">
              {plan.items.map((i) => (
                <li key={i.id} className="pk-row">
                  <span className="pk-grow">
                    {label(i)}
                    {dl.states[i.id] && (
                      <span className="muted small pk-state">
                        {dl.states[i.id] === 'active' ? `${t('pack.st.active')} ${Math.round(dl.frac * 100)}%` : t(`pack.st.${dl.states[i.id]}`)}
                      </span>
                    )}
                  </span>
                  <span className="muted small">{size(i)}</span>
                </li>
              ))}
              <li className="pk-row pk-total">
                <span className="pk-grow">{t('pack.total')}</span>
                <span>{bytes(plan.totalMB * 1_000_000)}</span>
              </li>
            </ul>
            {freeMB !== undefined && <p className="muted small">{t('pack.avail', { size: bytes(freeMB * 1_000_000) })}</p>}
            {plan.overQuota && <p className="notice warn" role="alert">{t('pack.warnSpace')}</p>}
            {!started && plan.missing.length > 0 && (
              <label className="pk-row pk-check">
                <input
                  type="checkbox"
                  checked={choice.acceptNllb}
                  onChange={() => setChoice({ ...choice, acceptNllb: !choice.acceptNllb })}
                />
                <span>{t('pack.nllbAsk', { langs: plan.missing.map(name).join(', '), size: bytes(895 * 1_000_000) })}</span>
              </label>
            )}
          </>
        )}

        {started && (
          <div className="progress pk-bar" role="progressbar" aria-label={t('a11y.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={overall}>
            <span style={{ width: `${overall}%` }} />
          </div>
        )}
        {dl.stopped && <p className="muted small" role="status">{t('pack.stopped')}</p>}
        {dl.failed && <p className="notice err" role="alert">{t('pack.failed')}</p>}

        {readiness && (
          <>
            <h3 className="pk-h">{t('pack.works')}</h3>
            <Checklist readiness={readiness} />
            <InstallButton />
          </>
        )}

        <div className="pk-actions">
          {dl.running ? (
            <button type="button" className="btn" onClick={dl.cancel}>{t('common.cancel')}</button>
          ) : ready ? (
            <button type="button" className="btn primary" onClick={onClose}>{t('pack.done')}</button>
          ) : (
            <>
              <button type="button" className="btn primary" disabled={!canGo} onClick={() => plan && void dl.run(plan, choice)}>
                {t('pack.download')}
              </button>
              <button type="button" className="btn" onClick={skip}>{t('pack.skip')}</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
