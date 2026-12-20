import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { cpus, platform, release } from 'node:os'
import { chromium } from 'playwright'
import { preview } from 'vite'
import areas from '../src/dev/areas.json' with { type: 'json' }
import { waterfrontViews, checkWaterfront } from './waterfront.mjs'
import { terminalViews } from './terminal.mjs'

import { pierViews } from './pier.mjs'

const pier = process.argv.includes('--pier')
const terminal = process.argv.includes('--terminal')
const waterfront = process.argv.includes('--waterfront')
const maintenance = process.argv.includes('--warehouse')
const medical = process.argv.includes('--medical')
const tunnel = process.argv.includes('--tunnel')
const light = process.argv.includes('--lighthouse')
const cabin = process.argv.includes('--cabin')
const defaultFolder = pier ? '06D2' : maintenance ? '06D1' : terminal ? '06C' : waterfront ? '06B' : '06A'
const folder = cabin ? '06E4' : light ? '06E3' : tunnel ? '06E2' : medical ? '06E1' : defaultFolder
const stage = process.argv[2] ?? 'after'
assert(/^[\w-]+$/.test(stage))
const out = 'tests/results/' + folder + '-' + stage + '/'
await mkdir('tests/results', { recursive: true })
await mkdir(out, { recursive: stage !== 'before' })
const save = (name, value) => writeFile(out + name + '.json', JSON.stringify(value, null, 2))
const sizes = { web: 0, glb: 0, count: 0, offline: (await stat('dist/Last-Ferry.html')).size }
for (const file of await readdir('dist', { recursive: true })) {
  const f = await stat('dist/' + file)
  if (!f.isFile() || file === 'Last-Ferry.html' || file.endsWith('.DS_Store')) continue
  sizes.web += f.size
  if (file.endsWith('.glb')) {
    sizes.glb += f.size
    sizes.count++
  }
}
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
const viewport = { width: 1360, height: 800 }
const errors = []
function monitor(page) {
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
}
try {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  const cold = await browser.newPage({ viewport })
  monitor(cold)
  try {
    await cold.goto(server.resolvedUrls.local[0] + '?test')
    await cold.waitForSelector('#start')
    sizes.cold = await cold.evaluate(() => {
      if (window.game || window.layout) throw Error('production test API')
      const entries = [
        ...performance.getEntriesByType('navigation'),
        ...performance.getEntriesByType('resource'),
      ]
      return {
        menuObservedMs: performance.now(),
        requests: entries.length,
        transferBytes: entries.reduce((a, b) => a + b.transferSize, 0),
      }
    })
  } finally {
    await cold.close()
    await server.close()
  }
  const page = await browser.newPage({ viewport })
  monitor(page)
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => (window.game && fn.name === 'draw' ? 0 : raf(fn))
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject()
  })
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.game)
  const device = await page.evaluate(() => {
    game.start(0, 650)
    Object.assign(game.settings, { adaptive: false, reduce: true, calm: true, preset: 2 })
    game.apply()
    e.renderer.info.autoReset = false
    const gl = e.renderer.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
  })
  const metrics = {
    viewport,
    device,
    cpu: cpus()[0].model,
    system: platform() + ' ' + release(),
    chrome: browser.version(),
    sizes,
    stats: [],
  }
  console.log(metrics)
  await save('metrics', metrics)
  const navigationArea = cabin ? 'cabin' : light ? 'lighthouse' : tunnel ? 'tunnel' : ''
  const navigation = await page.evaluate((navigationArea) => {
    const { sites, obstacles, blocked, clear } = layout
    const routes = []
    for (const [id, x, z] of [
      ['fuse', -56, 22],
      ['parcel', 70, 47],
      ['drugs70', 70, 47],
      ['ice70', 70, 47],
      ['belt', 46, 58],
    ]) {
      const site = sites[id],
        from = { x, z }
      const line = path(from, site, 0.41, site.radius - 0.24),
        p = line.at(-1)
      if (!p || !clear(p.x, p.z, site.x, site.z, 0.021, id) || !path(p, from, 0.41).length) throw Error(id)
      routes.push({ site, line })
    }
    if (blocked(70, 44) || !blocked(73, 44) || clear(73, 46, 73, 42) || !clear(70, 46, 70, 42))
      throw Error('pharmacy opening')
    if (navigationArea === 'tunnel') {
      for (const id of ['tunnel', 'tunnel2', 'backWest', 'backEast']) {
        const site = sites[id]
        if (blocked(site.to.x, site.to.z)) throw Error('passage landing: ' + id)
        routes.push({ site })
      }
      for (const [from, id] of [
        ['tunnel', 'tunnelDoc'],
        ['tunnel', 'backEast'],
        ['tunnel2', 'backWest'],
        ['tunnel2', 'buried'],
      ]) {
        const site = sites[id]
        const line = path(sites[from].to, site, 0.41, site.radius - 0.24)
        const p = line.at(-1)
        if (!p || !clear(p.x, p.z, site.x, site.z, 0.021, id)) throw Error(id)
        routes.push({ from, site, line })
      }
    }
    if (navigationArea === 'lighthouse') {
      for (const [id, x, z] of [
        ['watch', 79, -15],
        ['climb', 73, 1],
        ['radio', 132, -32.34],
        ['down', 132, -46],
      ]) {
        const site = sites[id]
        const line = path({ x, z }, site, 0.41, site.radius - 0.22)
        const p = line.at(-1)
        if (!p || !clear(p.x, p.z, site.x, site.z, 0.021, id) || (site.to && blocked(site.to.x, site.to.z)))
          throw Error('Lighthouse approach: ' + id)
        routes.push({ site, line })
      }
    }
    if (navigationArea === 'cabin') {
      for (const id of ['board', 'ashore', 'ledger', 'bridge', 'leave']) {
        const site = sites[id]
        if (site.to && blocked(site.to.x, site.to.z)) throw Error('Ferry landing: ' + id)
        routes.push({ site })
      }
      if (!blocked(132, -7) || path(sites.board.to, sites.leave, 0.41, 2.7).length)
        throw Error('Bridge access while closed')
      for (const flags of [[], ['lin'], ['mei'], ['lin', 'mei']]) {
        w.sync([...flags, 'bridge'])
        for (const id of ['ashore', 'ledger', 'leave']) {
          const site = sites[id]
          const line = path(sites.board.to, site, 0.41, site.radius - 0.22)
          const p = line.at(-1) ?? sites.board.to
          if (layout.distance(p, site) > site.radius - 0.22 || !clear(p.x, p.z, site.x, site.z, 0.021, id))
            throw Error('Ferry approach: ' + id)
          routes.push({ flags, id, line })
        }
      }
      w.sync(game.s.flags)
    }
    return { routes, obstacles, order: Object.keys(sites), caches: game.s.caches }
  }, navigationArea)
  await save('navigation', navigation)
  if (stage !== 'before')
    assert.deepEqual(
      navigation,
      JSON.parse(await readFile('tests/results/' + folder + '-before/navigation.json', 'utf8')),
    )
  const medicalViews = {
    arrival: [1.9, 1.65, 24, 0.11, 0.032],
    recorder: [-8.25, 1.65, 3.45, -0.85, -0.2],
    rescue: [4.46, 1.65, 4.6, -0.45, -0.06],
    firelane: [8.5, 1.65, -8.6, 1.24, -0.07],
  }
  const tunnelViews = {
    span: [132, 1.64, 60, 0, -0.035],
    east: [132, 1.64, 34, 0.03, -0.05],
    west: [132, 1.64, 55.8, Math.PI, -0.05],
    tide: [130.45, 1.64, 52.65, 1.36, -0.19],
  }
  const lightViews = {
    headland: [3, 1.64, -13, -1.514, 0.21],
    approach: [73.9, 1.64, -2.4, 0.045, 0.43],
    stair: [132, 1.64, -33.6, 0, 0.2],
    radio: [133.53, 5.64, -45.8, 0.44, 0.08],
    'radio-confirmed': [133.53, 5.64, -45.8, 0.44, 0.08],
    watch: [74.45, 1.64, -27.25, -0.71, -0.21],
  }
  const cabinArrival = [132, 1.64, 14.65, 0, 0.025]
  const cabinViews = {
    cabin: cabinArrival,
    'cabin-lin': cabinArrival,
    'cabin-mei': cabinArrival,
    'cabin-both': cabinArrival,
    ledger: [127.25, 1.64, 11.75, 1.24, -0.14],
    seats: [132.3, 1.59, 7.58, -1.01, -0.18],
    bridge: [133.15, 1.64, -9.85, 0.36, -0.045],
  }
  const poses = pier
    ? pierViews
    : maintenance
      ? {
          door: [-56, 1.64, 21.8, -0.13, -0.08],
          desk: [-52.56, 1.64, 18.43, -0.79, -0.21],
          racks: [-53.4, 1.64, 10, 0.52, -0.04],
          bay: [-59, 1.64, 2.1, 0.18, -0.12],
          panel: [-60.68, 1.55, -1.34, -0.36, -0.26],
        }
      : terminal
        ? terminalViews
        : waterfront
          ? waterfrontViews
          : {
              ...areas,
              '07-Tunnel': [132, 1.64, 60, 0, 0.02],
              '08-Cabin': [132, 1.64, 12.6, 0, 0.02],
              'warehouse-far': [-56, 1.64, 12, 0.26, -0.02],
              'warehouse-mid': [-59.6, 1.64, 1.5, 0.09, -0.12],
              'warehouse-near': [-58.79, 1.48, -1.62, 0.83, -0.21],
              'warehouse-base': [-60.68, 1.26, -1.64, -0.39, -0.64],
              'pharmacy-far': [71, 1.64, 61, 0.07, 0.06],
              'pharmacy-mid': [69, 1.64, 50, -0.22, 0.03],
              'pharmacy-near': [71.25, 1.64, 45.65, -0.89, 0.12],
              'pharmacy-road': [72.25, 1.64, 48.8, 0.58, -0.45],
              'pharmacy-inside': [74, 1.64, 42.25, 2.65, 0.06],
            }
  const shots = {}
  const shotPoses = cabin
    ? cabinViews
    : light
      ? lightViews
      : tunnel
        ? tunnelViews
        : medical
          ? medicalViews
          : poses
  for (const [name, pose] of Object.entries(shotPoses)) {
    const sample =
      cabin ||
      light ||
      tunnel ||
      medical ||
      (pier && !name.includes('-')) ||
      maintenance ||
      terminal ||
      waterfront ||
      /^(warehouse|pharmacy)/.test(name)
    for (const [preset, torch] of sample
      ? [
          [2, 1.55],
          [2, 0],
          [0, 1.55],
          [0, 0],
        ]
      : [[2, pier ? 0 : 0.84]]) {
      const key = name + '-' + preset + '-' + torch
      shots[key] = await page.evaluate(
        ({ pose, preset, torch, state, lighthouse, ship }) => {
          if (state !== undefined) {
            const flags = (game.s.flags = [])
            if (state) flags.push('orders', 'west', 'east', 'grid')
            if (['open', 'backup', 'return'].includes(state)) flags.push('radio')
            game.s.blackout = state === 'trip' || state === 'backup' ? 12 : 0
            w.sync(flags)
          }
          if (lighthouse) {
            game.s.flags = ['grid', 'array', 'tape']
            if (lighthouse === 'radio-confirmed') game.s.flags.push('radio')
            w.sync(game.s.flags)
          }
          if (ship) {
            game.s.flags = ['grid', 'radio', 'board']
            if (ship === 'bridge') game.s.flags.push('bridge')
            if (ship === 'cabin-lin' || ship === 'cabin-both') game.s.flags.push('lin')
            if (ship === 'cabin-mei' || ship === 'cabin-both') game.s.flags.push('mei')
            w.sync(game.s.flags)
          }
          game.shot = true
          document.querySelector('#hud').hidden = true
          game.settings.preset = preset
          game.apply()
          const [x, y, z, yaw, pitch] = pose
          e.camera.position.set(x, y, z)
          e.camera.rotation.set(pitch, yaw, 0, 'YXZ')
          game.time = 2.35
          game.weather = 0
          game.rainfall = 1
          const u = e.uniforms
          u.torch.value = torch
          u.shelter.value = +layout.indoors(e.camera.position)
          u.haze.value = u.shelter.value ? 0.56 : 1
          const info = e.renderer.info
          info.reset()
          game.frame(0)
          return {
            pose,
            preset,
            torch,
            time: game.time,
            weather: game.weather,
            rain: game.rainfall,
            haze: u.haze.value,
            shelter: u.shelter.value,
            buffer: u.resolution.value.toArray(),
            calls: info.render.calls,
            triangles: info.render.triangles,
            programs: info.programs.length,
          }
        },
        {
          pose,
          preset,
          torch,
          state: pier ? (name.split('-')[1] ?? '') : undefined,
          lighthouse: light ? name : '',
          ship: cabin ? name : '',
        },
      )
      await page.screenshot({ path: out + key + '.png' })
    }
  }
  await save('shots', shots)
  assert.deepEqual(errors, [])
  const routes = pier
    ? ['pier']
    : maintenance
      ? ['maintenance']
      : terminal
        ? ['hall', 'office']
        : waterfront
          ? ['street', 'pharmacy', 'interior']
          : ['warehouse', 'pharmacy']
  if (process.argv[3] !== 'quick')
    for (const [route, preset] of [
      ['dock', 0],
      ['dock', 1],
      ['dock', 2],
      ['dock', 3],
      ...(cabin
        ? ['cabin']
        : light
          ? ['lighthouse']
          : tunnel
            ? ['tunnel']
            : medical
              ? ['medical']
              : routes
      ).map((name) => [name, 2]),
    ]) {
      const result = await page.evaluate(
        async ({ route, preset }) => {
          const dock = route === 'dock'
          game.shot = false
          game.start(dock ? 1 : 0, dock ? 468 : 650)
          document.querySelector('#hud').hidden = false
          game.settings.preset = preset
          game.apply()
          game.s.immune = 90
          game.time = 2.35
          if (route === 'pier') {
            game.s.flags.push('west', 'east', 'orders', 'grid')
            w.sync(game.s.flags)
          }
          if (route === 'office') {
            game.s.flags.push('log', 'office')
            w.sync(game.s.flags)
          }
          if (route === 'cabin') {
            game.s.flags.push('grid', 'radio', 'board', 'bridge', 'lin', 'mei')
            w.sync(game.s.flags)
          }
          if (dock) game.s.pos = { x: 4, z: -45 }
          else game.s.torch = 1
          const info = e.renderer.info
          const render = (i, t, dt) => {
            const a = (t * Math.PI) / 5
            if (dock) game.s.yaw = i < 0 ? 0 : Math.sin(i * 0.069) * 0.48
            else if (route === 'cabin') {
              const f = Math.min(t / 30, 1)
              game.s.pos = { x: 132 + 0.2 * Math.sin(a), z: 12.6 - 23.45 * f }
              game.s.yaw = Math.sin(a) * 0.6
              game.s.pitch = -0.08
            } else if (route === 'lighthouse') {
              if (t < 15) {
                game.s.pos = { x: 73 + 0.55 * Math.sin(a), z: 5 - t * 1.06 }
                game.s.yaw = Math.sin(a) * 0.23
                game.s.pitch = 0.27
              } else {
                game.s.pos = { x: 132, z: -32.34 - Math.min(14.25, (t - 15) * 1.03) }
                game.s.yaw = Math.sin(a) * 0.13
                game.s.pitch = 0.1
              }
            } else if (route === 'tunnel') {
              const f = Math.min(t / 30, 1)
              game.s.pos = { x: 132 - 1.9 * Math.sin(f * Math.PI) ** 2, z: 60 - 31 * f }
              game.s.yaw = Math.sin(a) * 0.32
              game.s.pitch = -0.07
            } else if (route === 'medical') {
              // Across the apron, through Tent 01 and out to the tunnel approach.
              const nodes = [
                [1, 22],
                [-2.6, 18],
                [-2.6, 12],
                [-9, 10],
                [-9, -3],
                [-10, -12],
              ]
              const segment = Math.min((t / 30) * (nodes.length - 1), nodes.length - 1.0001)
              const index = Math.floor(segment),
                f = segment - index
              const [x, z] = nodes[index],
                [X, Z] = nodes[index + 1]
              game.s.pos = { x: x + (X - x) * f, z: z + (Z - z) * f }
              game.s.yaw = Math.atan2(x - X, z - Z) + 0.43 * Math.sin(a)
              game.s.pitch = -0.055
            } else if (route === 'pier') {
              const t = (1 - Math.cos(a / 3)) / 2
              game.s.pos = { x: -41 + 43 * t, z: -49 - 2 * t - 18 * t ** 3 }
              game.s.yaw = -0.86 + 0.77 * Math.sin(a + 0.4)
              game.s.pitch = 0.085
            } else if (route === 'maintenance') {
              // Cross the receiving lane, walk past the truck, turn towards the panel.
              const t = (1 - Math.cos(a / 3)) / 2
              game.s.pos = { x: -56 + 3 * Math.sin(t * Math.PI) - 4 * t ** 4, z: 21 - 22 * t }
              game.s.yaw = -0.5 + 1.2 * Math.sin(t * 2.65)
              game.s.pitch = -0.13
            } else if (route === 'hall') {
              game.s.pos = { x: 0, z: 61.5 + 8.5 * Math.cos(a) }
              game.s.yaw = 1.28 * Math.sin(a)
              game.s.pitch = 0.06
            } else if (route === 'office') {
              game.s.pos = { x: 12.96, z: 59.5 + 4.6 * Math.cos(a) }
              game.s.yaw = Math.sin(a) * 0.68
              game.s.pitch = -0.06
            } else if (route === 'street') {
              const phase = a / 3
              game.s.pos = { x: 46 + 25 * Math.sin(phase), z: 59.5 + 1.2 * Math.cos(phase) }
              game.s.yaw = -0.83 * Math.cos(phase)
              game.s.pitch = 0.06
            } else if (route === 'interior') {
              game.s.pos = { x: 69.5 + 0.65 * Math.sin(a), z: 39 + 5 * Math.cos(a) }
              game.s.yaw = Math.sin(a) * 0.78
              game.s.pitch = -0.06
            } else {
              const warehouse = route === 'warehouse'
              game.s.pos = warehouse
                ? { x: -60 + 1.3 * Math.sin(a), z: 1 + 2.5 * Math.cos(a) }
                : { x: 70 + 3.7 * Math.sin(a), z: 48 + 2.6 * Math.cos(a) }
              game.s.yaw = Math.sin(a) * (warehouse ? 0.41 : 0.71)
              game.s.pitch = warehouse ? -0.18 : -0.12
            }
            info.reset()
            game.frame(Math.min(0.25, dt))
          }
          const frame = () => new Promise(requestAnimationFrame)
          for (let i = 0; i < (dock ? 10 : 120); i++) {
            await frame()
            render(-1, i / 12, 1 / 60)
          }
          const times = []
          let calls = 0,
            triangles = 0
          const start = performance.now()
          let prev = start
          while (dock ? times.length < 90 : prev - start < 30000) {
            await frame()
            const now = performance.now()
            render(times.length, (now - start) / 1000, (now - prev) / 1000)
            calls += info.render.calls
            triangles += info.render.triangles
            times.push(now - prev)
            prev = now
          }
          if (game.state !== 'running') throw Error(game.state)
          const n = times.length
          return {
            route,
            preset,
            buffer: e.uniforms.resolution.value.toArray(),
            duration: prev - start,
            frames: n,
            fps: (n * 1000) / (prev - start),
            p95: times.sort((a, b) => a - b)[Math.ceil(n * 0.95) - 1],
            calls: calls / n,
            triangles: triangles / n,
          }
        },
        { route, preset },
      )
      console.log(result)
      metrics.stats.push(result)
      await save('metrics', metrics)
    }
  if (waterfront && stage !== 'before') await save('walk', await checkWaterfront(page, out))
  if (
    stage !== 'before' &&
    !waterfront &&
    !terminal &&
    !maintenance &&
    !pier &&
    !medical &&
    !tunnel &&
    !light &&
    !cabin
  ) {
    const variants = await page.evaluate(() => {
      for (const name of ['PharmacyGlass', 'PharmacyApron', 'FuseBay']) {
        const mesh = w.group.getObjectByName(name)
        if (mesh.layers.mask !== (name === 'FuseBay' ? 5 : 2)) throw Error('render layers: ' + name)
        if (!mesh.geometry.attributes.uv.array.every(Number.isFinite)) throw Error('UV: ' + name)
      }
      return e.renderer.info.programs
        .map((p) => p.name)
        .filter((name) => ['WeatheredSolid', 'WetAsphalt', 'Condensation'].includes(name))
        .sort()
    })
    assert.deepEqual(variants, ['Condensation', 'WeatheredSolid', 'WeatheredSolid', 'WetAsphalt'])
    // Start outside interaction range. Approach with real keys and only pick
    // up on a sustained hold, keeping normal HUD, collisions, AI and arms.
    const pickups = []
    for (const [id, x, z] of [
      ['fuse', -60, 2.8],
      ['parcel', 69, 47],
    ]) {
      await page.evaluate(
        ({ x, z }) => {
          game.shot = false
          game.start(0, 650)
          game.settings.preset = 2
          game.apply()
          game.s.pos = { x, z }
          game.s.yaw = 0
          game.s.pitch = -0.13
          document.querySelector('#hud').hidden = false
          if (layout.blocked(x, z)) throw Error('start blocked')
          game.frame(0)
        },
        { x, z },
      )
      await page.keyboard.press('f')
      await page.keyboard.down('w')
      await page.evaluate(async (id) => {
        const target = layout.sites[id]
        for (let i = 0; i < 400 && game.s.pos.z > target.z + 1.86; i++) {
          await new Promise(requestAnimationFrame)
          game.frame(1 / 60)
        }
        if (game.s.torch !== 2 || game.nearby()?.id !== id) throw Error('approach ' + id)
      }, id)
      await page.keyboard.up('w')
      await page.keyboard.down('e')
      const advance = (n) =>
        page.evaluate(async (n) => {
          for (let i = 0; i < n; i++) {
            await new Promise(requestAnimationFrame)
            game.frame(1 / 60)
          }
        }, n)
      await advance(29)
      assert(await page.evaluate((id) => game.progress > 0.5 && !game.s.flags.includes(id), id))
      await page.screenshot({ path: out + id + '-hold.png' })
      await advance(26)
      await page.keyboard.up('e')
      pickups.push(
        await page.evaluate((id) => {
          if (!game.s.flags.includes(id) || w.indicators.get(id).visible) throw Error('pickup ' + id)
          return { id, pos: game.s.pos, metres: game.s.stats.metres }
        }, id),
      )
      await page.screenshot({ path: out + id + '-taken.png' })
    }
    await save('checks', { variants, pickups })
    console.log({ variants, pickups })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
