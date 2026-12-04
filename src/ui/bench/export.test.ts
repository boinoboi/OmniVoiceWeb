import { describe, expect, it } from 'vitest'
import { toCsv, toSummary } from './export'
import { parseUa } from './device'
import type { BenchRun } from './types'

const run: BenchRun = {
  id: 'r1',
  at: '2026-12-05T10:00:00.000Z',
  peakMB: 512.4,
  device: {
    ua: 'x', browser: 'Chrome 126', os: 'Android 14', model: 'Pixel 8', gpu: 'arm mali',
    gpuAvailable: true, backend: 'webgpu', deviceMemoryGB: 8, cores: 8, memMethod: 'n/a',
    crossOriginIsolated: false,
  },
  rows: [
    { test: 'tts', model: 'omnivoice-int4', sentence: 'en', status: 'ok', loadMs: 1200.4, ttfaMs: 800, totalMs: 4000, audioS: 2.5, rtf: 1.6 },
    { test: 'asr', model: 'asr-tiny', sentence: 'hi-en', status: 'ok', totalMs: 900, wer: 0.25, text: 'say "hi", there' },
    { test: 'mt', model: 'mt-lite', sentence: '-', status: 'skipped', note: 'Not downloaded' },
  ],
}

describe('toCsv', () => {
  const lines = toCsv([run]).trimEnd().split('\r\n')
  it('has header plus one line per row', () => {
    expect(lines.length).toBe(1 + 3)
    expect(lines[0].startsWith('run,date,os,model')).toBe(true)
  })
  it('leaves undefined empty and rounds numbers', () => {
    expect(lines[1]).toContain(',1200.4,800,4000,2.5,1.6,,')
  })
  it('quotes commas, quotes and newlines', () => {
    expect(toCsv([run])).toContain('"say ""hi"", there"')
    const nl = { ...run, rows: [{ ...run.rows[0], text: 'a\nb' }] }
    expect(toCsv([nl])).toContain('"a\nb"')
  })
  it('marks skipped rows', () => {
    expect(toCsv([run])).toContain('mt,mt-lite,-,skipped,Not downloaded')
  })
})

describe('toSummary', () => {
  it('lists device, ok and skipped rows', () => {
    const s = toSummary(run)
    expect(s).toContain('Pixel 8 | Android 14 | Chrome 126')
    expect(s).toContain('RTF 1.60')
    expect(s).toContain('MT mt-lite [-]: skipped (Not downloaded)')
  })
})

describe('parseUa', () => {
  it('parses Android Chrome', () => {
    expect(
      parseUa('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'),
    ).toEqual({ browser: 'Chrome 126', os: 'Android 14', model: 'Pixel 8' })
  })
  it('parses iPhone Safari', () => {
    expect(
      parseUa('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'),
    ).toEqual({ browser: 'Safari 17', os: 'iOS 17.5', model: 'iPhone' })
  })
  it('parses desktop Linux Chrome', () => {
    expect(parseUa('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toEqual({
      browser: 'Chrome 131', os: 'Linux', model: 'Desktop',
    })
  })
})
