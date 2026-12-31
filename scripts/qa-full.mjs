// Pre-demo check of every tab on a real GPU: node scripts/qa-full.mjs [url]
// Opens Chrome windows. A new profile downloads about 2 GB of models. Profile and screenshots go to $QA_OUT.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/\/?$/, '/')
const out = process.env.QA_OUT ?? '/tmp/omnivoice-qa'
const root = new URL('..', import.meta.url).pathname
const python = `${root}tools/.venv/bin/python`
mkdirSync(out, { recursive: true })

const clips = {}
for (const s of JSON.parse(readFileSync(`${root}eval/study/sentences.json`))) {
  const dir = { en: 'en_us', hi: 'hi_in', mr: 'mr_in' }[s.group]
  const src = `${root}tools/models/fleurs/data/${dir}/wav/${s.recording}`
  if (!dir || clips[s.group] || !existsSync(src)) continue
  clips[s.group] = `${out}/${s.group}.wav`
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-ar', '48000', '-ac', '1', '-af', 'apad=pad_dur=1.5', clips[s.group]])
}
if (!clips.en || !clips.hi || !clips.mr) throw new Error('FLEURS clips missing under tools/models/fleurs/data')
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', '3', `${out}/silence.wav`])
writeFileSync(`${out}/bad.wav`, 'not audio')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const failures = []
const check = (name, ok, note = '') => {
  console.log(ok ? 'PASS' : 'FAIL', name, note)
  if (!ok) failures.push(name)
}
const pageErrors = []

async function open({ profile = 'profile', gpu = true, offline = false } = {}) {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
    headless: false,
    protocolTimeout: 1_200_000,
    userDataDir: `${out}/${profile}`,
    args: [
      '--no-sandbox',
      ...(gpu ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'] : ['--disable-gpu']),
      ...(offline ? ['--host-resolver-rules=MAP * 0.0.0.0, EXCLUDE localhost'] : []),
      '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${clips.en}`,
    ],
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1366, height: 768 })
  page.on('pageerror', (e) => pageErrors.push(e.message))
  return { browser, page }
}

const text = (page, sel) => page.evaluate((s) => document.querySelector(s)?.innerText ?? '', sel)
const click = (page, sel, re = '') =>
  page.evaluate((s, r) => {
    const el = [...document.querySelectorAll(s)].find((e) => new RegExp(r, 'i').test(e.innerText))
    el?.click()
    return !!el
  }, sel, re)
