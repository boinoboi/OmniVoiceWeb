import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/'
const executablePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable'

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

async function run() {
  const page = await browser.newPage()
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 })
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) {
    await page.reload({ waitUntil: 'networkidle0' })
  }
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 15_000 })

  await page.setOfflineMode(true)
  await page.reload({ waitUntil: 'load', timeout: 30_000 })
  await page.waitForSelector('header', { timeout: 15_000 })
}

try {
  await run()
  console.log('OFFLINE OK')
} catch (e) {
  console.error(`OFFLINE FAIL: ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
