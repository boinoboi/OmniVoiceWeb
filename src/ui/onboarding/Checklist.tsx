import { useT } from '../i18n/useI18n'
import type { Feature, Readiness } from './pack'

const FEATURES: Feature[] = ['speak', 'listen', 'translate', 'converse']

export function Checklist({ readiness }: { readiness: Record<Feature, Readiness> }) {
  const t = useT()
  return (
    <ul className="pk-list">
      {FEATURES.map((f) => (
        <li key={f} className="pk-row">
          <span className={`pk-mark ${readiness[f]}`} aria-hidden="true">
            {readiness[f] === 'ready' ? '✓' : readiness[f] === 'partial' ? '–' : ''}
          </span>
          <span className="pk-grow">{t(`pack.f.${f}`)}</span>
          <span className="muted small">{t(`pack.r.${readiness[f]}`)}</span>
        </li>
      ))}
    </ul>
  )
}
