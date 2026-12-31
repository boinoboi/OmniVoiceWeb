// Speech study runner. Reuses the app's own asr.ts / translate.ts / models.ts in node (CPU).
// Resumable: every finished item is appended to hyps/*.jsonl and skipped on re-run.
// Run: OMP_NUM_THREADS=12 taskset -c 0-11 node --experimental-strip-types eval/speech-study/run.mjs
import { registerHooks } from 'node:module'
import { existsSync, readFileSync, writeFileSync, appendFileSync, mkdirSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { homedir, cpus } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SHIM = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'hf-cpu-shim.mjs')).href

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === '@huggingface/transformers' && ctx.parentURL && ctx.parentURL.includes('/src/engine/speech/')) return { url: SHIM, shortCircuit: true }
    if (spec.startsWith('.') && !/\.\w+$/.test(spec) && ctx.parentURL) {
      const url = new URL(spec + '.ts', ctx.parentURL)
      if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true }
    }
    return next(spec, ctx)
  },
})

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const HYPS = join(HERE, 'hyps')
const DATA = join(homedir(), '.cache', 'omnivoice-speech-study') // raw FLEURS + clips, outside git
const N = 100
const LANGS = { en: 'en_us', hi: 'hi_in', mr: 'mr_in' }
const DEVICE = 'wasm' // app dtype map is keyed webgpu|wasm; wasm = ORT CPU in node

mkdirSync(HYPS, { recursive: true })
mkdirSync(DATA, { recursive: true })

const { loadAsr, transcribe, disposeAsr } = await import('../../src/engine/speech/asr.ts')
const { translate, disposeTranslators } = await import('../../src/engine/speech/translate.ts')
const { routeTranslation, getSpeechModel } = await import('../../src/engine/speech/models.ts')
const transformersPkg = JSON.parse(readFileSync(join(ROOT, 'node_modules/@huggingface/transformers/package.json'), 'utf8'))

// ---------- data: FLEURS test, first 100 shared ids, 16 kHz PCM16 WAV -> Float32 ----------
const fleursDir = (l) => join(DATA, 'fleurs', 'data', LANGS[l])

function readTsv(l) {
  const m = new Map()
  for (const line of readFileSync(join(fleursDir(l), 'test.tsv'), 'utf8').split('\n')) {
    if (!line.trim()) continue
    const c = line.split('\t')
    if (!m.has(c[0])) m.set(c[0], { file: c[1], raw: c[2] })
  }
  return m
}

function buildManifest() {
  const f = join(DATA, 'manifest.json')
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'))
  const maps = Object.fromEntries(Object.keys(LANGS).map((l) => [l, readTsv(l)]))
  let ids = [...maps.en.keys()].filter((id) => maps.hi.has(id) && maps.mr.has(id))
  ids.sort((a, b) => Number(a) - Number(b))
  ids = ids.slice(0, N)
  const clips = {}
  for (const l of Object.keys(LANGS)) {
    const out = join(DATA, 'clips', l)
    mkdirSync(out, { recursive: true })
    const need = ids.map((id) => maps[l].get(id).file)
    if (!need.every((fn) => existsSync(join(out, fn)))) {
      // extract only the needed members, into our own dir (archive is untrusted)
      execFileSync('tar', ['-xzf', join(fleursDir(l), 'audio', 'test.tar.gz'), '-C', out, '--no-same-owner', ...need.map((fn) => `test/${fn}`)], { stdio: 'inherit' })
      for (const fn of need) execFileSync('mv', [join(out, 'test', fn), join(out, fn)])
    }
    clips[l] = ids.map((id) => ({ id, file: join(out, maps[l].get(id).file), raw: maps[l].get(id).raw }))
  }
  const man = { ids, lang: {} }
  for (const l of Object.keys(LANGS)) {
    man.lang[l] = clips[l].map((c) => {
      const pcm = readWav(c.file)
      return { id: c.id, raw: c.raw, duration_s: +(pcm.length / 16000).toFixed(3), file: c.file }
    })
  }
  writeFileSync(f, JSON.stringify(man, null, 1))
  return man
}

function readWav(path) {
  const b = readFileSync(path)
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error('not WAV: ' + path)
  let p = 12, fmt = null, data = null
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = { format: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }
    if (id === 'data') data = b.subarray(p + 8, p + 8 + sz)
    p += 8 + sz + (sz & 1)
  }
  if (!fmt || !data) throw new Error('bad WAV: ' + path)
  if (fmt.ch !== 1 || fmt.rate !== 16000) throw new Error(`unsupported WAV ${JSON.stringify(fmt)}: ${path}`)
  // FLEURS clips are IEEE float32 (format 3); PCM16 (format 1) also accepted
  if (fmt.format === 3 && fmt.bits === 32) {
    const out = new Float32Array(data.length >> 2)
    for (let i = 0; i < out.length; i++) out[i] = data.readFloatLE(i * 4)
    return out
  }
  if (fmt.format !== 1 || fmt.bits !== 16) throw new Error(`unsupported WAV ${JSON.stringify(fmt)}: ${path}`)
  const n = data.length >> 1
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = data.readInt16LE(i * 2) / 32768
  return out
}

