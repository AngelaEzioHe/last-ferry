import assert from 'node:assert/strict'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const stage = process.argv[2]
assert(['before', 'after'].includes(stage))
const out = 'tests/results/07C1/' + stage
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
  const overview = await page.evaluate(() => {
    const all = game.workers
    const { blocked, clear, sites, solid } = layout
    const pump = sites.east
    const start = { x: pump.x, z: pump.z + 1.86 }
    const marks = { near: { x: pump.x, z: pump.z + 7.6 }, far: { x: pump.x, z: pump.z + 10.6 } }
    const barrier = solid(pump.x, pump.z + 4.8, 7, 0.24, 0, '07C1-test-screen')
    barrier.active = false
    const locker = { ...sites.hide3, ...start, id: '07C1-test-locker', radius: 1.35 }
    sites[locker.id] = locker
    const cues = []
    const originalCue = game.sound.tracking
    if (originalCue)
      game.sound.tracking = function (cue, ...args) {
        cues.push(cue)
        return originalCue.call(this, cue, ...args)
      }
    let actor
    function setup(type, mark = marks.near, wall = false) {
      game.workers = all
      game.start(0, 650)
      game.s.immune = 120
      game.s.torch = 0
      game.s.pos = { ...start }
      game.s.yaw = 0
      game.s.pitch = 0
      game.settings.adaptive = false
      game.settings.reduce = true
      game.settings.preset = 2
      game.sound.muted = true
      game.sound.setVolume()
      game.apply()
      game.time = 2.35
      game.weather = 0
      game.rainfall = 1
      e.uniforms.haze.value = 0.95
      e.uniforms.shelter.value = 0
      barrier.active = wall
      locker.x = 1000
      actor = all.find((worker) => worker.type === type)
      game.workers = [actor]
      for (const worker of all) worker.body.visible = worker.shadow.visible = worker === actor
      actor.pos.set(mark.x, 0, mark.z)
      if (blocked(mark.x, mark.z, actor.radius) || blocked(start.x, start.z))
        throw Error('Blocked test marks')
      actor.home = actor.target = actor.goal = { ...mark }
      actor.yaw = 0
      actor.delay = 0
      actor.memory = 100
      game.keys.clear()
      cues.length = 0
      return actor
    }
    function tick(seconds, keys = []) {
      game.keys.clear()
      for (const key of keys) game.keys.add(key)
      for (let i = 0; i < Math.round(seconds * 60); i++) game.tick(1 / 60)
      game.keys.clear()
    }
    const pose = () => ({
      state: actor.state,
      goal: { ...actor.goal },
      memory: actor.memory,
      alarms: game.s.stats.alarms,
      pos: { x: actor.pos.x, z: actor.pos.z },
      cues: [...cues],
    })
    function movement(kind, wall) {
      setup(3, wall ? marks.far : marks.near, wall)
      game.s.crouch = kind === 'crouch'
      tick(kind === 'sprint' ? 0.47 : 0.81, kind === 'sprint' ? ['KeyS', 'ShiftLeft'] : ['KeyS'])
      const moving = pose()
      tick(0.47)
      const quiet = pose()
      tick(12)
      return { moving, quiet, returned: pose(), walked: game.s.stats.metres }
    }
    function startPump() {
      setup(0, marks.far, true)
      game.s.flags.push('card', 'belt')
      if (game.nearby()?.id !== 'east') throw Error('East pump cannot be operated from the mark')
      tick(3.2, ['KeyE'])
      if (!game.s.flags.includes('east')) throw Error('Held E did not start the pump')
      const started = pose()
      const blockedView = !clear(actor.pos.x, actor.pos.z, game.s.pos.x, game.s.pos.z, 0.1)
      const afterWork = { ...game.s.pos }
      game.s.pos.x -= 1.2
      game.complete('east')
      const repeated = pose()
      game.s.pos = afterWork
      return { started, repeated, blockedView, player: afterWork, pump: { x: pump.x, z: pump.z } }
    }
    function loseSight() {
      setup(4, marks.far)
      actor.yaw = Math.PI
      tick(0.36)
      const sighted = pose()
      barrier.active = true
      game.s.pos.x += 2.15
      tick(0.65)
      return { sighted, lost: pose() }
    }
    function breakSight() {
      const { sighted, lost } = loseSight()
      locker.x = game.s.pos.x
      locker.z = game.s.pos.z
      if (game.nearby()?.id !== locker.id) throw Error('Locker fixture is unreachable')
      tick(1.4, ['KeyE'])
      const hidden = pose()
      const hiding = game.s.hide
      game.s.pos.x += 0.65
      const scan = []
      for (let i = 0; i < 13; i++) {
        tick(1)
        scan.push(pose())
      }
      return { sighted, lost, hidden, hiding, unseenPlayer: { ...game.s.pos }, scan }
    }
    function renderAtPlayer(en) {
      game.settings.en = en
      game.shot = false
      game.frame(0)
    }
    window.trackingProof = {
      setup,
      tick,
      pose,
      startPump,
      loseSight,
      breakSight,
      movement,
      renderAtPlayer,
      barrier,
      locker,
      marks,
      start,
      all,
    }
    const geometry = { start, marks, blockedTest: !clear(start.x, start.z, marks.far.x, marks.far.z, 0.1) }
    const result = {
      walk: movement('walk', false),
      run: movement('sprint', true),
      crouch: movement('crouch', false),
      pump: startPump(),
      bloom: breakSight(),
      geometry,
    }
    game.workers = all
    barrier.active = false
    locker.x = 1000
    return result
  })
  let extra
  if (stage === 'after') {
    const { walk, run, crouch, pump, bloom } = overview
    assert.equal(walk.moving.state, 'investigate')
    assert.equal(walk.moving.alarms, 0)
    assert.deepEqual(walk.quiet.goal, walk.moving.goal)
    assert(walk.quiet.memory < walk.moving.memory)
    assert.equal(run.moving.state, 'investigate')
    assert.equal(run.moving.alarms, 0)
    assert(!run.quiet.cues.includes('search'))
    assert.deepEqual(run.quiet.goal, run.moving.goal, 'Stopping freezes the last footfall')
    assert.equal(run.returned.state, 'patrol')
    assert.equal(crouch.moving.state, 'patrol')
    assert(pump.blockedView)
    assert.equal(pump.started.state, 'investigate')
    assert.deepEqual(pump.started.goal, pump.pump)
    assert.notDeepEqual(pump.started.goal, pump.player)
    assert.deepEqual(pump.started, pump.repeated, 'Pump startup is a one-shot event')
    assert.equal(bloom.sighted.state, 'pursue')
    assert.equal(bloom.lost.state, 'search')
    assert.deepEqual(bloom.sighted.goal, bloom.lost.goal)
    assert.match(bloom.hiding, /locker/)
    const search = bloom.scan.filter((entry) => entry.state === 'search')
    assert(
      new Set(search.map(({ goal }) => JSON.stringify(goal))).size >= 3,
      'Bloom sweeps more than one point',
    )
    assert(
      search.every(({ goal }) => Math.hypot(goal.x - bloom.lost.goal.x, goal.z - bloom.lost.goal.z) <= 2.66),
    )
    assert(
      bloom.scan.every(
        ({ goal, state }) =>
          state !== 'pursue' && JSON.stringify(goal) !== JSON.stringify(bloom.unseenPlayer),
      ),
    )
    assert.equal(bloom.scan.at(-1).state, 'return')

    extra = await page.evaluate(() => {
      const proof = window.trackingProof
      const { setup, tick, pose, marks, start } = proof
      const actor = setup(0, marks.far, true)
      const source = { x: layout.sites.east.x, z: layout.sites.east.z }
      actor.hear(start, 100, 'footstep', game.s.elapsed)
      actor.hear(start, 23, 'pump', game.s.elapsed, source)
      const pumpFirst = pose()
      actor.hear({ x: start.x + 1, z: start.z }, 100, 'footstep', game.s.elapsed)
      const footRejected = pose()
      game.pulse()
      const pulseFirst = pose()
      actor.hear(start, 23, 'pump', game.s.elapsed, source)
      const pumpRejected = pose()
      const throughWallStun = actor.stun

      setup(0, marks.far)
      actor.hear({ x: 132, z: 37 }, 1000, 'pump', game.s.elapsed)
      const crossZone = pose()
      game.radio('west')
      const radio = pose()
      setup(0, marks.near)
      game.pulse()
      const openPulse = actor.stun

      setup(3, marks.near)
      game.s.crouch = true
      tick(1.45, ['KeyS'])
      const crouch = { ...pose(), metres: game.s.stats.metres }

      const lane = []
      const { clear, blocked } = layout
      for (const x of [35, 36, 40, 43, 45, 47, 48, 50, 52, 54]) {
        for (const z of [-51, -49, -44, -41, -39, -35]) {
          if (!blocked(x, z) && !blocked(x, z + 21, 0.49) && clear(x, z, x, z + 21, 0.1)) {
            lane.push({ x, z })
          }
        }
      }
      const sight = lane[0]
      if (!sight) throw Error('No open line near the east pump for the light range check')
      function light(torch) {
        const bloom = setup(4, { x: sight.x, z: sight.z + 21 })
        game.s.pos = { ...sight }
        game.s.torch = torch
        bloom.yaw = Math.PI
        tick(0.18)
        return pose()
      }
      return {
        pumpFirst,
        footRejected,
        pulseFirst,
        pumpRejected,
        throughWallStun,
        crossZone,
        radio,
        openPulse,
        crouch,
        sight,
        dark: light(0),
        lit: light(2),
      }
    })
    assert.deepEqual(extra.pumpFirst.goal, pump.pump)
    assert.deepEqual(extra.footRejected, extra.pumpFirst)
    assert.deepEqual(extra.pulseFirst.goal, pump.player)
    assert.deepEqual(extra.pumpRejected, extra.pulseFirst)
    assert.equal(extra.throughWallStun, 0)
    assert(extra.openPulse > 0)
    assert.equal(extra.crossZone.state, 'patrol')
    assert.deepEqual(extra.crossZone, extra.radio)
    assert(extra.crouch.metres > 1.24 && extra.crouch.state === 'patrol')
    assert.equal(extra.dark.state, 'patrol')
    assert.equal(extra.lit.state, 'pursue')

    for (const [cue, label] of [
      ['pump', /甲板工.*泵机/],
      ['listen', /听者.*脚步/],
      ['search', /变异体.*最后目击点/],
    ]) {
      await page.evaluate((cue) => {
        const p = window.trackingProof
        if (cue === 'pump') p.startPump()
        else if (cue === 'listen') {
          p.setup(3)
          p.tick(0.76, ['KeyS'])
        } else p.loseSight()
        p.renderAtPlayer(false)
      }, cue)
      assert(await page.evaluate(() => game.sound.muted))
      assert.match(await page.locator('#tracking-cue').textContent(), label)
      await page.screenshot({ path: out + '/' + cue + '-zh.png' })
      await page.evaluate(() => window.trackingProof.renderAtPlayer(true))
      assert.match(await page.locator('#tracking-cue').textContent(), /Deckhand|Listener|Bloom/)
      if (cue === 'search') await page.screenshot({ path: out + '/search-en.png' })
    }
    await page.setViewportSize({ width: 920, height: 560 })
    const captions = await page.evaluate(() => {
      game.settings.large = true
      game.apply()
      window.trackingProof.renderAtPlayer(true)
      const cue = document.getElementById('tracking-cue').getBoundingClientRect()
      const hint = document.getElementById('hint').getBoundingClientRect()
      return { cueBottom: cue.bottom, hintTop: hint.top, hintVisible: hint.height > 0 }
    })
    assert(
      captions.hintVisible && captions.cueBottom < captions.hintTop,
      'Large captions clear existing notices',
    )
  }
  const checked = await page.evaluate(() => {
    const { device, gl } = (() => {
      const gl = e.renderer.getContext()
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return { gl, device: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) }
    })()
    return { device, viewport: [gl.drawingBufferWidth, gl.drawingBufferHeight] }
  })
  await writeFile(
    out + '/scenarios.json',
    JSON.stringify(
      {
        ...checked,
        chrome: browser.version(),
        offline: (await stat('dist/Last-Ferry.html')).size,
        ...overview,
        extra,
      },
      null,
      2,
    ),
  )
  assert.deepEqual(errors, [])
  console.log(
    stage === 'before'
      ? 'Baseline recorded'
      : 'PASS · tracking rules, counterplay and bilingual muted captions',
  )
} finally {
  await browser.close()
}
