import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window)
    requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  await page.evaluate(() => {
    game.start(0, 650)
    Object.assign(game.settings, { calm: true, assist: true })
  })

  const read = (mode) =>
    page.evaluate((mode) => {
      const { s, ui } = game
      const { sites, elevation } = layout
      const site = mode === 'passage' ? sites.backEast : sites.log
      s.pos = mode === 'passage' ? { x: 132, z: 36 } : { x: -7.7, z: 57.8 }
      if (mode === 'steep') s.pos = { x: site.x, z: site.z + 1.2 }
      s.track = mode === 'passage' ? 'belt' : ''
      s.pin =
        mode === 'custom'
          ? { x: -40, z: 43 }
          : mode === 'other-layer'
            ? { x: 132, z: 55 }
            : mode === 'reached'
              ? { x: s.pos.x, z: s.pos.z - 0.5 }
              : null
      const p = mode === 'custom' ? s.pin : site
      if (mode === 'custom') s.pos = { x: -40, z: 55 }
      const y = mode === 'custom' ? elevation(p.x, p.z) + 0.1 : site.y
      s.yaw = Math.atan2(s.pos.x - p.x, s.pos.z - p.z)
      if (mode === 'right') s.yaw += 1.35
      if (mode === 'behind') s.yaw -= 2.85
      s.pitch = mode === 'below' ? 0.55 : mode === 'in-view' ? 0.14 : 0
      if (mode === 'steep') s.pitch = 1.32
      s.hide = mode === 'hidden' ? 'hide1' : ''
      game.settings.assist = mode !== 'disabled'
      if (mode === 'prompt') {
        s.pos = { x: -10.83, z: 56.37 }
        s.yaw = Math.atan2(s.pos.x - p.x, s.pos.z - p.z)
      }
      game.current = mode === 'prompt' ? game.nearby() : undefined
      game.camera()
      ui.hud()
      const pin = document.getElementById('pin')
      const rect = pin.getBoundingClientRect()
      const projected = e.camera.position.clone().set(p.x, y, p.z).project(e.camera)
      return {
        hidden: pin.hidden,
        edge: pin.classList.contains('marker-edge'),
        left: parseFloat(pin.style.left),
        top: parseFloat(pin.style.top),
        bearing: parseFloat(pin.style.getPropertyValue('--bearing')),
        center: [rect.x + rect.width / 2, rect.y + rect.height / 2],
        expected: [((1 + projected.x) * innerWidth) / 2, ((1 - projected.y) * innerHeight) / 2],
        goal: document.getElementById('goal').textContent,
        prompt: game.current?.id,
      }
    }, mode)
  const aligned = (pin) => {
    assert(!pin.hidden && !pin.edge, JSON.stringify(pin))
    assert(
      Math.hypot(pin.center[0] - pin.expected[0], pin.center[1] - pin.expected[1]) < 1,
      JSON.stringify(pin),
    )
  }
  for (const mode of ['in-view', 'other-layer', 'passage', 'custom']) aligned(await read(mode))
  assert.match((await read('custom')).goal, /自定标记/)
  const right = await read('right')
  assert(right.edge && right.left === 94 && Math.abs(right.bearing) < Math.PI / 2)
  const behind = await read('behind')
  assert(behind.edge && behind.left === 6 && Math.abs(behind.bearing) > Math.PI / 2)
  for (const mode of ['below', 'steep']) {
    const below = await read(mode)
    assert(below.edge && Math.abs(below.left - 50) < 0.1 && below.top === 84)
    assert(Math.abs(below.bearing - Math.PI / 2) < 0.01)
  }
  const prompt = await read('prompt')
  assert.equal(prompt.prompt, 'log')
  assert(prompt.hidden)
  for (const mode of ['hidden', 'disabled', 'reached']) assert((await read(mode)).hidden, mode)
  await page.setViewportSize({ width: 800, height: 900 })
  await page.waitForFunction(() => e.camera.aspect < 1)
  aligned(await read('in-view'))
  await page.evaluate(() => {
    game.settings.en = true
  })
  assert.equal((await read('custom')).goal, 'Custom waypoint')
  assert.deepEqual(errors, [])
  console.log(
    'PASS · waypoint position, elevation, passage routing, edge arrows, prompts, settings and resize',
  )
} finally {
  await browser.close()
}
