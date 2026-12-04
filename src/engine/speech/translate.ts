import { pipeline, type ProgressCallback } from '@huggingface/transformers'
import { getLanguage } from '../languages'
import { getSpeechModel, routeTranslation, type MtEngine, type SpeechDevice } from './models'

type MtPipe = Awaited<ReturnType<typeof createPipe>>

const createPipe = (hfId: string, dtype: unknown, device: SpeechDevice, cb?: ProgressCallback) =>
  pipeline('translation', hfId, { dtype: dtype as never, device: device as never, progress_callback: cb })

const MAX_ALIVE = 2
const alive = new Map<string, MtPipe>()

const loading = new Map<string, Promise<MtPipe>>()

const getPipe = (
  hfId: string,
  engine: MtEngine,
  device: SpeechDevice,
  cb?: ProgressCallback,
): Promise<MtPipe> => {
  const hit = alive.get(hfId)
  if (hit) {
    alive.delete(hfId)
    alive.set(hfId, hit)
    return Promise.resolve(hit)
  }
  const pending = loading.get(hfId)
  if (pending) return pending
  const p = (async () => {
    while (alive.size >= MAX_ALIVE) {
      const oldest = alive.keys().next().value as string
      const old = alive.get(oldest)
      alive.delete(oldest)
      await old?.dispose()
    }
    const model = getSpeechModel(engine === 'nllb' ? 'mt-global' : 'mt-lite')!
    const pipe = await createPipe(hfId, model.dtype[device], device, cb)
    alive.set(hfId, pipe)
    return pipe
  })().finally(() => loading.delete(hfId))
  loading.set(hfId, p)
  return p
}

const SPACELESS = new Set(['Hans', 'Hant', 'Jpan', 'Thai', 'Khmr', 'Laoo', 'Mymr'])

const hardSplit = (part: string, max: number): string[] => {
  const out: string[] = []
  let rest = part
  while (rest.length > max) {
    const cut = rest.lastIndexOf(' ', max)
    const at = cut > 0 ? cut : max
    out.push(rest.slice(0, at))
    rest = rest.slice(at).trimStart()
  }
  if (rest) out.push(rest)
  return out
}

export const splitSentences = (text: string, maxChars = 400): string[] => {
  const parts = (text.match(/[^.!?。！？।॥\n]+[.!?。！？।॥]*\s*/g) ?? [text]).flatMap((p) =>
    p.length > maxChars ? hardSplit(p, maxChars) : [p],
  )
  const out: string[] = []
  let cur = ''
  for (const p of parts) {
    if (cur && cur.length + p.length > maxChars) {
      out.push(cur.trim())
      cur = ''
    }
    cur += p
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

export const translate = async (
  text: string,
  src: string,
  tgt: string,
  engine: MtEngine,
  onProgress?: ProgressCallback,
  device: SpeechDevice = 'wasm',
): Promise<string> => {
  const legs = routeTranslation(src, tgt, engine)
  if (!legs) throw new Error(`No ${engine} route for ${src} -> ${tgt}`)
  let current = text
  for (const leg of legs) {
    const pipe = await getPipe(leg.hfId, engine, device, onProgress)
    const opts =
      engine === 'nllb'
        ? { src_lang: getLanguage(leg.src)!.flores!, tgt_lang: getLanguage(leg.tgt)!.flores! }
        : {}
    const outs: string[] = []
    for (const s of splitSentences(current)) {
      const r = await pipe(s, { max_new_tokens: 512, ...opts } as never)
      outs.push(((Array.isArray(r) ? r[0] : r) as { translation_text: string }).translation_text)
    }
    current = outs.join(SPACELESS.has(getLanguage(leg.tgt)!.script) ? '' : ' ')
  }
  return current
}

export const disposeTranslators = async (): Promise<void> => {
  const ps = [...alive.values()]
  alive.clear()
  await Promise.all(ps.map((p) => p.dispose()))
}

export const translatorsLoaded = (): boolean => alive.size > 0
