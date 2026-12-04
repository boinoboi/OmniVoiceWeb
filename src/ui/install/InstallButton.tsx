import { useState } from 'react'
import { useT } from '../i18n/useI18n'
import { useInstall } from './useInstall'

export function InstallButton({ className = '' }: { className?: string }) {
  const t = useT()
  const { canPrompt, iosHint, install } = useInstall()
  const [hint, setHint] = useState(false)
  if (!canPrompt && !iosHint) return null
  return (
    <span className={`install ${className}`}>
      <button
        type="button"
        className="btn tiny"
        onClick={() => (canPrompt ? void install() : setHint((h) => !h))}
        aria-expanded={canPrompt ? undefined : hint}
      >
        {t('inst.btn')}
      </button>
      {hint && <span className="muted small install-hint">{t('inst.ios')}</span>}
    </span>
  )
}
