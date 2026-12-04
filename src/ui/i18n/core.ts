import { en, type Dict, type Key, type Plural } from './en'

export type TKey = Key extends infer K ? (K extends `${infer B}.${Plural}` ? B : K) : never
export type Vars = Record<string, string | number>

export const LOCALES = [
  { code: 'en', name: 'English', rtl: false },
  { code: 'hi', name: 'हिन्दी', rtl: false },
  { code: 'mr', name: 'मराठी', rtl: false },
  { code: 'bn', name: 'বাংলা', rtl: false },
  { code: 'ta', name: 'தமிழ்', rtl: false },
  { code: 'te', name: 'తెలుగు', rtl: false },
  { code: 'gu', name: 'ગુજરાતી', rtl: false },
  { code: 'kn', name: 'ಕನ್ನಡ', rtl: false },
  { code: 'ml', name: 'മലയാളം', rtl: false },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', rtl: false },
  { code: 'ur', name: 'اردو', rtl: true },
  { code: 'es', name: 'Español', rtl: false },
  { code: 'fr', name: 'Français', rtl: false },
  { code: 'ar', name: 'العربية', rtl: true },
  { code: 'zh-Hans', name: '简体中文', rtl: false },
  { code: 'pt', name: 'Português', rtl: false },
  { code: 'ru', name: 'Русский', rtl: false },
  { code: 'de', name: 'Deutsch', rtl: false },
  { code: 'ja', name: '日本語', rtl: false },
  { code: 'sw', name: 'Kiswahili', rtl: false },
] as const

export type Locale = (typeof LOCALES)[number]['code']

export const isLocale = (v: unknown): v is Locale => LOCALES.some((l) => l.code === v)

export function pickLocale(languages: readonly string[]): Locale {
  for (const tag of languages) {
    const lower = tag.toLowerCase()
    const exact = LOCALES.find((l) => l.code.toLowerCase() === lower)
    if (exact) return exact.code
    const primary = lower.split('-')[0]
    const hit = LOCALES.find((l) => l.code.toLowerCase().split('-')[0] === primary)
    if (hit) return hit.code
  }
  return 'en'
}

export function translate(locale: Locale, dict: Dict, key: TKey, vars?: Vars): string {
  const d = dict as Record<string, string | undefined>
  const e = en as Record<string, string>
  const k = key as string
  const candidates: (string | undefined)[] = []
  if (typeof vars?.count === 'number') {
    const rule = new Intl.PluralRules(locale).select(vars.count)
    const enRule = new Intl.PluralRules('en').select(vars.count)
    candidates.push(d[`${k}.${rule}`], d[`${k}.other`], e[`${k}.${enRule}`], e[`${k}.other`])
  }
  candidates.push(d[k], e[k])
  const msg = candidates.find((m) => m !== undefined) ?? k
  if (!vars) return msg
  const nf = new Intl.NumberFormat(locale)
  return msg.replace(/\{(\w+)\}/g, (m, name: string) => {
    const v = vars[name]
    return v === undefined ? m : typeof v === 'number' ? nf.format(v) : v
  })
}

const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

export function formatBytes(locale: Locale, bytes: number): string {
  let value = bytes
  let i = 0
  while (value >= 1024 && i < UNITS.length - 1) {
    value /= 1024
    i++
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: UNITS[i],
    unitDisplay: 'short',
    maximumFractionDigits: i === 0 || value >= 100 ? 0 : 1,
  }).format(value)
}

export const loaders: Record<Exclude<Locale, 'en'>, () => Promise<{ default: Dict }>> = {
  hi: () => import('./locales/hi'),
  mr: () => import('./locales/mr'),
  bn: () => import('./locales/bn'),
  ta: () => import('./locales/ta'),
  te: () => import('./locales/te'),
  gu: () => import('./locales/gu'),
  kn: () => import('./locales/kn'),
  ml: () => import('./locales/ml'),
  pa: () => import('./locales/pa'),
  ur: () => import('./locales/ur'),
  es: () => import('./locales/es'),
  fr: () => import('./locales/fr'),
  ar: () => import('./locales/ar'),
  'zh-Hans': () => import('./locales/zh-Hans'),
  pt: () => import('./locales/pt'),
  ru: () => import('./locales/ru'),
  de: () => import('./locales/de'),
  ja: () => import('./locales/ja'),
  sw: () => import('./locales/sw'),
}

export type RichPart = { tag: 'b' | 'code' | null; text: string }

export function parseRich(s: string): RichPart[] {
  const out: RichPart[] = []
  let last = 0
  for (const m of s.matchAll(/<(b|code)>(.*?)<\/\1>/gs)) {
    if (m.index > last) out.push({ tag: null, text: s.slice(last, m.index) })
    out.push({ tag: m[1] as 'b' | 'code', text: m[2] })
    last = m.index + m[0].length
  }
  if (last < s.length) out.push({ tag: null, text: s.slice(last) })
  return out
}
