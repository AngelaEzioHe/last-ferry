import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { direct } from './shots.mjs'
import { mix } from './sound.mjs'
import { finish, graphics, captions } from './post.mjs'

const mode = process.argv[2] || 'full'
assert(
  ['sample', 'full', 'scout', 'post'].includes(mode),
  'Usage: npm run trailer -- [sample|scout|full|post]',
)
const output = 'trailer-output'
const sample = mode === 'sample'
const duration = sample ? 6 : 36
const work = output + (sample ? '/sample' : '/work')
const scout = mode === 'scout'
const name = sample ? 'Last-Ferry-6s' : 'Last-Ferry'
await mkdir(work, { recursive: true })
for (const tool of ['ffmpeg', 'ffprobe']) execFileSync(tool, ['-version'])
function currentRevision() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    }).trim()
  } catch {
    return 'source archive'
  }
}
const revision = currentRevision()
const url = 'http://127.0.0.1:5173/'
let server, browser
async function connect() {
  // Reuse only the project's dev server. Never start over a different service on 5173.
  const response = await fetch(url + 'src/main.ts?raw', { signal: AbortSignal.timeout(3000) }).catch(
    (err) => {
      if (err.cause?.code !== 'ECONNREFUSED') throw err
    },
  )
  if (response) {
    const source = await readFile('src/main.ts', 'utf8')
    const body = await response.text()
    assert(
      body.includes(source) || body.includes(JSON.stringify(source)),
      'Check port 5173: unexpected src/main.ts',
    )
  } else {
    server = await createServer({
      server: { host: '127.0.0.1', port: 5173, strictPort: true, hmr: false, watch: null },
    })
    await server.listen()
  }
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  await page.addInitScript(() => {
    // The entry point renders its first frame. Drive subsequent Game.frame calls ourselves.
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    // Headless playback uses Game.keys, never the desktop pointer.
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
  })
  await page.goto(url + '?test')
  await page.waitForFunction(() => window.game && window.layout, undefined, { timeout: 60000 })
  await page.evaluate(() => {
    window.logo = document.querySelector('#title')
    Object.assign(game.settings, { preset: 3, adaptive: false, reduce: true, large: true })
    game.apply()
  })
  await page.click('#start')
  await page.click('#diff0')
  await page.fill('#seed', '650')
  await page.click('#begin')
  const state = await page.evaluate(async () => {
    const { ctx, master } = game.sound
    await ctx.resume()
    const a = ctx.createAnalyser()
    master.connect(a)
    game.sound.step(false)
    await new Promise((r) => setTimeout(r, 65))
    const samples = new Float32Array(a.fftSize)
    a.getFloatTimeDomainData(samples)
    master.disconnect(a)
    await ctx.close()
    const gl = e.renderer.getContext()
    return {
      size: e.uniforms.resolution.value.toArray(),
      peak: Math.max(...samples.map(Math.abs)),
      seed: game.s.seed,
      difficulty: game.s.difficulty,
      renderer: gl.getParameter(
        gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER,
      ),
    }
  })
  console.log({ revision, ...state })
  assert.deepEqual(state.size, [1920, 1080])
  assert(state.peak > 0 && state.seed === 650 && state.difficulty === 0)
  await page.addStyleTag({
    content:
      '#sheet article,#sheet button,#status,#hint {display:none!important} #sheet h2{margin:0} #sheet{text-align:center} #veil{background:#02090d77}',
  })
  await page.evaluate(direct)
  const data = await page.evaluate(graphics, captions)
  for (const [k, b64] of Object.entries(data))
    await writeFile(work + '/' + k + '.png', Buffer.from(b64, 'base64'))
  let events, trace
  if (mode === 'post') {
    const recorded = JSON.parse(await readFile(work + '/take.json', 'utf8'))
    console.log('Using footage from', recorded.revision)
    events = recorded.events
  } else {
    const frames = duration * 30
    for (let i = 0; i < frames; i++) {
      const save = !scout || i % 15 === 0 || [245, 251, 269, 711, 712, 714, 809, 959, 1079].includes(i)
      const hud = (i >= 168 && i < 270) || (i >= 630 && i < 810)
      const result = await page.evaluate(
        ([frame, save, hud]) => window.advance(frame, save, hud),
        [i, save, hud],
      )
      if (save) {
        const jpeg = hud
          ? await page.screenshot({ type: 'jpeg', quality: 97 })
          : Buffer.from(result, 'base64')
        assert(jpeg.length > 25000, 'Empty frame ' + i)
        await writeFile(work + '/' + (scout ? 'scout-' : 'f') + String(i).padStart(4, '0') + '.jpg', jpeg)
      }
      if (i % 90 === 0) console.log('Frame', i, 'of', frames)
      if (errors.length) throw errors[0]
    }
    ;({ events, trace } = await page.evaluate(() => ({ events: window.events, trace: window.trace })))
    await writeFile(
      work + '/' + (scout ? 'scout' : 'take') + '.json',
      JSON.stringify({ revision, state, events, trace }),
    )
    if (scout) return
  }
  if (!sample)
    assert.deepEqual(
      events.filter((e) => e[1] === 'pulse'),
      [[712, 'pulse']],
    )
  await page.evaluate(mix, { duration, events })
  for (const track of ['game', 'score']) {
    const b64 = await page.evaluate((key) => window.stems[key], track)
    const pcm = Buffer.from(b64, 'base64')
    assert.equal(pcm.length, 48000 * duration * 2 * 4)
    await writeFile(work + '/' + track + '.f32', pcm)
  }
  assert.deepEqual(errors, [])
}
try {
  await connect()
} finally {
  await browser?.close()
  await server?.close()
}
if (!scout) finish({ work, output, name, duration, sample })
