import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'tests/results/06E3-walk'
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
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)

  const required = ['grid', 'tape', 'array']
  const shot = (key) => page.screenshot({ path: out + '/' + key + '.png' })
  async function start(seed, flags, pos, en = false) {
    await page.evaluate(
      ({ seed, flags, pos, en }) => {
        Object.assign(game.settings, { en, preset: en ? 0 : 2, adaptive: false, reduce: true, calm: true })
        game.apply()
        game.start(0, seed)
        game.s.flags.push(...flags)
        w.sync(game.s.flags)
        if (layout.blocked(pos.x, pos.z)) throw Error('Blocked setup')
        game.s.pos = pos
        game.time = 2.35
        game.frame(0)
      },
      { seed, flags, pos, en },
    )
  }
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
      const eye = layout.elevation(s.pos.x, s.pos.z) + 1.64
      s.pitch = Math.atan2(site.y - eye, layout.distance(s.pos, site))
      game.frame(0)
      if (game.nearby()?.id !== id || !layout.clear(s.pos.x, s.pos.z, site.x, site.z, 0.021, id))
        throw Error('Missing prompt ' + id + ' from ' + JSON.stringify(s.pos))
      return { pos: s.pos, metres: s.stats.metres, torch: s.torch, zone: layout.zone(s.pos) }
    }, id)
    await page.keyboard.down('e')
    const progress = await page.evaluate(() => {
      for (let i = 0; i < 120 && game.progress < 0.4; i++) game.tick(1 / 60)
      game.frame(0)
      return game.progress
    })
    assert(progress >= 0.4 && progress < 1, id)
    if (image) await shot(image)
    const result = await page.evaluate(() => {
      for (let i = 0; i < 180 && !game.held && game.state === 'running'; i++) game.tick(1 / 60)
      game.frame(0)
      const { s } = game
      return {
        pos: s.pos,
        zone: layout.zone(s.pos),
        panel: game.ui.panel,
        flags: s.flags,
        notice: game.notice,
      }
    })
    await page.keyboard.up('e')
    trace.push({ id, from, result })
    return result
  }

  const missingLead = { grid: /接通码头总闸/, tape: /分诊录音/, array: /海关屋顶/ }
  for (const missing of required) {
    const flags = required.filter((id) => id !== missing)
    await start(650, flags, { x: 73, z: -8.05 })
    await walk([[73, -10.8]])
    const denied = await hold('climb')
    assert.equal(denied.zone, 0)
    assert(!denied.flags.includes('climb'))
    assert.match(denied.notice, missingLead[missing])
    await page.keyboard.down('w')
    await page.evaluate(() => {
      for (let i = 0; i < 160; i++) game.tick(1 / 60)
      const { pos } = game.s
      if (layout.zone(pos) !== 0 || pos.z <= -13 || pos.z >= -12 || !layout.blocked(73, -13))
        throw Error('Climb footprint bypass ' + JSON.stringify(pos))
    })
    await page.keyboard.up('w')

    // Isolate the keypad lock in an upper-room fixture as a separate guard.
    await start(650, flags, { x: 132, z: -44.5 })
    await walk([[132, -46.8]])
    const locked = await hold('radio')
    assert.notEqual(locked.panel, 'pad')
    assert(!locked.flags.includes('radio'))
    assert.match(locked.notice, missingLead[missing])
  }

  const visuals = () =>
    page.evaluate(() => {
      const beam = w.group.getObjectByName('WhiteReefBeam')
      return {
        beam: beam.visible,
        angle: beam.rotation.y,
        pending: w.group.getObjectByName('WhiteReefPending').visible,
        linked: w.group.getObjectByName('WhiteReefLinked').visible,
      }
    })
  const codes = []
  for (const seed of [650, 651]) {
    const en = seed === 651
    const label = en ? 'en-low' : 'zh-high'
    await start(seed, required, { x: 78, z: -23.9 }, en)
    assert.deepEqual(await visuals(), { beam: true, angle: 2.35 * 0.27, pending: false, linked: false })
    await page.keyboard.press('f')
    if (en) await page.keyboard.press('f')
    await walk([[76.45, -27.01]])
    const notes = await hold('watch', en ? undefined : 'watch')
    assert(notes.flags.includes('watch') && notes.panel === 'read')
    assert.match(
      await page.locator('article').textContent(),
      en ? /hundreds of people stood in the sea/ : /几百个人/,
    )
    await page.click('#readDone')

    await walk([
      [78.1, -25.6],
      [78.1, -11.18],
      [73, -10.82],
    ])
    const climbed = await hold('climb', en ? undefined : 'climb')
    assert.deepEqual(climbed.pos, { x: 132, z: -32.34 })
    assert.equal(climbed.zone, 2)
    assert(climbed.flags.includes('climb'))
    assert.equal((await visuals()).beam, false)
    assert(await page.evaluate(() => layout.indoors(game.s.pos)))
    await walk([
      [132, -40],
      [132, -46.8],
    ])
    assert.equal(await page.evaluate(() => layout.elevation(game.s.pos.x, game.s.pos.z)), 4)
    const ready = await hold('radio', 'ready-' + label)
    assert.equal(ready.panel, 'pad')
    assert(!ready.flags.includes('radio'))
    const before = await visuals()
    assert(before.pending && !before.linked && !before.beam)
    const code = await page.evaluate(() => game.s.codes.radio)
    codes.push(code)
    assert.match(await page.locator('#digits').locator('..').textContent(), new RegExp(code))
    for (const digit of code === '000' ? '999' : '000') await page.keyboard.press(digit)
    await page.keyboard.press('Enter')
    assert.match(await page.locator('#status').textContent(), en ? /Wrong sequence/ : /校验失败/)
    assert(await page.evaluate(() => !game.s.flags.includes('radio')))
    for (const digit of code) await page.keyboard.press(digit)
    await page.keyboard.press('Enter')
    await page.evaluate(() => game.frame(0))
    const linked = await visuals()
    assert.deepEqual(linked, { ...before, pending: false, linked: true })
    assert(await page.evaluate(() => game.s.flags.includes('radio') && game.state === 'running'))
    await shot('linked-' + label)

    await walk([
      [132, -41.2],
      [132, -33.33],
    ])
    const down = await hold('down', en ? undefined : 'down')
    assert.deepEqual(down.pos, { x: 73, z: -10.51 })
    assert.equal(down.zone, 0)
    const outside = await visuals()
    assert(outside.beam && !outside.pending && !outside.linked)
    await page.evaluate(() => game.frame(0.21))
    assert((await visuals()).angle > outside.angle + 0.04)
    trace.push({ seed, code, before, linked, outside })
  }
  assert.notEqual(codes[0], codes[1])
  assert.deepEqual(errors, [])
  await writeFile(out + '/checks.json', JSON.stringify({ trace, errors }, null, 2))
  console.log('PASS · Three gate prerequisites, watch, climb, seeded radio tuning, lights and descent')
} finally {
  await browser.close()
}
