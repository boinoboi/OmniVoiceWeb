import { useRef, useState } from 'react'
import type { GpuInfo } from '../../engine/capabilities'
import { useT } from '../i18n/useI18n'
import type { TKey } from '../i18n/core'
import { useSpeech } from '../useSpeech'
import { toCsv, toSummary } from './export'
import { runBench, type Progress } from './runner'
import { SKIP, type BenchRow, type BenchRun } from './types'

const KEY = 'ov.bench'
const MAX_RUNS = 20

const load = (): BenchRun[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? (v as BenchRun[]) : []
  } catch {
    return []
  }
}

const save = (runs: BenchRun[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(runs))
  } catch {
    // quota or private mode: history stays in memory only
  }
}

const download = (name: string, type: string, body: string) => {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

const num = (v: number | undefined, d = 0) => (v === undefined ? '' : v.toFixed(d))
const TEST_KEY: Record<BenchRow['test'], TKey> = {
  tts: 'bench.testTts',
  asr: 'bench.testAsr',
  mt: 'bench.testMt',
}
const SKIP_KEY: Record<string, TKey> = {
  [SKIP.notDownloaded]: 'bench.notDownloaded',
  [SKIP.needGpu]: 'bench.needGpu',
  [SKIP.noAudio]: 'bench.noAudio',
}

export function BenchPanel({ gpu }: { gpu: GpuInfo | null }) {
  const t = useT()
  const speech = useSpeech()
  const [runs, setRuns] = useState<BenchRun[]>(load)
  const [shown, setShown] = useState<string | null>(null)
  const [live, setLive] = useState<BenchRow[]>([])
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const abort = useRef<AbortController | null>(null)

  const run = runs.find((r) => r.id === shown) ?? runs[0]
  const rows = running ? live : (run?.rows ?? [])
  const d = run?.device

  const start = async () => {
    const ac = new AbortController()
    abort.current = ac
    setRunning(true)
    setLive([])
    setMsg('')
    setProgress(null)
    try {
      const result = await runBench({
        gpu,
        speech,
        signal: ac.signal,
        onProgress: setProgress,
        onRow: (row) => setLive((l) => [...l, row]),
      })
      const next = [result, ...runs].slice(0, MAX_RUNS)
      setRuns(next)
      setShown(result.id)
      save(next)
      setMsg(result.cancelled ? t('bench.cancelled') : t('bench.done'))
    } catch (e) {
      setMsg(t('bench.failed', { message: e instanceof Error ? e.message : String(e) }))
    } finally {
      setRunning(false)
      abort.current = null
    }
  }

  const cancel = () => {
    abort.current?.abort()
    speech.cancel()
  }

  const copy = async () => {
    if (!run) return
    try {
      await navigator.clipboard.writeText(toSummary(run))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setMsg(t('bench.failed', { message: 'clipboard' }))
    }
  }

  const clear = () => {
    setRuns([])
    setShown(null)
    save([])
  }

  const stat = (label: string, value: string) => (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value mono">{value}</span>
    </div>
  )
  const na = t('bench.na')
  const pct = progress ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0

  return (
    <section className="card bench">
      <div className="card-head">
        <h2>{t('bench.title')}</h2>
      </div>
      <p className="muted small">{t('bench.desc')}</p>

      <div className="actions">
        {running ? (
          <button className="btn" onClick={cancel}>
            {t('common.cancel')}
          </button>
        ) : (
          <button className="btn primary" onClick={() => void start()}>
            {t('bench.run')}
          </button>
        )}
        {progress && running && (
          <span className="muted small mono">
            {t('bench.step', {
              done: Math.min(progress.done, progress.total),
              total: progress.total,
              label: progress.label,
            })}
          </span>
        )}
        {!running && msg && <span className="muted small">{msg}</span>}
      </div>
      {running && (
        <div className="progress" role="progressbar" aria-label={t('a11y.progress')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }} />
        </div>
      )}

      {!running && d && (
        <div className="stats">
          {stat(t('bench.device'), `${d.model} · ${d.os}`)}
          {stat(t('bench.browser'), d.browser)}
          {stat(t('bench.gpu'), d.gpu === 'none' ? na : d.gpu)}
          {stat(t('bench.backend'), d.backend)}
          {stat(t('bench.deviceMem'), d.deviceMemoryGB ? `${d.deviceMemoryGB} GB` : na)}
          {stat(t('bench.cores'), d.cores ? String(d.cores) : na)}
          {stat(t('bench.storage'), d.storageUsedMB === undefined ? na : `${d.storageUsedMB} MB`)}
          {stat(t('bench.peakMem'), run?.peakMB === undefined ? na : `${run.peakMB} MB`)}
          <div className="stat">
            <span className="stat-label">{t('bench.method')}</span>
            <span className="stat-value mono small">{d.memMethod}</span>
          </div>
        </div>
      )}
      {!running && d && <p className="muted small">{t('bench.memNote')}</p>}

      {rows.length > 0 && (
        <div className="table-scroll" tabIndex={0} role="region" aria-label={t('bench.region')}>
          <table className="results bench-table">
            <thead>
              <tr>
                <th>{t('bench.colTest')}</th>
                <th>{t('bench.colModel')}</th>
                <th>{t('bench.colInput')}</th>
                <th className="num">{t('bench.colLoad')}</th>
                <th className="num">{t('bench.colTtfa')}</th>
                <th className="num">{t('bench.colTotal')}</th>
                <th className="num">{t('bench.colAudio')}</th>
                <th className="num">RTF</th>
                <th className="num">WER</th>
                <th>{t('bench.colNote')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w, i) => (
                <tr key={i} className={w.status === 'ok' ? '' : 'muted'}>
                  <td>{t(TEST_KEY[w.test])}</td>
                  <td>{w.model}</td>
                  <td>{w.sentence}</td>
                  <td className="mono num">{num(w.loadMs)}</td>
                  <td className="mono num">{num(w.ttfaMs)}</td>
                  <td className="mono num">{num(w.totalMs)}</td>
                  <td className="mono num">{num(w.audioS, 2)}</td>
                  <td className="mono num">{num(w.rtf, 2)}</td>
                  <td className="mono num">{num(w.wer, 2)}</td>
                  <td className="bench-note">
                    {w.note ? (SKIP_KEY[w.note] ? t(SKIP_KEY[w.note]) : w.note) : (w.text ?? '')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="actions">
        <button className="btn" disabled={!run || running} onClick={() => run && download(`omnivoice-bench-${run.id}.json`, 'application/json', JSON.stringify(run, null, 2))}>
          {t('bench.exportJson')}
        </button>
        <button className="btn" disabled={!run || running} onClick={() => download('omnivoice-bench.csv', 'text/csv', toCsv(runs))}>
          {t('bench.exportCsv')}
        </button>
        <button className="btn" disabled={!run || running} onClick={() => void copy()}>
          {copied ? t('common.copied') : t('bench.copySummary')}
        </button>
      </div>

      <h3>{t('bench.history')}</h3>
      {runs.length === 0 ? (
        <p className="muted small">{t('bench.historyEmpty')}</p>
      ) : (
        <ul className="bench-history">
          {runs.map((r) => (
            <li key={r.id}>
              <button className={`link ${r.id === run?.id ? 'active' : ''}`} disabled={running} onClick={() => setShown(r.id)}>
                <span className="mono">{r.at.slice(0, 16).replace('T', ' ')}</span> {r.device.model} · {r.device.browser}
              </button>
            </li>
          ))}
        </ul>
      )}
      {runs.length > 0 && (
        <div className="actions">
          <button className="btn tiny" disabled={running} onClick={clear}>
            {t('bench.clearHistory')}
          </button>
        </div>
      )}
    </section>
  )
}
