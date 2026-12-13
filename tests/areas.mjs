import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
await mkdir('screenshots', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  page.on('console', (m) => console.log(m.text().slice(0, 1200)))
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.w, {}, { timeout: 12000 })
  await page.evaluate(() => {
    game.start(1, 676)
    game.shot = true
    game.settings.reduce = true
    document.getElementById('hud').hidden = true
    game.workers.forEach((w) => (w.body.visible = w.shadow.visible = false))
  })
  for (const [name, x, y, z, yaw, pitch] of [
    ['01-Terminal', 0, 1.64, 70, 0, 0.04],
    ['02-Waterfront', 46, 1.6, 66, -0.14, 0.11],
    ['03-Industry', -54, 1.63, 19, 0.19, 0.11],
    ['04-Medical', 4.1, 1.66, 22, 0.28, 0.052],
    ['05-Docks', 3, 1.64, -49, 0.16, 0.158],
    ['06-Lighthouse', 75.25, 1.62, 10, 0.068, 0.33],
    ['07-Ferry', 132, 1.65, 13, 0, 0.028],
    ['08-Tunnel', 132, 1.63, 58, 0, 0],
    ['09-Rooftop', -40, 5.61, 43, 0, 0],
  ]) {
    await page.evaluate(
      ([x, y, z, yaw, pitch]) => {
        e.camera.position.set(x, y, z)
        e.camera.rotation.set(pitch, yaw, 0, 'YXZ')
      },
      [x, y, z, yaw, pitch],
    )
    await page.waitForTimeout(185)
    for (let attempt = 0; attempt < 3; attempt++) {
      const png = await page.screenshot({ path: 'screenshots/' + name + '.png' })
      if (png.byteLength > 220000) break
      if (attempt === 2) throw Error('Empty frame at ' + name)
      await page.waitForTimeout(220)
    }
  }
  // A staged animation check with all five actual in-game rigs.
  await page.evaluate(() => {
    e.camera.position.set(2, 1.12, -59.62)
    e.camera.rotation.set(0.049, 0, 0, 'YXZ')
    e.uniforms.torch.value = 1.1
    for (const [type, x, z] of [
      [0, 0.22, -63.33],
      [1, 3.47, -63.05],
      [2, -1.42, -63.61],
      [3, 5.46, -63.99],
      [4, 1.91, -64.3],
    ]) {
      const actor = game.workers.find((a) => a.type === type)
      actor.pos.set(x, 0, z)
      actor.body.visible = actor.shadow.visible = true
      actor.yaw = (2 - x) * 0.116
      actor.speed = 0.61
      actor.animate(1.21, 0)
    }
  })
  await page.waitForTimeout(245)
  await page.screenshot({ path: 'screenshots/10-Infected.png' })
  console.log(await page.evaluate(() => e.renderer.info.render))
} finally {
  await browser.close()
}
