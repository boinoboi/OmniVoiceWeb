import { useCallback } from 'react'
import type { TKey, Vars } from './i18n/core'
import { useT } from './i18n/useI18n'

const EXACT: Record<string, TKey> = {
  'Checking device capabilities…': 'msg.checking',
  'WebGPU is unavailable. Generation will fall back to CPU (WASM) and be far slower.': 'msg.noWebgpu',
  'On iPhone/iPad, WebGPU needs iOS 18 or newer in Safari.': 'msg.ios',
  'This GPU reports a small max buffer size. Large int4 weights may fail to load on this device.': 'msg.smallBuffer',
  'The Full (voice cloning) profile is large and may be unstable on phones. Lite is recommended on mobile.': 'msg.bigMobile',
  'This device looks capable of running the engine locally.': 'msg.capable',
  'No browser environment': 'msg.errNoBrowser',
  'navigator.gpu is undefined — this browser does not expose WebGPU': 'msg.errNoGpuApi',
  'requestAdapter() returned no adapter (WebGPU present but no compatible GPU/driver)': 'msg.errNoAdapter',
  download: 'msg.stDownload',
  load: 'msg.stLoad',
  tokenize: 'msg.stTokenize',
  generate: 'msg.stGenerate',
  decode: 'msg.stDecode',
  clone: 'msg.stClone',
  done: 'msg.stDone',
  'audio decoder': 'msg.dDecoder',
  'self-test': 'msg.dTest',
  'decoder self-test': 'msg.dTest',
  'encoding reference…': 'msg.dRef',
  'Released models — GPU memory freed after idling': 'msg.released',
  'Microphone permission denied. Allow it in your browser settings, then try again.': 'msg.micDenied',
  'No microphone found on this device.': 'msg.micNone',
  'Could not start the microphone.': 'msg.micFail',
  'Recording too short. Hold on a little longer.': 'msg.micShort',
  'Microphone is not available here. It needs a secure (https) page.': 'msg.micInsecure',
  'Could not read this audio file.': 'msg.audioFail',
  'Could not read this audio file. Try WAV, MP3 or M4A.': 'msg.audioFail',
  'checking model cache…': 'msg.pCache',
  'running forward pass…': 'msg.pRun',
}

const PATTERNS: [RegExp, TKey, (m: RegExpMatchArray) => Vars][] = [
  [/~(\d+(?:\.\d+)?) GB RAM/, 'msg.lowRam', (m) => ({ gb: m[1] })],
  [/^(.+) encoder$/, 'msg.dEncoder', (m) => ({ name: m[1] })],
  [/^part (\d+)\/(\d+)$/, 'msg.dPart', (m) => ({ i: m[1], n: m[2] })],
  [/^(\d+) frames masked$/, 'msg.dLeft', (m) => ({ count: Number(m[1]) })],
  [/^WebGPU failed \(/, 'msg.gpuFailed', () => ({})],
  [/^Generation stalled/, 'msg.stalled', () => ({})],
  [/^Whisper does not support language: (.+)$/, 'msg.asrLang', (m) => ({ lang: m[1] })],
  [/^(.+) needs WebGPU, which is unavailable$/, 'msg.needsGpu', (m) => ({ label: m[1] })],
  [/^No \w+ route for /, 'msg.noRoute', () => ({})],
  [/^creating (\w+) session…$/, 'msg.pSession', (m) => ({ device: m[1] })],
]

export function useEngineText() {
  const t = useT()
  return useCallback(
    (msg: string): string => {
      const k = EXACT[msg]
      if (k) return t(k)
      for (const [re, key, vars] of PATTERNS) {
        const m = msg.match(re)
        if (m) return t(key, vars(m))
      }
      return msg
    },
    [t],
  )
}