// ---------- resumable jsonl store ----------
function loadJsonl(f) {
  if (!existsSync(f)) return new Map()
  const m = new Map()
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    m.set(r.key, r)
  }
  return m
}
const save = (f, rec) => appendFileSync(f, JSON.stringify(rec) + '\n')
const errMsg = (e) => String((e && e.message) || e).split('\n')[0]

// ---------- ASR ----------
const ASR_SYSTEMS = ['asr-tiny', 'asr-standard']
const man = buildManifest()
const asrFile = join(HYPS, 'asr.jsonl')
const asrDone = loadJsonl(asrFile)

for (const sys of ASR_SYSTEMS) {
  const m = getSpeechModel(sys)
  for (const l of Object.keys(LANGS)) {
    const todo = man.lang[l].filter((c) => !asrDone.has(`${sys}|${l}|${c.id}`))
    if (!todo.length) continue
    await loadAsr(sys, DEVICE)
    for (const c of man.lang[l]) {
      const key = `${sys}|${l}|${c.id}`
      if (asrDone.has(key)) continue
      const audio = readWav(c.file)
      const t0 = performance.now()
      let hyp = '', error = ''
      try {
        hyp = (await transcribe(audio, { language: l, task: 'transcribe' })).text
      } catch (e) { error = errMsg(e) }
      const time_s = (performance.now() - t0) / 1000
      const rec = { key, system: sys, model_id: m.id, hf_id: m.hfId, dtype: 'q8', lang: l, id: c.id, duration_s: c.duration_s, time_s: +time_s.toFixed(4), ref: c.raw, hyp, error }
      save(asrFile, rec)
      asrDone.set(key, rec)
      console.log(`asr ${sys} ${l} ${c.id} ${time_s.toFixed(2)}s ${error ? 'ERR ' + error : ''}`)
    }
  }
}
await disposeAsr()

// ---------- MT ----------
const MT_ENGINES = ['opus', 'nllb']
const DIRS = [['en', 'hi'], ['en', 'mr'], ['hi', 'en'], ['mr', 'en']]
const mtFile = join(HYPS, 'mt.jsonl')
const mtDone = loadJsonl(mtFile)
const unsupported = []
const rawOf = (l, id) => man.lang[l].find((c) => c.id === id).raw

for (const engine of MT_ENGINES) {
  for (const [s, t] of DIRS) {
    const sysName = `${engine}`
    const dir = `${s}-${t}`
    if (!routeTranslation(s, t, engine)) { unsupported.push({ engine, direction: dir, reason: `app routeTranslation(${s},${t},${engine}) returns null` }); continue }
    const todo = man.ids.filter((id) => !mtDone.has(`${engine}|${dir}|${id}`))
    if (!todo.length) continue
    // warm-up (not recorded): loads pipe so per-sentence time excludes model load
    await translate('warm up.', s, t, engine, undefined, DEVICE)
    for (const id of man.ids) {
      const key = `${engine}|${dir}|${id}`
      if (mtDone.has(key)) continue
      const src = rawOf(s, id)
      const ref = rawOf(t, id)
      const t0 = performance.now()
      let hyp = '', error = ''
      try { hyp = await translate(src, s, t, engine, undefined, DEVICE) } catch (e) { error = errMsg(e) }
      const time_s = (performance.now() - t0) / 1000
      const rec = { key, system: sysName, engine, direction: dir, src: s, tgt: t, id, time_s: +time_s.toFixed(4), src_text: src, ref, hyp, error }
      save(mtFile, rec)
      mtDone.set(key, rec)
      console.log(`mt ${engine} ${dir} ${id} ${time_s.toFixed(2)}s ${error ? 'ERR ' + error : ''}`)
    }
  }
}

