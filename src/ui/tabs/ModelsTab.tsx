import type { ComponentProps } from 'react'
import { SystemCheck } from '../SystemCheck'
import { ModelManager } from '../ModelManager'
import { OfflinePanel } from '../onboarding/OfflinePanel'
import { SpeechModels } from '../speech/SpeechModels'

export function ModelsTab(p: ComponentProps<typeof SystemCheck>) {
  return (
    <div className="grid">
      <OfflinePanel />
      <SystemCheck {...p} />
      <ModelManager gpu={p.gpu} device={p.device} />
      <SpeechModels />
    </div>
  )
}
