import { useState } from 'react'
import type { BrowserName } from '../engine/capabilities'
import { useT } from './i18n/useI18n'
import { Rich } from './i18n/Rich'

const CHROMIUM = new Set<BrowserName>(['chrome', 'edge', 'opera', 'samsung'])

function CopyRow({ label, value }: { label: string; value: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="copy-row">
      <code className="mono" title={label}>
        {value}
      </code>
      <button type="button" className="btn tiny" onClick={() => void copy()}>
        {copied ? t('common.copied') : t('common.copy')}
      </button>
    </div>
  )
}

function ChromiumSteps({ t }: { t: ReturnType<typeof useT> }) {
  return (
    <>
      <p className="muted small"><Rich text={t('gpu.chromiumRich')} /></p>
      <CopyRow label="unsafe webgpu" value="chrome://flags/#enable-unsafe-webgpu" />
      <CopyRow label="ignore gpu blocklist" value="chrome://flags/#ignore-gpu-blocklist" />
      <p className="muted small">{t('gpu.samsung')}</p>
    </>
  )
}

function FirefoxSteps({ t }: { t: ReturnType<typeof useT> }) {
  return (
    <>
      <p className="muted small"><Rich text={t('gpu.firefoxRich')} /></p>
      <CopyRow label="config" value="about:config" />
      <CopyRow label="pref" value="dom.webgpu.enabled" />
    </>
  )
}

export function GpuHelp({ browser }: { browser: BrowserName }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <div className="gpu-help">
      <button type="button" className="btn tiny" onClick={() => setOpen((v) => !v)}>
        {open ? t('common.hide') : t('gpu.show')}
      </button>
      {open && (
        <div className="gpu-help-body">
          {CHROMIUM.has(browser) && <ChromiumSteps t={t} />}
          {browser === 'firefox' && <FirefoxSteps t={t} />}
          {browser === 'safari' && <p className="muted small">{t('gpu.safari')}</p>}
          {browser === 'other' && (
            <p className="muted small">{t('gpu.otherBrowser')}</p>
          )}
          <p className="muted small">
            {t('gpu.verify')}{' '}
            <a className="link" href="https://webgpureport.org" target="_blank" rel="noreferrer">
              webgpureport.org
            </a>
            . {t('gpu.cpuNote')}
          </p>
        </div>
      )}
    </div>
  )
}
