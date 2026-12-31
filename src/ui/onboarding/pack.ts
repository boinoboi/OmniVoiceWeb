import { bytesForDevice } from '../../engine/manifest'
import { getLanguage } from '../../engine/languages'
import { getSpeechModel, routeTranslation } from '../../engine/speech/models'

export type Feature = 'speak' | 'listen' | 'translate' | 'converse'
export type ItemKind = 'omni' | 'system' | 'asr' | 'mt' | 'nllb'

export interface PackCaps {
  webgpu: boolean
  shaderF16?: boolean
  memoryGB?: number
  freeMB?: number
}

export type AsrTier = 'asr-tiny' | 'asr-standard' | 'asr-best'

export interface PackItem {
  id: string
  kind: ItemKind
  mb: number
  cacheKey: string
  modelId?: string
  src?: string
  tgt?: string
}

export interface PackPlan {
  items: PackItem[]
  totalMB: number
  lowEnd: boolean
  missing: string[]
  overQuota: boolean
}

export interface PackChoice {
  langs: string[]
  features: Feature[]
  acceptNllb: boolean
}

export const isLowEnd = (c: PackCaps) => !c.webgpu || (c.memoryGB !== undefined && c.memoryGB <= 4)

// Best needs WebGPU f16 on a non-low-end device; standard once a non-English language is chosen; else tiny.
export const recommendedAsrTier = (c: PackCaps, langs: readonly string[]): AsrTier =>
  c.shaderF16 && !isLowEnd(c) ? 'asr-best' : langs.some((l) => l !== 'en') ? 'asr-standard' : 'asr-tiny'

export const effectiveFeatures = (f: readonly Feature[]) => {
  const s = new Set<Feature>(f)
  if (s.has('converse')) ['speak', 'listen', 'translate'].forEach((x) => s.add(x as Feature))
  return s
}

const mbOf = (id: string) => getSpeechModel(id)?.approxMB ?? 0

export function planPack(caps: PackCaps, choice: PackChoice): PackPlan {
  const low = isLowEnd(caps)
  const f = effectiveFeatures(choice.features)
  const items: PackItem[] = []
  const missing: string[] = []
  if (f.has('speak')) {
    items.push(
      low
        ? { id: 'system', kind: 'system', mb: 0, cacheKey: 'system' }
        : { id: 'omni', kind: 'omni', mb: Math.round(bytesForDevice('webgpu', 'lite') / 1_000_000), cacheKey: 'omni' },
    )
  }
  if (f.has('listen')) {
    const modelId = recommendedAsrTier(caps, choice.langs)
    items.push({ id: modelId, kind: 'asr', mb: mbOf(modelId), cacheKey: getSpeechModel(modelId)?.hfId ?? modelId, modelId })
  }
  if (f.has('translate')) {
    const seen = new Set<string>()
    const others = choice.langs.filter((l) => l !== 'en' && getLanguage(l))
    for (const l of others) {
      const legs = [routeTranslation('en', l, 'opus'), routeTranslation(l, 'en', 'opus')]
      if (legs.some((x) => !x) && getLanguage(l)?.flores) missing.push(l)
      for (const leg of legs.flatMap((x) => x ?? [])) {
        if (seen.has(leg.hfId)) continue
        seen.add(leg.hfId)
        items.push({ id: leg.hfId, kind: 'mt', mb: mbOf('mt-lite'), cacheKey: leg.hfId, src: leg.src, tgt: leg.tgt })
      }
    }
    if (missing.length && choice.acceptNllb) {
      const hfId = getSpeechModel('mt-global')?.hfId ?? ''
      items.push({ id: 'nllb', kind: 'nllb', mb: mbOf('mt-global'), cacheKey: hfId, src: 'en', tgt: missing[0] })
    }
  }
  const totalMB = items.reduce((s, i) => s + i.mb, 0)
  return {
    items,
    totalMB,
    lowEnd: low,
    missing,
    overQuota: caps.freeMB !== undefined && totalMB > caps.freeMB * 0.8,
  }
}

export type Readiness = 'ready' | 'partial' | 'none'

export interface CacheView {
  cached: ReadonlySet<string>
  systemVoice: boolean
}

const grade = (have: number, need: number): Readiness =>
  need === 0 ? 'none' : have >= need ? 'ready' : have > 0 ? 'partial' : 'none'

export function computeReadiness(plan: PackPlan | null, view: CacheView): Record<Feature, Readiness> {
  const have = (k: ItemKind[]) => (plan?.items ?? []).filter((i) => k.includes(i.kind))
  const hit = (list: PackItem[]) => list.filter((i) => view.cached.has(i.cacheKey)).length
  const anyAsr = [...view.cached].some((k) => k.includes('whisper'))
  const asr = have(['asr'])
  const mt = have(['mt', 'nllb'])
  const speak: Readiness =
    view.cached.has('omni') || view.systemVoice ? 'ready' : 'none'
  const listen: Readiness = asr.length ? grade(hit(asr), asr.length) : anyAsr ? 'ready' : 'none'
  const anyMt = [...view.cached].some((k) => k.includes('opus-mt') || k.includes('nllb'))
  const translate: Readiness = mt.length ? grade(hit(mt), mt.length) : anyMt ? 'partial' : 'none'
  const order: Readiness[] = ['none', 'partial', 'ready']
  const converse = order[Math.min(...[speak, listen, translate].map((r) => order.indexOf(r)))]
  return { speak, listen, translate, converse }
}

export const packComplete = (plan: PackPlan | null, view: CacheView): boolean =>
  !!plan &&
  plan.items.length > 0 &&
  plan.items.every((i) => (i.kind === 'system' ? view.systemVoice : view.cached.has(i.cacheKey)))

export type OfflineStatus = 'ready' | 'online' | 'offline'

export const offlineStatus = (complete: boolean, online: boolean): OfflineStatus =>
  complete ? 'ready' : online ? 'online' : 'offline'

const KEY = 'ov.pack'

export interface StoredPack {
  state: 'done' | 'skipped'
  plan?: PackPlan
  choice?: PackChoice
}

export const loadPack = (): StoredPack | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as StoredPack | null
  } catch {
    return null
  }
}

export const savePack = (p: StoredPack | null) => {
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p))
    else localStorage.removeItem(KEY)
  } catch {
    // storage blocked: onboarding shows again, harmless
  }
  window.dispatchEvent(new Event('ov:pack'))
}

// The listening model the offline pack downloaded, or null when the pack has none.
export const packAsrTier = (): AsrTier | null => {
  const ids = loadPack()?.plan?.items.map((i) => i.id) ?? []
  return (['asr-best', 'asr-standard', 'asr-tiny'] as const).find((t) => ids.includes(t)) ?? null
}

// Listen and Converse first-use default. A saved choice always wins, then whatever is already on the device, so nobody
// is asked for a new download while offline. A lone tiny model is only used past English when there is no connection.
export const pickAsrTier = (
  saved: AsrTier | '' | undefined,
  caps: PackCaps,
  langs: readonly string[],
  cached: AsrTier | null = null,
  online = true,
): AsrTier => {
  const want = recommendedAsrTier(caps, langs)
  const have = cached === 'asr-tiny' && want !== 'asr-tiny' && online ? null : cached
  return saved || packAsrTier() || have || want
}
