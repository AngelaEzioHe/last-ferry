import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { cpus } from 'node:os'
import { chromium } from 'playwright'

const stage = process.argv[2]
assert(['before', 'after'].includes(stage))
const benchmark = process.argv.find((arg) => arg.startsWith('--benchmark='))?.slice(12)
if (benchmark) assert(/^07[A-Z0-9]+$/.test(benchmark), 'Use a task number for the benchmark folder')
const folder = 'tests/results/' + (benchmark || '07B2')
const out = folder + '/' + stage
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = async () => {}
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  const metadata = await page.evaluate(async () => {
    const T = await import('/node_modules/.vite/deps/three.js')
    const gl = e.renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const device = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const ground = (p) => layout.elevation(p.x, p.z)
    const sides = ['L', 'R']
    const upper = ['Spine', 'Head', 'ArmL', 'ForeL', 'ArmR', 'ForeR']
    const velocity = new T.Vector3()
    let actor, scenario, previousFeet, previousUpper, previousRoot, hits, trace, stats
    function setup(mode) {
      scenario = mode
      game.start(0, 650)
      Object.assign(game.settings, { adaptive: false, calm: true, reduce: true, preset: 2 })
      game.apply()
      game.shot = true
      game.time = 2.35
      game.weather = 0
      game.rainfall = 1
      game.s.torch = 1
      document.querySelector('#hud').hidden = true
      actor = game.workers.find((worker) => worker.type === (mode === 'ramp' ? 1 : 0))
      for (const worker of game.workers) worker.body.visible = worker.shadow.visible = worker === actor
      const start = mode === 'ramp' ? { x: -40, z: 51.7 } : { x: 4, z: -46 }
      if (layout.blocked(start.x, start.z, actor.radius)) throw Error('Blocked start for ' + mode)
      actor.pos.set(start.x, ground(start), start.z)
      actor.yaw = mode === 'ramp' ? Math.PI : 0
      actor.target = mode === 'stop' ? { x: 4, z: -43 } : { x: start.x, z: start.z }
      actor.delay = mode === 'stop' ? 20 : 0
      if (mode === 'stop') game.s.hide = 'test landmark'
      game.s.pos = mode === 'stop' ? { x: 2, z: -43 } : { x: start.x, z: mode === 'ramp' ? 46.3 : -44.8 }
      previousFeet = undefined
      previousUpper = undefined
      previousRoot = undefined
      hits = []
      trace = []
      stats = {
        slide: 0,
        plantSeconds: 0,
        penetration: 0,
        knee: 0,
        kneeReverse: 0,
        upperRate: 0,
        rootStep: 0,
        startElevation: ground(start),
        maxElevation: ground(start),
        interrupted: false,
      }
    }
    function step(t, dt, hz) {
      if (scenario === 'stop') {
        if (t >= 1.1 && t < 1.5) actor.target = { x: actor.pos.x, z: actor.pos.z }
        if (t >= 1.5) actor.target = { x: 4, z: -48 }
      }
      if (scenario === 'ramp') game.s.pos.z = 46.3 - Math.min(1.8, t * 0.55)
      if (scenario === 'pulse' && t >= 0.27 && !stats.interrupted) {
        stats.interrupted = actor.attack > 1.29
        if (!stats.interrupted) throw Error('Pulse setup did not interrupt a wind-up')
        game.pulse()
      }
      game.s.elapsed = t
      game.flash = Math.max(0, game.flash - dt * 1.65)
      actor.update(dt, game.s, 0, [actor], (damage) => hits.push([t, damage]), game.sound, 1)
      actor.body.updateMatrixWorld(true)
      const feet = sides.map((side) => actor.parts['Boot' + side].localToWorld(new T.Vector3(0, -0.101, 0)))
      const height = feet.map((foot) => foot.y - ground(foot))
      const angles = upper.map((name) => actor.parts[name].quaternion.clone())
      if (previousUpper)
        for (let i = 0; i < upper.length; i++)
          stats.upperRate = Math.max(stats.upperRate, angles[i].angleTo(previousUpper[i]) / dt)
      if (previousRoot)
        stats.rootStep = Math.max(stats.rootStep, velocity.copy(actor.pos).sub(previousRoot).length() / dt)
      for (let i = 0; i < sides.length; i++) {
        const knee = actor.parts['Shin' + sides[i]].rotation.x
        stats.knee = Math.max(stats.knee, knee)
        stats.kneeReverse = Math.min(stats.kneeReverse, knee)
        stats.penetration = Math.max(stats.penetration, -height[i])
        if (previousFeet && Math.abs(height[i]) < 0.034 && Math.abs(previousFeet.height[i]) < 0.034) {
          const prior = previousFeet.feet[i]
          stats.slide += Math.hypot(feet[i].x - prior.x, feet[i].z - prior.z)
          stats.plantSeconds += dt
        }
      }
      previousFeet = { feet, height }
      previousUpper = angles
      previousRoot = actor.pos.clone()
      stats.maxElevation = Math.max(stats.maxElevation, ground(actor.pos))
      if (Math.round(t * hz) % (hz / 10) === 0) {
        trace.push(
          [actor.pos.x, actor.pos.z, actor.yaw, actor.attack, actor.stun, actor.state].map((value) =>
            typeof value === 'number' ? +value.toFixed(7) : value,
          ),
        )
      }
    }
    function draw(t) {
      // Keep all three takes before the first weather flash.
      game.time = 2.35 + t * 0.2
      game.camera()
      if (scenario === 'ramp') {
        e.camera.position.set(-38.98, ground(actor.pos) + 1.4, actor.pos.z + 2.55)
      } else {
        e.camera.position.set(actor.pos.x + 2.0, 1.43, actor.pos.z + 2.8)
      }
      e.camera.lookAt(actor.pos.x, ground(actor.pos) + 0.9, actor.pos.z)
      e.camera.updateMatrixWorld()
      game.frame(0)
      return e.renderer.domElement.toDataURL('image/jpeg', 0.88).split(',')[1]
    }
    window.motionProof = {
      setup,
      step,
      draw,
      result: () => ({ ...stats, slideRate: stats.slide / stats.plantSeconds, hits, trace }),
    }
    return { device }
  })

  const scenes = { stop: 2.8, ramp: 3.2, pulse: 5.2 }
  if (!benchmark && !process.argv.includes('--no-video')) {
    const encoder = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        '30',
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-vf',
        'scale=960:-2:out_range=tv',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        '-movflags',
        '+faststart',
        out + '/motion.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const encoded = once(encoder, 'exit')
    try {
      for (const [mode, seconds] of Object.entries(scenes)) {
        await page.evaluate((mode) => window.motionProof.setup(mode), mode)
        for (let i = 0; i < Math.round(seconds * 30); i++) {
          const frame = await page.evaluate((i) => {
            const proof = window.motionProof
            proof.step((i * 2 + 1) / 60, 1 / 60, 60)
            proof.step((i * 2 + 2) / 60, 1 / 60, 60)
            return proof.draw((i + 1) / 30)
          }, i)
          assert(frame.length > 1000)
          if (!encoder.stdin.write(Buffer.from(frame, 'base64'))) await once(encoder.stdin, 'drain')
        }
      }
      encoder.stdin.end()
      assert.deepEqual(await encoded, [0, null])
    } finally {
      if (encoder.exitCode === null) encoder.kill()
    }
  }
  assert.deepEqual(errors, [])
  if (process.argv.includes('--video-only')) process.exitCode = 0
  else await measure()

  async function measureScenarios() {
    const results = {}
    for (const hz of [30, 60, 120]) {
      results[hz] = await page.evaluate(
        ({ hz, scenes }) => {
          const proof = window.motionProof
          const stepHz = Math.max(hz, 60)
          return Object.fromEntries(
            Object.entries({ ...scenes, hit: 1 }).map(([mode, seconds]) => {
              proof.setup(mode)
              for (let i = 1; i <= Math.round(seconds * stepHz); i++)
                proof.step(i / stepHz, 1 / stepHz, stepHz)
              return [mode, proof.result()]
            }),
          )
        },
        { hz, scenes },
      )
    }
    for (const result of Object.values(results)) {
      assert(result.ramp.maxElevation - result.ramp.startElevation > 1, 'Chase ascends the customs ramp')
      assert(result.pulse.interrupted && result.pulse.hits.every(([t]) => t > 4.05))
      assert(result.pulse.hits.length > 0, 'Recovery reaches a fresh attack')
      assert.equal(result.hit.hits.length, 1, 'Uninterrupted attack hits once')
      assert.equal(result.hit.hits[0][1], 14)
      assert(result.hit.hits[0][0] >= 0.42 && result.hit.hits[0][0] <= 0.47)
    }

    if (stage === 'after') {
      const baseline = JSON.parse(await readFile(folder + '/before/metrics.json', 'utf8')).results
      for (const [hz, runs] of Object.entries(results)) {
        for (const [mode, run] of Object.entries(runs)) {
          assert.deepEqual(
            run.trace,
            baseline[hz][mode].trace,
            hz + ' Hz movement / state / attack / stun ' + mode,
          )
          assert.deepEqual(run.hits, baseline[hz][mode].hits, hz + ' Hz damage timeline ' + mode)
          assert(
            run.kneeReverse >= -1e-5 && run.knee < 2.8 && Number.isFinite(run.slideRate),
            'Knee hinge and contact',
          )
          assert(run.penetration < 0.08, 'Foot stays near the ground: ' + mode + ' ' + run.penetration)
          assert(run.upperRate < 12, 'Bounded upper-body transition: ' + mode + ' ' + run.upperRate)
          assert(run.rootStep < 5.5, 'Bounded root travel: ' + mode)
          assert(run.slideRate < baseline[hz][mode].slideRate * 0.75, 'Reduced sole drift: ' + mode)
        }
      }
    }

    return results
  }

  async function measure() {
    const results = benchmark ? undefined : await measureScenarios()
    const performanceSamples = []
    for (const dock of [true, false]) {
      const result = await page.evaluate(async (dock) => {
        game.start(dock ? 1 : 0, dock ? 468 : 650)
        Object.assign(game.settings, { adaptive: false, calm: true, reduce: true, preset: 2 })
        game.apply()
        game.time = 2.35
        game.shot = !dock
        game.s.immune = 90
        document.querySelector('#hud').hidden = !dock
        const lineup = dock
          ? []
          : Array.from({ length: 5 }, (_, i) => game.workers.find((actor) => actor.type === i))
        if (!dock)
          for (const actor of game.workers) actor.body.visible = actor.shadow.visible = lineup.includes(actor)
        const info = e.renderer.info
        info.autoReset = false
        const frame = () => new Promise(requestAnimationFrame)
        function draw(i, time) {
          if (dock) {
            game.s.pos = { x: 4, z: -45 }
            game.s.yaw = i < 0 ? 0 : Math.sin(i * 0.069) * 0.48
          } else {
            game.s.pos = { x: 4 + Math.sin(time * 0.63) * 1.7, z: -36 + Math.cos(time * 0.63) * 1.4 }
            game.s.yaw = Math.sin(time * 0.63) * 0.13
            game.s.torch = 1
            game.camera()
            for (const [j, actor] of lineup.entries()) {
              const oldZ = actor.pos.z
              actor.pos.set(4 + (j - 2) * 1.62, 0, -46 + Math.sin(time * 0.8 + j * 0.17))
              actor.yaw = 0.48 + Math.sin(time * 0.8 + j * 0.17) * 0.65
              actor.speed = 0.65
              actor.animate(game.time, Math.abs(oldZ - actor.pos.z), 1 / 60)
            }
          }
          info.reset()
          game.frame(1 / 60)
        }
        for (let i = 0; i < (dock ? 10 : 120); i++) {
          await frame()
          draw(-1, i / 60)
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
          route: dock ? '生存 468 码头转向' : '故事 650 五类同屏',
          buffer: e.uniforms.resolution.value.toArray(),
          fps: (1000 * n) / (previous - start),
          p95: samples.sort((a, b) => a - b)[Math.ceil(n * 0.95) - 1],
          calls: calls / n,
          triangles: triangles / n,
          samples: n,
        }
      }, dock)
      performanceSamples.push(result)
      console.log(result)
    }

    await writeFile(
      out + (benchmark ? '/performance.json' : '/metrics.json'),
      JSON.stringify(
        {
          ...metadata,
          cpu: cpus()[0].model,
          chrome: browser.version(),
          offline: (await stat('dist/Last-Ferry.html')).size,
          results,
          performance: performanceSamples,
        },
        null,
        2,
      ),
    )

    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
