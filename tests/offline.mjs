import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'
await mkdir('tests/results', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, offline: true })
  const errors = [],
    network = []
  page.on('pageerror', (err) => {
    errors.push(String(err))
    console.error(err)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text())
      console.log(msg.text().slice(0, 600))
    }
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) network.push(req.url().slice(0, 80))
  })
  await page.goto(pathToFileURL(resolve('dist/Last-Ferry.html')).href)
  await page.waitForSelector('#start:enabled', { timeout: 12000 })
  const player = await readFile('public/models/FirstPerson.glb', 'base64')
  assert(
    await page.evaluate(
      (data) => window.harborAssets.FirstPerson === 'data:model/gltf-binary;base64,' + data,
      player,
    ),
  )
  const shop = await readFile('public/models/TideMart.glb', 'base64')
  assert(
    await page.evaluate(
      (data) => window.harborAssets.TideMart === 'data:model/gltf-binary;base64,' + data,
      shop,
    ),
  )
  await page.waitForTimeout(850)
  await page.screenshot({ path: 'tests/results/offline.png' })
  await page.click('#start')
  await page.click('#begin')
  await page.keyboard.down('w')
  await page.waitForTimeout(870)
  await page.keyboard.up('w')
  await page.mouse.click(800, 450)
  await page.waitForTimeout(350)
  assert((await page.locator('#charge').textContent()).includes(' s'))
  await page.keyboard.press('p')
  assert(await page.locator('#restart').isVisible())
  assert.deepEqual(errors, [])
  assert.deepEqual(network, [])
  console.log('PASS · offline HTML launched, moved, pulsed and paused without network requests')
} finally {
  await browser.close()
}
