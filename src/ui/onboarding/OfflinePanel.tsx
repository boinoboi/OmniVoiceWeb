import { useState } from 'react'
import { clearModelCache } from '../../engine/cache'
import { InstallButton } from '../install/InstallButton'
import { useBytes, useT } from '../i18n/useI18n'
import { Checklist } from './Checklist'
import { savePack } from './pack'
import { useOffline } from './useOffline'

export function OfflinePanel() {
  const t = useT()
  const bytes = useBytes()
  const o = useOffline()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const remove = async () => {
    setBusy(true)
    try {
      await clearModelCache()
      if (typeof caches !== 'undefined') await caches.delete('transformers-cache')
      savePack(null)
      window.dispatchEvent(new Event('ov:pack'))
    } finally {
      setBusy(false)
      setAsking(false)
    }
  }

  return (
    <section className="card" aria-labelledby="offline-h">
      <div className="card-head">
        <h2 id="offline-h">{t('pack.panel')}</h2>
        <span className={`status ${o.status}`}>
          <span className="dot" aria-hidden="true" />
          {t(`shell.${o.status}`)}
        </span>
      </div>
      <p className="muted small">{t('pack.works')}</p>
      <Checklist readiness={o.readiness} />
      <p className="muted small">{t('pack.used', { size: bytes(o.usedBytes) })}</p>
      <div className="pk-actions">
        <button type="button" className="btn" onClick={() => window.dispatchEvent(new Event('ov:onboard'))}>
          {t('pack.setup')}
        </button>
        <InstallButton />
        {!asking && (
          <button type="button" className="btn danger" disabled={busy || o.usedBytes === 0} onClick={() => setAsking(true)}>
            {t('pack.remove')}
          </button>
        )}
      </div>
      {asking && (
        <div className="notice warn" role="alertdialog" aria-label={t('pack.remove')}>
          <p>{t('pack.removeAsk')}</p>
          <div className="pk-actions">
            <button type="button" className="btn danger" disabled={busy} onClick={() => void remove()}>
              {t('pack.removeYes')}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => setAsking(false)}>
              {t('pack.keep')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
