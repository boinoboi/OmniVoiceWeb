// WASM (1/4/8 threads) vs WebGPU for the app's int8 speech models, same machine, same input, fresh page per cell.
// node eval/backend/run.mjs [runs=5]   ->  results.json + results.csv   (needs model files in the transformers.js cache)
import { createReadStream, existsSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../..')
const tjs = join(root, 'node_modules/@huggingface/transformers')
const mounts = {
  '/tjs/': join(tjs, 'dist'),
  '/models/': join(tjs, '.cache'),
  '/ort-tjs/': join(root, 'public/ort-tjs'),
  '/wav/': join(root, 'tools/models/fleurs/data'),
  '/': here,
}
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.wav': 'audio/wav' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const m = Object.keys(mounts).find((k) => path.startsWith(k))
  const file = normalize(join(mounts[m], path.slice(m.length)))
  if (!file.startsWith(mounts[m]) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end()
  res.writeHead(200, {
    'content-type': mime[extname(file)] ?? 'application/octet-stream',
    'content-length': statSync(file).size,
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-embedder-policy': 'require-corp',
  })
  createReadStream(file).pipe(res)
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const url = `http://localhost:${server.address().port}/page.html`

const runs = Number(process.argv[2] ?? 5)
const asr = (model, wav, language) => ({ task: 'automatic-speech-recognition', model, dtype: 'q8', input: `/wav/${wav}`, opts: { language, task: 'transcribe' } })
const text = 'Please send me the report by tomorrow evening, because the meeting starts at nine.'
const jobs = {
  'whisper-base': asr('onnx-community/whisper-base', 'en_us/wav/15824575839049156888.wav', 'english'),
  'whisper-small': asr('onnx-community/whisper-small', 'en_us/wav/15824575839049156888.wav', 'english'),
  'opus-mt-en-hi': { task: 'translation', model: 'Xenova/opus-mt-en-hi', dtype: 'q8', input: text, opts: {} },
  'nllb-200-600M': { task: 'translation', model: 'Xenova/nllb-200-distilled-600M', dtype: 'q8', input: text, opts: { src_lang: 'eng_Latn', tgt_lang: 'hin_Deva' } },
}
const backends = [['wasm', 1], ['wasm', 4], ['wasm', 8], ['webgpu', 1]]

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: false,
  protocolTimeout: 900_000,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'],
})
const out = { date: new Date().toISOString(), browser: await browser.version(), runs, adapter: null, rows: [] }
for (const [name, job] of Object.entries(jobs)) {
  for (const [device, threads] of backends) {
    const page = await browser.newPage()
    const row = { model: name, device, threads: device === 'wasm' ? threads : null }
    try {
      await page.goto(url)
      await page.waitForFunction('window.ready', { timeout: 30_000 })
      out.adapter ??= await page.evaluate(() => window.adapterInfo())
      Object.assign(row, await page.evaluate((j) => window.bench(j), { ...job, device, threads, runs }))
    } catch (e) {
      row.error = String(e.message).split('\n')[0].slice(0, 200)
    }
    await page.close()
    out.rows.push(row)
    console.log(name, device, row.threads ?? '-', row.error ?? `${Math.round(row.medianMs)} ms | first ${Math.round(row.firstMs)} | load ${Math.round(row.loadMs)} | ${row.text}`)
  }
}
await browser.close()
server.close()
writeFileSync(join(here, 'results.json'), JSON.stringify(out, null, 1))
const cols = ['model', 'device', 'threads', 'medianMs', 'firstMs', 'loadMs', 'audioS', 'error']
writeFileSync(join(here, 'results.csv'), [cols.join(','), ...out.rows.map((r) => cols.map((c) => (typeof r[c] === 'number' ? Math.round(r[c] * 100) / 100 : JSON.stringify(r[c] ?? ''))).join(','))].join('\n') + '\n')
console.log(JSON.stringify(out.adapter))
