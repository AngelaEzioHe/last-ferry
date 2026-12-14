import { chromium } from 'playwright'
import { mkdir, writeFile, readFile, stat, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const stage = process.argv[2] ?? 'after'
assert(/^[\w-]+$/.test(stage))
const root = 'tests/results/05b/'
const out = root + stage + '/'
await mkdir(out, { recursive: true })
const files = await readdir('dist', { recursive: true })
let web = 0,
  glb = 0,
  count = 0
for (const name of files) {
  const f = await stat('dist/' + name)
  if (!f.isFile() || name === 'Last-Ferry.html') continue
  web += f.size
  if (name.endsWith('.glb')) {
    glb += f.size
    count++
  }
}
const sizes = { web, offline: (await stat('dist/Last-Ferry.html')).size, glb, count }
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text())
    }
  })
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  const layoutData = await page.evaluate(() => {
    game.start(0, 650)
    Object.assign(game.settings, { adaptive: false, reduce: true, calm: true })
    game.shot = true
    document.querySelector('#hud').hidden = true
    const { sites, obstacles, clear, blocked } = layout
    const select = ['ice46', 'drugs46', 'belt', 'ice70', 'drugs70', 'parcel', 'receipt']
    const routes = select.map((id) => {
      const site = sites[id]
      const from = id.endsWith('46') || id === 'belt' ? { x: 46, z: 58 } : { x: 70, z: 47 }
      const line = path(from, site, 0.41, site.radius - 0.24)
      const p = line.at(-1)
      if (!p || !clear(p.x, p.z, site.x, site.z, 0.021, id)) throw Error('route ' + id)
      return { site, line }
    })
    for (const x of [41, 44, 46, 48, 51]) {
      const a = { x: 46, z: 58 },
        b = { x, z: 45 }
      if (!path(a, b, 0.42).length || !path(b, a, 0.42).length) throw Error('patrol ' + x)
    }
    let walkable = 0
    for (let i = 0; i < 160; i++)
      for (let j = 0; j < 140; j++) if (!blocked(38 + i / 10, 41 + j / 10)) walkable++
    return {
      walkable,
      routes,
      obstacles: obstacles.filter((o) => o.x >= 38 && o.x <= 54 && o.z >= 41 && o.z <= 55),
      order: Object.keys(sites),
      caches: game.s.caches,
    }
  })
  await writeFile(out + 'layout.json', JSON.stringify(layoutData, null, 2))
  if (stage !== 'before') {
    const before = await readFile(root + 'before/layout.json', 'utf8').catch(() => null)
    if (before) assert.deepEqual(layoutData, JSON.parse(before))
  }
  const cameras = {
    street: [43.8, 1.62, 63.8, 46, 2.15, 55],
    till: [47.58, 1.62, 53.84, 49.26, 1.18, 52],
    aisle: [45.63, 1.62, 50.48, 49.15, 1.39, 47.2],
    inside: [46, 1.64, 54.35, 46.42, 1.5, 46],
    goods: [48.04, 1.34, 48.44, 49.18, 1.18, 48],
    change: [48.39, 1.58, 52.98, 48.92, 1.22, 52.13],
    basket: [45.37, 1.12, 56.74, 44.36, 0.2, 55.63],
    service: [47.57, 1.64, 45.21, 49, 1.31, 43],
    cold: [41.73, 1.59, 46.87, 39.04, 1.29, 45.66],
    freezer: [42.94, 1.61, 44.54, 42.2, 0.92, 43],
    exit: [46.68, 1.62, 49.98, 45, 1.3, 55],
  }
  for (const [name, pose] of Object.entries(cameras)) {
    const variants = ['inside', 'aisle', 'till', 'street'].includes(name)
      ? [
          [2, 0],
          [2, 1.55],
          [0, 0],
          [0, 1.55],
        ]
      : [[2, 0]]
    for (const [preset, torch] of variants) {
      if (process.argv[3] === 'quick' && (preset !== 2 || torch)) continue
      await page.evaluate(
        ({ pose: [x, y, z, X, Y, Z], preset, torch }) => {
          game.settings.preset = preset
          game.apply()
          e.camera.position.set(x, y, z)
          e.camera.lookAt(X, Y, Z)
          game.time = 2.35
          game.weather = 0
          game.rainfall = 1
          e.uniforms.torch.value = torch
          e.uniforms.shelter.value = +layout.indoors(e.camera.position)
          e.uniforms.haze.value = e.uniforms.shelter.value ? 0.56 : 1
          game.frame(0)
        },
        { pose, preset, torch },
      )
      await page.screenshot({ path: out + name + '-' + preset + (torch ? '-on' : '') + '.png' })
    }
  }
  console.log(sizes, layoutData.walkable)
  if (!process.argv[3]) {
    await page.setViewportSize({ width: 1360, height: 800 })
    const stats = await page.evaluate(async () => {
      game.start(0, 650)
      game.settings.preset = 2
      game.apply()
      game.shot = false
      document.querySelector('#hud').hidden = false
      game.s.torch = 1
      const info = e.renderer.info,
        gl = e.renderer.getContext(),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      info.autoReset = false
      const render = (t, dt) => {
        const a = (t * Math.PI) / 5
        game.s.pos = { x: 46 + 0.62 * Math.sin(a), z: 49 + 4.2 * Math.cos(a) }
        game.s.yaw = -a
        game.s.pitch = -0.14
        info.reset()
        game.frame(dt)
      }
      const raf = () => new Promise(requestAnimationFrame)
      for (let i = 0; i < 120; i++) {
        await raf()
        render(i / 12, 1 / 60)
      }
      const times = []
      let calls = 0,
        triangles = 0
      const start = performance.now()
      let prev = start
      while (prev - start < 30000) {
        await raf()
        const now = performance.now()
        render((now - start) / 1000, Math.min(0.25, (now - prev) / 1000))
        calls += info.render.calls
        triangles += info.render.triangles
        times.push(now - prev)
        prev = now
      }
      if (game.state !== 'running') throw Error(game.state)
      const n = times.length
      return {
        device: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
        buffer: e.uniforms.resolution.value.toArray(),
        duration: prev - start,
        frames: n,
        fps: (n * 1000) / (prev - start),
        p95: times.sort((a, b) => a - b)[Math.ceil(0.95 * n) - 1],
        calls: calls / n,
        triangles: triangles / n,
      }
    })
    await writeFile(out + 'metrics.json', JSON.stringify({ sizes, stats }, null, 2))
    console.log(stats)
  }
  if (stage !== 'before') {
    const stock = await page.evaluate(() => {
      const shop = w.group.getObjectByName('TideMart')
      const items = shop.children.filter((o) => o.isInstancedMesh)
      const count = items.reduce((n, o) => n + o.count, 0)
      const parts = shop.children.map((o) => o.name)
      const near = shop.getObjectByName('Stock_Lime')
      for (const [x, z, expected] of [
        [46, 48, true],
        [46, 75, false],
        [46, 48, true],
      ]) {
        e.camera.position.set(x, 1.64, z)
        w.update(2, e.camera.position, [], false)
        if (near.visible !== expected) throw Error('LOD at ' + z)
      }
      game.shot = false
      for (const [id, x, z] of [
        ['ice46', 42.2, 44.53],
        ['drugs46', 52.03, 52.4],
        ['belt', 49, 44.5],
      ]) {
        game.start(0, 650)
        game.s.pos = { x, z }
        game.s.yaw = 0
        if (layout.blocked(x, z) || game.nearby()?.id !== id) throw Error('prompt ' + id)
        game.keys.add('KeyE')
        for (let i = 0; i < 87; i++) game.tick(1 / 60)
        if (!game.s.flags.includes(id)) throw Error('hold ' + id)
      }
      game.load(true)
      game.frame(0)
      if (!game.s.flags.includes('belt') || shop.getObjectByName('FanBelt').visible)
        throw Error('belt respawn')
      return { parts, count, batches: items.length }
    })
    assert.equal(stock.batches, 9)
    console.log(stock)
    await writeFile(out + 'stock.json', JSON.stringify(stock, null, 2))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
