import type { DeviceInfo, DeviceTier, GpuInfo } from '../engine/capabilities'
import type { StorageEstimate } from '../engine/cache'
import { useBytes, useT } from './i18n/useI18n'
import { useEngineText } from './engineText'
import { GpuHelp } from './GpuHelp'

interface Props {
  gpu: GpuInfo | null
  device: DeviceInfo
  tier: DeviceTier
  storage?: StorageEstimate
}

export function SystemCheck({ gpu, device, tier, storage }: Props) {
  const t = useT()
  const tr = useEngineText()
  const formatBytes = useBytes()
  const deviceLabel =
    device.platform === 'unknown'
      ? device.mobile
        ? t('sys.mobile')
        : t('sys.desktop')
      : device.platform

  return (
    <section className="card">
      <div className="card-head">
        <h2>{t('sys.title')}</h2>
        <span className={`badge ${gpu?.available ? 'ok' : gpu ? 'warn' : 'idle'}`}>
          {gpu === null
            ? t('sys.checking')
            : gpu.available
              ? t('sys.webgpuReady')
              : gpu.navigatorGpu
                ? t('sys.noAdapter')
                : t('sys.cpuFallback')}
        </span>
      </div>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('sys.gpu')}</span>
          <span className="stat-value mono">
            {gpu?.vendor || gpu?.architecture || (gpu?.available ? t('sys.detected') : '—')}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sys.maxBuffer')}</span>
          <span className="stat-value mono">
            {gpu?.maxBufferSize ? formatBytes(gpu.maxBufferSize) : '—'}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sys.device')}</span>
          <span className="stat-value">
            <bdi>
              {device.browser} · {deviceLabel}
            </bdi>
            {device.cores ? <> · <bdi>{t('sys.cores', { count: device.cores })}</bdi></> : ''}
            {device.memoryGB ? <> · <bdi>~{formatBytes(device.memoryGB * 1024 ** 3)}</bdi></> : ''}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sys.tier')}</span>
          <span className="stat-value">
            {tier} · int4{gpu?.shaderF16 ? ' / f16' : ''}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sys.storage')}</span>
          <span className="stat-value mono">
            {storage ? `${formatBytes(storage.usage)} / ${formatBytes(storage.quota)}` : '—'}
          </span>
        </div>
      </div>
      {gpu && !gpu.available && (
        <p className="notice caution">
          {gpu.error && tr(gpu.error)}
          {gpu.renderer ? ` ${t('sys.renderer', { renderer: gpu.renderer })}` : ''}
        </p>
      )}
      <GpuHelp browser={device.browser} />
    </section>
  )
}
