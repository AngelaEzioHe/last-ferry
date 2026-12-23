import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const out = 'tests/results/07C2/after'
const video = process.argv.includes('--video')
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
  const url = 'http://127.0.0.1:5173/?test'
  await page.goto(url)
  await page.waitForFunction(() => window.game)
  async function installFixture() {
    await page.evaluate(() => {
      const workers = game.workers
      const barricade = game.world.barricade
      const { blocked, clear, solid } = layout
      const wall = solid(43.39, -40.73, 0.18, 3, 0, '07C2-test-wall')
      const otherWall = solid(42.61, -40.73, 0.18, 3, 0, '07C2-test-wall-2')
      const nearHit = solid(43.39, -42.5, 0.18, 0.02, 0, '07C2-test-near-hit')
      const post = solid(-53.5, 6.1, 0.03, 0.45, 0.33, '07C2-test-post')
      const sounds = []
      const playCue = game.sound.pursuit.bind(game.sound)
      game.sound.pursuit = (name, pan) => {
        sounds.push(name)
        playCue(name, pan)
      }
      const point = (p) => ({ x: p.x, z: p.z })
      function step(n = 1, keys = []) {
        game.keys = new Set(keys)
        for (let i = 0; i < n; i++) game.tick(1 / 60)
        game.keys.clear()
      }
      function actorAt(type, x, z) {
        const worker = workers.find((w) => w.type === type)
        worker.pos.set(x, 0, z)
        worker.attack = 0
        worker.delay = 0
        worker.memory = 8
        worker.goal = worker.target = worker.home = point(worker.pos)
        worker.yaw = Math.PI
        worker.animate(game.time, 0, 0)
        return worker
      }
      function setup(type, player, enemy, options = {}) {
        wall.active = otherWall.active = nearHit.active = post.active = false
        game.workers = workers
        game.start(0, 650)
        Object.assign(game.settings, {
          preset: 2,
          adaptive: false,
          reduce: true,
          calm: true,
          en: !!options.en,
        })
        game.apply()
        game.sound.muted = !options.audio
        game.sound.setVolume()
        game.s.pos = { x: type === 1 ? 43 : -53.5, z: type === 1 ? -43 : 4.65, ...player }
        game.s.yaw = Math.PI
        game.s.pitch = -0.045
        game.s.torch = 2
        game.s.immune = 0
        game.time = 2.35
        game.noticeTime = 0
        game.rainfall = 1
        game.weather = 0
        e.uniforms.shelter.value = +(type === 2)
        e.uniforms.haze.value = type === 2 ? 0.56 : 1
        const w = actorAt(type, type === 1 ? 43 : -53.5, enemy ?? (type === 1 ? -38.4 : 10.8))
        window.enemy = w
        game.workers = [w]
        for (const actor of workers) actor.body.visible = actor.shadow.visible = actor === w
        sounds.length = 0
        if (blocked(w.pos.x, w.pos.z, w.radius) || blocked(game.s.pos.x, game.s.pos.z))
          throw Error('Blocked setup')
        game.frame(0)
        return w
      }
      function waitPhase(phase, limit = 300, keys = []) {
        let ticks = 0
        for (; ticks < limit && enemy.phase !== phase; ticks++) step(1, keys)
        if (enemy.phase !== phase) throw Error('Never reached ' + phase + ', saw ' + enemy.phase)
        return ticks
      }
      function pose() {
        return {
          p: point(game.s.pos),
          w: point(enemy.pos),
          yaw: enemy.yaw,
          phase: enemy.phase ?? null,
          hp: game.s.hp,
          hits: game.s.stats.hits,
          stun: enemy.stun,
          board: barricade.progress ?? null,
          position: point(barricade.rect),
        }
      }
      window.fixture = {
        setup,
        actorAt,
        step,
        waitPhase,
        pose,
        wall,
        otherWall,
        nearHit,
        post,
        sounds,
        barricade,
        clear,
        blocked,
      }
    })
  }
  await installFixture()

  const sprinter = await page.evaluate(() => {
    const { setup, step, waitPhase, pose, wall, otherWall, nearHit, sounds, actorAt, blocked } = fixture
    setup(1)
    waitPhase('windup')
    const warning = pose()
    game.frame(0)
    const mutedCaption = document.querySelector('#pursuit-cue').textContent
    const start = game.s.elapsed
    game.pause()
    game.frame(8)
    if (game.s.elapsed !== start || enemy.phase !== 'windup') throw Error('Windup advanced in pause')
    game.resume()
    step(34, ['KeyA', 'ShiftLeft'])
    waitPhase('surge')
    const heading = enemy.yaw
    waitPhase('recover', 60)
    const dodged = pose()
    step(45)
    const panting = pose()
    const dodgeCues = [...sounds]
    setup(1)
    waitPhase('recover')
    const hit = pose()
    step(50)
    const noSecondHit = pose()

    setup(1)
    waitPhase('surge')
    step(8)
    game.pulse()
    const interrupted = pose()
    step(44)
    const stunned = pose()

    const edges = []
    for (const narrow of [false, true]) {
      setup(1)
      wall.active = true
      otherWall.active = narrow
      waitPhase('recover')
      edges.push({ ...pose(), clear: !blocked(enemy.pos.x, enemy.pos.z, enemy.radius) })
    }
    setup(1)
    nearHit.active = true
    waitPhase('recover')
    const blockedContact = pose()

    setup(1)
    waitPhase('windup')
    const other = actorAt(3, 43.18, -40.45)
    other.stun = 60
    game.workers.push(other)
    waitPhase('recover')
    const crowded = {
      ...pose(),
      separation: Math.hypot(other.pos.x - enemy.pos.x, other.pos.z - enemy.pos.z),
    }
    return {
      warning,
      mutedCaption,
      heading,
      dodged,
      panting,
      dodgeCues,
      hit,
      noSecondHit,
      interrupted,
      stunned,
      edges,
      blockedContact,
      crowded,
    }
  })
  assert.equal(sprinter.warning.phase, 'windup')
  assert.match(sprinter.mutedCaption, /突袭者.*向侧面闪开/)
  assert.deepEqual(sprinter.dodgeCues, ['charge'])
  assert.equal(sprinter.dodged.hp, 100)
  assert(sprinter.dodged.w.z < sprinter.warning.w.z - 3.6)
  assert.equal(sprinter.dodged.w.x, sprinter.warning.w.x)
  assert.equal(sprinter.dodged.yaw, sprinter.heading)
  assert.deepEqual(sprinter.panting.w, sprinter.dodged.w)
  assert.equal(sprinter.panting.phase, 'recover')
  assert.equal(sprinter.hit.hp, 95)
  assert.equal(sprinter.noSecondHit.hits, 1)
  assert.equal(sprinter.interrupted.phase, null)
  assert.equal(sprinter.interrupted.stun, 3.8)
  assert.deepEqual(sprinter.interrupted.w, sprinter.stunned.w)
  for (const edge of sprinter.edges) assert(edge.clear && edge.hp === 100 && edge.w.z > -39.5)
  assert.equal(sprinter.blockedContact.hp, 100)
  assert(sprinter.blockedContact.w.z < -42 && sprinter.blockedContact.w.z > -42.12)
  assert(sprinter.crowded.separation >= 0.739 && sprinter.crowded.hp === 100)

  const rigger = await page.evaluate(() => {
    const { setup, step, waitPhase, pose, sounds, actorAt, barricade, blocked, clear, post } = fixture
    const samples = []
    setup(2)
    waitPhase('windup')
    const warning = pose()
    step(53, ['KeyA', 'ShiftLeft'])
    waitPhase('shove', 50)
    const start = game.s.elapsed
    game.pause()
    game.frame(8)
    if (game.s.elapsed !== start || barricade.progress !== 0) throw Error('Barricade advanced in pause')
    game.resume()
    for (let i = 0; i < 40; i++) {
      step()
      if (barricade.body.position.z !== barricade.rect.z) throw Error('Mesh and collider split')
      if (!blocked(barricade.rect.x, barricade.rect.z)) throw Error('Current footprint missing')
      samples.push(barricade.rect.z)
    }
    const parked = pose()
    const dodgeCues = [...sounds]
    const { x } = barricade.rect
    const rays = [8.4, 6.1].map((z) => clear(x - 1.7, z, x + 1.7, z, 0.08))
    const lanes = [-1, 1].map((side) => {
      const a = { x: x + side * 2.1, z: 10.6 }
      const b = { x: a.x, z: 4.4 }
      return clear(a.x, a.z, b.x, b.z, 0.49) && window.path(a, b, 0.49).length > 0
    })
    // Wait beside the original lane after cooling down. The same Rigger cannot move it twice.
    game.s.pos = { x: -51.7, z: 8.5 }
    step(320)
    const again = pose()
    const parkedApplied = JSON.parse(localStorage.getItem('last-ferry.v2.auto')).barricade

    setup(2)
    post.active = true
    step(220)
    const staticBlocked = { ...pose(), cues: [...sounds] }

    setup(2)
    waitPhase('windup')
    const guard = actorAt(0, -53.5, 6.1)
    guard.stun = 60
    game.workers.push(guard)
    waitPhase('recover', 90)
    const occupied = { ...pose(), cues: [...sounds] }

    setup(2, { x: -54.8, z: 4.78 })
    waitPhase('windup')
    const blockedPulse = pose()
    game.pulse()
    if (enemy.stun || enemy.phase !== 'windup') throw Error('Pulse passed through the barricade')
    step(56, ['KeyD', 'KeyW', 'ShiftLeft'])
    if (!clear(game.s.pos.x, game.s.pos.z, enemy.pos.x, enemy.pos.z, 0.08))
      throw Error('Flank did not clear the pulse ray: ' + JSON.stringify(pose()))
    game.s.cooldown = 0
    game.pulse()
    const interrupted = pose()
    step(80)
    const afterPulse = pose()

    setup(2)
    waitPhase('shove')
    step(5)
    const visitor = actorAt(0, -53.5, 6.03)
    visitor.stun = 60
    game.workers.push(visitor)
    step(45)
    const held = pose()
    if (blocked(visitor.pos.x, visitor.pos.z, visitor.radius)) throw Error('Barricade overlapped an occupant')
    game.workers.pop()
    game.save()
    return {
      warning,
      parked,
      dodgeCues,
      lanes,
      rays,
      samples,
      again,
      parkedApplied,
      staticBlocked,
      occupied,
      blockedPulse,
      interrupted,
      afterPulse,
      held,
    }
  })
  assert.deepEqual(rigger.dodgeCues, ['brace', 'shove'])
  assert.equal(rigger.warning.board, null)
  assert.equal(rigger.parked.hp, 100)
  assert.equal(rigger.parked.board, 1)
  assert(rigger.samples.every((z, i, samples) => !i || z <= samples[i - 1]))
  assert(rigger.samples.filter((z) => z > 6.1 && z < 8.4).length > 15)
  assert.deepEqual(rigger.rays, [true, false])
  assert.deepEqual(rigger.lanes, [true, true])
  assert.equal(rigger.again.board, 1)
  assert.equal(rigger.parkedApplied, 1)
  assert.equal(rigger.staticBlocked.board, null)
  assert(!rigger.staticBlocked.cues.includes('brace'))
  assert.deepEqual(rigger.occupied.cues, ['brace'])
  assert.equal(rigger.occupied.board, null)
  assert.equal(rigger.interrupted.stun, 3.8 * 0.56)
  assert.equal(rigger.interrupted.phase, null)
  assert.equal(rigger.afterPulse.board, null)
  assert(rigger.held.board > 0 && rigger.held.board < 1)

  // The saved intermediate position survives an actual refresh. The pre-07C2
  // checkpoint has no barricade field and keeps the usual recovery benefits.
  await page.reload()
  await page.waitForFunction(() => window.game)
  const restore = await page.evaluate(() => {
    const board = game.world.barricade
    game.load()
    const intermediate = { progress: board.progress, z: board.rect.z, mesh: board.body.position.z }
    for (let i = 0; i < 70; i++) game.tick(1 / 60)
    const parked = game.s.barricade
    game.load()
    const reloaded = board.rect.z
    const checkpoint = JSON.parse(localStorage.getItem('last-ferry.v2.checkpoint'))
    checkpoint.hp = checkpoint.battery = 20
    checkpoint.elapsed = 1040
    localStorage.setItem('last-ferry.v2.checkpoint', JSON.stringify(checkpoint))
    game.load(true)
    const restoredCheckpoint = {
      z: board.rect.z,
      hp: game.s.hp,
      battery: game.s.battery,
      elapsed: game.s.elapsed,
    }
    const write = Storage.prototype.setItem
    let fallback
    try {
      Storage.prototype.setItem = () => {
        throw new DOMException('Test storage failure', 'QuotaExceededError')
      }
      board.restore(0.5)
      game.s.barricade = board.progress
      game.save()
      game.load()
      fallback = { progress: board.progress, z: board.rect.z }
    } finally {
      Storage.prototype.setItem = write
    }
    return {
      intermediate,
      parked,
      reloaded,
      oldShape: !('barricade' in checkpoint),
      checkpoint: restoredCheckpoint,
      fallback,
    }
  })
  assert.deepEqual(restore.intermediate, {
    progress: rigger.held.board,
    z: rigger.held.position.z,
    mesh: rigger.held.position.z,
  })
  assert.equal(restore.parked, 1)
  assert.equal(restore.reloaded, 6.1)
  assert.equal(restore.oldShape, true)
  assert.deepEqual(restore.checkpoint, { z: 8.4, hp: 65, battery: 40, elapsed: 900 })
  assert.deepEqual(restore.fallback, { progress: 0.5, z: 7.25 })
  assert.deepEqual(errors, [])
  await writeFile(out + '/scenarios.json', JSON.stringify({ sprinter, rigger, restore }, null, 2) + '\n')
  console.log(
    'Sprinter dodge, wall stop, narrow lane, contact, pulse and crowd; Rigger dodge, occupancy, collision, LOS, routing, repeat pass and save passed.',
  )

  if (video) await record()
  async function record() {
    await page.reload()
    await page.waitForFunction(() => window.game)
    await installFixture()
    const fps = 24
    const counts = [72, 60, 105, 84]
    const seconds = counts.reduce((sum, frames) => sum + frames, 0) / fps
    await page.evaluate((seconds) => {
      const ctx = new OfflineAudioContext(2, Math.ceil(seconds * 48000), 48000)
      ctx.resume = async () => {}
      Object.defineProperty(ctx, 'currentTime', { configurable: true, get: () => window.audioTime })
      window.AudioContext = class {
        constructor() {
          return ctx
        }
      }
      window.audioTime = 0
    }, seconds)
    const scratch = await mkdtemp(join(tmpdir(), 'ferry-pursuit-'))
    const silent = join(scratch, 'video.mp4')
    const audio = join(scratch, 'audio.f32')
    const encoder = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-c:v',
        'libx264',
        '-crf',
        '19',
        '-pix_fmt',
        'yuv420p',
        silent,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    )
    const done = once(encoder, 'exit')
    try {
      let frame = 0
      const trace = []
      for (const [clip, count] of counts.entries()) {
        await page.evaluate((clip) => {
          const second = clip >= 2
          fixture.setup(second ? 2 : 1, clip === 3 ? { x: -54.8, z: 4.78 } : undefined, undefined, {
            en: clip === 1 || clip === 3,
            audio: true,
          })
          window.clipState = { warned: -1, pulsed: false }
        }, clip)
        for (let i = 0; i < count; i++, frame++) {
          const sample = await page.evaluate(
            ({ clip, i, frame, fps }) => {
              window.audioTime = frame / fps
              const state = window.clipState
              if (enemy.phase === 'windup' && state.warned < 0) state.warned = i
              const since = state.warned < 0 ? -1 : (i - state.warned) / fps
              const keys = []
              if (clip === 0 && since >= 0.29 && since < 0.76) keys.push('KeyA', 'ShiftLeft')
              if (clip === 2 && since >= 0.26 && since < 0.74) keys.push('KeyA', 'ShiftLeft')
              if (clip === 3 && since >= 0.05 && since < 1.02) keys.push('KeyD', 'KeyW', 'ShiftLeft')
              if (!state.pulsed && ((clip === 1 && since >= 0.93) || (clip === 3 && since >= 1.02))) {
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
                state.pulsed = true
              }
              if (keys.length === 0 && since > 0.74 && clip !== 1) {
                const { pos, yaw } = game.s
                const x = clip === 2 ? fixture.barricade.rect.x : enemy.pos.x
                const z = clip === 2 ? 8.1 : enemy.pos.z
                const a = Math.atan2(pos.x - x, pos.z - z) - yaw
                game.s.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * 0.17
              }
              game.keys = new Set(keys)
              game.frame(1 / fps)
              return {
                frame,
                clip,
                ...fixture.pose(),
                caption: document.querySelector('#pursuit-cue').textContent,
              }
            },
            { clip, i, frame, fps },
          )
          trace.push(sample)
          const bytes = await page.screenshot({ type: 'jpeg', quality: 88 })
          if (!encoder.stdin.write(bytes)) await once(encoder.stdin, 'drain')
        }
      }
      encoder.stdin.end()
      assert.equal((await done)[0], 0)
      for (const [clip] of counts.entries()) {
        const take = trace.filter((frame) => frame.clip === clip)
        assert(
          take.some((frame) => frame.phase === 'windup' && frame.caption),
          'Warning caption in clip ' + clip,
        )
        assert(
          take.every((frame) => frame.hp === 100),
          'Dodge succeeded in clip ' + clip,
        )
        if (clip % 2 === 1) assert(take.at(-1).stun > 0, 'Pulse interrupted clip ' + clip)
        if (clip === 0) assert(take.some((frame) => frame.phase === 'recover'))
        if (clip === 2) assert.equal(take.at(-1).board, 1)
        if (clip === 3) assert.equal(take.at(-1).board, null)
      }
      const pcm = await page.evaluate(async () => {
        const ctx = game.sound.ctx
        delete ctx.currentTime
        const rendered = await ctx.startRendering()
        const data = new Float32Array(rendered.length * 2)
        for (let channel = 0; channel < 2; channel++) {
          rendered.getChannelData(channel).forEach((value, i) => (data[i * 2 + channel] = value))
        }
        const bytes = new Uint8Array(data.buffer)
        let str = ''
        for (let i = 0; i < bytes.length; i += 16384)
          str += String.fromCharCode(...bytes.subarray(i, i + 16384))
        return btoa(str)
      })
      await writeFile(audio, Buffer.from(pcm, 'base64'))
      execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-i',
        silent,
        '-f',
        'f32le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        audio,
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-movflags',
        '+faststart',
        '-shortest',
        out + '/pursuit.mp4',
      ])
      await writeFile(out + '/video-trace.json', JSON.stringify(trace) + '\n')
      assert.deepEqual(errors, [])
    } finally {
      if (encoder.exitCode === null) {
        encoder.kill()
        await done
      }
      await rm(scratch, { recursive: true })
    }
  }
} finally {
  await browser.close()
}
