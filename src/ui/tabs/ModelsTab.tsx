import type { ComponentProps } from 'react'
import { SystemCheck } from '../SystemCheck'
import { ModelManager } from '../ModelManager'

export function ModelsTab(p: ComponentProps<typeof SystemCheck>) {
  return (
    <div className="grid">
      <SystemCheck {...p} />
      <ModelManager gpu={p.gpu} device={p.device} />
    </div>
  )
}
