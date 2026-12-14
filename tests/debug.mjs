import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'
import areas from '../src/dev/areas.json' with { type: 'json' }

const out = 'tests/results/f3/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
const errors = []
async function boot(url, offline = false) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline })
  page.setDefaultTimeout(12000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('requestfailed', (r) => errors.push(r.url().slice(0, 100)))
  await page.goto(url)
  await page.waitForSelector('#start:enabled')
  return page
}
const dev = 'http://127.0.0.1:5173/'
const root = '#lf-debug'
const state = () =>
  JSON.stringify({
    run: game.s,
    settings: game.settings,
    time: game.time,
    progress: game.progress,
    current: game.current?.id,
    weather: game.weather,
    rain: game.rainfall,
    scale: e.adaptive,
    frames: game.frames,
    sample: game.sample,
    workers: game.workers.map((w) => [
      w.pos,
      w.yaw,
      w.state,
      w.delay,
      w.attack,
      w.memory,
      w.stun,
      w.animationAt,
    ]),
    saved: ['prefs', 'auto', 'checkpoint'].map((k) => localStorage.getItem('last-ferry.v2.' + k)),
  })
const camera = () => [...e.camera.position.toArray(), e.camera.rotation.y, e.camera.rotation.x]
async function exercise() {
  const p = await boot(dev + '?test')
  const key = (k) => p.keyboard.press(k)
  const click = (selector) => p.click(root + ' ' + selector)
  const mode = async (name) => {
    await p.waitForSelector(root + (name ? '[data-mode="' + name + '"]' : ''), {
      state: name ? 'visible' : 'detached',
    })
    assert.equal(await p.locator(root).count(), name ? 1 : 0)
  }
  const waitFrames = () =>
    p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  await p.waitForFunction(() => window.game)
  await key('F3')
  await mode()
  await p.evaluate(() => {
    game.settings.adaptive = false
    game.settings.reduce = true
    game.apply()
    game.start(0, 650)
    // Exercise both clipboard outcomes without changing the desktop clipboard.
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.copied = text
        },
      },
    })
  })
  await p.keyboard.down('F3')
  await p.keyboard.down('F3')
  await p.keyboard.up('F3')
  await mode('live')
  await p.keyboard.down('w')
  await p.waitForFunction(() => game.s.pos.z < 69.7 && game.s.elapsed > 0.3)
  await p.keyboard.up('w')
  await click('[data-fold]')
  assert(await p.locator(root + ' .body').isHidden())
  await key('Alt+h')
  assert(await p.locator(root + ' .body').isVisible())
  await key('Backquote')
  await mode()
  await p.evaluate(() => {
    game.start(0, 650)
    game.s.pos = { x: 3, z: -49 }
    game.s.pitch = 0.158
    game.s.yaw = 0.16
    game.noticeTime = 0
  })
  await key('Backquote')
  await mode('live')
  await p.waitForTimeout(5250)
  await p.mouse.move(800, 850)
  await p.screenshot({ path: out + 'docks.png' })
  await key('Alt+c')
  const report = await p.evaluate(() => window.copied)
  assert.match(report, /货运码头.*650/)
  assert.match(report, /绘制调用.*\/ 3/)
  await writeFile(out + 'diagnostic.txt', report + '\n')
  await key('i')
  await mode()
  assert(await p.evaluate(() => game.state === 'paused' && game.ui.panel === 'bag'))
  await key('Shift+F3')
  await mode()
  assert(await p.evaluate(() => game.state === 'paused'))
  await key('i')
  await p.evaluate(() => {
    game.start(0, 650)
    game.s.pos = { x: -11, z: 56.9 }
    game.s.yaw = 0
    game.settings.adaptive = true
    e.adaptive = 0.9
    e.resize()
  })
  await key('F3')
  await p.keyboard.down('e')
  await p.waitForFunction(() => game.progress > 0)
  await key('Shift+Backquote')
  await mode('frozen')
  await p.keyboard.up('e')
  const before = await p.evaluate(state)
  const origin = await p.evaluate(camera)
  const haze = await p.evaluate(() => e.uniforms.haze.value)
  assert(JSON.parse(before).progress > 0)
  assert(await p.evaluate(() => !game.locked && !document.pointerLockElement))
  await p.waitForTimeout(5100)
  assert.equal(await p.evaluate(state), before)
  for (const [i, expected] of Object.values(areas).entries()) {
    await click('[data-place="' + i + '"]')
    assert.deepEqual(await p.evaluate(camera), expected)
  }
  const set = async (id, value) => {
    const field = p.locator('#lf-' + id)
    await field.fill(String(value))
    await waitFrames()
  }
  const weather = () =>
    p.evaluate(() => {
      const rain = e.scene.children.find(
        (m) => m.isLineSegments && m.geometry.attributes.position.count === 13600,
      )
      return [rain.visible, rain.geometry.drawRange.count, e.uniforms.haze.value, e.uniforms.shelter.value]
    })
  await set('rain', 0.25)
  await set('haze', 2.5)
  assert.deepEqual(await weather(), [true, 3400, 2.5, 0])
  await click('[data-reset=rain]')
  await waitFrames()
  assert.deepEqual(await weather(), [true, 2 * Math.floor(6800 * JSON.parse(before).rain), 2.5, 0])
  await set('rain', 0.8)
  await click('[data-place="6"]')
  await p.waitForFunction(() => document.querySelector('[data-shelter]').textContent.includes('遮雨'))
  assert.deepEqual(await weather(), [false, 10880, 2.5, 1])
  await click('[data-reset-all]')
  await waitFrames()
  assert.deepEqual(await weather(), [false, 2 * Math.floor(6800 * JSON.parse(before).rain), haze, 1])
  await set('haze', 0.65)
  await p.locator('#lf-haze').focus()
  const fixed = await p.evaluate(camera)
  await p.keyboard.down('w')
  await key('f')
  await key('Space')
  await key('i')
  await p.locator('#lf-haze').hover()
  await p.mouse.wheel(0, -100)
  await p.waitForTimeout(300)
  await p.keyboard.up('w')
  assert.deepEqual(await p.evaluate(camera), fixed)
  assert.equal(await p.locator('[data-speed]').innerText(), '4 m/s')
  await p.mouse.click(400, 300)
  await p.mouse.move(800, 850)
  await p.screenshot({ path: out + 'store.png' })
  await click('[data-pose]')
  assert.match(await p.evaluate(() => window.copied), /yaw, pitch, roll.*46\./)
  await p.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error('denied')
    }
  })
  await click('[data-copy]')
  await p.waitForSelector(root + ' textarea:visible')
  const text = await p.locator(root + ' textarea').inputValue()
  assert.match(text, /预览.*雾气 0.65/)
  await writeFile(out + 'store.txt', text + '\n')
  await click('[data-hud]')
  assert(await p.locator('#hud').isVisible())
  await click('[data-hud]')
  await click('[data-bounds]')
  await waitFrames()
  assert(
    await p.evaluate(() =>
      e.scene.children.some(
        (m) => m.isLineSegments && m.renderOrder === 100 && m.geometry.drawRange.count > 8,
      ),
    ),
  )
  assert(await p.locator(root + ' textarea').isHidden())
  await p.waitForTimeout(1450)
  await p.screenshot({ path: out + 'footprints.png' })
  await p.mouse.move(420, 340)
  await p.mouse.down()
  await p.mouse.move(480, 350, { steps: 3 })
  await p.mouse.up()
  await p.mouse.wheel(0, -110)
  await p.keyboard.down('e')
  await p.waitForFunction(() => e.camera.position.y > 2)
  await p.keyboard.up('e')
  await p.waitForFunction(() => document.querySelector('[data-speed]').textContent === '8 m/s')
  assert.notEqual((await p.evaluate(camera))[3], fixed[3])
  await click('[data-player]')
  assert.deepEqual(await p.evaluate(camera), origin)
  assert.equal(await p.evaluate(state), before)
  await click('[data-place="1"]')
  await key('Shift+F3')
  await mode('live')
  assert(
    await p.evaluate(
      () =>
        !game.keys.size &&
        !game.held &&
        game.state === 'running' &&
        !document.getElementById('hud').hidden &&
        e.adaptive === 0.9 &&
        !e.scene.children.some((m) => m.renderOrder === 100),
    ),
  )
  assert.deepEqual(await p.evaluate(camera), origin)
  await p.waitForFunction((elapsed) => game.s.elapsed > elapsed, JSON.parse(before).run.elapsed)
  assert(
    await p.evaluate(
      ({ saved, run, haze }) =>
        game.s.elapsed - run.elapsed < 1 &&
        game.progress === 0 &&
        game.s.stats.pulses === 0 &&
        Math.abs(e.uniforms.haze.value - haze) < 0.1 &&
        ['prefs', 'auto', 'checkpoint'].every(
          (k, i) => localStorage.getItem('last-ferry.v2.' + k) === saved[i],
        ),
      { ...JSON.parse(before), haze },
    ),
  )
  await key('F3')
  await mode()
  console.log(
    'PASS live movement & interaction, hold freeze >5 s, poses, controls, preview, clipboard & saves',
  )

  const cdp = await p.context().newCDPSession(p)
  async function listeners() {
    const counts = []
    for (const expression of ['window', 'document', 'e.renderer.domElement']) {
      const { result } = await cdp.send('Runtime.evaluate', { expression })
      const { listeners } = await cdp.send('DOMDebugger.getEventListeners', {
        objectId: result.objectId,
        depth: 0,
      })
      counts.push(listeners.map((l) => l.type).sort())
    }
    return counts
  }
  const original = await listeners()
  for (let i = 0; i < 10; i++) {
    await key(i % 2 ? 'Shift+Backquote' : 'Shift+F3')
    await mode('frozen')
    await click('[data-bounds]')
    await waitFrames()
    await key('Escape')
    await mode()
  }
  assert.deepEqual(await listeners(), original)
  assert(
    await p.evaluate(
      () =>
        game.state === 'running' &&
        e.renderer.info.autoReset &&
        !e.scene.children.some((m) => m.renderOrder === 100),
    ),
  )
  for (const action of ['blur', 'restart', 'caught', 'menu']) {
    await p.evaluate(() => game.start(0, 650))
    await key('Shift+F3')
    await click('[data-place="4"]')
    await p.evaluate((action) => {
      if (action === 'blur') window.dispatchEvent(new Event('blur'))
      if (action === 'restart') game.start(0, 650)
      if (action === 'caught') game.finish('caught')
      if (action === 'menu') game.menu()
    }, action)
    await mode()
    const expected = { blur: 'paused', restart: 'running', caught: 'caught', menu: 'menu' }
    assert.equal(await p.evaluate(() => game.state), expected[action])
    if (action === 'restart') assert.equal((await p.evaluate(camera))[2], 70)
  }
  await p.click('#lang')
  await p.click('#start')
  await p.click('#begin')
  console.log('Pointer lock in this Chrome session:', await p.evaluate(() => game.locked))
  await key('Shift+Backquote')
  await mode('frozen')
  assert.match(await p.locator(root).innerText(), /Frozen view/)
  await click('[data-place="6"]')
  await waitFrames()
  await p.waitForFunction(
    () =>
      document.querySelector('[data-shelter]').textContent.includes('sheltered') &&
      Number(document.querySelector('[data-fps]').textContent) > 0,
  )
  await p.screenshot({ path: out + 'english.png' })
  await click('[data-mode]')
  await mode('live')
  await key('p')
  await mode()
  assert(await p.evaluate(() => game.state === 'paused'))
  await key('Backquote')
  await mode()
  assert(await p.evaluate(() => game.state === 'paused'))
  console.log('PASS repeated toggles, listener counts, cleanup, English and pause')
  await p.close()
}

