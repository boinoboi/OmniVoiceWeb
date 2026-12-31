import { useEffect, useRef, useState, type ReactNode } from 'react'
import { deleteModel, isModelCached } from '../../engine/speech/storage'
import type { SpeechProgress } from '../../worker/speech.worker'
import { useOnline } from '../shell/useHashRoute'
import { useBytes, useT } from '../i18n/useI18n'
import { useEngineText } from '../engineText'

interface Props {
  label: string
  sizeMB: number
  approx?: boolean
  lead?: string
  action?: ReactNode
  pre?: ReactNode
  license: string
  hfIds: readonly string[]
  progress: SpeechProgress | null
  onDownload: () => Promise<void>
  children?: ReactNode
}

export function ModelGate({ label, sizeMB, approx, lead, action, pre, license, hfIds, progress, onDownload, children }: Props) {
  const t = useT()
  const tr = useEngineText()
  const bytes = useBytes()
  const online = useOnline()
  const [cached, setCached] = useState<boolean | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pct, setPct] = useState(0)
  const files = useRef(new Map<string, [number, number]>())
  const idsKey = hfIds.join('|')

  const [tick, setTick] = useState(0)
  const check = () => setTick((n) => n + 1)

  useEffect(() => {
    let live = true
    const ids = idsKey ? idsKey.split('|') : []
    Promise.all(ids.map(isModelCached))
      .then((r) => r.every(Boolean))
      .catch(() => false)
      .then((v) => {
        if (live) setCached(v)
      })
    return () => {
      live = false
    }
  }, [idsKey, tick])

  useEffect(() => {
    if (!downloading || !progress || !progress.total) return
    files.current.set(progress.file, [progress.loaded, progress.total])
    let l = 0
    let t = 0
    for (const [a, b] of files.current.values()) {
      l += a
      t += b
    }
    setPct(t ? Math.min(100, Math.round((l / t) * 100)) : 0)
  }, [progress, downloading])

  const download = async () => {
    files.current.clear()
    setPct(0)
    setError(null)
    setDownloading(true)
    try {
      await onDownload()
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      if (m !== 'cancelled') setError(tr(m))
    } finally {
      setDownloading(false)
      check()
    }
  }

  const remove = async () => {
    await Promise.all(hfIds.map(deleteModel))
    window.dispatchEvent(new Event('ov:storage'))
    check()
  }

  const ready = hfIds.length === 0 || cached === true
  const size = bytes(sizeMB * 1024 * 1024)
  const sizeText = approx ? t('speech.about', { size }) : size
  const status = cached === null ? '' : ready ? t('speech.here') : t('speech.missing')

  return (
    <div className="sp-gate">
      <div className="sp-gate-head">
        {lead ? (
          <span className="muted small sp-meta">
            {lead}
            {status && ` · ${status}`}
          </span>
        ) : (
          <div>
            <strong>{label}</strong>
            <span className="muted small sp-meta">
              {sizeText} · {license}
              {status && ` · ${status}`}
            </span>
          </div>
        )}
        {action}
        {!lead && ready && cached && (
          <button className="btn tiny" type="button" disabled={downloading} onClick={() => void remove()}>
            {t('common.remove')}
          </button>
        )}
      </div>
      {pre}
      {!ready && cached !== null && (
        <>
          {!online && !downloading ? (
            <p className="notice" role="status">{t('speech.connect')}</p>
          ) : (
            <button className="btn primary" type="button" disabled={downloading} onClick={() => void download()}>
              {downloading ? t('speech.getting', { pct }) : t('speech.get', { size: sizeText })}
            </button>
          )}
          {downloading && (
            <div
              className="progress"
              role="progressbar"
              aria-label={t('speech.gettingLabel', { label })}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
            >
              <span style={{ width: `${pct}%` }} />
            </div>
          )}
          {error && <p className="notice err" role="alert">{error}</p>}
        </>
      )}
      {ready && children}
    </div>
  )
}
