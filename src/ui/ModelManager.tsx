import { useMemo, useState } from 'react'
import { useModelManager } from './useModelManager'
import { useBytes, useT } from './i18n/useI18n'
import { useEngineText } from './engineText'
import { assessFeasibility, type DeviceInfo, type GpuInfo } from '../engine/capabilities'
import {
  bytesForDevice,
  type AssetKind,
  type Backend,
  type Profile,
} from '../engine/manifest'

interface Props {
  gpu: GpuInfo | null
  device: DeviceInfo
}

function groupStatuses(
  statuses: { file: { kind: AssetKind; bytes: number }; cached: boolean }[],
) {
  const order: AssetKind[] = ['tokenizer', 'backbone', 'decoder', 'encoder']
  const seen = new Map<AssetKind, { bytes: number; cachedBytes: number; count: number }>()
  for (const s of statuses) {
    const entry = seen.get(s.file.kind) ?? { bytes: 0, cachedBytes: 0, count: 0 }
    entry.bytes += s.file.bytes
    entry.count += 1
    if (s.cached) entry.cachedBytes += s.file.bytes
    seen.set(s.file.kind, entry)
  }
  return order.filter((k) => seen.has(k)).map((kind) => ({ kind, ...seen.get(kind)! }))
}

export function ModelManager({ gpu, device }: Props) {
  const t = useT()
  const tr = useEngineText()
  const formatBytes = useBytes()
  const backend: Backend = gpu?.available ? 'webgpu' : 'wasm'
  const manager = useModelManager(backend)
  const { profile, setProfile, progress, downloading, error, allReady, cacheSupported } = manager

  const [asking, setAsking] = useState(false)
  const [askingPrune, setAskingPrune] = useState(false)
  const groups = useMemo(() => groupStatuses(manager.statuses), [manager.statuses])
  const pct = progress.total > 0 ? Math.min(100, (progress.loaded / progress.total) * 100) : 0
  const feasibility = useMemo(
    () => assessFeasibility(gpu, device, progress.total),
    [gpu, device, progress.total],
  )

  return (
    <section className="card">
      <div className="card-head">
        <h2>{t('models.title')}</h2>
        <span className={`badge ${allReady ? 'ok' : 'idle'}`}>
          {allReady
            ? t('models.ready')
            : `${formatBytes(progress.loaded)} / ${formatBytes(progress.total)}`}
        </span>
      </div>

      <div className="segmented" role="group" aria-label={t('models.profile')}>
        {(['lite', 'full'] as Profile[]).map((p) => (
          <button
            key={p}
            aria-pressed={profile === p}
            className={profile === p ? 'active' : ''}
            disabled={downloading}
            onClick={() => setProfile(p)}
          >
            <strong>{p === 'lite' ? t('models.lite') : t('models.full')}</strong>
            <span className="muted">{formatBytes(bytesForDevice(backend, p))}</span>
          </button>
        ))}
      </div>

      <p className="muted small">
        {profile === 'lite'
          ? t('models.liteInfo')
          : t('models.fullInfo')}
      </p>

      <div className="progress" role="progressbar" aria-label={t('a11y.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <span style={{ width: `${pct}%` }} />
      </div>

      <ul className="filelist">
        {groups.map((g) => {
          const done = g.cachedBytes >= g.bytes
          return (
            <li key={g.kind} className="file">
              <span className={`dot ${done ? 'ok' : 'idle'}`} />
              <span className="file-name">{t(`kind.${g.kind}`)}</span>
              <span className="muted mono">
                {done ? t('models.fileReady') : `${formatBytes(g.cachedBytes)} / ${formatBytes(g.bytes)}`}
              </span>
            </li>
          )
        })}
      </ul>

      <p className={`notice ${feasibility.level}`}>
        {feasibility.messages.map((m, i) => (
          <span key={i} className="notice-line">
            {tr(m)}
          </span>
        ))}
      </p>

      {error && <p className="notice err" role="alert">{tr(error)}</p>}
      {!cacheSupported && (
        <p className="notice err" role="alert">
          {t('models.noCache')}
        </p>
      )}

      <div className="actions">
        {!allReady && !downloading && (
          <button className="btn primary" onClick={() => void manager.start()}>
            {t('models.download', { size: formatBytes(progress.total) })}
          </button>
        )}
        {downloading && (
          <button className="btn danger" onClick={manager.cancel}>
            {t('common.cancel')}
          </button>
        )}
        <button className="btn" onClick={() => setAskingPrune(true)} disabled={downloading}>
          {t('models.prune')}
        </button>
        <button className="btn" onClick={() => setAsking(true)} disabled={downloading}>
          {t('models.clear')}
        </button>
      </div>
      {askingPrune && (
        <div className="notice warn" role="alertdialog" aria-label={t('models.prune')}>
          <p>{t('models.pruneAsk')}</p>
          <div className="pk-actions">
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                setAskingPrune(false)
                void manager.prune()
              }}
            >
              {t('pack.removeYes')}
            </button>
            <button type="button" className="btn" onClick={() => setAskingPrune(false)}>
              {t('pack.keep')}
            </button>
          </div>
        </div>
      )}
      {asking && (
        <div className="notice warn" role="alertdialog" aria-label={t('models.clear')}>
          <p>{t('pack.removeAsk')}</p>
          <div className="pk-actions">
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                setAsking(false)
                void manager.clear()
              }}
            >
              {t('pack.removeYes')}
            </button>
            <button type="button" className="btn" onClick={() => setAsking(false)}>
              {t('pack.keep')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
