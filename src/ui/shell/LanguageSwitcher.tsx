import { LOCALES, isLocale } from '../i18n/core'
import { useLocale, useT } from '../i18n/useI18n'

export function LanguageSwitcher() {
  const t = useT()
  const { locale, setLocale } = useLocale()
  return (
    <div className="lang-switch">
      <label className="lang-switch-label" htmlFor="lang-select">
        {t('lang.label')}
      </label>
      <select
        id="lang-select"
        className="select lang-select"
        value={locale}
        onChange={(e) => isLocale(e.target.value) && setLocale(e.target.value)}
      >
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.name}
          </option>
        ))}
      </select>
    </div>
  )
}
