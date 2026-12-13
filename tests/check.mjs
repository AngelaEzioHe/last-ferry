import { chromium } from 'playwright'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  page.on('console', (m) => console.log(m.text().slice(0, 1000)))
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game, {}, { timeout: 12000 })
  const shot = async (id) => page.screenshot({ path: 'screenshots/' + id + '.png' })
  await page.waitForTimeout(300)
  await shot('00-Menu')
  await page.click('#start')
  await page.fill('#seed', '650')
  await page.click('#begin')
  await page.waitForTimeout(500)
  await shot('Play')
  await page.keyboard.press('m')
  await shot('Map')
  await page.keyboard.press('i')
  await page.click('#itemkit')
  await shot('Pack')
  console.log(
    await page.evaluate(() => {
      const { sites, clear, blocked, distance, zone } = layout
      const fails = []
      game.world.sync(Object.keys(sites))
      for (const site of Object.values(sites)) {
        const orig = [layout.spawn, { x: 132, z: 60 }, { x: 132, z: -32 }, { x: 132, z: 13 }][zone(site)]
        const pts = path(orig, site, 0.387, site.radius - 0.17)
        let dest = pts.at(-1)
        if (!dest && distance(orig, site) < site.radius) dest = orig
        if (!dest || !clear(dest.x, dest.z, site.x, site.z, 0.021, site.id))
          fails.push([site.id, dest, blocked(site.x, site.z, 0.01, site.id)])
        if (site.to && blocked(site.to.x, site.to.z)) fails.push(['bad passage', site.id])
      }
      return {
        fails,
        count: Object.keys(sites).length,
        workers: game.workers.filter((w) => blocked(w.pos.x, w.pos.z, w.radius)).map((w) => w.id),
      }
    }),
  )
} finally {
  await browser.close()
}
