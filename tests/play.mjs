import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { crossing } from './walk.mjs'
await mkdir('tests/results', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
const errors = [],
  report = {}
page.on('pageerror', (e) => {
  errors.push(e.stack)
  console.error(e)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(0, 500))
  }
})
page.setDefaultTimeout(6500)
const ready = () => page.waitForFunction(() => window.game)
const click = async (id) => page.click('#' + id)
const key = (k) => page.keyboard.press(k)
const shot = (id) => page.screenshot({ path: 'tests/results/' + id + '.png' })
try {
  await page.goto('http://127.0.0.1:5173/?test')
  await ready()
  assert.equal(await page.locator('#start').textContent(), '新游戏')
  await click('lang')
  assert.match(await page.locator('#start').textContent(), /New game/)
  await click('controls')
  await shot('controls')
  await click('close')
  await click('start')
  await click('diff2')
  await page.fill('#seed', '3854')
  await click('begin')
  await page.waitForTimeout(350)
  report.audio = await page.evaluate(async () => {
    const { ctx, master } = game.sound
    const analyser = ctx.createAnalyser()
    master.connect(analyser)
    await new Promise((resolve) => setTimeout(resolve, 125))
    const samples = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(samples)
    master.disconnect(analyser)
    return Math.max(...samples.map(Math.abs))
  })
  assert(report.audio > 0 && Number.isFinite(report.audio))
  const locked = await page.evaluate(() => game.locked)
  await page.mouse.move(600, 320)
  if (!locked) await page.mouse.down()
  await page.mouse.move(713, 357, { steps: 5 })
  if (!locked) await page.mouse.up()
  await key('f')
  await key('c')
  await page.keyboard.down('w')
  await page.waitForTimeout(500)
  await page.keyboard.up('w')
  assert(
    await page.evaluate(
      () =>
        game.s.pos.z < 69.88 &&
        game.s.torch === 2 &&
        game.s.crouch &&
        game.s.yaw !== 0 &&
        game.s.cooldown === 0,
    ),
  )
  await key('c')
  await key('Space')
  await key('p')
  const paused = await page.evaluate(() => game.s.elapsed)
  await page.waitForTimeout(440)
  assert.equal(await page.evaluate(() => game.s.elapsed), paused)
  await click('manual')
  await page.reload()
  await ready()
  await click('continue')
  assert(
    await page.evaluate(
      () => game.s.seed === 3854 && game.s.cooldown > 0 && game.s.difficulty === 2 && game.s.pos.z < 69.88,
    ),
  )
  await key('m')
  await click('tracklin')
  assert(await page.evaluate(() => game.s.track === 'lin'))
  await key('i')
  await click('itemkit')
  const canvas = page.locator('#inspect canvas')
  const box = await canvas.boundingBox()
  assert(box.width > 100)
  const initial = await canvas.screenshot()
  await page.mouse.move(box.x + 80, box.y + 60)
  await page.mouse.down()
  await page.mouse.move(box.x + 158, box.y + 85, { steps: 4 })
  await page.mouse.up()
  assert(!(await canvas.screenshot()).equals(initial))
  await click('itemwater')
  await click('itemkit')
  await shot('inventory')
  await click('itemcell')
  await click('useItem')
  assert(await page.evaluate(() => game.s.battery === 100 && !game.s.bag.includes('cell')))
  await key('i')
  await page.evaluate(() => {
    game.s.pos = { x: -11, z: 56.9 }
    game.s.yaw = 0
  })
  await page.keyboard.down('e')
  await page.waitForFunction(() => game.ui.panel === 'read')
  await page.keyboard.up('e')
  await shot('dispatch')
  await click('readDone')
  await key('j')
  await click('tabarchive')
  assert.match(await page.locator('article').textContent(), /Dispatch/)
  await key('Escape')
  await page.evaluate(() => {
    game.s.pos = { x: 13, z: 62.92 }
    game.s.yaw = 0
  })
  await page.keyboard.down('e')
  await page.waitForFunction(() => game.ui.panel === 'pad')
  await page.keyboard.up('e')
  for (const i of '000') await click('key' + i)
  await click('keygo')
  assert.equal(await page.evaluate(() => layout.sites.office.door.active), true)
  const code = await page.evaluate(() => game.s.codes.office)
  for (const i of code) await click('key' + i)
  await click('keygo')
  assert.equal(await page.evaluate(() => layout.sites.office.door.active), false)
  await page.reload()
  await ready()
  await click('continue')
  assert(await page.evaluate(() => !layout.sites.office.door.active && game.s.flags.includes('log')))
  console.log('PASS controls, sound, inventory, save, map, journal and keypad')
  report.inspections = await page.evaluate(() => {
    game.start(0, 10)
    game.s.bag = ['water', 'ration', 'chip', 'cell', 'kit']
    game.s.flags = ['card', 'belt', 'fuse', 'key', 'parcel', 'upgrade', 'array']
    game.pause('bag')
    const buttons = [...document.querySelectorAll('[id^="item"]')].map((b) => b.id)
    for (const id of buttons) {
      document.getElementById(id).click()
      if (!document.querySelector('#inspect canvas')) throw Error('missing preview ' + id)
    }
    game.resume()
    return buttons.length
  })
  assert.equal(report.inspections, 12)
  const states = await page.evaluate(() => {
    const g = game,
      site = layout.sites
    g.start(1, 22)
    for (const k of ['front', 'card', 'grid', 'board', 'radio', 'leave']) g.interact(site[k])
    const locked =
      g.state === 'running' &&
      !['card', 'front', 'radio', 'board', 'leave', 'grid'].some((k) => g.s.flags.includes(k))
    g.s.bag = Array(8).fill('water')
    g.interact(site.staff)
    const full = g.ui.panel === 'full' && !g.s.flags.includes('staff')
    g.resume()
    g.s.bag = ['chip', 'chip']
    g.consume('chip')
    const upgraded = g.s.flags.includes('mod') && g.s.bag.length === 0
    g.interact(site.hide1)
    const hidden = !!g.s.hide
    g.interact(site.hide1)
    const w = g.workers[0]
    w.pos.set(0, 0, 68)
    w.delay = 0
    w.state = 'patrol'
    g.pulse()
    const stunned = w.stun > 0
    g.s.elapsed = 899.98
    g.tick(0.04)
    return { locked, full, upgraded, hidden, stunned, state: g.state }
  })
  assert.deepEqual(states, {
    locked: true,
    full: true,
    upgraded: true,
    hidden: true,
    stunned: true,
    state: 'late',
  })
  await shot('late')
  await click('start')
  assert(await page.evaluate(() => game.s.elapsed < 5 && game.s.hp === 100))
  await page.evaluate(() => {
    const g = game,
      w = g.workers[0]
    g.s.immune = 0
    w.pos.set(0, 0, 68.81)
    w.yaw = 0
    w.delay = 0
    w.memory = 0
    for (let i = 0; i < 1200 && g.state === 'running'; i++) g.tick(1 / 48)
  })
  assert.equal(await page.evaluate(() => game.state), 'caught')
  await shot('caught')
  await click('start')
  await key('p')
  await click('restart')
  assert(await page.evaluate(() => game.s.hp === 100 && game.s.pos.z === 70))
  console.log('PASS progression locks, stealth, full pack, upgrades, pulse, failure and recovery')
  report.navigation = await page.evaluate(() => {
    const { sites, blocked, zone, distance, clear } = layout
    const fail = []
    game.world.sync(Object.keys(sites))
    for (const site of Object.values(sites)) {
      const from = [layout.spawn, { x: 132, z: 60 }, { x: 132, z: -32 }, { x: 132, z: 13 }][zone(site)]
      const route = path(from, site, 0.387, site.radius - 0.17)
      const d = route.at(-1) ?? from
      if (distance(d, site) > site.radius || !clear(d.x, d.z, site.x, site.z, 0.021, site.id))
        fail.push(site.id)
      if (site.to && blocked(site.to.x, site.to.z)) fail.push('portal ' + site.id)
    }
    game.world.sync(game.s.flags)
    return { sites: Object.keys(sites).length, fail }
  })
  assert.deepEqual(report.navigation.fail, [])
  report.crossings = []
  const titles = ['Adrift', 'A light remains', 'All hands', 'Silent passage']
  for (const [ending, seed] of [13, 144, 213, 650].entries()) {
    const result = await page.evaluate(crossing, {
      ending,
      seed,
      difficulty: ending === 1 ? 1 : 0,
      walking: ending === 3,
    })
    console.log(JSON.stringify(result))
    assert.equal(result.title, titles[ending])
    report.crossings.push(result)
    await page.waitForTimeout(390)
    await shot('ending' + ending)
  }
  report.alternate = await page.evaluate(crossing, { seed: 4321, ending: 3, alternate: true })
  console.log('Reverse route', JSON.stringify(report.alternate))
  assert.equal(report.alternate.title, titles[3])
  assert.match(await page.locator('.stats').textContent(), /10\/10/)
  await click('continue')
  await click('lang')
  await click('start')
  await click('begin')
  await key('p')
  await click('tune')
  await page.check('#reduce')
  await page.check('#calm')
  await page.uncheck('#adaptive')
  await page.selectOption('#preset', '3')
  await shot('graphics')
  await click('close')
  await click('resume')
  report.graphics = await page.evaluate(async () => {
    const values = [],
      gl = e.renderer.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info')
    const frame = () => new Promise(requestAnimationFrame)
    for (let preset = 0; preset < 4; preset++) {
      game.start(1, 468)
      game.s.pos = { x: 4, z: -45 }
      game.s.immune = 90
      game.settings.preset = preset
      game.apply()
      for (let i = 0; i < 10; i++) await frame()
      const samples = []
      let previous = performance.now()
      for (let i = 0; i < 90; i++) {
        game.s.yaw = Math.sin(i * 0.069) * 0.48
        await frame()
        const n = performance.now()
        samples.push(n - previous)
        previous = n
      }
      const fps = 90000 / samples.reduce((a, b) => a + b)
      const p95 = samples.sort((a, b) => a - b)[85]
      values.push({
        preset,
        buffer: e.uniforms.resolution.value.toArray(),
        fps: +fps.toFixed(1),
        p95ms: +p95.toFixed(2),
        calls: e.renderer.info.render.calls,
      })
    }
    return { device: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown', values }
  })
  console.log(report.graphics)
  assert.deepEqual(errors, [])
  report.lock = locked
  await writeFile('tests/report.json', JSON.stringify(report, null, 2))
  console.log('PASS')
} finally {
  await browser.close()
}
