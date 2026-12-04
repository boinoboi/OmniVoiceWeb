import type { Language } from '../../engine/languages'

const INDIAN = new Set([
  'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'pa', 'or', 'as', 'ur', 'ne', 'sa', 'sd',
  'mai', 'ks', 'sat', 'kok', 'doi', 'brx', 'mni',
])

export const groupLanguages = (list: readonly Language[]) => ({
  indian: list.filter((l) => INDIAN.has(l.code)),
  world: list.filter((l) => !INDIAN.has(l.code)),
})

export const languageLabel = (l: Language): string =>
  l.native === l.name ? l.name : `${l.native} · ${l.name}`
