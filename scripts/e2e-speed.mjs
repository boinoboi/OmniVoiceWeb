// Real-GPU check: Speak in Fast and Best mode inside the cross-origin isolated (service-worker) page.
//   node scripts/e2e-speed.mjs [url] [outDir] [text ...]   (extra texts run in Fast mode; opens a Chrome window; downloads the TTS model on a new profile)
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? '/tmp/omnivoice-speed'
mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: false,
  protocolTimeout: 1_200_000,
  userDataDir: `${out}/profile`,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'],
})
try {
  const page = await browser.newPage()
  await page.evaluateOnNewDocument(() => localStorage.setItem('ov.pack', '{"state":"skipped"}'))
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await page.goto(url, { waitUntil: 'load' })
  await page.evaluate(() => navigator.serviceWorker.ready)
  await new Promise((r) => setTimeout(r, 1500))
  await page.reload({ waitUntil: 'load' })
  console.log('isolated', await page.evaluate(() => crossOriginIsolated))
  const speak = '.speak-actions button.btn.primary'
  const fox = 'The quick brown fox jumps over the lazy dog.'
  const jobs = [['warmup', fox], ['fast', fox], ['best', fox], ...process.argv.slice(4).map((text) => ['fast', text])]
  for (const [i, [mode, text]] of jobs.entries()) {
    await page.waitForSelector(`${speak}:not(:disabled)`, { timeout: 60_000 })
    await page.evaluate((m, value) => {
      const b = [...document.querySelectorAll('#panel-speak .segmented')].at(-1).querySelectorAll('button')
      b[m === 'best' ? 1 : 0].click()
      const t = document.querySelector('#panel-speak textarea')
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, value)
      t.dispatchEvent(new Event('input', { bubbles: true }))
    }, mode, text)
    const prev = await page.evaluate(() => document.querySelector('#panel-speak audio')?.src ?? '')
    const t0 = Date.now()
    await page.click(speak)
    await page.waitForFunction((p) => { const a = document.querySelector('#panel-speak audio'); return a?.src && a.src !== p }, { timeout: 1_100_000 }, prev)
    await page.waitForSelector(`${speak}:not(:disabled)`, { timeout: 600_000 })
    const ms = Date.now() - t0
    const b64 = await page.evaluate(async () => {
      const b = new Uint8Array(await (await fetch(document.querySelector('#panel-speak audio').src)).arrayBuffer())
      let s = ''
      for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode(...b.subarray(k, k + 8192))
      return btoa(s)
    })
    writeFileSync(`${out}/${i}-${mode}.wav`, Buffer.from(b64, 'base64'))
    console.log(mode, ms, 'ms', text)
  }
} finally {
  await browser.close()
}
