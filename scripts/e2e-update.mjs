// A new deploy must not break a page that is already open: its tabs must still load, and the next visit gets the update.
// Usage: npm run build && node scripts/e2e-update.mjs
import { cpSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = mkdtempSync(join(tmpdir(), 'ov-update-'))
const site = join(root, 'site')
cpSync('dist', site, { recursive: true, filter: (p) => !/dist\/ort(-tjs)?(\/|$)/.test(p) })

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' }
const server = createServer((req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname)
  try {
    const body = readFileSync(join(site, path === '/' ? 'index.html' : path))
    res.writeHead(200, { 'content-type': types[extname(path) || '.html'] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, r))
const base = `http://localhost:${server.address().port}/`

// Same app with new file names, as a real deploy produces.
const publishUpdate = () => {
  const dir = join(site, 'assets')
  const names = readdirSync(dir).filter((f) => /^(index|TranslateTab|ListenTab)-.*\.js$/.test(f))
  const renamed = names.map((f) => [f, f.replace(/-[^.]+\.js$/, '-NEWBUILD.js')])
  const files = [join(site, 'index.html'), join(site, 'sw.js'), ...readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => join(dir, f))]
  for (const f of files) {
    let s = readFileSync(f, 'utf8')
    for (const [a, b] of renamed) s = s.replaceAll(a, b)
    if (f.endsWith('sw.js')) s = s.replace(/(url:"index\.html",revision:")[^"]+/, '$1newbuild').replace(/("url":"index\.html","revision":")[^"]+/, '$1newbuild')
    writeFileSync(f, s)
  }
  for (const [a, b] of renamed) renameSync(join(dir, a), join(dir, b))
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'], userDataDir: join(root, 'profile') })
let ok = false
try {
  const page = await browser.newPage()
  await page.goto(base)
  await page.evaluate(() => localStorage.setItem('ov.pack', '{"state":"skipped"}'))
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload({ waitUntil: 'networkidle0' })
  publishUpdate()
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    await reg.update()
    for (let i = 0; i < 100 && (reg.installing || !(reg.waiting || reg.active)); i++) await new Promise((r) => setTimeout(r, 100))
    await new Promise((r) => setTimeout(r, 1000))
  })
  for (const tab of ['translate', 'listen']) {
    await page.evaluate((t) => (location.hash = `#/${t}`), tab)
    await page.waitForSelector(`#panel-${tab}:not([hidden]) h2`, { timeout: 10_000 })
  }
  console.log('PASS open page keeps working after a deploy')
  await page.close()
  await new Promise((r) => setTimeout(r, 1500))
  const next = await browser.newPage()
  await next.goto(base, { waitUntil: 'networkidle0' })
  const src = await next.evaluate(() => document.querySelector('script[type=module]').src)
  if (!src.includes('NEWBUILD')) throw new Error(`next visit still old: ${src}`)
  console.log('PASS next visit gets the update')
  ok = true
} catch (e) {
  console.log('FAIL', e.message)
} finally {
  await browser.close()
  server.close()
  rmSync(root, { recursive: true, force: true })
}
console.log(ok ? 'UPDATE OK' : 'UPDATE FAILED')
process.exit(ok ? 0 : 1)
