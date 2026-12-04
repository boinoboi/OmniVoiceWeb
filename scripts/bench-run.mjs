// Runs the Lab "Benchmark this device" panel on real GPU in headful system Chrome
// and saves JSON + CSV of the new run to eval/bench/. Usage:
//   E2E_PROFILE=/path/to/profile node scripts/bench-run.mjs http://localhost:4173/
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/'
const executablePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable'
const profile = process.env.E2E_PROFILE
const OUT = fileURLToPath(new URL('../eval/bench/', import.meta.url))
const SCRATCH = '/tmp/claude-1000/s/632514680338/scratchpad/bench'
const DL = `${SCRATCH}/dl-run`
const SHOT = `${SCRATCH}/real-3090.png`
const RUN_TIMEOUT_MS = 20 * 60_000
const DEVICE_LABEL = 'desktop-rtx3090'

// Whisper Standard = asr-standard (Small), Whisper Tiny = asr-tiny (Base), NLLB = mt-global
const SPEECH_LABELS = ['Whisper Base (fast)', 'Whisper Small (balanced)', 'NLLB-200 600M (200 languages)']

mkdirSync(OUT, { recursive: true })
mkdirSync(SCRATCH, { recursive: true })
rmSync(DL, { recursive: true, force: true })
mkdirSync(DL, { recursive: true })

const browser = await puppeteer.launch({
  executablePath,
  headless: false,
  protocolTimeout: RUN_TIMEOUT_MS + 300_000,
  userDataDir: profile,
  args: ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'],
})
const cdp = await browser.target().createCDPSession()
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL, eventsEnabled: true })

const page = await browser.newPage()
// profile may hold a service worker from an older build: serve the freshly built assets
await page.setBypassServiceWorker(true)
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

const fail = async (msg) => {
  console.error(`BENCH FAILED: ${msg}`)
  console.error('collected errors:', errors.join('\n') || '(none)')
  await browser.close()
  process.exit(1)
}

