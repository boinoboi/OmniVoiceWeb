import { useT } from '../i18n/useI18n'

export function Placeholder({ title, text }: { title: string; text: string }) {
  const t = useT()
  return (
    <section className="card empty">
      <h2>{title}</h2>
      <p className="muted">{text}</p>
      <span className="soon">{t('placeholder.soon')}</span>
    </section>
  )
}
