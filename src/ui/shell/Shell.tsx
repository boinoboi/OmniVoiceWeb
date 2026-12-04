import { useState, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { TAB_IDS, useHashRoute, useOnline, type TabId } from './useHashRoute'

const TABS: { id: TabId; label: string }[] = [
  { id: 'speak', label: 'Speak' },
  { id: 'listen', label: 'Listen' },
  { id: 'translate', label: 'Translate' },
  { id: 'converse', label: 'Converse' },
  { id: 'models', label: 'Models' },
  { id: 'lab', label: 'Lab' },
]

export function Shell({ render }: { render: (id: TabId) => ReactNode }) {
  const [tab, go] = useHashRoute()
  const online = useOnline()
  const [seen, setSeen] = useState<TabId[]>([tab])
  if (!seen.includes(tab)) setSeen([...seen, tab])
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const onKey = (e: KeyboardEvent) => {
    const i = TAB_IDS.indexOf(tab)
    let n = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % TAB_IDS.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + TAB_IDS.length) % TAB_IDS.length
    else if (e.key === 'Home') n = 0
    else if (e.key === 'End') n = TAB_IDS.length - 1
    if (n < 0) return
    e.preventDefault()
    go(TAB_IDS[n])
    refs.current[TAB_IDS[n]]?.focus()
  }

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="side">
        <header className="topbar">
          <div className="brand">
            <span className="logo" aria-hidden="true" />
            <div>
              <h1>OmniVoice Web</h1>
              <p className="tagline">Offline speech toolkit</p>
            </div>
          </div>
          <div className="topbar-right">
            <span className={`status ${online ? 'on' : 'off'}`} role="status">
              <span className="dot" aria-hidden="true" />
              {online ? 'Online' : 'Offline'}
            </span>
          </div>
        </header>

        <div className="tablist" role="tablist" aria-label="Tools" onKeyDown={onKey}>
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el
              }}
              role="tab"
              id={`tab-${t.id}`}
              type="button"
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className="tab"
              onClick={() => go(t.id)}
            >
              <span className="tab-num" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="tab-label">{t.label}</span>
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
            Model weights are CC-BY-NC. Never use voice cloning without consent. All audio is
            generated on your device and never uploaded.
          </p>
          <a
            className="footer-link link"
            href="https://github.com/boinoboi/OmniVoiceWeb"
            target="_blank"
            rel="noreferrer"
          >
            Source
          </a>
        </footer>
      </main>
    </div>
  )
}
