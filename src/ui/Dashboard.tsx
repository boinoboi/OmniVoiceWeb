import { useBytes, useT } from './i18n/useI18n'

interface Variant {
  name: string
  size: number
  device: string
  wer: number
  speechBand: number
  duration: number
}

const FOX = 'The quick brown fox jumps over the lazy dog.'

const VARIANTS: Variant[] = [
  { name: 'fp32 bidirectional', size: 1_766_000_000, device: 'WebGPU / CUDA', wer: 0, speechBand: 0.87, duration: 2.56 },
  { name: 'fp16 bidirectional', size: 885_000_000, device: 'f16-capable GPUs', wer: 0, speechBand: 0.687, duration: 2.64 },
  { name: 'int4 bidirectional', size: 280_000_000, device: 'WebGPU / CUDA', wer: 0, speechBand: 0.859, duration: 2.56 },
]

export function Dashboard() {
  const t = useT()
  const formatBytes = useBytes()
  return (
    <section className="card">
      <div className="card-head">
        <h2>{t('dash.title')}</h2>
        <span className="badge ok">{t('dash.badge', { text: FOX.slice(0, 18) })}</span>
      </div>
      <p className="muted small">
        {t('dash.desc')}
      </p>
      <div className="table-scroll">
      <table className="results">
        <thead>
          <tr>
            <th>{t('dash.variant')}</th>
            <th>{t('dash.size')}</th>
            <th className="col-device">{t('dash.device')}</th>
            <th>WER</th>
            <th>{t('dash.band')}</th>
          </tr>
        </thead>
        <tbody>
          {VARIANTS.map((v) => (
            <tr key={v.name} className={v.name.startsWith('int4') ? 'highlight' : ''}>
              <td>{v.name}</td>
              <td className="mono">{formatBytes(v.size)}</td>
              <td className="muted col-device">{v.device}</td>
              <td className="mono">{v.wer.toFixed(2)}</td>
              <td className="mono">{(v.speechBand * 100).toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="muted small">
        {t('dash.note', { text: FOX })}
      </p>
    </section>
  )
}
