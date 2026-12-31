// The service worker must make the page cross-origin isolated from the second load on, also offline,
// without breaking workers or cross-origin model downloads.
import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})
const fail = []
const check = (name, ok) => (console.log(ok ? 'ok  ' : 'FAIL', name), ok || fail.push(name))
try {
  const page = await browser.newPage()
  await page.evaluateOnNewDocument(() => localStorage.setItem('ov.pack', '{"state":"skipped"}'))
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => /blocked|Cross-Origin|COEP/i.test(m.text()) && errors.push(m.text()))
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 })
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 15_000 }).catch(() => {})
  await page.reload({ waitUntil: 'networkidle0' })
  check('isolated after second load', await page.evaluate(() => crossOriginIsolated && typeof SharedArrayBuffer === 'function'))
  check('Hugging Face model files still download', await page.evaluate(() =>
    fetch('https://huggingface.co/onnx-community/whisper-base/resolve/main/config.json').then((r) => r.ok, () => false)))
  await page.goto(`${url.replace(/\/?$/, '/')}#/translate`)
  await page.waitForFunction(() => /On this device|Not downloaded/.test(document.querySelector('.sp-gate .sp-meta')?.textContent ?? ''), { timeout: 60_000 })
  await page.evaluate(() => document.querySelector('.sp-gate > .btn.primary')?.click())
  await page.waitForFunction(() => /On this device/.test(document.querySelector('.sp-gate .sp-meta')?.textContent ?? ''), { timeout: 600_000 })
  await page.setOfflineMode(true)
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('#tr-in', { timeout: 15_000 })
  await page.type('#tr-in', 'How are you today?')
  await page.waitForSelector('.speak-actions .btn.primary:not(:disabled)', { timeout: 15_000 })
  await page.click('.speak-actions .btn.primary')
  await page.waitForSelector('[data-testid=translation]', { timeout: 120_000 }).catch(() => {})
  const out = await page.evaluate(() => document.querySelector('[data-testid=translation]')?.textContent ?? '')
  check(`offline translation in an isolated page: ${out}`, /[\u0900-\u097f]/.test(out))
  check('isolated offline', await page.evaluate(() => crossOriginIsolated))
  check(`no blocked resources ${errors.join(' | ')}`, errors.length === 0)
} catch (e) {
  check(e.message, false)
} finally {
  await browser.close()
}
console.log(fail.length ? 'ISOLATION FAIL' : 'ISOLATION OK')
process.exitCode = fail.length ? 1 : 0
