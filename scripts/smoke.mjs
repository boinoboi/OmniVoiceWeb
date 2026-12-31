import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/'
const executablePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable'
const routes = ['speak', 'listen', 'translate', 'converse', 'models', 'lab']

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

const failures = []

async function check(name, viewport) {
  const page = await browser.newPage()
  await page.evaluateOnNewDocument(() => localStorage.setItem('ov.pack', '{"state":"skipped"}'))
  await page.setViewport(viewport)
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 })
  await page.waitForSelector('#panel-speak .speak-actions button.btn.primary', { timeout: 20_000 }).catch(() => {})

  const result = {
    title: await page.title(),
    speakHeadline: await page.$eval('#panel-speak .display', (el) => el.textContent ?? '').catch(() => ''),
    speakButton: await page.$eval('.speak-actions button.btn.primary', (el) => el.textContent?.trim() ?? '').catch(() => ''),
    horizontalOverflow: 0,
    panels: {},
  }

  for (const id of routes) {
    await page.evaluate((r) => {
      location.hash = `#/${r}`
    }, id)
    const ok = await page
      .waitForSelector(`#panel-${id}:not([hidden]) h2`, { timeout: 10_000 })
      .then(() => true)
      .catch(() => false)
    result.panels[id] = ok
  }

  await page.evaluate(() => {
    location.hash = '#/speak'
    localStorage.setItem('omnivoice.locale', 'en')
  })
  const rtl = await browser.newPage()
  await rtl.evaluateOnNewDocument(() => {
    localStorage.setItem('ov.pack', '{"state":"skipped"}')
    localStorage.setItem('omnivoice.locale', 'ar')
  })
  await rtl.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 })
  await rtl.waitForSelector('#panel-speak textarea', { timeout: 20_000 })
  const latinDir = await rtl.$eval('#panel-speak textarea', (el) => `${document.documentElement.dir} ${getComputedStyle(el).direction}`)
  await rtl.evaluate(() => localStorage.removeItem('omnivoice.locale'))
  await rtl.close()

  await page.evaluate(() => {
    location.hash = '#/models'
  })
  await page.waitForSelector('#panel-models .filelist li', { timeout: 20_000 }).catch(() => {})
  result.profileButtons = await page.$$eval('#panel-models .segmented button', (els) => els.length)
  result.modelGroups = await page.$$eval('#panel-models .filelist li', (els) => els.length)
  result.horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

  const checks = {
    title: result.title.includes('OmniVoice'),
    speakHeadline: result.speakHeadline.trim().length > 0,
    speakButton: result.speakButton === 'Speak',
    latinTextInRtl: latinDir === 'rtl ltr',
    panels: routes.every((id) => result.panels[id]),
    profiles: result.profileButtons === 2,
    modelGroups: result.modelGroups > 0,
    noOverflow: result.horizontalOverflow <= 1,
    noErrors: errors.length === 0,
  }

  console.log(`\n[${name}] ${JSON.stringify(result, null, 2)}`)
  for (const [key, ok] of Object.entries(checks)) {
    console.log(`  ${ok ? 'PASS' : 'FAIL'} ${key}`)
    if (!ok) failures.push(`${name}:${key}`)
  }
  if (errors.length) console.log('  errors:', errors.slice(0, 6))

  await page.close()
}

await check('desktop', { width: 1280, height: 800 })
await check('iphone', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
await check('ipad', { width: 820, height: 1180, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })

await browser.close()

if (failures.length) {
  console.error(`\nSMOKE FAILED: ${failures.join(', ')}`)
  process.exit(1)
}
console.log('\nSMOKE PASSED')
