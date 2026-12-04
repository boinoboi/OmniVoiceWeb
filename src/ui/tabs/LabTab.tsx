import type { ComponentProps } from 'react'
import { EngineLab } from '../EngineLab'
import { Dashboard } from '../Dashboard'
import { BenchPanel } from '../bench/BenchPanel'

export function LabTab({ gpu }: ComponentProps<typeof EngineLab>) {
  return (
    <div className="grid">
      <BenchPanel gpu={gpu} />
      <EngineLab gpu={gpu} />
      <Dashboard />
    </div>
  )
}
