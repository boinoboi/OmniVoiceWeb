import puppeteer from 'puppeteer-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const useAdb = argv.includes('--adb')
const outIdx = argv.indexOf('--out')
const outDir = outIdx >= 0 ? argv[outIdx + 1] : '/tmp/claude-1000/s/632514680338/scratchpad/mobile'
const positional = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out')
const url = positional[0] ?? 'http://localhost:4173/'
const base = url.split('#')[0]
const port = new URL(url).port || '80'
const executablePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable'

const ROUTES = ['#/speak', '#/listen', '#/translate', '#/converse', '#/models', '#/lab']
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const SLOW_4G = { latency: 150, down: 1.6, up: 0.75 }
const FAST_4G = { latency: 60, down: 9, up: 9 }
const touch = { isMobile: true, hasTouch: true }

const DEVICES = [
  { name: 'lowend-android', viewport: { width: 360, height: 640, deviceScaleFactor: 2, ...touch }, ua: ANDROID_UA, cpu: 6, net: SLOW_4G, emu: { mem: 2, cores: 4, noGpu: true }, coldFirst: true },
  { name: 'budget-android', viewport: { width: 393, height: 873, deviceScaleFactor: 2.75, ...touch }, ua: ANDROID_UA, cpu: 4, net: FAST_4G, emu: { mem: 4, cores: 8, noGpu: true } },
  { name: 'iphone-se', viewport: { width: 375, height: 667, deviceScaleFactor: 2, ...touch }, ua: IPHONE_UA, cpu: 2, emu: { mem: 'none' } },
  { name: 'pixel-8', viewport: { width: 412, height: 915, deviceScaleFactor: 2.6, ...touch }, ua: ANDROID_UA, cpu: 1 },
  { name: 'ipad', viewport: { width: 820, height: 1180, deviceScaleFactor: 2, ...touch }, ua: IPAD_UA, cpu: 1 },
  { name: 'laptop', viewport: { width: 1366, height: 768, deviceScaleFactor: 1 }, cpu: 1 },
  { name: 'desktop', viewport: { width: 1920, height: 1080, deviceScaleFactor: 1 } },
]

function instrument(c) {
  const def = (k, v) => Object.defineProperty(navigator, k, { get: () => v, configurable: true })
  if (c.mem !== undefined) def('deviceMemory', c.mem === 'none' ? undefined : c.mem)
  if (c.cores !== undefined) def('hardwareConcurrency', c.cores)
  if (c.noGpu) def('gpu', undefined)
  window.__vitals = { fcp: null, lcp: null }
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__vitals.fcp = e.startTime
  }).observe({ type: 'paint', buffered: true })
  new PerformanceObserver((l) => {
    window.__vitals.lcp = l.getEntries().at(-1).startTime
  }).observe({ type: 'largest-contentful-paint', buffered: true })
}