const setValue = (page, sel, value, index = 0) =>
  page.evaluate((s, v, i) => {
    const el = document.querySelectorAll(s)[i]
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v)
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  }, sel, value, index)
const go = async (page, tab) => {
  await page.evaluate((t) => (location.hash = `#/${t}`), tab)
  await page.waitForSelector(`#panel-${tab}:not([hidden]) h2`, { timeout: 30_000 })
  await sleep(1000)
}
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` })
const timed = async (fn) => {
  const t0 = Date.now()
  await fn()
  return Date.now() - t0
}
const gate = async (page, scope) => {
  await page.waitForFunction((s) => /On this device|Not downloaded/.test(document.querySelector(`${s} .sp-gate`)?.textContent ?? ''), { timeout: 60_000 }, scope)
  const button = await page.$(`${scope} .sp-gate > .btn.primary`)
  if (!button) return
  await button.click()
  await page.waitForFunction((s) => /On this device/.test(document.querySelector(`${s} .sp-gate`).textContent), { timeout: 900_000 }, scope)
}

async function speak(page, sentence) {
  await setValue(page, '#panel-speak textarea', sentence)
  const before = await page.evaluate(() => document.querySelector('#panel-speak audio')?.src ?? '')
  const ms = await timed(async () => {
    await page.click('#panel-speak .speak-actions .btn.primary')
    await page.waitForFunction((b) => {
      const a = document.querySelector('#panel-speak audio')
      return document.querySelector('#panel-speak .notice.err') || (a?.src && a.src !== b && !document.querySelector('#panel-speak .speak-actions .btn.danger'))
    }, { timeout: 900_000, polling: 100 }, before)
  })
  const b64 = await page.evaluate(async () => {
    const bytes = new Uint8Array(await (await fetch(document.querySelector('#panel-speak audio').src)).arrayBuffer())
    let s = ''
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return btoa(s)
  })
  writeFileSync(`${out}/speak.wav`, Buffer.from(b64, 'base64'))
  return ms
}

const hear = (file) =>
  execFileSync(python, ['-c', 'import sys\nfrom faster_whisper import WhisperModel\nm=WhisperModel("small",device="cpu",compute_type="int8")\nprint(" ".join(s.text for s in m.transcribe(sys.argv[1],language="en")[0]))', file]).toString().trim()

async function listen(page, file) {
  await go(page, 'listen')
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#listen-tier')
  await gate(page, '#panel-listen')
  const input = await page.waitForSelector('#panel-listen input[type=file]')
  const ms = await timed(async () => {
    await input.uploadFile(file)
    await sleep(300)
    await page.waitForFunction(() => !document.querySelector('#panel-listen .sp-busy'), { timeout: 600_000, polling: 100 })
  })
  return { ms, text: await text(page, '#panel-listen .sp-out'), error: await text(page, '#panel-listen .notice.err') }
}

async function translate(page, engine, src, tgt, input) {
  await go(page, 'translate')
  if (!(await page.$('#panel-translate .segmented'))) await click(page, '#panel-translate button.tiny', 'Change')
  await page.waitForSelector('#panel-translate .segmented')
  await click(page, '#panel-translate .segmented button', engine)
  await sleep(300)
  await setValue(page, '#panel-translate .sp-langs select', src, 0)
  await setValue(page, '#panel-translate .sp-langs select', tgt, 1)
  await sleep(500)
  await gate(page, '#panel-translate')
  await setValue(page, '#tr-in', input)
  await sleep(100)
  const before = await text(page, '[data-testid=translation]')
  const ms = await timed(async () => {
    await page.click('#panel-translate .speak-actions .btn.primary')
    await page.waitForFunction((b) => {
      const o = document.querySelector('[data-testid=translation]')?.textContent
      return document.querySelector('#panel-translate .notice.err') || (o && o !== b)
    }, { timeout: 600_000, polling: 100 }, before)
  })
  return { ms, text: await text(page, '[data-testid=translation]') }
}

async function converse(page) {
  await go(page, 'converse')
  await page.evaluate(() => localStorage.setItem('ov.converse', JSON.stringify({ a: 'en', b: 'hi', tier: 'asr-standard', global: false, voice: 'natural', mode: 'list' })))
  await page.reload({ waitUntil: 'load' })
  // a pair needs both translation directions, so download whatever this profile is missing
  await page.waitForFunction(() => document.querySelectorAll('#panel-converse .sp-gate').length === 2 && [...document.querySelectorAll('#panel-converse .sp-gate')].every((g) => /On this device|Not downloaded/.test(g.textContent)), { timeout: 60_000 })
  for (const g of await page.$$('#panel-converse .sp-gate > .btn.primary')) {
    await g.evaluate((b) => b.click())
    await page.waitForFunction((b) => !b.isConnected, { timeout: 900_000 }, g)
  }
  await page.waitForSelector('[data-testid=mic-a]:not(:disabled)', { timeout: 120_000 })
  await page.click('[data-testid=mic-a]')
  await sleep(7000)
  const ms = await timed(async () => {
    await page.click('[data-testid=mic-a]')
    await sleep(500)
    await page.waitForFunction(() => document.querySelector('[data-testid=converse-error]') || !document.querySelector('[data-testid=mic-a]').disabled, { timeout: 600_000, polling: 100 })
  })
  return { ms, text: await text(page, '#panel-converse [data-testid=turn] [data-testid=translation]'), error: await text(page, '[data-testid=converse-error]') }
}

const HINDI = /[\u0900-\u097f]{2}/
const SENTENCE = 'Welcome to our project demonstration.'

async function step(name, fn) {
  try {
    await fn()
  } catch (e) {
    check(name, false, e.message.split('\n')[0])
  }
}

let { browser, page } = await open()
try {
  await step('load', async () => {
    await page.goto(base, { waitUntil: 'load' })
    await page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.update()))
    await sleep(5000)
    await page.evaluate(() => {
      for (const k of ['ov.listen', 'ov.translate', 'ov.converse', 'ov.speed', 'omnivoice.locale']) localStorage.removeItem(k)
      localStorage.setItem('ov.pack', '{"state":"skipped"}')
      localStorage.setItem('ov.listen', JSON.stringify({ tier: 'asr-standard', lang: '', task: 'transcribe' }))
    })
    await page.reload({ waitUntil: 'load' })
    await sleep(1500)
    await page.reload({ waitUntil: 'load' })
    check('cross-origin isolated', await page.evaluate(() => crossOriginIsolated))
  })
  await step('speak', async () => {
    await page.waitForSelector('#panel-speak .speak-actions .btn.primary')
    await setValue(page, '#panel-speak textarea', '🎉 !!!')
    await sleep(300)
    check('speak: nothing to say disables the button', await page.$eval('#panel-speak .speak-actions .btn.primary', (b) => b.disabled))
    await setValue(page, '#panel-speak textarea', SENTENCE)
    await sleep(300)
    await page.click('#panel-speak .speak-actions .btn.primary')
    await page.waitForSelector('#panel-speak .speak-actions .btn.danger')
    await page.click('#panel-speak .speak-actions .btn.danger')
    await page.waitForFunction(() => !document.querySelector('#panel-speak .speak-actions .btn.danger'), { timeout: 900_000 })
    check('speak: cancel while loading makes no audio', !(await page.$('#panel-speak audio')))
    const ms = await speak(page, SENTENCE)
    const heard = hear(`${out}/speak.wav`)
    check('speak: English, Best quality', /welcome.*project.*demonstration/i.test(heard), `${ms} ms "${heard}"`)
    await shot(page, 'speak')
  })
  await step('listen', async () => {
    const en = await listen(page, clips.en)
    check('listen: English file', /airliner/i.test(en.text), `${en.ms} ms`)
    const hi = await listen(page, clips.hi)
    check('listen: Hindi file, language auto-detected', HINDI.test(hi.text), `${hi.ms} ms`)
    const silent = await listen(page, `${out}/silence.wav`)
    check('listen: silence gives no words', silent.text === '', JSON.stringify(silent.text))
    const bad = await listen(page, `${out}/bad.wav`)
    check('listen: non-audio file shows an error', /could not read/i.test(bad.error))
    await shot(page, 'listen')
  })
  await step('translate', async () => {
    const lite = await translate(page, 'Lite', 'en', 'hi', 'How are you today?')
    check('translate: Lite en to hi', HINDI.test(lite.text), `${lite.ms} ms ${lite.text}`)
    const mr = await translate(page, 'Global', 'en', 'mr', 'The library opens at nine.')
    check('translate: Global en to mr', HINDI.test(mr.text), `${mr.ms} ms ${mr.text}`)
    await shot(page, 'translate')
  })
  await step('converse', async () => {
    const turn = await converse(page)
    check('converse: spoken English to Hindi', HINDI.test(turn.text) && !turn.error, `${turn.ms} ms incl. playback ${turn.error}`)
    await shot(page, 'converse')
  })
  await step('models and lab', async () => {
    await go(page, 'models')
    check('models: storage and cached models listed', /On this device/.test(await text(page, '#panel-models')))
    await click(page, '#panel-models .actions button', 'Remove other')
    check('models: remove asks first', !!(await page.waitForSelector('#panel-models [role=alertdialog]', { timeout: 5000 })))
    await click(page, '#panel-models [role=alertdialog] button', 'Keep')
    await go(page, 'lab')
    check('lab: benchmark button', !!(await page.$('#panel-lab .bench button.primary')))
  })
  await step('routes', async () => {
    let ok = true
    for (const tab of ['speak', 'listen', 'translate', 'converse', 'models', 'lab']) {
      await page.goto(`${base}#/${tab}`)
      await page.reload({ waitUntil: 'load' })
      ok &&= !!(await page.waitForSelector(`#panel-${tab}:not([hidden]) h2`, { timeout: 15_000 }))
    }
    await page.goBack()
    ok &&= (await page.evaluate(() => location.hash)) === '#/models'
    check('routes: refresh and back button', ok)
  })
  await browser.close()

  ;({ browser, page } = await open({ offline: true }))
  await step('offline', async () => {
    await page.goto(`${base}#/speak`, { waitUntil: 'load' })
    await page.setOfflineMode(true)
    await page.reload({ waitUntil: 'load' })
    await page.waitForSelector('#panel-speak .speak-actions .btn.primary')
    const ms = await speak(page, SENTENCE)
    check('offline: speak', !!(await page.$('#panel-speak audio')), `${ms} ms`)
    const heard = await listen(page, clips.en)
    check('offline: listen', /airliner/i.test(heard.text), `${heard.ms} ms`)
    const tr = await translate(page, 'Lite', 'en', 'hi', 'Where is the station?')
    check('offline: translate', HINDI.test(tr.text), `${tr.ms} ms`)
    const turn = await converse(page)
    check('offline: converse', HINDI.test(turn.text), `${turn.ms} ms`)
    await go(page, 'translate')
    await setValue(page, '#panel-translate .sp-langs select', 'sv', 1)
    await sleep(1500)
    check('offline: missing model says so', /connect once/i.test(await text(page, '#panel-translate .sp-gate')))
    await shot(page, 'offline-missing')
  })
  await browser.close()

  ;({ browser, page } = await open({ profile: 'nogpu', gpu: false }))
  await step('no WebGPU', async () => {
    await page.goto(base, { waitUntil: 'load' })
    await page.evaluate(() => localStorage.setItem('ov.pack', '{"state":"skipped"}'))
    await page.reload({ waitUntil: 'load' })
    await sleep(6000)
    check('no WebGPU: Speak starts on the system voice', !!(await page.$('#sv-h')))
    await click(page, '.pk-chip', 'Natural')
    await sleep(500)
    check('no WebGPU: natural voice warns about CPU', /running on CPU/i.test(await text(page, '#panel-speak')))
    await page.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true })
    let ok = true
    for (const locale of ['hi', 'ur']) {
      await page.evaluate((l) => localStorage.setItem('omnivoice.locale', l), locale)
      await page.reload({ waitUntil: 'load' })
      for (const tab of ['speak', 'listen', 'translate', 'converse', 'models', 'lab']) {
        await go(page, tab)
        ok &&= await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
      }
    }
    check('phone width, Hindi and Urdu: no sideways scroll', ok)
    await page.evaluate(() => localStorage.removeItem('omnivoice.locale'))
  })
} finally {
  await browser.close().catch(() => {})
}
check('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
console.log(failures.length ? `QA FAIL: ${failures.join(', ')}` : 'QA OK')
process.exitCode = failures.length ? 1 : 0
