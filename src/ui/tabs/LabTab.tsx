import type { ComponentProps } from 'react'
import { EngineLab } from '../EngineLab'
import { Dashboard } from '../Dashboard'

export function LabTab({ gpu }: ComponentProps<typeof EngineLab>) {
  return (
    <div className="grid">
      <EngineLab gpu={gpu} />
      <Dashboard />
    </div>
  )
}
