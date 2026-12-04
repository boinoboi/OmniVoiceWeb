import { getLanguage } from '../../engine/languages'
import { routeTranslation, type MtEngine } from '../../engine/speech/models'

export type Side = 'a' | 'b'
export type Stage = 'idle' | 'listening' | 'understanding' | 'translating' | 'speaking'
export type ErrorKind = 'mic' | 'empty' | 'pair' | 'offline' | 'other'

export interface Turn {
  id: string
  conv: string
  at: number
  side: Side
  src: string
  tgt: string
  text: string
  translation: string
  voice: string
  ms: Partial<Record<Stage, number>>
}

export interface Run {
  stage: Stage
  side: Side | null
  since: number
  done: Partial<Record<Stage, number>>
  error: ErrorKind | null
  detail: string
}

export type RunAction =
  | { type: 'start'; side: Side; now: number }
  | { type: 'stage'; stage: Stage; now: number }
  | { type: 'fail'; kind: ErrorKind; detail?: string }
  | { type: 'reset' }

export const idleRun: Run = { stage: 'idle', side: null, since: 0, done: {}, error: null, detail: '' }

export function runReducer(state: Run, a: RunAction): Run {
  switch (a.type) {
    case 'start':
      return { stage: 'listening', side: a.side, since: a.now, done: {}, error: null, detail: '' }
    case 'stage': {
      const done = state.stage === 'idle' ? state.done : { ...state.done, [state.stage]: a.now - state.since }
      return { ...state, stage: a.stage, since: a.now, done }
    }
    case 'fail':
      return { ...idleRun, side: state.side, done: state.done, error: a.kind, detail: a.detail ?? '' }
    case 'reset':
      return idleRun
  }
}

export const stageMs = (run: Run, stage: Stage, now: number): number | null =>
  run.stage === stage ? Math.max(0, now - run.since) : (run.done[stage] ?? null)

export const other = (s: Side): Side => (s === 'a' ? 'b' : 'a')

export const isLowEnd = (deviceMemory: number | undefined, webgpu: boolean): boolean =>
  (deviceMemory !== undefined && deviceMemory <= 4) || !webgpu

export const pickEngine = (a: string, b: string, forceGlobal: boolean): MtEngine => {
  if (forceGlobal) return 'nllb'
  return routeTranslation(a, b, 'opus') && routeTranslation(b, a, 'opus') ? 'opus' : 'nllb'
}

export const pairSupported = (a: string, b: string, engine: MtEngine): boolean =>
  !!routeTranslation(a, b, engine) && !!routeTranslation(b, a, engine)

export const hfIdsFor = (a: string, b: string, engine: MtEngine): string[] => [
  ...new Set([...(routeTranslation(a, b, engine) ?? []), ...(routeTranslation(b, a, engine) ?? [])].map((l) => l.hfId)),
]

export const classifyError = (message: string, online: boolean): ErrorKind => {
  const m = message.toLowerCase()
  if (m.includes('permission') || m.includes('microphone')) return 'mic'
  if (!online || m.includes('failed to fetch') || m.includes('network') || m.includes('load failed')) return 'offline'
  return 'other'
}

export interface VoiceLike {
  lang: string
  name: string
  localService: boolean
}

const norm = (l: string) => l.toLowerCase().replace('_', '-')

export function pickVoice<T extends VoiceLike>(voices: readonly T[], lang: string): T | null {
  const base = norm(lang).split('-')[0]
  const hits = voices.filter((v) => norm(v.lang).split('-')[0] === base)
  return hits.find((v) => v.localService) ?? hits[0] ?? null
}

export type VoiceMode = 'natural' | 'system'

export const resolveVoice = (
  mode: VoiceMode,
  naturalReady: boolean,
  systemVoice: VoiceLike | null,
): 'natural' | 'system' | 'none' =>
  mode === 'natural' && naturalReady ? 'natural' : systemVoice ? 'system' : 'none'

export const lastTextFor = (turns: readonly Turn[], side: Side, lang: string): { text: string; own: boolean } | null => {
  for (let i = turns.length - 1; i >= 0; i--) {
    const t = turns[i]
    if (t.side === side) return { text: t.text, own: true }
    if (t.tgt === lang) return { text: t.translation, own: false }
  }
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const name = (code: string) => getLanguage(code)?.name ?? code

export function formatExport(turns: readonly Turn[]): string {
  if (turns.length === 0) return ''
  const lines = [`OmniVoice conversation, ${stamp(turns[0].at)}`, '']
  for (const t of turns) {
    lines.push(`[${stamp(t.at).slice(11)}] ${name(t.src)}: ${t.text}`)
    lines.push(`        ${name(t.tgt)}: ${t.translation}`)
  }
  return lines.join('\n') + '\n'
}

export interface ConvSummary {
  conv: string
  at: number
  count: number
  langs: string
  preview: string
}

export function groupConversations(turns: readonly Turn[]): ConvSummary[] {
  const map = new Map<string, Turn[]>()
  for (const t of turns) map.set(t.conv, [...(map.get(t.conv) ?? []), t])
  return [...map.entries()]
    .map(([conv, list]) => {
      const sorted = [...list].sort((x, y) => x.at - y.at)
      return {
        conv,
        at: sorted[0].at,
        count: sorted.length,
        langs: `${name(sorted[0].src)} / ${name(sorted[0].tgt)}`,
        preview: sorted[0].text,
      }
    })
    .sort((x, y) => y.at - x.at)
}
