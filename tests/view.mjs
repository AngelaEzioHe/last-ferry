import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
await mkdir('tests/results', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: +process.argv[2] || 1440, height: +process.argv[3] || 850 },
  })
  page.on('console', (m) => console.log(m.text().slice(0, 2000)))
  page.on('pageerror', (e) => console.error(e))
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForTimeout(2200)
  await page.screenshot({ path: 'tests/results/view.png', timeout: 15000 })
} finally {
  await browser.close()
}
