import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { en, type Dict } from './en'
import {
  LOCALES,
  formatBytes,
  isLocale,
  loaders,
  pickLocale,
  translate,
  type Locale,
} from './core'
import { I18nContext, type Ctx } from './useI18n'

const STORAGE_KEY = 'omnivoice.locale'

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isLocale(saved)) return saved
  } catch {
    // storage blocked
  }
  return pickLocale(navigator.languages?.length ? navigator.languages : [navigator.language])
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [want, setWant] = useState<Locale>(initialLocale)
  const [loaded, setLoaded] = useState<{ locale: Locale; dict: Dict }>({ locale: 'en', dict: en })

  useEffect(() => {
    if (want === 'en') return
    let live = true
    loaders[want]().then(
      (m) => live && setLoaded({ locale: want, dict: m.default }),
      () => live && setLoaded({ locale: 'en', dict: en }),
    )
    return () => {
      live = false
    }
  }, [want])

  const { locale, dict } = want === 'en' ? { locale: 'en' as const, dict: en } : loaded

  useEffect(() => {
    const el = document.documentElement
    el.lang = locale
    el.dir = LOCALES.find((l) => l.code === locale)?.rtl ? 'rtl' : 'ltr'
  }, [locale])

  const setLocale = useCallback((l: Locale) => {
    setWant(l)
    try {
      localStorage.setItem(STORAGE_KEY, l)
    } catch {
      // storage blocked
    }
  }, [])

  const value = useMemo<Ctx>(
    () => ({
      locale: want,
      setLocale,
      t: (key, vars) => translate(locale, dict, key, vars),
      bytes: (n) => formatBytes(locale, n),
    }),
    [want, locale, dict, setLocale],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
