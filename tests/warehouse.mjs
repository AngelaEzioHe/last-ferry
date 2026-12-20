// Story 650. Seed each approach outside reach, then drive W, Shift, F and E in Chrome.
// Camera turns and time are scripted. Only the pursuit fixture repositions a worker.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'tests/results/06D1-walk/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  const errors = [],
    trace = []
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
  async function start(x, z, en = false) {
    await page.evaluate(
      ({ x, z, en }) => {
        Object.assign(game.settings, { en, preset: en ? 0 : 2, adaptive: false, reduce: true })
        game.apply()
        game.start(0, 650)
        game.s.flags.push('log', 'office', 'card', 'front')
        w.sync(game.s.flags)
        if (layout.blocked(x, z)) throw Error('blocked spawn')
        game.s.pos = { x, z }
        game.frame(0)
      },
      { x, z, en },
    )
  }
  async function snapshot(name) {
    const data = await page.evaluate(() => {
      const s = game.s,
        worker = game.workers[4]
      return {
        pos: s.pos,
        metres: s.stats.metres,
        hp: s.hp,
        flags: s.flags,
        hidden: s.hide,
        progress: game.progress,
        torch: s.torch,
        fuse: w.group.getObjectByName('WarehouseFuse').visible,
        worker: [worker.state, worker.pos.x, worker.pos.z],
      }
    })
    trace.push({ name, ...data })
    await page.screenshot({ path: out + name + '.png' })
    return data
  }
  async function walk(nodes, sprint = false) {
    if (sprint) await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.evaluate((nodes) => {
      const s = game.s
      for (const node of nodes) {
        let ticks = 0
        while (layout.distance(s.pos, node) > 0.13) {
          if (++ticks > 600 || layout.blocked(s.pos.x, s.pos.z) || game.state !== 'running')
            throw Error('stuck ' + JSON.stringify([node, s.pos, game.state]))
          s.yaw = Math.atan2(s.pos.x - node.x, s.pos.z - node.z)
          game.tick(1 / 60)
        }
      }
    }, nodes)
    await page.keyboard.up('w')
    if (sprint) await page.keyboard.up('Shift')
    await page.evaluate(() => game.frame(0.2))
  }
  async function hold(id, name) {
    await page.evaluate((id) => {
      const s = game.s,
        site = layout.sites[id]
      s.yaw = Math.atan2(s.pos.x - site.x, s.pos.z - site.z)
      s.pitch = id === 'orders' ? -0.32 : -0.13
      game.frame(0)
      if (game.nearby()?.id !== id) throw Error('prompt ' + id + JSON.stringify(s.pos))
      if (['orders', 'fuse'].includes(id)) {
        if (
          layout.clear(s.pos.x, s.pos.z, site.x, site.z, 0.021) ||
          !layout.clear(s.pos.x, s.pos.z, site.x, site.z, 0.021, id)
        )
          throw Error('self occlusion ' + id)
      }
    }, id)
    await page.keyboard.down('e')
    await page.evaluate(() => {
      for (let i = 0; i < 35 && game.progress < 0.45; i++) game.frame(1 / 20)
      if (!(game.progress >= 0.45 && game.progress < 1)) throw Error('hold')
    })
    const partial = await snapshot(name)
    assert(!partial.flags.includes(id))
    if (id === 'fuse') assert(partial.fuse)
    await page.evaluate((id) => {
      for (let i = 0; i < 40 && game.progress > 0; i++) game.frame(1 / 20)
      if (id === 'orders' && game.ui.panel !== 'read') throw Error('log not opened')
      if (id !== 'hide3' && !game.s.flags.includes(id)) throw Error('incomplete ' + id)
      if (id === 'supply' && game.s.stats.looted !== 1) throw Error('cache')
      if (id === 'tunnel' && layout.zone(game.s.pos) !== 1) throw Error('tunnel')
      if (game.state === 'paused') game.resume()
      game.frame(0)
    }, id)
    await page.keyboard.up('e')
  }
  for (const id of ['orders', 'fuse']) {
    for (const side of [-1, 1]) {
      const { x, z } = await page.evaluate((id) => layout.sites[id], id)
      await start(x + side * 3.65, z + 1.15, side > 0)
      await page.keyboard.press('f')
      if (side > 0) await page.keyboard.press('f')
      await walk([{ x: x + side * 1.34, z: z + 1.15 }])
      const label = id + (side > 0 ? '-east' : '-west')
      await hold(id, label)
      assert.equal(trace.at(-1).torch, side > 0 ? 0 : 2)
      if (id === 'fuse') {
        const taken = await snapshot(label + '-taken')
        assert(!taken.fuse && taken.flags.includes('fuse'))
        if (side > 0) {
          const route = await page.evaluate(() => path(game.s.pos, layout.sites.west, 0.41, 2.39))
          assert(route.length)
          await walk(route, true)
          await hold('west', 'west')
          assert((await snapshot('repaired')).flags.includes('west'))
        }
      }
    }
  }
  await start(-69, 19.6)
  await walk([{ x: -69, z: 17.7 }])
  await hold('supply', 'supply')
  await start(-46.7, 7)
  await walk([{ x: -44.7, z: 7 }])
  await hold('hide3', 'enter')
  await hold('hide3', 'leave')
  assert.equal(trace.at(-1).hidden, 'hide3')
  assert.equal(await page.evaluate(() => game.s.hide), '')
  await start(-45, 28.6)
  await walk([{ x: -45, z: 26.7 }])
  await hold('tunnel', 'tunnel')
  // The east lane narrows between hide3 and the wall. Keep both the player's
  // line and the grid path for a wide worker through this pinch point.
  const lanes = await page.evaluate(() => {
    const checks = []
    for (const x of [-67.5, -42.25]) {
      const a = { x, z: 15 },
        b = { x, z: -1.5 }
      for (const r of [0.36, 0.49]) {
        const forward = path(a, b, r),
          reverse = path(b, a, r)
        if (!forward.length || !reverse.length) throw Error('side path ' + x)
        const center = x === -42.25 ? -42 : x
        if (!layout.clear(center, a.z, center, b.z, r)) throw Error('side clearance ' + x)
        checks.push({ x, r, straight: layout.clear(x, a.z, x, b.z, r), center, forward, reverse })
      }
    }
    return checks
  })
  await start(-45, 15.4)
  const detour = await page.evaluate(() => {
    const actor = game.workers[4],
      s = game.s
    actor.pos.set(-49, 0, 12.7)
    const { blocked, clear } = layout
    if (blocked(-49, 12.7, actor.radius) || clear(-49, 12.7, s.pos.x, s.pos.z, 0.1))
      throw Error('rack sightline')
    const route = path(actor.pos, s.pos, actor.radius, 1.26, 1450)
    if (!route.length) throw Error('rack detour')
    actor.hear(s.pos, 12)
    const positions = []
    for (let i = 0; i < 600; i++) {
      game.tick(1 / 60)
      const { x, z } = actor.pos
      if (blocked(x, z, actor.radius)) throw Error('rack clipping')
      if (i % 12 === 0) positions.push([x, z, actor.state])
      if (actor.state === 'pursue' && x > -47.9 && z > 14.94) {
        game.s.yaw = Math.atan2(s.pos.x - x, s.pos.z - z)
        game.frame(0)
        return { route, positions }
      }
    }
    throw Error('no pursuit ' + JSON.stringify(positions))
  })
  await snapshot('pursuit')
  await walk(
    [
      { x: -51, z: 15.5 },
      { x: -55.9, z: 19.5 },
      { x: -56, z: 22.5 },
    ],
    true,
  )
  const exit = await snapshot('escape')
  assert(exit.hp > 0 && exit.pos.z > 21 && exit.worker[0] === 'pursue')
  assert.deepEqual(errors, [])
  await writeFile(out + 'checks.json', JSON.stringify({ trace, lanes, detour, errors }, null, 2))
  console.log(
    'Warehouse checks passed',
    trace.map((t) => t.name),
    exit,
  )
} finally {
  await browser.close()
}