// ---------- cascade: whisper-small (asr-standard) or turbo (asr-best, from turbo.mjs) -> NLLB -> en ----------
const casFile = join(HYPS, 'cascade.jsonl')
const casDone = loadJsonl(casFile)
for (const [k, r] of loadJsonl(join(HYPS, 'asr-turbo.jsonl'))) asrDone.set(k, r)
const CASCADES = { cascade: 'asr-standard', 'cascade-best': 'asr-best' }
for (const [cas, asrId] of Object.entries(CASCADES))
for (const s of ['hi', 'mr']) {
  if (!routeTranslation(s, 'en', 'nllb')) { unsupported.push({ engine: 'cascade', direction: `${s}-en`, reason: 'no nllb route' }); continue }
  const todo = man.ids.filter((id) => !casDone.has(`${cas}|${s}|${id}`))
  if (!todo.length) continue
  await translate('warm up.', s, 'en', 'nllb', undefined, DEVICE)
  for (const id of man.ids) {
    const key = `${cas}|${s}|${id}`
    if (casDone.has(key)) continue
    const a = asrDone.get(`${asrId}|${s}|${id}`)
    if (!a) throw new Error(`missing ${asrId} hyp ${s} ${id}; run ASR first`)
    const asr_hyp = a.error ? '' : a.hyp
    const t0 = performance.now()
    let out = '', error = a.error ? `asr: ${a.error}` : ''
    if (!error) { try { out = await translate(asr_hyp, s, 'en', 'nllb', undefined, DEVICE) } catch (e) { error = errMsg(e) } }
    const time_s = (performance.now() - t0) / 1000
    const rec = { key, system: cas, src: s, id, asr_hyp, nllb_out: out, ref_en: rawOf('en', id), time_s: +time_s.toFixed(4), error }
    save(casFile, rec)
    casDone.set(key, rec)
    console.log(`cascade ${s} ${id} ${time_s.toFixed(2)}s`)
  }
}
await disposeTranslators()

// ---------- CSV + run metadata ----------
const cell = (v) => { const s = v === undefined || v === null ? '' : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
const writeCsv = (f, cols, rows) => writeFileSync(f, [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n')
const ids = man.ids

const asrRows = []
for (const sys of [...ASR_SYSTEMS, 'asr-best']) for (const l of Object.keys(LANGS)) for (const id of ids) {
  const r = asrDone.get(`${sys}|${l}|${id}`)
  if (r) asrRows.push(r)
}
writeCsv(join(HERE, 'asr.csv'), ['system', 'model_id', 'hf_id', 'dtype', 'lang', 'id', 'duration_s', 'time_s', 'ref', 'hyp', 'error'], asrRows)

const mtRows = []
for (const engine of MT_ENGINES) for (const [s, t] of DIRS) for (const id of ids) {
  const r = mtDone.get(`${engine}|${s}-${t}|${id}`)
  if (r) mtRows.push(r)
}
writeCsv(join(HERE, 'mt.csv'), ['system', 'engine', 'direction', 'src', 'tgt', 'id', 'time_s', 'src_text', 'ref', 'hyp', 'error'], mtRows)

const casRows = []
for (const cas of Object.keys(CASCADES)) for (const s of ['hi', 'mr']) for (const id of ids) { const r = casDone.get(`${cas}|${s}|${id}`); if (r) casRows.push(r) }
writeCsv(join(HERE, 'cascade.csv'), ['system', 'src', 'id', 'time_s', 'asr_hyp', 'nllb_out', 'ref_en', 'error'], casRows)

const cpu = cpus()
writeFileSync(join(HERE, 'run-meta.json'), JSON.stringify({
  node: process.version,
  transformers: transformersPkg.version,
  onnxruntime_node: (() => { try { return JSON.parse(readFileSync(join(ROOT, 'node_modules/onnxruntime-node/package.json'), 'utf8')).version } catch { return null } })(),
  cpu_model: cpu[0] && cpu[0].model,
  logical_cpus: cpu.length,
  device: DEVICE,
  threads_cap: 12,
  n_ids: ids.length,
  ids,
  dataset: 'google/fleurs test split (data/en_us, data/hi_in, data/mr_in); raw_transcription used as reference',
  asr_models: [...ASR_SYSTEMS, 'asr-best'].map((s) => { const m = getSpeechModel(s); return { system: s, model_id: m.id, hf_id: m.hfId, dtype: m.dtype.wasm ?? m.dtype.webgpu, label: m.label } }), // asr-best ran in Chrome (turbo.mjs)
  mt_models: { opus: { hf_pattern: 'Xenova/opus-mt-{src}-{tgt}', dtype: getSpeechModel('mt-lite').dtype.wasm, label: getSpeechModel('mt-lite').label }, nllb: { hf_id: getSpeechModel('mt-global').hfId, dtype: getSpeechModel('mt-global').dtype.wasm } },
  unsupported,
  clip_bytes: ids.length ? Object.fromEntries(Object.keys(LANGS).map((l) => [l, man.lang[l].reduce((a, c) => a + statSync(c.file).size, 0)])) : {},
}, null, 1) + '\n')
console.log('done', { asr: asrRows.length, mt: mtRows.length, cascade: casRows.length, unsupported: unsupported.length })
