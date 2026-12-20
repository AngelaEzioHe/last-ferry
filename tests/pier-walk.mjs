import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'tests/results/06D2-walk/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const trace = [],
    errors = []
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  async function place(x, z, en = false) {
    await page.evaluate(
      ({ x, z, en }) => {
        Object.assign(game.settings, { en, preset: en ? 0 : 2, adaptive: false, reduce: true })
        game.apply()
        if (layout.blocked(x, z)) throw Error('spawn')
        Object.assign(game.s, { pos: { x, z }, yaw: 0, pitch: 0 })
        game.velocity.set(0, 0)
        w.sync(game.s.flags)
        game.frame(0)
      },
      { x, z, en },
    )
  }
  async function snapshot(name) {
    const state = await page.evaluate(() => {
      const s = game.s
      return {
        pos: s.pos,
        zone: layout.zone(s.pos),
        metres: s.stats.metres,
        hp: s.hp,
        torch: s.torch,
        flags: s.flags,
        blackout: s.blackout,
        notice: game.notice,
        progress: game.progress,
        panel: game.ui.panel,
      }
    })
    trace.push({ name, ...state })
    await page.screenshot({ path: out + name + '.png' })
    return state
  }
  async function walk(x, z) {
    await page.keyboard.down('w')
    await page.keyboard.down('Shift')
    await page.evaluate(
      ({ x, z }) => {
        const { distance, clear, blocked } = layout
        const s = game.s,
          goal = { x, z }
        const nodes = path(s.pos, goal, 0.41, 0.8)
        if (!nodes.length || !clear(nodes.at(-1).x, nodes.at(-1).z, x, z, 0.36))
          throw Error('route ' + JSON.stringify(goal))
        for (const p of [...nodes, goal]) {
          let ticks = 0
          while (distance(p, s.pos) > 0.15) {
            if (++ticks > 900 || game.state !== 'running' || blocked(s.pos.x, s.pos.z))
              throw Error('stuck ' + JSON.stringify([p, s.pos]))
            s.yaw = Math.atan2(s.pos.x - p.x, s.pos.z - p.z)
            if (
              !s.cooldown &&
              s.battery > 10 &&
              game.workers.some((a) => distance(a.pos, s.pos) < 3.5 && !a.stun)
            )
              game.pulse()
            game.tick(1 / 60)
          }
        }
      },
      { x, z },
    )
    await page.keyboard.up('Shift')
    await page.keyboard.up('w')
    await page.evaluate(() => game.frame(0.21))
  }
  async function hold(id, shot) {
    await page.evaluate((id) => {
      const site = layout.sites[id],
        s = game.s
      s.yaw = Math.atan2(s.pos.x - site.x, s.pos.z - site.z)
      s.pitch = id === 'manifest' ? -0.23 : 0
      game.frame(0)
      if (game.nearby()?.id !== id || !layout.clear(s.pos.x, s.pos.z, site.x, site.z, 0.021, id))
        throw Error('prompt ' + id + JSON.stringify(s.pos))
    }, id)
    await page.keyboard.down('e')
    await page.evaluate(() => {
      for (let i = 0; i < 12 && game.progress < 0.4; i++) game.frame(0.05)
      if (!(game.progress >= 0.4 && game.progress < 1)) throw Error('hold')
    })
    if (shot) await snapshot(shot)
    await page.evaluate(() => {
      for (let i = 0; i < 20 && game.progress > 0; i++) game.frame(0.05)
      if (game.progress !== 0) throw Error('incomplete')
    })
    await page.keyboard.up('e')
  }
  async function pad(id) {
    const digits = await page.evaluate((id) => {
      if (game.ui.panel !== 'pad' || game.ui.id !== id) throw Error(id)
      return game.s.codes[id]
    }, id)
    for (const ch of digits) await page.keyboard.press(ch)
    await page.keyboard.press('Enter')
    assert(await page.evaluate((id) => game.state === 'running' && game.s.flags.includes(id), id))
  }
  async function verify(phase, open) {
    const data = await page.evaluate(() => {
      game.frame(0)
      const names = [
        'GridOff',
        'GridLive',
        'GridTrip',
        'ShoreLights',
        'PierStop',
        'PierHold',
        'PierOpen',
        'Pier-wait',
        'Pier-trip',
        'Pier-backup',
      ]
      const mesh = (name) => w.group.getObjectByName(name)
      const height = mesh('PierHoist').position.y
      const cable = mesh('PierCable')
      if (Math.abs(cable.position.y - cable.scale.y - height - 2.7) > 1e-5) throw Error('cable')
      return { shown: names.filter((name) => mesh(name).visible), height, blackout: game.s.blackout }
    })
    assert.equal(await page.evaluate(() => w.boat.getObjectByName('PierHatch').visible), !open)
    assert(
      await page.evaluate(() => {
        const g = w.group.getObjectByName('PierLines').geometry
        g.computeBoundingBox()
        return g.boundingBox.max.z < layout.bounds[0][2]
      }),
    )
    const expected = ['Grid' + phase]
    if (phase === 'Live') expected.push('ShoreLights')
    if (!open) expected.push('PierStop', 'PierHold')
    if (phase === 'Live') expected.push(open ? 'PierOpen' : 'Pier-wait')
    if (phase === 'Trip') expected.push(open ? 'Pier-backup' : 'Pier-trip')
    assert.deepEqual(data.shown, expected)
    assert(phase === 'Live' ? data.height >= 2.62 && data.height <= 5.16 : data.height === 0.04)
    trace.push({ phase, open, ...data })
  }
  // Keep the inspection stationary through 18 seconds of real event ticks.
  async function outage(open) {
    await page.evaluate(() => {
      game.s.immune = 20
      game.s.elapsed = game.s.gust + 112
      game.tick(1 / 60)
      if (game.s.blackout !== 18) throw Error('event')
    })
    await verify('Trip', open)
    await snapshot(open ? 'backup' : 'outage')
    await page.evaluate(() => {
      for (let i = 0; i < 1079; i++) game.tick(1 / 60)
    })
    await verify('Trip', open)
    await page.evaluate(() => game.frame(0.05))
    await verify('Live', open)
    await snapshot(open ? 'return' : 'restored')
  }

  await page.evaluate(() => game.start(0, 650))
  await place(2, -70.6)
  await verify('Off', false)
  await hold('board')
  assert(await page.evaluate(() => layout.zone(game.s.pos) === 0 && !game.s.flags.includes('board')))
  // A continuous approach from the warehouse exit. Grant only earlier quest steps.
  await page.evaluate(() => {
    game.start(0, 650)
    game.s.flags.push('log', 'office', 'card', 'front', 'orders', 'west', 'east')
  })
  await place(-56, -7)
  await walk(-41, -27)
  await walk(-40, -48)
  await walk(-39, -55.05)
  await page.keyboard.press('f')
  await hold('manifest', 'order-hold')
  assert.equal((await snapshot('order-read')).panel, 'read')
  assert((await page.locator('body').innerText()).includes('静默执行'))
  await page.keyboard.press('Escape')
  await walk(-12, -49.97)
  await verify('Off', false)
  await hold('grid', 'grid-hold')
  await pad('grid')
  await verify('Live', false)
  await page.keyboard.press('f')
  await walk(2, -66.8)
  await snapshot('waiting')
  await walk(2, -70.6)
  await hold('board', 'blocked-hold')
  const denied = await snapshot('denied')
  assert(denied.zone === 0 && !denied.flags.includes('board') && denied.notice.includes('尚需'))
  await page.keyboard.down('w')
  await page.evaluate(() => {
    for (let i = 0; i < 150; i++) game.tick(1 / 60)
    const p = game.s.pos
    if (p.z > -74.55 || layout.blocked(p.x, p.z) || !layout.blocked(p.x, p.z - 0.1) || layout.zone(p) !== 0)
      throw Error('stop beam')
  })
  await page.keyboard.up('w')
  await walk(2, -67)
  await page.evaluate(() => {
    game.s.yaw = 0
  })
  await outage(false)

  // Isolate each missing prerequisite, then use a fresh run for the radio and boarding.
  for (const missing of ['west', 'east', 'orders']) {
    await page.evaluate((missing) => {
      game.start(0, 650)
      game.s.flags.push(...['west', 'east', 'orders'].filter((id) => id !== missing))
    }, missing)
    await place(-12, -50)
    await hold('grid')
    assert(
      await page.evaluate(
        () => game.state === 'running' && !game.s.flags.includes('grid') && game.notice.includes('尚需'),
      ),
    )
  }
  await page.evaluate(() => {
    game.start(0, 650)
    game.s.flags.push('log', 'office', 'card', 'front', 'orders', 'east', 'west', 'grid', 'tape', 'array')
  })
  await place(132, -47, true)
  await hold('radio')
  await pad('radio')
  await place(2, -66.8, true)
  await verify('Live', true)
  await outage(true)
  await walk(2, -70.61)
  await hold('board', 'board')
  assert.equal((await snapshot('aboard')).zone, 3)
  await hold('ashore', 'ashore')
  const back = await snapshot('back')
  assert(back.zone === 0 && back.flags.includes('ashore'))
  await verify('Live', true)
  // Re-enter with shore power still out. The radio grant must survive.
  await page.evaluate(() => {
    game.s.blackout = 8
  })
  await verify('Trip', true)
  await hold('board')
  assert(await page.evaluate(() => game.s.blackout > 0 && layout.zone(game.s.pos) === 3))
  await hold('ashore')
  await verify('Trip', true)
  assert.deepEqual(errors, [])
  await writeFile(out + 'checks.json', JSON.stringify({ trace, errors }, null, 2))
  console.log('Pier checks passed', denied.metres, back.pos)
} finally {
  await browser.close()
}
