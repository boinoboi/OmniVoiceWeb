import { useState } from 'react'
import { useT } from './i18n/useI18n'
import { useEngineText } from './engineText'
import { runHeadsProbe, type ProbeResult } from '../engine/probe'
import type { Device } from '../engine/ort'
import type { GpuInfo } from '../engine/capabilities'

const defaultDevice = (): Device =>
  typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm'

export function EngineLab({ gpu }: { gpu: GpuInfo | null }) {
  const t = useT()
  const tr = useEngineText()
  const [device, setDevice] = useState<Device>(defaultDevice)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('')
  const [result, setResult] = useState<ProbeResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setRunning(true)
    setError(null)
    setResult(null)
    try {
      setResult(await runHeadsProbe(device, (s) => setStatus(tr(s))))
      setStatus(t('engine.done'))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setStatus('')
    } finally {
      setRunning(false)
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>{t('engine.title')}</h2>
        <span className="badge idle">audio_heads_decoder · 4.5 MB</span>
      </div>
      <p className="muted small">
        {t('engine.desc')}
      </p>

      <div className="segmented" role="tablist" aria-label={t('engine.provider')}>
        {(['webgpu', 'wasm'] as Device[]).map((d) => (
          <button
            key={d}
            role="tab"
            aria-selected={device === d}
            className={device === d ? 'active' : ''}
            disabled={running}
            onClick={() => setDevice(d)}
          >
            <strong>{d === 'webgpu' ? 'WebGPU' : t('engine.wasm')}</strong>
            <span className="muted">
              {d === 'webgpu'
                ? gpu?.available
                  ? t('engine.accel')
                  : t('engine.unavailable')
                : t('engine.fallback')}
            </span>
          </button>
        ))}
      </div>

      <div className="actions">
        <button className="btn primary" onClick={() => void run()} disabled={running}>
          {running ? t('engine.running') : t('engine.run')}
        </button>
        {status && <span className="muted small">{status}</span>}
      </div>

      {error && <p className="notice err">{error}</p>}

      {result && (
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('engine.statProvider')}</span>
            <span className="stat-value mono">{result.device}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('engine.statLatency')}</span>
            <span className="stat-value mono">{result.latencyMs.toFixed(1)} ms</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('engine.statShape')}</span>
            <span className="stat-value mono">[{result.outputDims.join(' × ')}]</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('engine.statIo')}</span>
            <span className="stat-value mono">
              {result.inputNames.join(', ')} → {result.outputNames.join(', ')}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
