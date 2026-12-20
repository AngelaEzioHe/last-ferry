import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'tests/results/06E1-walk'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  const errors = []
  const runs = []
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

  async function walk(points) {
    await page.keyboard.down('w')
    await page.evaluate((points) => {
      const { s } = game
      for (const [x, z] of points) {
        let ticks = 0
        while (Math.hypot(s.pos.x - x, s.pos.z - z) > 0.1) {
          if (++ticks > 900 || game.state !== 'running' || layout.blocked(s.pos.x, s.pos.z))
            throw Error('Could not walk to ' + JSON.stringify({ x, z, from: s.pos, state: game.state }))
          s.yaw = Math.atan2(s.pos.x - x, s.pos.z - z)
          game.tick(1 / 60)
        }
      }
    }, points)
    await page.keyboard.up('w')
    await page.evaluate(() => game.frame(0.19))
  }

  async function hold(id, shot) {
    const approach = await page.evaluate((id) => {
      const { s } = game
      const site = layout.sites[id]
      s.yaw = Math.atan2(s.pos.x - site.x, s.pos.z - site.z)
      s.pitch = Math.atan2(site.y - 1.65, layout.distance(s.pos, site))
      game.frame(0)
      const hasSight = layout.clear(s.pos.x, s.pos.z, site.x, site.z, 0.021, id)
      if (game.nearby()?.id !== id || !hasSight)
        throw Error('Prompt ' + id + ' from ' + JSON.stringify(s.pos))
      return { pos: s.pos, distance: layout.distance(s.pos, site), metres: s.stats.metres, torch: s.torch }
    }, id)
    await page.keyboard.down('e')
    const partial = await page.evaluate((id) => {
      for (let i = 0; i < 240 && game.progress < 0.42; i++) game.tick(1 / 60)
      game.frame(0)
      if (game.held || game.s.flags.includes(id)) throw Error('Early completion: ' + id)
      return game.progress
    }, id)
    assert(partial >= 0.42 && partial < 1, `${id} hold progress: ${partial}`)
    if (shot) await page.screenshot({ path: out + '/' + shot + '.png' })
    const result = await page.evaluate(() => {
      for (let i = 0; i < 180 && !game.held && game.state === 'running'; i++) game.tick(1 / 60)
      game.frame(0)
      const { s } = game
      return {
        flags: s.flags,
        panel: game.ui.panel,
        bag: s.bag,
        looted: s.stats.looted,
        zone: layout.zone(s.pos),
      }
    })
    await page.keyboard.up('e')
    assert(result.flags.includes(id === 'mei' ? 'metmei' : id), id)
    runs.at(-1).trace.push({ id, ...approach, result })
    return result
  }

  // Query the real generator for the two cases. The normal starting water
  // remains in the pack, and the assertions measure the crate and handoff deltas.
  const seeds = await page.evaluate(() => {
    const byNeed = {}
    for (let seed = 650; seed < 800 && Object.keys(byNeed).length < 2; seed++) {
      game.start(0, seed)
      byNeed[game.s.need] ??= seed
    }
    return byNeed
  })
  assert(seeds.water && seeds.ration)

  for (const [need, seed] of Object.entries(seeds)) {
    const en = need === 'ration'
    await page.evaluate(
      ({ seed, en }) => {
        Object.assign(game.settings, { en, preset: en ? 0 : 2, adaptive: false, reduce: true, calm: true })
        game.apply()
        game.start(0, seed)
        game.s.pos = { x: -9.3, z: 22.5 }
        game.time = 2.35
        game.frame(0)
      },
      { seed, en },
    )
    runs.push({ seed, need, en, trace: [] })
    await page.keyboard.press('f')
    if (en) await page.keyboard.press('f')
    const outside = await page.evaluate(() => ({
      torch: game.s.torch,
      inside: layout.indoors(game.s.pos),
      direct: layout.clear(-7.6, 20, -5.3, 12, 0.36),
      westSide: layout.clear(-10.8, 21, -10.8, 12, 0.36),
    }))
    assert.deepEqual(outside, { torch: en ? 0 : 2, inside: false, direct: false, westSide: true })
    await walk([
      [-10.8, 21],
      [-10.8, 12],
      [-9, 10.5],
      [-9, 3.35],
      [-8.2, 3.17],
    ])
    assert(await page.evaluate(() => layout.indoors(game.s.pos)))
    assert.equal((await hold('tape', 'tape-' + need)).panel, 'read')
    assert.match(await page.locator('article').textContent(), en ? /Triage recording/ : /分诊台/)
    await page.click('#readDone')

    await walk([
      [-9, 3.55],
      [-9, 11.6],
      [8, 11.6],
      [8, 12.17],
    ])
    const count = (bag) => bag.filter((item) => item === need).length
    const before = await page.evaluate(() => game.s.bag)
    const supply = await hold('food')
    assert.equal(supply.looted, 1)
    assert.equal(count(supply.bag), count(before) + 1)

    await walk([
      [5, 11.25],
      [5, 3.79],
    ])
    assert.equal((await hold('mei', 'mei-' + need)).panel, 'talk')
    const item = en ? /Rations/ : /饮用水/
    assert.match(await page.locator('.story').textContent(), item)
    await page.click('#give')
    const aided = await page.evaluate(() => ({ bag: game.s.bag, flags: game.s.flags }))
    assert(aided.flags.includes('mei'))
    assert.equal(count(aided.bag), count(before))
    await page.click('#walk')

    await walk([
      [5, -3],
      [19, -3],
      [19, 3.54],
    ])
    const aidKit = await hold('bandage')
    assert.equal(aidKit.looted, 2)
    assert.equal(aidKit.bag.filter((item) => item === 'kit').length, 2)

    await walk([
      [19, -9.03],
      [10, -9.03],
      [10, -10.1],
    ])
    assert.equal((await hold('chart', en ? undefined : 'chart')).panel, 'read')
    assert.match(
      await page.locator('article').textContent(),
      en ? /Mum, I copied the list/ : /我把撤离名单抄了两份/,
    )
    await page.click('#readDone')
    await walk([
      [9.9, -9.03],
      [-9.8, -9.03],
      [-9.8, -12.1],
    ])
    assert.equal((await hold('tunnel2', en ? undefined : 'tunnel')).zone, 1)
  }
  assert.deepEqual(errors, [])
  await writeFile(out + '/checks.json', JSON.stringify({ runs, errors }, null, 2))
  console.log(
    'PASS · Both supply requests, tape, chart, caches and tunnel2 via real holds and movement',
    seeds,
  )
} finally {
  await browser.close()
}
