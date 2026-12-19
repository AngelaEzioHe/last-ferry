// No position, camera, inventory or progress overrides. Feed Chrome key events
// and advance at 30 fps so the same route can be checked or captured.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'

const out = 'tests/results/06C-walk/'
const record = process.argv.includes('--record')
const fps = 30
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const codes = []
  for (const [en, seed] of [
    [false, 650],
    [true, 650],
    [true, 468],
  ]) {
    const tag = (en ? 'en-' : 'zh-') + seed + '-'
    const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
      HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
    })
    await page.goto('http://127.0.0.1:5173/?test')
    await page.waitForFunction(() => window.game)
    let filming = record && !en,
      frame = 0
    const trace = []
    const frames = out + 'frames/'
    if (filming) await mkdir(frames, { recursive: true })
    await page.evaluate(
      ({ en, seed, filming }) => {
        if (filming) {
          const ctx = new OfflineAudioContext(2, 48000 * 70, 48000)
          ctx.resume = async () => {}
          window.captureTime = 0
          Object.defineProperty(ctx, 'currentTime', { configurable: true, get: () => window.captureTime })
          window.AudioContext = class {
            constructor() {
              return ctx
            }
          }
        }
        Object.assign(game.settings, { en, preset: 2, adaptive: false, reduce: true })
        game.apply()
        game.start(0, seed)
        for (const id of ['log', 'office', 'hide1', 'lin', 'bag', 'front', 'rear']) {
          const site = layout.sites[id]
          if (!path(game.s.pos, site, 0.41, site.radius - 0.24).length) throw Error('path ' + id)
        }
        if (!layout.blocked(12.96, 61) || !layout.blocked(0, 50) || !layout.blocked(0, 74))
          throw Error('doors')
        if (!layout.clear(-10.83, 56.37, 8.38, 57.42, 0.36)) throw Error('office approach')
      },
      { en, seed, filming },
    )
    async function step(n) {
      const batch = filming ? 1 : n
      for (let i = 0; i < n; i += batch) {
        await page.evaluate(
          ({ batch, frame, fps }) => {
            for (let j = 0; j < batch; j++) {
              window.captureTime = (frame + j) / fps
              game.frame(1 / fps)
              const { x, z } = game.s.pos
              if (layout.blocked(x, z) || !['paused', 'running'].includes(game.state))
                throw Error('blocked ' + JSON.stringify({ x, z }))
            }
          },
          { batch, frame, fps },
        )
        if (filming) await page.screenshot({ path: frames + frame + '.jpg', quality: 93, type: 'jpeg' })
        frame += batch
      }
    }
    const snap = async (name) => {
      const state = await page.evaluate(() => ({
        pos: game.s.pos,
        flags: game.s.flags,
        hidden: game.s.hide,
        prompt: game.nearby()?.id,
        progress: game.progress,
        metres: game.s.stats.metres,
      }))
      trace.push({ name, frame, ...state })
      await page.screenshot({ path: out + tag + name + '.png' })
      return state
    }
    async function keys(n, ...names) {
      for (const name of names) await page.keyboard.down(name)
      await step(n)
      for (const name of names) await page.keyboard.up(name)
    }
    const right = () => keys(21, 'ArrowRight'),
      left = () => keys(21, 'ArrowLeft')
    async function walk(axis, end, ...names) {
      const start = await page.evaluate((axis) => game.s.pos[axis], axis)
      const speed =
        (names.includes('Shift') ? 4.91 : 2.51) /
        (names.includes('w') && (names.includes('a') || names.includes('d')) ? Math.SQRT2 : 1)
      await keys(Math.round((fps * Math.abs(start - end)) / speed), ...names)
      await step(7)
      const pos = await page.evaluate(() => game.s.pos)
      assert(Math.abs(pos[axis] - end) < 0.19, JSON.stringify({ axis, end, pos }))
    }
    async function hold(id, n, label = id) {
      await step(3)
      const info = await page.evaluate(() => ({ id: game.nearby()?.id, pos: game.s.pos }))
      assert.equal(info.id, id, JSON.stringify(info))
      await page.keyboard.down('e')
      await step(n)
      const mid = await snap(label + '-hold')
      assert(mid.progress > 0 && mid.progress < 1)
      await step(n + 3)
      await page.keyboard.up('e')
      await step(3)
    }
    await step(30)
    await snap('spawn')
    await walk('z', 54.75, 'w')
    await left()
    await walk('x', -8, 'w')
    await walk('z', 56.66, 'w', 'a')
    await walk('x', -10.79, 'w')
    await right()
    await keys(6, 'ArrowDown')
    await hold('log', 5)
    const article = await page.locator('article').innerText({ timeout: 2000 })
    const code = article.match(en ? /door code is (\d{3})/ : /门锁改为 (\d{3})/)?.[1]
    assert(code && code === (await page.evaluate(() => game.s.codes.office)), article)
    codes.push(code)
    await snap('clue')
    await step(87)
    await page.keyboard.press('Escape')
    await keys(7, 'ArrowUp')
    await right()
    await keys(2, 'ArrowRight')
    await step(17)
    await snap('across')
    // layout.clear is a floor test and includes benches. Trace eye-height
    // rays against the rendered meshes to check both ends of the actual sign.
    await page.evaluate(async () => {
      const { Raycaster, Vector3 } = await import('/node_modules/three/build/three.core.js')
      const meshes = w.group.children.filter((o) => o.isMesh && o.visible)
      for (const z of [56.24, 58.72, 61.17]) {
        const target = new Vector3(8.776, 3.44, z)
        const origin = e.camera.position
        const ray = new Raycaster(origin, target.clone().sub(origin).normalize())
        ray.layers.enableAll()
        const hit = ray.intersectObjects(meshes, false)[0]
        if (!hit || hit.point.distanceTo(target) > 0.01)
          throw Error('obstructed office sign ' + JSON.stringify({ target, hit: hit?.point }))
      }
    })
    await keys(2, 'ArrowLeft')
    await walk('x', -8.33, 'w')
    await walk('z', 54.72, 'w', 'a')
    await walk('x', 0, 'w', 'Shift')
    await walk('z', 61.01, 'd', 'Shift')
    await walk('x', 7.3, 'w', 'Shift')
    await walk('z', 62.18, 'd')
    await walk('x', 12.95, 'w')
    await left()
    await keys(12, 'ArrowLeft')
    await hold('office', 7)
    const pad = await page.locator('#veil').innerText()
    assert(pad.includes(code) && pad.includes(en ? 'Last dispatch' : '末班调度单'))
    await snap('pad')
    for (const digit of code) {
      await step(10)
      await page.keyboard.press(digit)
    }
    await step(14)
    await page.keyboard.press('Enter')
    await step(10)
    assert(
      await page.evaluate(
        () => !layout.blocked(12.96, 61) && path(game.s.pos, layout.sites.card, 0.41, 2).length > 0,
      ),
    )
    await keys(12, 'ArrowRight')
    await walk('z', 55.65, 'w')
    await walk('x', 13.88, 'w', 'd')
    await keys(7, 'ArrowDown')
    assert(await page.evaluate(() => w.group.getObjectByName('EvacuationPass').visible))
    await hold('card', 15)
    assert((await snap('card')).flags.includes('card'))
    await step(69)
    await page.keyboard.press('Escape')
    await step(7)
    assert(!(await page.evaluate(() => w.group.getObjectByName('EvacuationPass').visible)))
    await snap('empty')
    await keys(6, 'ArrowUp')
    await keys(42, 'ArrowRight')
    await walk('x', 12.96, 'w', 'd')
    await walk('z', 62.18, 'w')
    await right()
    await walk('x', 7.39, 'w', 'Shift')
    await walk('z', 61, 'w', 'd')
    await walk('x', 0, 'w', 'Shift')
    await right()
    await walk('z', 51.73, 'w', 'Shift')
    await hold('front', 8)
    await walk('z', 46.5, 'w')
    assert((await snap('outside')).flags.includes('front'))
    await step(18)
    console.log(tag, 'front', frame / fps)
    if (filming) {
      const pcm = await page.evaluate(
        async (length) => {
          const ctx = game.sound.ctx
          delete ctx.currentTime
          const audio = await ctx.startRendering()
          const data = new Float32Array(length * 2)
          for (let ch = 0; ch < 2; ch++)
            audio
              .getChannelData(ch)
              .subarray(0, length)
              .forEach((v, i) => (data[i * 2 + ch] = v))
          const bytes = new Uint8Array(data.buffer)
          let str = ''
          for (let i = 0; i < bytes.length; i += 16384)
            str += String.fromCharCode(...bytes.subarray(i, i + 16384))
          return btoa(str)
        },
        (48000 * frame) / fps,
      )
      await writeFile(frames + 'mix.f32', Buffer.from(pcm, 'base64'))
      execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-framerate',
        String(fps),
        '-i',
        frames + '%d.jpg',
        '-f',
        'f32le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        frames + 'mix.f32',
        '-frames:v',
        String(frame),
        '-c:v',
        'libx264',
        '-crf',
        '17',
        '-preset',
        'fast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-movflags',
        '+faststart',
        out + 'Terminal.mp4',
      ])
      filming = false
    }
    if (!en) {
      await keys(42, 'ArrowLeft')
      await walk('z', 70.68, 'w', 'Shift')
      await right()
      await walk('x', -11.57, 'w')
      await keys(11, 'ArrowRight')
      await hold('lin', 4)
      assert((await snap('lin')).flags.includes('metlin'))
      await page.keyboard.press('Escape')
      await keys(10, 'ArrowRight')
      await walk('z', 60, 'w')
      await left()
      await walk('x', -15.55, 'w')
      await hold('hide1', 7)
      assert.equal((await snap('hidden')).hidden, 'hide1')
      await hold('hide1', 7, 'unhide')
      assert.equal((await snap('back')).hidden, '')
      await keys(42, 'ArrowRight')
      await walk('x', -11.55, 'w')
      await right()
      await walk('z', 67, 'w')
      await left()
      await walk('x', -8.55, 'w')
      await hold('bag', 23)
      assert((await snap('searched')).flags.includes('bag'))
      await walk('z', 70.68, 'd')
      await walk('x', 0, 'w')
      await right()
      await walk('z', 72.42, 'w')
      await hold('rear', 8)
      await walk('z', 75.59, 'w')
      assert((await snap('south')).flags.includes('rear'))
    }
    await writeFile(out + tag + 'walk.json', JSON.stringify(trace, null, 2))
    await page.close()
  }
  assert.equal(codes[0], codes[1])
  assert.notEqual(codes[1], codes[2])
  assert.deepEqual(errors, [])
  console.log('PASS dispatch, code, pass, front, Lin, hide, bag, south, EN/ZH')
} finally {
  await browser.close()
}
