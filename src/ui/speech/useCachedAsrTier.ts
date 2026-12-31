import { useEffect, useState } from 'react'
import { getSpeechModel } from '../../engine/speech/models'
import { isModelCached } from '../../engine/speech/storage'
import type { AsrTier } from '../onboarding/pack'

// The best listening model already downloaded that this device can run.
export function useCachedAsrTier(webgpu: boolean): AsrTier | null {
  const [tier, setTier] = useState<AsrTier | null>(null)
  useEffect(() => {
    let live = true
    const tiers: AsrTier[] = webgpu ? ['asr-best', 'asr-standard', 'asr-tiny'] : ['asr-standard', 'asr-tiny']
    const check = () =>
      void Promise.all(tiers.map((t) => isModelCached(getSpeechModel(t)!.hfId).catch(() => false))).then(
        (has) => live && setTier(tiers.find((_, i) => has[i]) ?? null),
      )
    check()
    window.addEventListener('ov:storage', check)
    return () => {
      live = false
      window.removeEventListener('ov:storage', check)
    }
  }, [webgpu])
  return tier
}
