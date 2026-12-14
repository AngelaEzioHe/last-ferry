// Run against the local dev server. Drive the existing frame loop at fixed timesteps.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const out = 'tests/results/first-person'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 800))
  })
  await page.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
    if (!localStorage.getItem('last-ferry.v2.prefs'))
      localStorage.setItem('last-ferry.v2.prefs', JSON.stringify({ adaptive: false, preset: 2 }))
  })
  await page.goto('http://127.0.0.1:5173/?test')
  const ready = () => page.waitForFunction(() => window.game)
  await ready()
  await page.click('#settings')
  assert(await page.getByLabel('显示第一人称手臂').isChecked())
  await page.selectOption('#en', '1')
  await page.getByLabel('Show first-person arms').uncheck()
  await page.screenshot({ path: out + '/settings.png' })
  await page.reload()
  await ready()
  assert(await page.evaluate(() => game.settings.en && !game.settings.arms))
  await page.evaluate(() => {
    const rig = e.scene.getObjectByName('FirstPerson')
    const joint = (name) => rig.getObjectByName(name)
    const grip = joint('Grip')
    let seen = ''
    for (const side of ['L', 'R']) {
      const mesh = joint('Glove' + side).children[0]
      mesh.onBeforeRender = (_, scene, camera) => {
        if (camera !== e.camera || scene !== e.scene) throw Error('Unexpected view of ' + side)
        seen += side
      }
    }
    window.advance = (n, expected) => {
      for (let i = 0; i < n; i++) {
        seen = ''
        game.frame(1 / 60)
        if (seen.includes('R')) {
          // The Grip bone runs lengthwise down the barrel, along its local +Y.
          const ray = grip.position.clone().set(0, 1, 0).transformDirection(grip.matrixWorld)
          ray.applyQuaternion(e.camera.quaternion)
          if (ray.dot(e.uniforms.look.value) < 0.99999) throw Error('Beam diverged from grip')
        }
      }
      if (seen.split('').sort().join('') !== expected) throw Error('Expected ' + expected + ' drew ' + seen)
    }
    window.positionAt = (id, distance, pitch) => {
      const site = layout.sites[id]
      game.s.pos = { x: site.x, z: site.z + distance }
      game.s.yaw = 0
      game.s.pitch = pitch
      game.velocity.set(0, 0)
      advance(18, 'R')
      if (game.current?.id !== id) throw Error('Cannot reach ' + id)
    }
    advance(1, '')
    game.start(0, 650)
    advance(1, '')
    game.settings.arms = true
    game.apply()
    advance(1, 'R')
    game.shot = true
    advance(1, '')
    game.shot = false
    advance(1, 'R')
  })
  const step = (n, expected = 'R') => page.evaluate(([n, expected]) => advance(n, expected), [n, expected])
  const key = (k) => page.keyboard.press(k)
  const aim = (...args) => page.evaluate((args) => positionAt(...args), args)
  const read = () =>
    page.evaluate(() => {
      const joint = (name) => e.scene.getObjectByName('FirstPerson').getObjectByName(name)
      return {
        torch: game.s.torch,
        battery: game.s.battery,
        press: joint('Button').position.z,
        y: joint('ForeR').position.y,
        reach: joint('ForeL').position.z,
        progress: game.progress,
        loot: game.s.stats.looted,
      }
    })
  const start = await read()
  await key('f')
  await step(5)
  const high = await read()
  assert.equal(high.torch, 2)
  assert(high.press < start.press && Math.abs(start.battery - high.battery - (0.308 * 5) / 60) < 1e-8)
  await key('f')
  await step(20)
  assert.equal((await read()).torch, 0)
  assert.equal((await read()).battery, high.battery)
  await key('f')
  await step(20)
  assert.equal((await read()).torch, 1)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await step(28)
  const running = await read()
  assert(running.y < start.y - 0.022, JSON.stringify({ start, running }))
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  await step(40)
  await key('c')
  await step(22)
  const crouched = await read()
  assert(crouched.y > start.y, JSON.stringify({ start, crouched }))
  await key('c')
  await page.evaluate(() => {
    game.settings.calm = true
  })
  await step(65)
  const calm = await read()
  await step(25)
  assert(Math.abs((await read()).y - calm.y) < 0.00001)
  await aim('office', 0.54, -0.1)
  assert((await read()).y < calm.y - 0.025)
  await page.keyboard.down('e')
  await step(16, 'LR')
  await key('m')
  await step(1, '')
  await page.keyboard.up('e')
  await key('m')
  await step(1)
  assert.equal((await read()).progress, 0)
  await page.evaluate(() => {
    game.settings.calm = false
  })
  await aim('log', 0.905, -0.6)
  await page.keyboard.down('e')
  await step(12, 'LR')
  const doc = await read()
  assert(doc.reach < -0.55 && Math.abs(doc.progress - 0.8) < 0.001)
  await page.screenshot({ path: out + '/dispatch.png' })
  await page.keyboard.up('e')
  await step(2, 'LR')
  assert((await read()).reach > doc.reach)
  await step(25)
  assert(await page.evaluate(() => !game.s.flags.includes('log')))
  await aim('bag', 2, -0.2)
  await page.keyboard.down('e')
  await step(28, 'LR')
  assert((await read()).reach > -0.35)
  await page.keyboard.up('e')
  await step(25)
  await aim('bag', 0.71, -0.47)
  await page.keyboard.down('e')
  await step(54, 'LR')
  assert((await read()).reach < -0.45)
  await step(52)
  await page.keyboard.up('e')
  assert.equal((await read()).loot, start.loot + 1)
  await aim('tape', 0.85, -0.14)
  await page.keyboard.down('e')
  await step(82, 'LR')
  await page.screenshot({ path: out + '/machine.png' })
  const machine = await read()
  assert(machine.progress > 0.4 && machine.reach < -0.3)
  await page.evaluate(() => game.load())
  await page.keyboard.up('e')
  await step(1)
  assert.equal((await read()).progress, 0)
  await page.evaluate(() => {
    game.s.battery = 0.001
    advance(2, 'R')
    game.interact(layout.sites.hide1)
    advance(1, '')
    game.interact(layout.sites.hide1)
    advance(1, 'R')
    game.finish('caught')
    advance(1, '')
    game.menu()
    advance(1, '')
  })
  assert.equal((await read()).battery, 0)
  assert.equal((await read()).torch, 0)
  assert.deepEqual(errors, [])
  console.log(
    'PASS · bilingual preferences, view isolation, aim, light modes, gait, reach, cancel, loot and reset',
  )
} finally {
  await browser.close()
}