function audit() {
  const vis = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const label = (el) => {
    const t = (el.innerText || el.value || el.getAttribute('aria-label') || el.placeholder || el.title || '').trim().replace(/\s+/g, ' ').slice(0, 40)
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : ''
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls}${t ? ` "${t}"` : ''}`
  }
  const inScroller = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX
      if (o === 'auto' || o === 'scroll') return true
    }
    return false
  }
  const targets = [...document.querySelectorAll('a,button,input,select,[role=tab]')].filter(vis).filter((el) => {
    const r = el.getBoundingClientRect()
    return r.width < 44 || r.height < 44
  })
  let smallText = 0
  for (const el of document.body.querySelectorAll('*')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
    if (vis(el) && parseFloat(getComputedStyle(el).fontSize) < 12) smallText++
  }
  const clipped = [...document.body.querySelectorAll('*')].filter((el) => vis(el) && el.getBoundingClientRect().right > innerWidth + 1 && !inScroller(el))
  const sw = document.documentElement.scrollWidth
  return {
    overflowPx: sw - innerWidth,
    overflow: sw > innerWidth,
    tap: targets.length,
    tapOffenders: targets.slice(0, 5).map(label),
    smallText,
    clipped: clipped.length,
    clippedSamples: clipped.slice(0, 5).map(label),
    gpu: typeof navigator.gpu !== 'undefined',
  }
}

function collect(page) {
  const log = { list: [] }
  page.on('pageerror', (e) => log.list.push({ kind: 'pageerror', text: e.message }))
  page.on('console', (m) => {
    if (m.type() === 'error') log.list.push({ kind: 'console', text: m.text() })
  })
  return log
}

async function visit(page, dev, route, idx, log) {
  await page.goto('about:blank')
  await page.setCacheEnabled(!(dev.coldFirst && idx === 0))
  log.list = []
  try {
    await page.goto(base + route, { waitUntil: 'load', timeout: 120_000 })
  } catch (e) {
    log.list.push({ kind: 'navigate', text: e.message })
  }
  await new Promise((res) => setTimeout(res, 2000))
  const t = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const js = performance.getEntriesByType('resource').filter((e) => e.initiatorType === 'script' || /\.m?js(\?|$)/.test(e.name))
    return {
      dcl: nav?.domContentLoadedEventEnd ?? null,
      load: nav?.loadEventEnd ?? null,
      fcp: window.__vitals?.fcp ?? null,
      lcp: window.__vitals?.lcp ?? null,
      jsKB: js.reduce((s, e) => s + e.transferSize, 0) / 1024,
    }
  }).catch(() => ({}))
  const a = await page.evaluate(audit).catch(() => null)
  const file = join(outDir, `${dev.name}-${route.replace('#/', '')}.png`)
  await page.screenshot({ path: file, fullPage: true }).catch((e) => log.list.push({ kind: 'screenshot', text: e.message }))
  return {
    device: dev.name,
    route,
    ...t,
    gpu: a?.gpu ?? null,
    consoleErrors: log.list.filter((e) => e.kind === 'console').length,
    pageErrors: log.list.filter((e) => e.kind === 'pageerror' || e.kind === 'navigate').length,
    overflowPx: a?.overflowPx ?? null,
    overflowFail: a ? a.overflow : true,
    tap: a?.tap ?? null,
    tapOffenders: a?.tapOffenders ?? [],
    smallText: a?.smallText ?? null,
    clipped: a?.clipped ?? null,
    clippedSamples: a?.clippedSamples ?? [],
    errors: log.list.slice(0, 20),
    screenshot: file,
  }
}

async function runDevice(page, dev) {
  const log = collect(page)
  if (dev.ua) await page.setUserAgent(dev.ua)
  if (dev.viewport) await page.setViewport(dev.viewport)
  await page.evaluateOnNewDocument(instrument, dev.emu ?? {})
  await page.evaluateOnNewDocument(() => localStorage.setItem('ov.pack', '{"state":"skipped"}'))
  const cdp = await page.createCDPSession()
  if (dev.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: dev.cpu })
  if (dev.net) {
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: dev.net.latency, downloadThroughput: dev.net.down * 125000, uploadThroughput: dev.net.up * 125000 })
  }
  const out = []
  for (const [i, route] of ROUTES.entries()) out.push(await visit(page, dev, route, i, log))
  return out
}

function printTable(results) {
  const fmt = (v) => (v == null ? '-' : String(Math.round(v)))
  const chk = (ok, n) => (ok ? 'PASS' : `FAIL(${n})`)
  const head = ['device', 'route', 'DCL ms', 'load ms', 'FCP ms', 'LCP ms', 'JS KB', 'console', 'pageerr', 'overflow', 'tap<44', 'text<12', 'clipped']
  const rows = results.map((r) => [
    r.device, r.route.replace('#/', ''), fmt(r.dcl), fmt(r.load), fmt(r.fcp), fmt(r.lcp), fmt(r.jsKB),
    chk(r.consoleErrors === 0, r.consoleErrors), chk(r.pageErrors === 0, r.pageErrors),
    chk(!r.overflowFail, r.overflowPx), chk(r.tap === 0, r.tap), chk(r.smallText === 0, r.smallText), chk(r.clipped === 0, r.clipped),
  ].map(String))
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((row) => row[i].length)))
  const line = (cells) => cells.map((c, i) => c.padEnd(widths[i])).join('  ')
  console.log(line(head))
  console.log(widths.map((w) => '-'.repeat(w)).join('  '))
  for (const row of rows) console.log(line(row))
  for (const r of results) {
    if (r.tap > 0) console.log(`  ${r.device} ${r.route} tap: ${r.tapOffenders.slice(0, 3).join(' | ')}`)
    if (r.clipped > 0) console.log(`  ${r.device} ${r.route} clipped: ${r.clippedSamples.slice(0, 3).join(' | ')}`)
    for (const e of r.errors.filter((e) => e.kind !== 'console').slice(0, 3)) console.log(`  ${r.device} ${r.route} ${e.kind}: ${e.text}`)
  }
}

function adb(...a) {
  return execFileSync('adb', a, { encoding: 'utf8' })
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const results = []
  let adbInfo = null

  if (useAdb) {
    let listed = []
    try {
      listed = adb('devices').split('\n').slice(1).map((l) => l.trim().split(/\s+/)).filter(([s, st]) => s && st)
    } catch (e) {
      console.error(`adb not runnable: ${e.message}`)
    }
    const ready = listed.filter(([, st]) => st === 'device')
    if (ready.length !== 1) {
      const got = listed.length ? listed.map(([s, st]) => `${s} ${st}`).join(', ') : 'none'
      console.error(`adb: need exactly 1 phone in state "device", got: ${got}
Setup:
  1. Phone: Settings > About phone > tap Build number 7 times.
  2. Settings > System > Developer options > enable USB debugging.
  3. Plug in USB, unlock phone, accept the "Allow USB debugging?" prompt (tick Always allow).
  4. Open Chrome on the phone and leave it open.
  5. Check: adb devices   (one line ending in "device")
  6. Re-run: node scripts/mobile.mjs --adb`)
      process.exitCode = 1
      return
    }

    adb('reverse', `tcp:${port}`, `tcp:${port}`)
    adb('forward', 'tcp:9333', 'localabstract:chrome_devtools_remote')
    const { webSocketDebuggerUrl } = await (await fetch('http://localhost:9333/json/version')).json()
    const browser = await puppeteer.connect({
      browserWSEndpoint: webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/, 'ws://localhost:9333'),
      defaultViewport: null,
    })
    const page = await browser.newPage()
    try {
      results.push(...(await runDevice(page, { name: 'adb-phone', emu: {} })))
      adbInfo = await page.evaluate(async () => {
        const a = navigator.gpu ? await navigator.gpu.requestAdapter().catch(() => null) : null
        const est = await navigator.storage?.estimate().catch(() => null)
        return {
          gpu: !!navigator.gpu,
          adapter: a ? { vendor: a.info?.vendor, architecture: a.info?.architecture } : null,
          deviceMemory: navigator.deviceMemory ?? null,
          hardwareConcurrency: navigator.hardwareConcurrency,
          userAgent: navigator.userAgent,
          storage: est ? { usageMB: +(est.usage / 1048576).toFixed(1), quotaMB: +(est.quota / 1048576).toFixed(0) } : null,
        }
      })
    } finally {
      await page.close()
      await browser.disconnect()
    }
  } else {
    const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] })
    for (const dev of DEVICES) {
      const ctx = await browser.createBrowserContext()
      const page = await ctx.newPage()
      results.push(...(await runDevice(page, dev)))
      await ctx.close()
    }
    await browser.close()
  }

  writeFileSync(join(outDir, 'report.json'), JSON.stringify({ url, mode: useAdb ? 'adb' : 'emulated', generatedAt: new Date().toISOString(), device: adbInfo, results }, null, 2))
  printTable(results)
  if (adbInfo) console.log(`\ndevice: ${JSON.stringify(adbInfo, null, 2)}`)
  const bad = results.filter((r) => r.pageErrors > 0 || r.overflowFail)
  console.log(`\nreport: ${join(outDir, 'report.json')}`)
  console.log(bad.length ? `FAILED: ${bad.length} route(s) with pageerror or horizontal overflow` : 'OK: no pageerror or horizontal overflow')
  process.exitCode = bad.length ? 1 : 0
}

await main()
