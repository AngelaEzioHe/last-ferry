import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'tests/results/06E2-walk'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  const errors = [],
    trace = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  await page.evaluate(() => {
    Object.assign(game.settings, { preset: 2, adaptive: false, reduce: true, calm: true })
    game.apply()
    game.start(0, 650)
    // Set up once outside the warehouse hatch. All four crossings use E.
    game.s.pos = { x: -45, z: 29.4 }
    game.frame(0)
  })

  const shot = (key) => page.screenshot({ path: out + '/' + key + '.png' })
  async function walk(points) {
    await page.keyboard.down('w')
    await page.evaluate((points) => {
      const { s } = game
      for (const [x, z] of points) {
        let ticks = 0
        while (Math.hypot(s.pos.x - x, s.pos.z - z) > 0.1) {
          if (++ticks > 1200 || game.state !== 'running' || layout.blocked(s.pos.x, s.pos.z))
            throw Error('Could not walk to ' + JSON.stringify({ x, z, from: s.pos, state: game.state }))
          s.yaw = Math.atan2(s.pos.x - x, s.pos.z - z)
          game.tick(1 / 60)
        }
      }
    }, points)
    await page.keyboard.up('w')
    await page.evaluate(() => game.frame(0.18))
  }

  async function hold(id, image) {
    const from = await page.evaluate((id) => {
      const { s } = game
      const site = layout.sites[id]
      s.yaw = Math.atan2(s.pos.x - site.x, s.pos.z - site.z)
      s.pitch = Math.atan2(site.y - 1.64, layout.distance(s.pos, site))
      const sight = layout.clear(s.pos.x, s.pos.z, site.x, site.z, 0.021, id)
      game.frame(0)
      if (!sight || game.nearby()?.id !== id)
        throw Error('Missing prompt ' + id + ' at ' + JSON.stringify(s.pos))
      return { pos: s.pos, metres: s.stats.metres, torch: s.torch, battery: s.battery }
    }, id)
    await page.keyboard.down('e')
    const partial = await page.evaluate(() => {
      for (let i = 0; i < 120 && game.progress < 0.4; i++) game.tick(1 / 60)
      game.frame(0)
      return game.progress
    })
    assert(partial >= 0.4 && partial < 1, id)
    assert(await page.evaluate((id) => !game.s.flags.includes(id), id))
    if (image) await shot(image)
    const result = await page.evaluate((id) => {
      for (let i = 0; i < 120 && !game.held && game.state === 'running'; i++) game.tick(1 / 60)
      game.frame(0)
      const { s } = game
      const landing = layout.sites[id].to
      if (
        landing &&
        (layout.distance(s.pos, landing) > 0.001 || layout.blocked(s.pos.x, s.pos.z) || s.immune < 2.9)
      )
        throw Error('Unsafe landing ' + id)
      return {
        pos: s.pos,
        yaw: s.yaw,
        panel: game.ui.panel,
        flags: s.flags,
        zone: layout.zone(s.pos),
        immune: s.immune,
      }
    }, id)
    await page.keyboard.up('e')
    assert(result.flags.includes(id))
    trace.push({ id, from, result })
    return result
  }

  // Cross with the flashlight off and use the built-in save control at the desk.
  await page.keyboard.press('f')
  await page.keyboard.press('f')
  assert.equal(await page.evaluate(() => game.s.torch), 0)
  await walk([[-45, 27]])
  const westLanding = await hold('tunnel')
  assert.equal(westLanding.zone, 1)
  assert.equal(westLanding.yaw, 0)
  assert(await page.evaluate(() => layout.indoors(game.s.pos) && game.nearby()?.id !== 'backWest'))
  await shot('west-arrival-off')
  await walk([
    [132, 54],
    [129.9, 53],
  ])
  assert.equal((await hold('tunnelDoc', 'tide-hold')).panel, 'read')
  assert.match(await page.locator('article').textContent(), /阿青留/)
  await page.click('#readDone')

  await page.evaluate(() => {
    game.s.battery = 0.51
  })
  await page.keyboard.press('f')
  await page.keyboard.press('f')
  await page.keyboard.press('Space')
  const snapshot = () =>
    page.evaluate(() => {
      const { s } = game
      return { pos: s.pos, battery: s.battery, torch: s.torch, flags: s.flags, pulses: s.stats.pulses }
    })
  const saved = await snapshot()
  assert.equal(saved.torch, 2)
  assert.equal(saved.pulses, 0)
  assert.match(await page.evaluate(() => game.notice), /电量不足/)
  await page.keyboard.press('p')
  await page.click('#manual')
  await page.reload()
  await page.waitForFunction(() => window.game)
  await page.click('#continue')
  assert.deepEqual(await snapshot(), saved)
  await page.evaluate(() => {
    for (let i = 0; i < 120; i++) game.tick(1 / 60)
    game.frame(0)
  })
  assert.deepEqual(await snapshot(), { ...saved, battery: 0, torch: 0 })
  trace.push({ id: 'reload', saved, depleted: await snapshot() })

  // Use a fixed Listener position behind the existing crate to exercise the
  // covered approach, the corner reveal and the existing pulse response.
  await page.keyboard.press('c')
  await walk([[134, 51.3]])
  const occluded = await page.evaluate(() => {
    const listener = game.workers.find((worker) => layout.zone(worker.pos) === 1)
    listener.pos.set(134, 0, 47.51)
    listener.goal = listener.home = listener.target = { x: 134, z: 47.51 }
    listener.state = 'patrol'
    listener.yaw = Math.PI
    listener.delay = 0
    listener.memory = 9
    game.tick(1 / 60)
    const { x, z } = game.s.pos
    return {
      clear: layout.clear(x, z, listener.pos.x, listener.pos.z, 0.1),
      type: listener.type,
      state: listener.state,
    }
  })
  assert.deepEqual(occluded, { clear: false, type: 3, state: 'patrol' })
  await page.keyboard.press('2')
  await walk([
    [132.15, 51.1],
    [132.15, 48.2],
  ])
  await page.keyboard.press('c')
  await walk([[132.15, 47.67]])
  const revealed = await page.evaluate(() => {
    const listener = game.workers.find((worker) => layout.zone(worker.pos) === 1)
    const p = game.s.pos
    const sight = layout.clear(p.x, p.z, listener.pos.x, listener.pos.z, 0.1)
    game.s.yaw = Math.atan2(p.x - listener.pos.x, p.z - listener.pos.z)
    game.frame(0)
    return { sight, state: listener.state, distance: layout.distance(p, listener.pos) }
  })
  assert(revealed.sight && revealed.distance < 6)
  assert.equal(revealed.state, 'pursue')
  await shot('corner-listener')
  await page.keyboard.press('Space')
  const stun = await page.evaluate(() => game.workers.find((worker) => layout.zone(worker.pos) === 1).stun)
  assert(stun > 0)
  trace.push({ id: 'corner', occluded, revealed, stun })

  await walk([
    [129.35, 46.9],
    [129.35, 40.3],
    [132, 36],
    [132, 29.36],
  ])
  const medical = await hold('backEast', 'towards-hospital-off')
  assert.equal(medical.zone, 0)

  await page.evaluate(() => {
    Object.assign(game.settings, { en: true, preset: 0 })
    game.apply()
    game.frame(0)
  })
  await walk([
    [-7.2, -12],
    [-9.65, -12.31],
  ])
  const eastLanding = await hold('tunnel2')
  assert.equal(eastLanding.zone, 1)
  assert.equal(eastLanding.yaw, Math.PI)
  assert.equal(await page.evaluate(() => e.preset), 0)
  assert(await page.evaluate(() => layout.indoors(game.s.pos) && game.nearby()?.id !== 'backEast'))
  await shot('east-arrival-low')
  await walk([
    [132, 34],
    [133.2, 41.8],
    [132, 46.2],
    [132, 54],
    [132, 60.88],
  ])
  const returned = await hold('backWest', 'towards-warehouse-low')
  assert.equal(returned.zone, 0)
  assert(returned.flags.includes('tunnelDoc'))
  assert.deepEqual(errors, [])
  await writeFile(out + '/checks.json', JSON.stringify({ seed: 650, trace, errors }, null, 2))
  console.log(
    'PASS · Both tunnel crossings, tide document, reload, drained flashlight and Listener encounter',
  )
} finally {
  await browser.close()
}
