// Browser TTS speed: Speak in Fast (16) and Best (32), same sentences, warm model, isolated page, real GPU.
//   node eval/backend/tts.mjs [url] [profileDir] [runs=5]   -> tts.json   (profile must already hold the model)
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const [url = 'http://localhost:4173/', profile = '/tmp/omnivoice-speed/profile', n = '5'] = process.argv.slice(2)
const texts = {
  en: 'It is thinner under the maria and thicker under the highlands.',
  hi: 'गोभी का जूस अम्लीय या आधारभूत रसायन के आधार पर रंग बदलता है।',
  'hi-en': 'आज traffic की वजह से मैं late हो गया।',
}
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: false, protocolTimeout: 900_000, userDataDir: profile,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'],
})
const out = { date: new Date().toISOString(), browser: await browser.version(), rows: [] }
try {
  const page = await browser.newPage()
  // time the worker messages themselves: generate -> result
  await page.evaluateOnNewDocument(() => {
    const W = self.Worker
    window.__runs = []
    self.Worker = class extends W {
      constructor(...a) {
        super(...a)
        this.addEventListener('message', ({ data }) => {
          if (data.type === 'result') window.__runs.push({ gen_s: data.milliseconds / 1000, audio_s: data.samples.length / data.sampleRate })
        })
      }
    }
  })
  await page.goto(url, { waitUntil: 'load' })
  out.isolated = await page.evaluate(() => crossOriginIsolated)
  const speak = '.speak-actions button.btn.primary'
  for (const run of Array(Number(n) + 1).keys())
    for (const [lang, text] of Object.entries(texts))
      for (const mode of ['fast', 'best']) {
        await page.waitForSelector(`${speak}:not(:disabled)`, { timeout: 60_000 }).catch(() => {})
        await page.evaluate((m, v) => {
          const b = [...document.querySelectorAll('#panel-speak .segmented')].at(-1).querySelectorAll('button')
          b[m === 'best' ? 1 : 0].click()
          const t = document.querySelector('#panel-speak textarea')
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, v)
          t.dispatchEvent(new Event('input', { bubbles: true }))
        }, mode, text)
        const have = await page.evaluate(() => window.__runs.length)
        await page.waitForSelector(`${speak}:not(:disabled)`)
        await page.click(speak)
        await page.waitForFunction((h) => window.__runs.length > h, { timeout: 600_000 }, have)
        const r = await page.evaluate(() => window.__runs.at(-1))
        if (run) out.rows.push({ run, lang, mode, ...r, rtf: r.gen_s / r.audio_s }) // run 0 = warm-up
        console.log(run, lang, mode, r.gen_s.toFixed(2), 's for', r.audio_s.toFixed(2), 's')
      }
} finally {
  await browser.close()
}
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'tts.json'), JSON.stringify(out, null, 1))
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1]
for (const lang of Object.keys(texts)) for (const mode of ['fast', 'best']) {
  const r = out.rows.filter((x) => x.lang === lang && x.mode === mode)
  console.log(lang, mode, 'median gen', med(r.map((x) => x.gen_s)).toFixed(2), 'RTF', med(r.map((x) => x.rtf)).toFixed(2))
}
