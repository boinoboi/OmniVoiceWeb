import type { BenchRun } from './types'

const COLUMNS = [
  'run', 'date', 'os', 'model', 'browser', 'gpu', 'deviceMemoryGB', 'cores', 'memMethod',
  'test', 'modelId', 'sentence', 'status', 'note', 'backend', 'loadMs', 'ttfaMs', 'totalMs',
  'audioS', 'rtf', 'wer', 'peakMB', 'text',
] as const

const cell = (v: unknown): string => {
  if (v === undefined || v === null) return ''
  const s = typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(runs: readonly BenchRun[]): string {
  const lines = [COLUMNS.join(',')]
  for (const r of runs) {
    const d = r.device
    for (const w of r.rows) {
      lines.push(
        [
          r.id, r.at, d.os, d.model, d.browser, d.gpu, d.deviceMemoryGB, d.cores, d.memMethod,
          w.test, w.model, w.sentence, w.status, w.note, w.backend, w.loadMs, w.ttfaMs, w.totalMs,
          w.audioS, w.rtf, w.wer, w.peakMB, w.text,
        ]
          .map(cell)
          .join(','),
      )
    }
  }
  return lines.join('\r\n') + '\r\n'
}

const f = (v: number | undefined, d = 0) => (v === undefined ? '-' : v.toFixed(d))

export function toSummary(run: BenchRun): string {
  const d = run.device
  const out = [
    `OmniVoice Web benchmark ${run.at}`,
    `${d.model} | ${d.os} | ${d.browser}`,
    `GPU: ${d.gpu} | backend: ${d.backend} | RAM: ${d.deviceMemoryGB ?? 'n/a'} GB | cores: ${d.cores ?? 'n/a'}`,
    `Peak memory: ${run.peakMB === undefined ? 'n/a' : `${f(run.peakMB, 0)} MB`} (${d.memMethod})`,
  ]
  for (const w of run.rows) {
    const head = `${w.test.toUpperCase()} ${w.model} [${w.sentence}]`
    if (w.status !== 'ok') out.push(`${head}: ${w.status}${w.note ? ` (${w.note})` : ''}`)
    else
      out.push(
        `${head}: load ${f(w.loadMs)} ms, TTFA ${f(w.ttfaMs)} ms, total ${f(w.totalMs)} ms, audio ${f(w.audioS, 2)} s, RTF ${f(w.rtf, 2)}${w.wer === undefined ? '' : `, WER ${f(w.wer, 2)}`}`,
      )
  }
  return out.join('\n')
}
