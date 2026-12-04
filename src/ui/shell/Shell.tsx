import { useState, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { TAB_IDS, useHashRoute, type TabId } from './useHashRoute'
import { useT } from '../i18n/useI18n'
import { LanguageSwitcher } from './LanguageSwitcher'
import { InstallButton } from '../install/InstallButton'
import { Onboarding } from '../onboarding/Onboarding'
import { useOffline } from '../onboarding/useOffline'

export function Shell({ render }: { render: (id: TabId) => ReactNode }) {
  const t = useT()
  const [tab, go] = useHashRoute()
  const { status } = useOffline()
  const [seen, setSeen] = useState<TabId[]>([tab])
  if (!seen.includes(tab)) setSeen([...seen, tab])
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const onKey = (e: KeyboardEvent) => {
    const i = TAB_IDS.indexOf(tab)
    let n = -1
    const rtl = document.dir === 'rtl'
    const next = rtl ? 'ArrowLeft' : 'ArrowRight'
    const prev = rtl ? 'ArrowRight' : 'ArrowLeft'
    if (e.key === next || e.key === 'ArrowDown') n = (i + 1) % TAB_IDS.length
    else if (e.key === prev || e.key === 'ArrowUp') n = (i - 1 + TAB_IDS.length) % TAB_IDS.length
    else if (e.key === 'Home') n = 0
    else if (e.key === 'End') n = TAB_IDS.length - 1
    if (n < 0) return
    e.preventDefault()
    go(TAB_IDS[n])
    refs.current[TAB_IDS[n]]?.focus()
  }

  return (
    <div className="shell">
      <Onboarding />
      <a className="skip" href="#main">
        {t('shell.skip')}
      </a>
      <div className="side">
        <header className="topbar">
          <div className="brand">
            <span className="logo" aria-hidden="true" />
            <div>
              <h1>OmniVoice Web</h1>
              <p className="tagline">{t('shell.tagline')}</p>
            </div>
          </div>
          <div className="topbar-right">
            <InstallButton className="install-top" />
            <span className={`status ${status === 'offline' ? 'off' : 'on'} ${status}`} role="status">
              <span className="dot" aria-hidden="true" />
              {t(`shell.${status}`)}
            </span>
            <LanguageSwitcher />
          </div>
        </header>

        <div className="tablist" role="tablist" aria-label={t('shell.tools')} onKeyDown={onKey}>
          {TAB_IDS.map((id, i) => (
            <button
              key={id}
              ref={(el) => {
                refs.current[id] = el
              }}
              role="tab"
              id={`tab-${id}`}
              type="button"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              className="tab"
              onClick={() => go(id)}
            >
              <span className="tab-num" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="tab-label">{t(`tab.${id}`)}</span>
            </button>
          ))}
        </div>
      </div>

      <main id="main" className="content">
        {TAB_IDS.filter((id) => seen.includes(id)).map((id) => (
          <div
            key={id}
            role="tabpanel"
            id={`panel-${id}`}
            aria-labelledby={`tab-${id}`}
            hidden={id !== tab}
            className="tabpanel"
          >
            {render(id)}
          </div>
        ))}
        <footer className="footer">
          <p className="muted small">
            {t('shell.footer')}
          </p>
          <a
            className="footer-link link"
            href="https://github.com/boinoboi/OmniVoiceWeb"
            target="_blank"
            rel="noreferrer"
          >
            {t('shell.source')}
          </a>
        </footer>
      </main>
    </div>
  )
}