// Compare every instrumented frame to the actual render invocations, including skipped mirrors.
async function passes() {
  const p = await boot(dev + '?test')
  await p.waitForFunction(() => window.game)
  await p.evaluate(() => game.start(0, 650))
  await p.keyboard.press('F3')
  const results = await p.evaluate(async () => {
    const { renderer } = e
    const raw = renderer.render,
      original = e.render
    const seen = new Set()
    const frame = () => new Promise(requestAnimationFrame)
    let calls, triangles, order
    renderer.render = function (scene, camera) {
      const info = this.info.render
      const before = [info.calls, info.triangles]
      raw.call(this, scene, camera)
      calls += info.calls - before[0]
      triangles += info.triangles - before[1]
      order += camera === e.camera ? 'C' : camera === e.shadowCam ? 'S' : 'R'
    }
    e.render = function (t) {
      calls = triangles = 0
      order = ''
      original.call(this, t)
      seen.add(order)
      const info = renderer.info.render
      if (info.calls !== calls || info.triangles !== triangles || !calls || !triangles)
        throw Error('Wrong totals ' + order)
    }
    for (const [preset, torch] of [
      [0, 1],
      [1, 1],
      [2, 0],
      [3, 2],
    ]) {
      e.preset = preset
      e.resize()
      game.s.torch = torch
      for (let i = 0; i < 8; i++) await frame()
    }
    renderer.render = raw
    e.render = original
    return [...seen].sort()
  })
  assert.deepEqual(results, ['C', 'RC', 'SC', 'SRC'])
  console.log('PASS actual passes and totals', results)
  await p.close()
}

