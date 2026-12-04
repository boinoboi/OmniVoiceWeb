import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('.') && !/\.\w+$/.test(spec) && ctx.parentURL) {
      const url = new URL(spec + '.ts', ctx.parentURL)
      if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true }
    }
    return next(spec, ctx)
  },
})

const { pipeline } = await import('@huggingface/transformers')
const { routeTranslation, getSpeechModel } = await import('../src/engine/speech/models.ts')
const { getLanguage } = await import('../src/engine/languages.ts')

const dev = 'cpu'
const text = 'How are you today?'

for (const engine of ['opus', 'nllb']) {
  const legs = routeTranslation('en', 'hi', engine)
  const model = getSpeechModel(engine === 'nllb' ? 'mt-global' : 'mt-lite')
  const t = await pipeline('translation', legs[0].hfId, { dtype: model.dtype.wasm, device: dev })
  const opts = engine === 'nllb' ? { src_lang: getLanguage('en').flores, tgt_lang: getLanguage('hi').flores } : {}
  const [r] = await t(text, opts)
  console.log(`${engine} en->hi:`, r.translation_text)
  if (!/[ऀ-ॿ]/.test(r.translation_text)) throw new Error(`${engine}: no Devanagari`)
  await t.dispose()
}

const wav = '/tmp/claude-1000/s/632514680338/scratchpad/e2e.wav'
execFileSync('espeak-ng', ['-w', wav, '-s', '140', 'Hello, this is a test of the offline speech recognition system.'])
const buf = readFileSync(wav)
const rate = buf.readUInt32LE(24)
const pcm = new Int16Array(buf.buffer.slice(buf.byteOffset + 44, buf.byteOffset + buf.length - ((buf.length - 44) % 2)))
const n = Math.floor((pcm.length * 16000) / rate)
const audio = new Float32Array(n)
for (let i = 0; i < n; i++) {
  const p = (i * rate) / 16000
  const a = Math.floor(p)
  const f = p - a
  audio[i] = ((pcm[a] ?? 0) * (1 - f) + (pcm[Math.min(a + 1, pcm.length - 1)] ?? 0) * f) / 32768
}
const asr = getSpeechModel('asr-tiny')
const pipe = await pipeline('automatic-speech-recognition', asr.hfId, { dtype: asr.dtype.wasm, device: dev })
const out = await pipe(audio, { chunk_length_s: 30, stride_length_s: 5, task: 'transcribe' })
console.log('asr:', out.text)
await pipe.dispose()
