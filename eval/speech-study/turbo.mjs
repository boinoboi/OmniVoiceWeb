// Whisper large-v3-turbo (asr-best, q4f16, WebGPU) on the same 300 FLEURS clips, in real Chrome. Resumable.
// node eval/speech-study/turbo.mjs   (model files in ~/.cache/omnivoice-speech-study/turbo)
import { appendFileSync, createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { basename, dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../..')
const data = join(homedir(), '.cache/omnivoice-speech-study')
const mounts = {
  '/tjs/': join(root, 'node_modules/@huggingface/transformers/dist'),
  '/models/turbo/': join(data, 'turbo'),
  '/ort-tjs/': join(root, 'public/ort-tjs'),
  '/clips/': join(data, 'clips'),
  '/': here,
}
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.wav': 'audio/wav' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const m = Object.keys(mounts).find((k) => path.startsWith(k))
  const file = normalize(join(mounts[m], path.slice(m.length)))
  if (!file.startsWith(mounts[m]) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': mime[extname(file)] ?? 'application/octet-stream', 'content-length': statSync(file).size, 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' })
  createReadStream(file).pipe(res)
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))

const man = JSON.parse(readFileSync(join(data, 'manifest.json'), 'utf8'))
const out = join(here, 'hyps/asr-turbo.jsonl')
const done = new Set(existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).key) : [])
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: false,
  protocolTimeout: 900_000,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'],
})
try {
  const page = await browser.newPage()
  await page.goto(`http://localhost:${server.address().port}/turbo.html`)
  await page.waitForFunction('window.ready', { timeout: 30_000 })
  await page.evaluate(() => window.load())
  for (const [l, language] of [['en', 'english'], ['hi', 'hindi'], ['mr', 'marathi']]) {
    await page.evaluate((u, g) => window.run(u, g), `/clips/${l}/${basename(man.lang[l][0].file)}`, language) // warm-up
    for (const c of man.lang[l]) {
      const key = `asr-best|${l}|${c.id}`
      if (done.has(key)) continue
      const r = await page.evaluate((u, g) => window.run(u, g), `/clips/${l}/${basename(c.file)}`, language)
      appendFileSync(out, JSON.stringify({ key, system: 'asr-best', model_id: 'asr-best', hf_id: 'onnx-community/whisper-large-v3-turbo', dtype: 'q4f16', lang: l, id: c.id, duration_s: c.duration_s, time_s: +r.time_s.toFixed(4), ref: c.raw, hyp: r.text, error: '' }) + '\n')
    }
    console.log(l, 'done')
  }
} finally {
  await browser.close()
  server.close()
}
