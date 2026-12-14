// Fixed-step gameplay capture. Keep the actual HUD, collisions, AI, weather,
// animation and quest logic. Only the street start and prior progress are staged.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

const out = 'tests/results/05b'
const frames = out + '/walk'
const seconds = 19
const fps = 30
const scout = process.argv.includes('--check')
await mkdir(frames, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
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
  await page.evaluate(
    ({ seconds, fps }) => {
      // Schedule the production Sound graph against the video clock.
      const ctx = new OfflineAudioContext(2, seconds * 48000, 48000)
      ctx.resume = async () => {}
      let time = 0
      Object.defineProperty(ctx, 'currentTime', { configurable: true, get: () => time })
      window.AudioContext = class {
        constructor() {
          return ctx
        }
      }
      Object.assign(game.settings, { adaptive: false, preset: 2, reduce: true, assist: false })
      game.apply()
      game.start(0, 650)
      const s = game.s
      s.flags.push('log', 'office', 'card', 'front')
      w.sync(s.flags)
      s.pos = { x: 46, z: 63.25 }
      s.track = 'belt'
      s.torch = 0
      game.noticeTime = 0
      game.time = 0
      const keys = [
        [0, 0.05, 0.106],
        [1, 0.0, 0.058],
        [2.74, 0, -0.09],
        [3.7, 0, -0.275],
        [4.27, 0.82, -0.76],
        [4.79, 0.82, -0.76],
        [5.44, 0, -0.124],
        [6.85, 0, -0.12],
        [7.71, -1.09, -0.24],
        [8.24, -1.09, -0.24],
        [9, 0, -0.101],
        [10.68, 0, -0.12],
        [11.43, -1.35, -0.24],
        [11.83, -1.35, -0.24],
        [12.6, 0, -0.062],
        [13.81, 0, -0.081],
        [14.7, -0.854, -0.108],
        [16.13, -0.854, -0.212],
        [17.7, -0.854, -0.196],
        [19, -0.814, 0.01],
      ]
      window.step = (i) => {
        time = i / fps
        const k = keys.findIndex((row) => row[0] > time)
        const [t, a, b] = keys[k - 1],
          [T, A, B] = keys[k]
        const f = (time - t) / (T - t),
          u = f * f * (3 - 2 * f)
        s.yaw = a + u * (A - a)
        s.pitch = b + u * (B - b)
        game.keys.clear()
        if (
          [
            [1, 3.7],
            [5.45, 6.8],
            [9, 10.67],
            [12.6, 13.77],
            [14.7, 15.9],
          ].some(([l, h]) => time >= l && time < h)
        )
          game.keys.add('KeyW')
        if (time >= 16.3 && time < 17.46) game.keys.add('KeyE')
        game.frame(1 / fps)
        if (game.state !== 'running' || layout.blocked(s.pos.x, s.pos.z))
          throw Error(game.state + ' ' + JSON.stringify(s.pos))
        return {
          i,
          x: s.pos.x,
          z: s.pos.z,
          prompt: game.current?.id,
          progress: game.progress,
          belt: s.flags.includes('belt'),
          visible: w.group.getObjectByName('FanBelt').visible,
          hp: s.hp,
        }
      }
    },
    { seconds, fps },
  )
  const trace = []
  for (let i = 0; i < seconds * fps; i++) {
    if (i === 299 || i === 489) await page.keyboard.press('f')
    const frame = await page.evaluate((i) => window.step(i), i)
    trace.push(frame)
    if (i % 30 === 0)
      console.log(i, frame.x.toFixed(2), frame.z.toFixed(2), frame.prompt, frame.belt, frame.hp)
    if (!scout || i % 30 === 0 || i === 506)
      await page.screenshot({ path: frames + '/' + i + '.jpg', type: 'jpeg', quality: 94 })
  }
  await writeFile(out + '/walk.json', JSON.stringify(trace, null, 2))
  assert(trace.some((f) => f.prompt === 'belt' && f.visible && f.progress > 0.8))
  assert(trace.at(-1).belt && !trace.at(-1).visible)
  assert.deepEqual(errors, [])
  if (!scout) {
    const pcm = await page.evaluate(async () => {
      const ctx = game.sound.ctx
      delete ctx.currentTime
      const rendered = await ctx.startRendering()
      const packed = new Float32Array(rendered.length * 2)
      for (let k = 0; k < 2; k++) rendered.getChannelData(k).forEach((v, i) => (packed[i * 2 + k] = v))
      const bytes = new Uint8Array(packed.buffer)
      let str = ''
      for (let j = 0; j < bytes.length; j += 16384)
        str += String.fromCharCode(...bytes.subarray(j, j + 16384))
      return btoa(str)
    })
    await writeFile(frames + '/mix.f32', Buffer.from(pcm, 'base64'))
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      String(fps),
      '-i',
      frames + '/%d.jpg',
      '-f',
      'f32le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      frames + '/mix.f32',
      '-t',
      String(seconds),
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      out + '/Tide-Mart.mp4',
    ])
  }
} finally {
  await browser.close()
}
