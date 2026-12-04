import { LOCALES, isLocale, type Locale } from '../i18n/core'
import { useLocale, useT } from '../i18n/useI18n'

const SHORT: Record<Locale, string> = {
  en: 'EN',
  hi: 'हि',
  mr: 'मर',
  bn: 'বাং',
  ta: 'தமி',
  te: 'తె',
  gu: 'ગુ',
  kn: 'ಕನ್',
  ml: 'മല',
  pa: 'ਪੰ',
  ur: 'اردو',
  es: 'ES',
  fr: 'FR',
  ar: 'عر',
  'zh-Hans': '中',
  pt: 'PT',
  ru: 'RU',
  de: 'DE',
  ja: '日',
  sw: 'SW',
}

export function LanguageSwitcher() {
  const t = useT()
  const { locale, setLocale } = useLocale()
  return (
    <div className="lang-switch">
      <label className="lang-switch-label" htmlFor="lang-select">
        {t('lang.label')}
      </label>
      <span className="lang-code" aria-hidden="true">
        {SHORT[locale]} <span className="lang-caret">▾</span>
      </span>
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
