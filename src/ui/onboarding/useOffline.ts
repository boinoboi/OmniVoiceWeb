import { useCallback, useEffect, useState } from 'react'
import { cachedBytes as omniBytes, inspectCache, isCacheSupported } from '../../engine/cache'
import { cachedBytes } from '../../engine/speech/storage'
import { useOnline } from '../shell/useHashRoute'
import {
  computeReadiness,
  loadPack,
  offlineStatus,
  packComplete,
  type CacheView,
  type StoredPack,
} from './pack'

const TF_CACHE = 'transformers-cache'

export const hasSystemSpeech = () =>
  typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'

async function readCached(): Promise<{ keys: Set<string>; usedBytes: number }> {
  const keys = new Set<string>()
  let usedBytes = 0
  if (!isCacheSupported()) return { keys, usedBytes }
  if ((await inspectCache('lite', 'webgpu')).every((x) => x.cached)) keys.add('omni')
  usedBytes += await omniBytes()
  if (await caches.has(TF_CACHE)) {
    const cache = await caches.open(TF_CACHE)
    for (const r of await cache.keys()) {
      const m = /huggingface\.co\/([^/]+\/[^/]+)\/resolve/.exec(r.url)
      if (m) keys.add(m[1])
    }
    usedBytes += await cachedBytes()
  }
  return { keys, usedBytes }
}

export function useOffline() {
  const online = useOnline()
  const [stored, setStored] = useState<StoredPack | null>(loadPack)
  const [view, setView] = useState<CacheView>({ cached: new Set(), systemVoice: hasSystemSpeech() })
  const [usedBytes, setUsedBytes] = useState(0)
  const [checked, setChecked] = useState(false)

  const refresh = useCallback(
    () =>
      readCached()
        .catch(() => ({ keys: new Set<string>(), usedBytes: 0 }))
        .then((r) => {
          setStored(loadPack())
          setView({ cached: r.keys, systemVoice: hasSystemSpeech() })
          setUsedBytes(r.usedBytes)
          setChecked(true)
        }),
    [],
  )

  useEffect(() => {
    const on = () => void refresh()
    on()
    window.addEventListener('ov:pack', on)
    window.addEventListener('focus', on)
    window.addEventListener('hashchange', on)
    return () => {
      window.removeEventListener('ov:pack', on)
      window.removeEventListener('focus', on)
      window.removeEventListener('hashchange', on)
    }
  }, [refresh])

  const plan = stored?.plan ?? null
  const complete = checked && packComplete(plan, view)
  return {
    stored,
    plan,
    view,
    usedBytes,
    checked,
    readiness: computeReadiness(plan, view),
    complete,
    status: offlineStatus(complete, online),
    refresh,
  }
}
