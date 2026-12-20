import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const out = 'tests/results/06E4-walk'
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

  const scenarios = [
    { key: 'none', rescued: [], records: [], title: '独自离岸' },
    { key: 'lin', rescued: ['lin'], records: [], title: 'A light remains', en: true },
    { key: 'mei', rescued: ['mei'], records: [], title: '余灯' },
    { key: 'both', rescued: ['lin', 'mei'], records: [], title: 'All hands', en: true },
    { key: 'silent', rescued: ['lin', 'mei'], records: ['receipt', 'chart', 'watch'], title: '静默航线' },
  ]
  const shot = (key) => page.screenshot({ path: out + '/' + key + '.png' })
  async function walk(points) {
    await page.keyboard.down('w')
    await page.evaluate((points) => {
      const { s } = game
      for (const [x, z] of points) {
        let ticks = 0
        while (Math.hypot(s.pos.x - x, s.pos.z - z) > 0.1) {
          if (++ticks > 1400 || game.state !== 'running' || layout.blocked(s.pos.x, s.pos.z))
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
      game.frame(0)
      if (game.nearby()?.id !== id || !layout.clear(s.pos.x, s.pos.z, site.x, site.z, 0.021, id))
        throw Error('Missing prompt ' + id + ' from ' + JSON.stringify(s.pos))
      return { pos: s.pos, metres: s.stats.metres, torch: s.torch }
    }, id)
    await page.keyboard.down('e')
    const progress = await page.evaluate(() => {
      for (let i = 0; i < 220 && game.progress < 0.4; i++) game.tick(1 / 60)
      game.frame(0)
      return game.progress
    })
    assert(progress >= 0.4 && progress < 1, id)
    if (image) await shot(image)
    const result = await page.evaluate((id) => {
      for (let i = 0; i < 220 && !game.held && game.state === 'running'; i++) game.tick(1 / 60)
      game.frame(0)
      const { s } = game
      const to = layout.sites[id].to
      if (to && (layout.distance(s.pos, to) > 0.001 || layout.blocked(s.pos.x, s.pos.z)))
        throw Error('Landing ' + id)
      return { pos: s.pos, zone: layout.zone(s.pos), panel: game.ui.panel, flags: s.flags }
    }, id)
    await page.keyboard.up('e')
    trace.at(-1).interactions.push({ id, from, result })
    return result
  }

  const people = () =>
    page.evaluate(() =>
      ['lin', 'mei'].filter((id) => {
        const actor = w.group.getObjectByName('Survivor-' + id)
        const [waiting, seat] = w.people.get(id)
        const saved = game.s.flags.includes(id)
        if (seat.active !== saved || waiting.active === saved) throw Error('Survivor collision ' + id)
        return actor.visible && layout.zone(actor.position) === 3
      }),
    )

  for (const scenario of scenarios) {
    const { key, rescued, title, en = false } = scenario
    trace.push({ key, interactions: [] })
    await page.evaluate(
      ({ rescued, records, en }) => {
        Object.assign(game.settings, { en, preset: en ? 0 : 2, adaptive: false, reduce: true, calm: true })
        game.apply()
        game.start(0, 650)
        game.s.flags.push(
          'log',
          'office',
          'card',
          'front',
          'orders',
          'west',
          'east',
          'grid',
          'tape',
          'array',
          'radio',
          ...rescued,
          ...records,
        )
        w.sync(game.s.flags)
        game.s.pos = { x: 2, z: -68.45 }
        game.time = 2.35
        game.frame(0)
      },
      { ...scenario, en },
    )
    await page.keyboard.press('f')
    if (en) await page.keyboard.press('f')
    assert.deepEqual(await people(), [])
    await walk([[2, -70.9]])
    assert.equal((await hold('board', key === 'silent' ? 'board' : undefined)).zone, 3)
    assert.deepEqual(await people(), rescued)
    await page.evaluate(() => game.frame(0))
    if (key !== 'silent') await shot('passengers-' + key)

    // Check the standing bays from the actual aisle. The rear view also shows
    // the partial occlusion expected through the first row of seat backs.
    if (key === 'both') {
      await walk([[132, 6.05]])
      for (const id of rescued) {
        await walk([[id === 'lin' ? 129.15 : 134.85, 6.05]])
        const sight = await page.evaluate((id) => {
          const actor = w.group.getObjectByName('Survivor-' + id)
          const { s } = game
          s.yaw = Math.atan2(s.pos.x - actor.position.x, s.pos.z - actor.position.z)
          s.pitch = 0
          game.frame(0)
          const head = actor.getObjectByName('Head').getWorldPosition(actor.position.clone())
          const projected = head.project(e.camera)
          const { x, z } = actor.position
          return (
            actor.visible &&
            layout.clear(s.pos.x, s.pos.z, x, z, 0.021, id) &&
            Math.abs(projected.x) < 0.8 &&
            Math.abs(projected.y) < 0.8 &&
            projected.z > -1 &&
            projected.z < 1
          )
        }, id)
        assert(sight, id)
        await shot('standing-' + id)
      }
      await walk([
        [132, 6.05],
        [132, 12.65],
      ])
    }

    await walk([
      [128.3, 12.3],
      [127.12, 11.83],
    ])
    assert.equal((await hold('ledger', key === 'silent' ? 'ledger' : undefined)).panel, 'read')
    assert.match(await page.locator('article').textContent(), en ? /Page 42/ : /第 42 页/)
    await page.click('#readDone')
    await walk([
      [132, 12.32],
      [132, -5.19],
    ])
    assert(await page.evaluate(() => layout.blocked(132, -7) && !layout.clear(132, -5.19, 132, -9.1)))
    assert((await hold('bridge', key === 'silent' ? 'bridge' : undefined)).flags.includes('bridge'))
    assert(await page.evaluate(() => layout.clear(132, -5.19, 132, -9.1)))
    await walk([[132, -10.71]])
    assert.equal((await hold('leave', key === 'silent' ? 'helm' : undefined)).panel, 'confirm')

    if (key === 'silent') {
      await page.keyboard.press('Escape')
      assert.equal(await page.evaluate(() => game.state), 'running')
      await walk([[132, 12.94]])
      assert.equal((await hold('ashore', 'ashore')).zone, 0)
      assert.deepEqual(await people(), [])
      await walk([[2, -71.02]])
      const reboarded = await hold('board')
      assert.equal(reboarded.zone, 3)
      assert(reboarded.flags.includes('ledger') && reboarded.flags.includes('bridge'))
      assert.deepEqual(await people(), rescued)
      await walk([[132, -10.71]])
      assert.equal((await hold('leave')).panel, 'confirm')
    }

    assert(await page.locator('#depart').isVisible())
    await page.click('#depart')
    const finish = await page.evaluate(() => ({
      state: game.state,
      saved: JSON.parse(localStorage.getItem('last-ferry.v2.auto')),
    }))
    assert.deepEqual(finish, { state: 'won', saved: null })
    assert.equal(await page.locator('#message').textContent(), title)
    trace.at(-1).ending = title
  }
  assert.deepEqual(errors, [])
  await writeFile(out + '/checks.json', JSON.stringify({ seed: 650, trace, errors }, null, 2))
  console.log('PASS · Five passenger cases, four endings, ledger, bridge, cast off and reboarding')
} finally {
  await browser.close()
}
