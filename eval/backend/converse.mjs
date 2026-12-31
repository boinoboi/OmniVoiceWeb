// Stage times of a full Converse turn (English speech to Hindi speech) in the real app.
// Usage: node eval/backend/converse.mjs [url]   Needs the QA profile that scripts/qa-full.mjs fills with models.
import { writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const base = process.argv[2] ?? 'http://localhost:4173/'
const qa = process.env.QA_OUT ?? '/tmp/omnivoice-qa'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const rows = []
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: false,
  protocolTimeout: 1_200_000,
  userDataDir: `${qa}/profile`,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${qa}/en.wav`],
})
try {
  const page = await browser.newPage()
  await page.goto(`${base}#/converse`, { waitUntil: 'load' })
  for (const [config, tier, global] of [['Small + Opus-MT', 'asr-standard', false], ['Turbo + NLLB-200', 'asr-best', true]]) {
    await page.evaluate((t, g) => {
      localStorage.setItem('ov.pack', '{"state":"skipped"}')
      localStorage.setItem('ov.speed', 'fast')
      localStorage.setItem('ov.converse', JSON.stringify({ a: 'en', b: 'hi', tier: t, global: g, voice: 'natural', mode: 'list' }))
    }, tier, global)
    await page.reload({ waitUntil: 'load' })
    await page.waitForSelector('[data-testid=mic-a]:not(:disabled)', { timeout: 60_000 }) // times out if a model is missing
    for (let run = 0; run < 6; run++) {
      await page.click('[data-testid=mic-a]')
      await sleep(7000)
      await page.click('[data-testid=mic-a]')
      await sleep(500)
      await page.waitForFunction(() => !document.querySelector('[data-testid=mic-a]').disabled, { timeout: 600_000, polling: 100 })
      const row = await page.evaluate(() => {
        const t = document.querySelector('#panel-converse').innerText
        const ms = (l) => Number(t.match(new RegExp(`${l}\\s+([\\d,]+) ms`))[1].replace(',', ''))
        return { understanding: ms('Understanding'), translating: ms('Translating'), speaking: ms('Speaking'), text: [...document.querySelectorAll('#panel-converse [data-testid=turn]')].at(-1).innerText }
      })
      if (run > 0) rows.push({ config, run, ...row }) // run 0 loads the models
    }
  }
} finally {
  await browser.close()
}
writeFileSync(new URL('converse.json', import.meta.url), JSON.stringify(rows, null, 1))
for (const r of rows) console.log(r.config, r.run, r.understanding, r.translating, r.speaking)
