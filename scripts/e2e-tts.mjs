import { writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/'
const executablePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable'
const timeoutMs = Number(process.env.E2E_TIMEOUT ?? 1_200_000)
const useGpu = process.env.E2E_GPU === '1'
const useRealGpu = process.env.E2E_REALGPU === '1'
const outPath = process.env.E2E_OUT
const testText = process.env.E2E_TEXT ?? 'Hello world.'

const args = useRealGpu
  ? ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan']
  : useGpu
    ? ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=WebGPU', '--use-webgpu-adapter=swiftshader']
    : ['--no-sandbox', '--disable-gpu']

const browser = await puppeteer.launch({
  executablePath,
  headless: process.env.E2E_HEADFUL !== '1',
  protocolTimeout: timeoutMs + 120_000,
  userDataDir: process.env.E2E_PROFILE,
  args,
})
const page = await browser.newPage()
await page.evaluateOnNewDocument(() => localStorage.setItem('ov.pack', '{"state":"skipped"}'))
await page.setViewport({ width: 1280, height: 900 })

const errors = []
page.on('pageerror', (e) => {
  errors.push(`pageerror: ${e.message}`)
  console.log('PAGEERROR', e.message)
})
const BENIGN = ['VerifyEachNodeIsAssignedToAnEp', 'not assigned to the preferred execution providers', 'Rerunning with verbose']
page.on('console', (m) => {
  if (m.type() !== 'error') return
  const text = m.text()
  if (BENIGN.some((needle) => text.includes(needle))) return
  errors.push(`console: ${text}`)
  console.log('CONSOLE ERR', text)
})
page.on('requestfailed', (r) => {
  const url = r.url()
  if (url.includes('huggingface') || url.includes('hf.co')) {
    console.log('REQFAIL', url.slice(0, 120), r.failure()?.errorText)
  }
})

console.log(`loading ${url}`)
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })

const adapter = await page.evaluate(async () => {
  if (!navigator.gpu) return 'no navigator.gpu'
  const a = await navigator.gpu.requestAdapter()
  if (!a) return 'no WebGPU adapter'
  const i = a.info ?? {}
  return `${i.vendor ?? '?'} | ${i.architecture ?? '?'} | ${i.description ?? '?'}`
})
console.log('webgpu adapter:', adapter)
if (useGpu && adapter.startsWith('no ')) {
  console.error('E2E FAILED: requested GPU but no WebGPU adapter is available')
  await browser.close()
  process.exit(1)
}

await page.waitForSelector('.textarea', { timeout: 30_000 })
await page.click('.textarea')
await page.keyboard.down('Control')
await page.keyboard.press('KeyA')
await page.keyboard.up('Control')
await page.keyboard.press('Backspace')
await page.type('.textarea', testText)

console.log('clicking Speak (first run downloads models, then runs the pipeline)')
const clickedAt = Date.now()
const clicked = await page.evaluate(() => {
  const speak = document.querySelector('.speak-actions button.btn.primary')
  if (!speak || speak.textContent?.trim() !== 'Speak') return false
  speak.click()
  return true
})
if (!clicked) throw new Error('Speak button not found (.speak-actions button.btn.primary, text "Speak")')

const poll = setInterval(async () => {
  try {
    const stage = await page.evaluate(() => {
      const synth = document.querySelector('.speak-actions')?.closest('.card')
      const bar = synth?.querySelector('.progress span')
      const busy = synth?.querySelector('.speak-actions .muted')?.textContent ?? ''
      const notice = synth?.querySelector('.notice')?.textContent ?? ''
      const badge = synth?.querySelector('.badge')?.textContent ?? ''
      return `bar=${bar?.getAttribute('style') ?? '?'} badge="${badge}" busy="${busy}" notice="${notice}"`
    })
    console.log('  …', stage)
  } catch {
    /* page busy */
  }
}, 10_000)

await page.waitForSelector('audio[src^="blob:"]', { timeout: timeoutMs })
clearInterval(poll)
console.log('audio element appeared')
const genMs = Date.now() - clickedAt

const stats = await page.evaluate(async () => {
  const audio = document.querySelector('audio')
  const response = await fetch(audio.src)
  const buffer = await response.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return { bytes: buffer.byteLength, duration: (buffer.byteLength - 44) / 2 / 24000, base64: btoa(binary) }
})

if (outPath) {
  writeFileSync(outPath, Buffer.from(stats.base64, 'base64'))
  console.log(`saved ${outPath}`)
}
console.log(`audio: ${stats.bytes} bytes, ~${stats.duration.toFixed(2)} s @ 24 kHz`)
console.log(`timing: wall ${genMs} ms (click to audio, incl. model download on first run), RTF ${(genMs / 1000 / stats.duration).toFixed(2)}`)
if (process.env.E2E_SHOT) {
  await page.screenshot({ path: process.env.E2E_SHOT, fullPage: true })
  console.log(`screenshot ${process.env.E2E_SHOT}`)
}

await browser.close()

if (stats.bytes < 40_000 || stats.duration < 1) {
  console.error('E2E FAILED: audio too short or empty')
  process.exit(1)
}
if (errors.length) {
  console.error('E2E FAILED: console errors present')
  process.exit(1)
}
console.log('E2E PASSED: produced non-trivial audio through the full browser pipeline')