async function production() {
  const files = [
    'index.html',
    'Last-Ferry.html',
    ...(await readdir('dist/assets')).map((name) => 'assets/' + name),
  ]
  for (const file of files)
    assert.doesNotMatch(
      await readFile('dist/' + file, 'utf8'),
      /lf-debug|lf-relock|lf-haze|冻结观察|Live monitor|data-shelter|\?test/,
    )
  const server = await preview({ base: '/last-ferry/', preview: { host: '127.0.0.1', port: 0 } })
  try {
    const web = 'http://127.0.0.1:' + server.httpServer.address().port + '/last-ferry/'
    for (const [url, offline] of [
      [web, false],
      [pathToFileURL('dist/Last-Ferry.html').href, true],
    ]) {
      const page = await boot(url + '?test', offline)
      const requests = []
      page.on('request', (r) => requests.push(r.url().slice(0, 120)))
      await page.click('#start')
      await page.click('#begin')
      await page.waitForSelector('#hud:visible')
      for (const k of ['F3', 'Backquote', 'Shift+F3', 'Shift+Backquote']) {
        await page.keyboard.press(k)
        await page.waitForTimeout(150)
        assert.equal(await page.locator(root).count(), 0)
      }
      assert.deepEqual(requests, [])
      assert(
        await page.evaluate(() => !['game', 'e', 'w', 'layout', 'path', 'debug'].some((k) => k in window)),
      )
      const urls = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .map((x) => x.name)
          .filter((u) => /^https?:/.test(u)),
      )
      if (offline) assert.deepEqual(urls, [])
      else {
        assert(urls.every((u) => u.startsWith(web)))
        const models = JSON.parse(await readFile('public/models/manifest.json', 'utf8'))
        assert.deepEqual(
          urls.filter((u) => u.endsWith('.glb')).sort(),
          models.map((name) => web + 'models/' + name + '.glb').sort(),
        )
        assert.equal(urls.filter((u) => u.endsWith('.js') || u.endsWith('.css')).length, 2)
      }
      await page.close()
      console.log('PASS production isolation', offline ? 'offline' : '/last-ferry/')
    }
  } finally {
    await server.close()
  }
}
try {
  const page = await boot(dev)
  await page.click('#start')
  await page.click('#begin')
  await page.waitForSelector('#hud:visible')
  assert(await page.evaluate(() => !['game', 'e', 'w', 'layout', 'path', 'debug'].some((k) => k in window)))
  await page.keyboard.press('F3')
  await page.waitForSelector(root + '[data-mode=live]')
  await page.keyboard.press('Shift+Backquote')
  await page.waitForSelector(root + '[data-mode=frozen]')
  await page.keyboard.press('i')
  await page.waitForSelector('#inspect')
  assert.equal(await page.locator(root).count(), 0)
  await page.close()
  console.log('PASS normal development entry without test globals')
  await exercise()
  await passes()
  await production()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