const gotoHash = async (hash) => {
  await page.goto(`${url.replace(/\/?$/, '/')}#/${hash}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForFunction(() => document.querySelector('.card') !== null, { timeout: 30_000 })
}

// 1. GPU adapter must exist, or the run is not a desktop-GPU run.
await gotoHash('models')
const adapter = await page.evaluate(async () => {
  if (!navigator.gpu) return 'no navigator.gpu'
  const a = await navigator.gpu.requestAdapter()
  if (!a) return 'no WebGPU adapter'
  const i = a.info ?? {}
  return `${i.vendor ?? '?'} | ${i.architecture ?? '?'} | ${i.description ?? '?'}`
})
console.log('webgpu adapter:', adapter, await page.evaluate(async () => [...(await navigator.gpu.requestAdapter()).features].join(',')))
if (adapter.startsWith('no ')) await fail(`no GPU adapter: ${adapter}`)

// 2. Download any missing speech model via its ModelGate primary button, wait until done.
for (const label of SPEECH_LABELS) {
  await page.waitForFunction(
    (l) => {
      const g = [...document.querySelectorAll('.sp-gate')].find((x) => x.querySelector('strong')?.textContent?.trim() === l)
      return !!g && (g.querySelector('.btn.primary') !== null || g.querySelector('.btn.tiny') !== null)
    },
    { timeout: 60_000 },
    label,
  )
  const needs = await page.evaluate((l) => {
    const g = [...document.querySelectorAll('.sp-gate')].find((x) => x.querySelector('strong')?.textContent?.trim() === l)
    return g?.querySelector('.btn.primary') !== null
  }, label)
  if (!needs) {
    console.log(`already downloaded: ${label}`)
    continue
  }
  console.log(`downloading: ${label}`)
  await page.evaluate((l) => {
    const g = [...document.querySelectorAll('.sp-gate')].find((x) => x.querySelector('strong')?.textContent?.trim() === l)
    g.querySelector('.btn.primary').click()
  }, label)
  await page.waitForFunction(
    (l) => {
      const g = [...document.querySelectorAll('.sp-gate')].find((x) => x.querySelector('strong')?.textContent?.trim() === l)
      return !!g && g.querySelector('.btn.primary') === null
    },
    { timeout: RUN_TIMEOUT_MS },
    label,
  )
  console.log(`ready: ${label}`)
}

// OmniVoice Lite: Models tab ModelManager card (only shows a primary button when not cached).
const ttsBtn = await page.evaluate(() => {
  const card = [...document.querySelectorAll('section.card')].find((s) => s.querySelector('.filelist'))
  return card?.querySelector('.btn.primary')?.textContent?.trim() ?? null
})
if (ttsBtn) {
  console.log(`downloading OmniVoice Lite: "${ttsBtn}"`)
  await page.evaluate(() => {
    const card = [...document.querySelectorAll('section.card')].find((s) => s.querySelector('.filelist'))
    card.querySelector('.btn.primary').click()
  })
  await page.waitForFunction(
    () => {
      const card = [...document.querySelectorAll('section.card')].find((s) => s.querySelector('.filelist'))
      return !card?.querySelector('.btn.primary')
    },
    { timeout: RUN_TIMEOUT_MS },
  )
  console.log('OmniVoice Lite ready')
} else {
  console.log('OmniVoice Lite: no download button (assumed cached)')
}

// Opus en->hi: lives on the Translate tab (mt-lite has no button on Models tab).
await gotoHash('translate')
const trPref = await page.evaluate(() => localStorage.getItem('ov.translate'))
if (trPref && trPref.includes('"nllb"')) {
  console.log(`translate pref was nllb, forcing opus en->hi for Opus download: ${trPref}`)
  await page.evaluate(() => localStorage.setItem('ov.translate', JSON.stringify({ engine: 'opus', src: 'en', tgt: 'hi' })))
  await gotoHash('translate')
}
await page.waitForSelector('#tr-in', { timeout: 30_000 })
const gateText = () => document.querySelector('.sp-gate .sp-meta')?.textContent ?? ''
await page.waitForFunction(
  () => /On this device|Not downloaded/.test(document.querySelector('.sp-gate .sp-meta')?.textContent ?? ''),
  { timeout: 60_000 },
)
const opusNeeds = (await page.evaluate(gateText)).includes('Not downloaded')
if (opusNeeds) {
  console.log('downloading Opus en->hi')
  await page.evaluate(() => document.querySelector('.sp-gate > .btn.primary').click())
  await page.waitForFunction(
    () => /On this device/.test(document.querySelector('.sp-gate .sp-meta')?.textContent ?? ''),
    { timeout: RUN_TIMEOUT_MS },
  )
  console.log('Opus en->hi ready')
} else {
  console.log('Opus en->hi already downloaded')
}

// 3. Lab tab: run benchmark. Completion = new run saved to localStorage 'ov.bench'.
await gotoHash('lab')
const before = await page.evaluate(() => JSON.parse(localStorage.getItem('ov.bench') ?? '[]')[0]?.id ?? null)
await page.waitForSelector('.bench .actions button.btn.primary', { timeout: 30_000 })
console.log(`starting benchmark (previous run id: ${before})`)
const startedAt = Date.now()
await page.evaluate(() => document.querySelector('.bench .actions button.btn.primary').click())

const poll = setInterval(async () => {
  try {
    const s = await page.evaluate(() => {
      const bar = document.querySelector('.bench .progress span')?.getAttribute('style') ?? ''
      const step = document.querySelector('.bench .actions .mono')?.textContent ?? ''
      return `${bar} ${step}`
    })
    console.log('  …', s)
  } catch {
    /* page busy */
  }
}, 15_000)

try {
  await page.waitForFunction(
    (prev) => {
      const id = JSON.parse(localStorage.getItem('ov.bench') ?? '[]')[0]?.id ?? null
      return id !== null && id !== prev
    },
    { timeout: RUN_TIMEOUT_MS, polling: 2000 },
    before,
  )
} catch (e) {
  clearInterval(poll)
  const panel = await page.evaluate(() => document.querySelector('.bench')?.innerText ?? '(no panel)')
  console.log('panel text:\n' + panel)
  await fail(`benchmark did not complete in ${RUN_TIMEOUT_MS / 60000} min: ${e.message}`)
}
clearInterval(poll)
console.log(`benchmark finished in ${Math.round((Date.now() - startedAt) / 1000)} s`)

const run = await page.evaluate(() => JSON.parse(localStorage.getItem('ov.bench'))[0])
const msg = await page.evaluate(() => [...document.querySelectorAll('.bench .actions span')].map((s) => s.textContent).join(' | '))
console.log(`panel message: ${msg}`)
const rows = run.rows ?? []
const count = (test, status) => rows.filter((r) => r.test === test && r.status === status).length
console.log(`rows: total ${rows.length} | tts ok ${count('tts', 'ok')} err ${count('tts', 'error')} skip ${count('tts', 'skipped')} | asr ok ${count('asr', 'ok')} err ${count('asr', 'error')} skip ${count('asr', 'skipped')} | mt ok ${count('mt', 'ok')} err ${count('mt', 'error')} skip ${count('mt', 'skipped')}`)
if (rows.length === 0) await fail('run saved with zero rows')

// 4. Export JSON and CSV via the panel buttons (captured by CDP download behavior).
const exportBtns = await page.evaluate(() => {
  const bar = [...document.querySelectorAll('.bench .actions')].find((a) => a.querySelectorAll('button').length === 3)
  return bar ? bar.querySelectorAll('button').length : 0
})
if (exportBtns !== 3) await fail('export button row not found')
await page.evaluate(() => {
  const bar = [...document.querySelectorAll('.bench .actions')].find((a) => a.querySelectorAll('button').length === 3)
  bar.querySelectorAll('button')[0].click()
})
await page.evaluate(() => {
  const bar = [...document.querySelectorAll('.bench .actions')].find((a) => a.querySelectorAll('button').length === 3)
  bar.querySelectorAll('button')[1].click()
})

const jsonName = `omnivoice-bench-${run.id}.json`
const waitFile = async (name) => {
  for (let i = 0; i < 60; i++) {
    if (existsSync(`${DL}/${name}`) && !readdirSync(DL).some((f) => f.endsWith('.crdownload'))) return `${DL}/${name}`
    await new Promise((r) => setTimeout(r, 500))
  }
  return null
}
const jsonPath = await waitFile(jsonName)
const csvPath = await waitFile('omnivoice-bench.csv')
if (!jsonPath || !csvPath) {
  console.log('download dir:', readdirSync(DL))
  await fail(`export download missing (json ${jsonPath ? 'ok' : 'MISSING'}, csv ${csvPath ? 'ok' : 'MISSING'})`)
}

// CSV holds every saved run; keep header + rows of this run only.
const csvAll = readFileSync(csvPath, 'utf8').split(/\r\n/)
const header = csvAll[0]
const csvRun = [header, ...csvAll.slice(1).filter((l) => l.startsWith(`${run.id},`))]
writeFileSync(`${OUT}${DEVICE_LABEL}.csv`, csvRun.join('\r\n') + '\r\n')
copyFileSync(jsonPath, `${OUT}${DEVICE_LABEL}.json`)
console.log(`wrote ${OUT}${DEVICE_LABEL}.csv (${csvRun.length - 1} rows)`)
console.log(`wrote ${OUT}${DEVICE_LABEL}.json`)

// 5. Screenshot of the panel (device stats + results table).
const panelEl = await page.$('section.card.bench')
await panelEl.screenshot({ path: SHOT })
console.log(`screenshot ${SHOT}`)

const deviceLine = await page.evaluate(() => document.querySelector('.bench .stats')?.innerText.replace(/\n+/g, ' | ') ?? '(no device info)')
console.log(`device info: ${deviceLine}`)

await browser.close()
if (errors.length) console.log('console/page errors during run:\n' + errors.join('\n'))
console.log('BENCH DONE')
