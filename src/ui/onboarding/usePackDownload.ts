import { useCallback, useEffect, useRef, useState } from 'react'
import { ModelDownloader, inspectCache } from '../../engine/cache'
import { isModelCached } from '../../engine/speech/storage'
import { useSpeech } from '../useSpeech'
import { savePack, type PackChoice, type PackItem, type PackPlan } from './pack'

export type ItemState = 'pending' | 'active' | 'done' | 'cached' | 'error'

const isAbort = (e: unknown) =>
  (e instanceof DOMException && e.name === 'AbortError') || (e instanceof Error && e.message === 'cancelled')

export function usePackDownload() {
  const speech = useSpeech()
  const [states, setStates] = useState<Record<string, ItemState>>({})
  const [frac, setFrac] = useState(0)
  const [pct, setPct] = useState(0)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [failed, setFailed] = useState(false)
  const stop = useRef(false)
  const abort = useRef<AbortController | null>(null)
  const files = useRef(new Map<string, [number, number]>())
  const { progress, load, translate, dispose, cancel: cancelSpeech } = speech

  useEffect(() => {
    if (!progress?.total) return
    files.current.set(progress.file, [progress.loaded, progress.total])
    let l = 0
    let t = 0
    for (const [a, b] of files.current.values()) {
      l += a
      t += b
    }
    if (t) setFrac(Math.min(1, l / t))
  }, [progress])

  const fetchItem = useCallback(
    async (item: PackItem) => {
      if (item.kind === 'system') return
      if (item.kind === 'omni') {
        abort.current = new AbortController()
        await new ModelDownloader({
          concurrency: 2,
          signal: abort.current.signal,
          onUpdate: (u) => setFrac(u.overallTotal ? u.overallLoaded / u.overallTotal : 0),
        }).run('lite', 'webgpu')
      } else if (item.kind === 'asr') await load(item.modelId ?? '')
      else await translate('Hello.', item.src ?? 'en', item.tgt ?? 'hi', item.kind === 'nllb' ? 'nllb' : 'opus')
    },
    [load, translate],
  )

  const alreadyCached = (item: PackItem) =>
    item.kind === 'system'
      ? Promise.resolve(true)
      : item.kind === 'omni'
        ? inspectCache('lite', 'webgpu').then((s) => s.every((x) => x.cached))
        : isModelCached(item.cacheKey)

  const run = useCallback(
    async (plan: PackPlan, choice: PackChoice) => {
      stop.current = false
      setRunning(true)
      setStopped(false)
      setFailed(false)
      setFinished(false)
      const st: Record<string, ItemState> = Object.fromEntries(plan.items.map((i) => [i.id, 'pending']))
      const set = (id: string, s: ItemState) => {
        st[id] = s
        setStates({ ...st })
        const doneMB = plan.items.filter((i) => st[i.id] === 'done' || st[i.id] === 'cached').reduce((a, i) => a + i.mb, 0)
        setPct(plan.totalMB ? doneMB / plan.totalMB : 1)
      }
      setStates(st)
      let bad = false
      for (const item of plan.items) {
        if (stop.current) break
        set(item.id, 'active')
        files.current.clear()
        setFrac(0)
        try {
          if (await alreadyCached(item)) set(item.id, 'cached')
          else {
            await fetchItem(item)
            set(item.id, 'done')
          }
        } catch (e) {
          const stoppedByUser = isAbort(e) || stop.current
          set(item.id, stoppedByUser ? 'pending' : 'error')
          if (stoppedByUser) break
          bad = true
        }
      }
      dispose()
      setRunning(false)
      if (stop.current) setStopped(true)
      else if (bad) setFailed(true)
      else {
        setPct(1)
        setFinished(true)
        savePack({ state: 'done', plan, choice })
      }
    },
    [fetchItem, dispose],
  )

  const cancel = useCallback(() => {
    stop.current = true
    abort.current?.abort()
    cancelSpeech()
  }, [cancelSpeech])

  return { states, frac, pct, running, finished, stopped, failed, run, cancel }
}
