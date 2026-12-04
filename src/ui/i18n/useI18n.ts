import { createContext, useContext } from 'react'
import type { Locale, TKey, Vars } from './core'

export interface Ctx {
  locale: Locale
  setLocale: (l: Locale) => void
  t: (key: TKey, vars?: Vars) => string
  bytes: (n: number) => string
}

export const I18nContext = createContext<Ctx | null>(null)

function useI18n(): Ctx {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('I18nProvider missing')
  return ctx
}

export const useT = () => useI18n().t
export const useBytes = () => useI18n().bytes
export const useLocale = () => {
  const { locale, setLocale } = useI18n()
  return { locale, setLocale }
}
