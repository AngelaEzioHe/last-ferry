import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { crossing } from './walk.mjs'

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  const seeds = await page.evaluate(async () => {
    const { createRun, locked, mark, required } = await import('/src/gameplay/quest.ts')
    const { blocked, sites } = layout
    const checked = 1024
    let badSpawn = 0,
      missing = 0,
      locks = 0,
      mismatch = 0,
      patrolStarts = 0
    for (let i = 0; i < checked; i++) {
      const seed = Math.imul(i, 2654435761) >>> 0
      const s = createRun(seed, i % 3)
      if (JSON.stringify(s) !== JSON.stringify(createRun(seed, i % 3))) mismatch++
      if (s.caches.food !== s.need || s.caches.cargo !== 'chip' || s.caches.pier !== 'chip') missing++
      game.world.sync(s.flags)
      for (const w of game.workers) {
        w.reset(seed)
        patrolStarts++
        if (blocked(w.pos.x, w.pos.z, w.radius)) badSpawn++
      }
      for (const id of [
        'log',
        'office',
        'card',
        i % 2 ? 'front' : 'rear',
        ...(i % 2 ? ['orders', 'fuse', 'west', 'belt', 'east'] : ['belt', 'east', 'fuse', 'west', 'orders']),
        'grid',
        'tape',
        'array',
        'climb',
        'radio',
        'down',
        'board',
        'bridge',
        'leave',
      ]) {
        if (!sites[id] || locked(s, id)) locks++
        mark(s, id)
      }
      if (!required.every((id) => s.flags.includes(id))) missing++
    }
    return { checked, badSpawn, missing, locks, mismatch, patrolStarts }
  })
  console.log(seeds)
  assert.equal(seeds.badSpawn + seeds.missing + seeds.locks + seeds.mismatch, 0)
  const nightmare = await page.evaluate(crossing, { seed: 13, ending: 0, difficulty: 2 })
  console.log(nightmare.title, nightmare.seconds, nightmare.error, nightmare.trace.at(-1))
  assert.equal(nightmare.title, '独自离岸')
  assert.deepEqual(errors, [])
  await writeFile('tests/seeds.json', JSON.stringify({ seeds, nightmare }, null, 2))
} finally {
  await browser.close()
}
