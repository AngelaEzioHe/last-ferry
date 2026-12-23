import assert from 'node:assert/strict'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { cpus, release } from 'node:os'
import { chromium } from 'playwright'

const stage = process.argv[2]
assert(['before', 'after'].includes(stage), 'Choose before or after')
const round = process.argv[3] ?? '07A'
assert(/^07A(?:-[a-z0-9-]+)?$/.test(round), 'Choose a 07A evidence directory')
const folder = 'tests/results/' + round
const out = folder + '/' + stage
await mkdir(out, { recursive: true })
const names = ['Deckhand', 'Sprinter', 'Rigger', 'Listener', 'Bloom']
const viewport = { width: 1360, height: 800 }
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = async () => {}
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  const metadata = await page.evaluate(() => {
    const gl = e.renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return { gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) }
  })

  const views = [
    { label: '1.8 m · 衣领、头与肩 · 强光', distance: 1.8, close: true, preset: 3, torch: 2, height: 560 },
    { label: '3.5 m · 强光 · 高画质', distance: 3.5, preset: 3, torch: 2, height: 530 },
    { label: '10 m · 关灯 · 高画质', distance: 10, preset: 3, torch: 0, height: 220 },
    { label: '27 m · 雾 · 关灯 · 低画质', distance: 27, preset: 0, torch: 0, height: 118, fog: true },
    { label: '3.5 m · 背面 · 关灯 · 高画质', distance: 3.5, preset: 3, torch: 0, height: 530, back: true },
    { label: '3.5 m · 纯黑剪影 · 由前侧观察', distance: 3.5, preset: 3, torch: 0, height: 530, black: true },
  ]
  const rows = []
  for (const view of views) {
    const tiles = []
    for (let type = 0; type < names.length; type++) {
      await page.evaluate(
        async ({ type, view }) => {
          const T = await import('/node_modules/.vite/deps/three.js')
          game.start(0, 650)
          Object.assign(game.settings, { adaptive: false, calm: true, reduce: true, preset: view.preset })
          game.apply()
          game.shot = true
          game.time = 2.35
          game.weather = view.fog ? 2 : 0
          game.rainfall = view.fog ? 0.28 : 1
          game.s.torch = view.torch
          game.s.pos = { x: 4, z: -46 + view.distance }
          const actor = game.workers.find((worker) => worker.type === type)
          for (const worker of game.workers) worker.body.visible = worker.shadow.visible = worker === actor
          actor.pos.set(4, 0, -46)
          actor.yaw = view.back ? Math.PI + 0.5 : view.black ? 0.95 : 0.53
          actor.turn = 0
          actor.animate(2.35, 0)
          const y = layout.elevation(4, game.s.pos.z) + 1.64
          game.camera()
          e.camera.position.set(4, y, game.s.pos.z)
          if (view.close) {
            const head = actor.parts.Head.getWorldPosition(actor.pos.clone())
            e.camera.lookAt(head.x, head.y - 0.06, -46)
          } else e.camera.lookAt(4, layout.elevation(4, -46) + 0.98, -46)
          e.camera.updateMatrixWorld()
          e.uniforms.haze.value = view.fog ? 1.84 : 1
          e.uniforms.shelter.value = 0
          document.querySelector('#hud').hidden = true
          e.frame = 0
          game.frame(0)
          if (view.black) {
            const material = new T.MeshBasicMaterial({ color: 0 })
            const scene = new T.Scene()
            scene.background = new T.Color(0xe7e7e7)
            scene.add(actor.body.clone())
            scene.overrideMaterial = material
            e.renderer.render(scene, e.camera)
            material.dispose()
          }
        },
        { type, view },
      )
      const image = await page.screenshot({
        clip: { x: 550, y: (viewport.height - view.height) / 2, width: 260, height: view.height },
      })
      tiles.push(
        '<img alt="' + names[type] + '" src="data:image/png;base64,' + image.toString('base64') + '">',
      )
    }
    rows.push('<section><h2>' + view.label + '</h2><div>' + tiles.join('') + '</div></section>')
  }

  const sheet = await browser.newPage({ viewport })
  await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:22px;color:#e6e4e2;background:#171c20;font:16px system-ui;width:1300px}
    h1{font-size:23px} h2{font-size:16px;font-weight:500;margin:14px 0 6px}
    section div, header{display:grid;grid-template-columns:repeat(5,260px)}
    header span{text-align:center;font-weight:650}img{display:block;width:260px}
  </style><h1>07A · ${stage === 'before' ? '改前' : '改后'} · 故事 650</h1>
  <header>${names.map((name) => '<span>' + name + '</span>').join('')}</header>${rows.join('')}`)
  await sheet.locator('body').screenshot({ path: out + '/lineup.png' })
  await sheet.close()

  const motion = await page.evaluate(async () => {
    const { Vector3 } = await import('/node_modules/.vite/deps/three.js')
    const anchor = { x: 4, z: -46 }
    if (layout.blocked(anchor.x, anchor.z, 0.49) || !layout.clear(4, -19, 4, -46, 0.1))
      throw Error('Obstructed comparison marks')
    const samples = [
      ['idle', 0, 0, 0],
      ['walk', 0.65, 0, 0],
      ['pursue', 3.6, 0, 0],
      ['reach', 0.4, 1.29, 0],
      ['stun', 0, 0, 1],
    ]
    return Array.from({ length: 5 }, (_, type) => {
      const actor = game.workers.find((worker) => worker.type === type)
      const pivots = [
        'Spine',
        'Head',
        ...['L', 'R'].flatMap((s) => ['Thigh', 'Shin', 'Boot', 'Arm', 'Fore'].map((joint) => joint + s)),
      ]
      let meshes = 0
      actor.body.traverse((part) => {
        if (part.isMesh) meshes++
      })
      if (meshes !== pivots.length + 1) throw Error('Unexpected number of joint meshes for type ' + type)
      const poses = samples.map(([pose, speed, attack, stun]) => {
        actor.pos.set(anchor.x, 0, anchor.z)
        Object.assign(actor, { speed, attack, stun, yaw: 0, turn: 0, stride: 0.7 })
        actor.animate(2.35, speed / 60)
        actor.body.updateMatrixWorld(true)
        return {
          pose,
          joints: Object.fromEntries(
            pivots.map((joint) => {
              const part = actor.parts[joint]
              const values = [...part.getWorldPosition(new Vector3()).toArray(), ...part.quaternion.toArray()]
              if (!values.every(Number.isFinite)) throw Error(pose + ' / ' + joint)
              return [joint, values.map((value) => (value === 0 ? 0 : value))]
            }),
          ),
        }
      })
      return { type, radius: actor.radius, poses }
    })
  })

  if (stage === 'after') {
    const baseline = JSON.parse(await readFile(folder + '/before/metrics.json', 'utf8'))
    assert.deepEqual(motion, baseline.motion, 'Existing motion, named pivots and collision radii')
  }

  const performanceSamples = []
  for (const dock of [true, false]) {
    const result = await page.evaluate(async (dock) => {
      game.start(dock ? 1 : 0, dock ? 468 : 650)
      Object.assign(game.settings, { adaptive: false, calm: true, reduce: true, preset: 2 })
      game.apply()
      game.time = 2.35
      game.s.immune = 90
      game.shot = !dock
      document.querySelector('#hud').hidden = !dock
      const lineup = dock
        ? []
        : Array.from({ length: 5 }, (_, type) => game.workers.find((worker) => worker.type === type))
      if (!dock)
        for (const worker of game.workers)
          worker.body.visible = worker.shadow.visible = lineup.includes(worker)
      const info = e.renderer.info
      info.autoReset = false
      const frame = () => new Promise(requestAnimationFrame)
      function draw(i, t) {
        if (dock) {
          game.s.pos = { x: 4, z: -45 }
          game.s.yaw = i < 0 ? 0 : Math.sin(i * 0.069) * 0.48
        } else {
          const step = Math.sin((t * Math.PI) / 5)
          game.s.pos = { x: 4 + step * 1.7, z: -36 + Math.cos((t * Math.PI) / 5) * 1.4 }
          game.s.yaw = step * 0.13
          game.s.pitch = -0.067
          game.s.torch = 1
          game.camera()
          for (const [j, worker] of lineup.entries()) {
            worker.pos.set(4 + (j - 2) * 1.62, 0, -46 + step * 0.8)
            Object.assign(worker, {
              speed: 0.65,
              attack: 0,
              stun: 0,
              yaw: 0.48 + step * 0.65,
              stride: t * 2.9 + j,
            })
            worker.animate(t, 0)
          }
        }
        info.reset()
        game.frame(1 / 60)
      }
      for (let i = 0; i < (dock ? 10 : 120); i++) {
        await frame()
        draw(-1, 0)
      }
      const samples = []
      let calls = 0,
        triangles = 0
      const start = performance.now()
      let previous = start
      while (dock ? samples.length < 90 : previous - start < 30000) {
        await frame()
        const now = performance.now()
        draw(samples.length, (now - start) / 1000)
        samples.push(now - previous)
        previous = now
        calls += info.render.calls
        triangles += info.render.triangles
      }
      const n = samples.length
      return {
        route: dock ? '码头转向 468' : '码头五类同屏 650',
        buffer: e.uniforms.resolution.value.toArray(),
        preset: game.settings.preset,
        durationMs: previous - start,
        frames: n,
        fps: (n * 1000) / (previous - start),
        p95: samples.sort((a, b) => a - b)[Math.ceil(n * 0.95) - 1],
        calls: calls / n,
        triangles: triangles / n,
      }
    }, dock)
    performanceSamples.push(result)
    console.log(result)
  }
  assert.deepEqual(errors, [])
  await writeFile(
    out + '/metrics.json',
    JSON.stringify(
      {
        ...metadata,
        chrome: browser.version(),
        cpu: cpus()[0].model,
        system: release(),
        viewport,
        glb: Object.fromEntries(
          await Promise.all(
            names.map(async (name) => [name, (await stat('public/models/' + name + '.glb')).size]),
          ),
        ),
        offline: (await stat('dist/Last-Ferry.html')).size,
        performance: performanceSamples,
        motion,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}
