import * as T from 'three'
import { Batch, type Point } from '../graphics/models'
import { decals } from '../graphics/environment'
import { rng } from '../graphics/render'
import { SurfaceBatch } from '../graphics/weathering'
import type { DistrictMaterials } from './surfaces'
import { StreetPrint } from './streetPrint'
import type { World } from './world'
import { dressPharmacy } from './pharmacy'

const iron = '263842',
  silver = '8c9899',
  jade = '166459',
  half = Math.PI / 2

// Low kerbs remain traversable. Each pair of runs falls toward the grate,
// leaving a level opening at shop entrances and across the side street.
function gutters(w: World, materials: DistrictMaterials) {
  const curb = new SurfaceBatch(),
    pools = new SurfaceBatch(),
    grates = new Batch()
  const r = rng(639)
  const spans = [
    [28, 50.3],
    [41.7, 57.35],
    [50.3, 57.35],
    [64.8, 48.7],
    [75.2, 48.7],
    [55, 63.1],
  ]
  for (const [x, z] of spans) {
    const sign = z > 61 ? -1 : 1
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const dx = side * (0.54 + j * 1.06)
        curb.surface(
          new T.BoxGeometry(1.045, 0.11, 0.32),
          new T.Matrix4().makeTranslation(x + dx, 0.021 + 0.014 * j, z),
          '96968b',
          'Concrete',
        )
        if (j === 2) grates.box([x + dx, 0.106, z], [0.72, 0.006, 0.26], 'c99b42')
      }
    }
    const center = z + sign * 0.43
    grates.box([x, 0.013, center], [1.16, 0.022, 0.51], '10191d')
    for (const s of [-1, 1]) grates.box([x, 0.031, center + s * 0.228], [1.18, 0.035, 0.04], silver)
    for (let j = -8; j <= 8; j++) grates.box([x + j * 0.068, 0.035, center], [0.033, 0.031, 0.438], iron)
    for (let j = 0; j < 14; j++)
      grates.box(
        [x + (r() - 0.5) * 1.42, 0.053, center + (r() - 0.5) * 0.54],
        [0.042, 0.008, 0.084],
        j % 2 ? '886739' : '63513b',
        r() * 3,
      )
    pools.surface(
      new T.PlaneGeometry(7, 2.45),
      new T.Matrix4().makeRotationX(-half).setPosition(x, 0, center + sign * 0.18),
      '383d40',
      'Asphalt',
    )
  }
  // Shared drainage mask, independent of the medicine shop's footprint trail.
  const marks = decals(
    -3.5,
    -1.225,
    7,
    2.45,
    (c) => {
      c.globalCompositeOperation = 'multiply'
      c.fillStyle = '#9ebccc'
      c.fillRect(-1.63, -0.24, 2.67, 0.96)
      for (let j = 0; j < 235; j++) {
        const x = (r() - 0.5) * 5
        c.beginPath()
        c.ellipse(
          x,
          (r() - 0.5) * (0.8 - Math.abs(x) * 0.22),
          0.08 + r() * 0.36,
          0.015 + r() * 0.115,
          0,
          0,
          Math.PI * 2,
        )
        c.fillStyle = '#cf56da5c'
        c.fill()
      }
    },
    256,
  )
  const road = materials.asphalt(marks)
  const puddles = pools.build(road)
  puddles.layers.set(1)
  puddles.renderOrder = -1
  const drain = grates.build(w.e.metal)
  drain.layers.set(1)
  w.group.add(drain, puddles, curb.build(materials.solid))
  w.effects.push(() => {
    const eye = w.e.camera.position
    const near = spans.some(([x, z]) => Math.hypot(eye.x - x, eye.z - z) < 31)
    drain.visible &&= near
    puddles.visible &&= near
  })
}

function blocks(w: World, prints: StreetPrint, materials: DistrictMaterials) {
  const render = new SurfaceBatch(),
    fixed = new Batch(),
    trim = new Batch()
  function panel(p: Point, size: Point, color: string, finish: 'Metal' | 'Plaster' | 'Concrete') {
    render.surface(new T.BoxGeometry(...size), new T.Matrix4().makeTranslation(...p), color, finish)
  }
  function compressor(x: number, y: number, z: number, dir: number) {
    const face = z + dir * 0.223
    trim.box([x, y, z], [1.18, 0.63, 0.44], 'a8afa7')
    trim.rod([x - 0.19, y, face], [x - 0.19, y, face + dir * 0.023], 0.51, iron, 16)
    for (let j = -3; j <= 3; j++)
      trim.box([x - 0.19, y + j * 0.061, face + dir * 0.035], [0.54, 0.018, 0.017], silver)
    for (let j = 0; j < 4; j++) trim.box([x + 0.32, y - 0.18 + j * 0.08, face], [0.29, 0.031, 0.02], iron)
    trim.box([x + 0.32, y + 0.17, face], [0.27, 0.08, 0.024], jade)
  }
  function wire(a: Point, b: Point, sag: number) {
    let last = a
    for (let j = 1; j <= 14; j++) {
      const t = j / 14
      const next: Point = [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ]
      fixed.rod(last, next, 0.044, '141f24')
      last = next
    }
  }
  // Two distinct rooflines, set back clear of Tide Mart's fascia and vents.
  for (const [x, z, width, floors, color] of [
    [46, 52, 15, 1, '716555'],
    [70, 43, 15.8, 2, '758482'],
  ] as const) {
    const mart = x === 46
    const height = floors * 3.08
    panel([x, 4.72 + height / 2, z - 5], [width, height, 10], color, 'Plaster')
    fixed.box([x, 4.79 + height, z - 5], [width + 0.34, 0.26, 10.4], iron)
    fixed.box([x, 5.03 + height, z - 4], [width, 0.31, 0.2], silver)
    for (let row = 0; row < floors; row++) {
      const y = 6.43 + row * 3.08
      const sideX = x - width / 2
      for (const Z of [z - 2, z - 5, z - 8]) {
        fixed.box([sideX - 0.03, y, Z], [0.11, 1.58, 1.71], iron)
        prints.add(Z === z - 5 ? 'blind' : 'curtain', sideX - 0.094, y, Z, 1.58, 1.41, -half)
        trim.box([sideX - 0.109, y, Z], [0.05, 1.54, 0.062], silver)
        trim.box([sideX - 0.126, y - 0.82, Z], [0.29, 0.084, 1.85], silver)
      }
      fixed.box([x, y - 1.19, z + 0.08], [width, 0.16, 0.29], mart ? iron : jade)
      for (let j = -2; j <= 2; j++) {
        const X = x + j * 2.88
        fixed.box([X, y, z + 0.035], [2.19, 1.61, 0.12], iron)
        const tile = (row + j + 4) % 3 === 0 ? 'blind' : 'curtain'
        if (j !== 1 || row) prints.add(tile, X, y, z + 0.104, 2.04, 1.44)
        trim.box([X, y, z + 0.119], [0.069, 1.52, 0.079], silver)
        trim.box([X, y + 0.39, z + 0.119], [2.13, 0.048, 0.07], silver)
        trim.box([X, y - 0.83, z + 0.14], [2.3, 0.092, 0.36], silver)
        if ((j === -2 || j === 1) && !row) {
          compressor(X, y - 0.393, z + 0.35, 1)
          for (const s of [-1, 1]) trim.box([X + s * 0.51, y - 0.75, z + 0.46], [0.063, 0.108, 0.88], iron)
        }
      }
    }
    for (const side of [-1, 1]) {
      const X = x + side * (width / 2 - 0.36)
      const front = mart ? 55.15 : 44.31
      const high = 4.83 + height
      fixed.rod([X, high, z + 0.24], [X, 5.1, z + 0.24], 0.134, silver, 8)
      fixed.rod([X, 5.1, z + 0.24], [X, 4.94, front], 0.134, silver, 8)
      fixed.rod([X, 4.94, front], [X, 0.21, front], 0.134, silver, 8)
      fixed.rod([X, 0.21, front], [X, 0.11, front + 0.27], 0.135, iron, 8)
      for (const y of [0.36, 1.53, 3.64, 4.87]) trim.box([X, y, front], [0.222, 0.064, 0.204], iron)
    }
    wire([x - 7, 7.92, z + 0.34], [x + 7, 7.92, z + 0.34], 0.48)
    wire([x - 7, 7.85, z + 0.35], [x + 7, 7.85, z + 0.35], 0.59)
  }
  wire([53.2, 7.62, 52], [62.5, 8.05, 43.3], 1.28)
  wire([53.2, 7.46, 52], [62.5, 8.01, 43.3], 1.45)
  // Silhouettes and service balconies break up the existing apartment row.
  for (let i = 0; i < 10; i++) {
    const x = 24 + 5.35 * i
    const roof = 13 + ((i * 7) % 11)
    fixed.box([x, roof / 2, 88], [5.31, roof, 7], iron)
    if (i % 2) {
      fixed.rod([x, roof, 88], [x, roof + 3.41, 88], 0.084, silver)
      for (const y of [2.4, 3.14]) fixed.box([x, roof + y, 88], [2.5, 0.057, 0.074], silver)
    } else fixed.rod([x, roof, 88], [x, roof + 2.1, 88], 2.38, '475456', 10)
    const X = -83 + (20 + i) * 5.35
    fixed.box([X, 3.12, 78.72], [5.29, 0.23, 0.54], iron)
    fixed.box([X, 1.46, 78.92], [4.86, 2.91, 0.14], '20333d')
    for (let j = 0; j < 12; j++) trim.box([X, 0.19 + j * 0.235, 78.83], [4.73, 0.042, 0.085], '526065')
    if (i % 2 === 0) compressor(X, 5.41, 78.79, -1)
    if (i) wire([X - 5.35, 6.82, 78.64], [X, 6.82, 78.64], 0.56)
  }

  // Route markers face approaching players, with posts anchored to existing fixtures.
  fixed.box([8, 3.86, 46.86], [0.146, 1.36, 4.08], iron)
  prints.add('exit', 7.919, 3.86, 46.86, 4, 1.31, -half)
  fixed.box([37.79, 2.49, 52.31], [0.12, 1.53, 4.56], iron)
  prints.add('turn', 37.72, 2.49, 52.31, 4.5, 1.48, -half)
  prints.add('wall', 37.82, 2.19, 45.7, 6.45, 2.7, -half)
  prints.add('wall', 54.18, 2.19, 47.1, 6.45, 2.7, half)
  prints.add('schedule', 30.97, 0.806, 46.11, 0.511, 0.7)
  // Projecting dispensary cross visible from the alley and the bus lane.
  for (const s of [-1, 1]) {
    const x = 70 + s * 6.05
    panel([x, 4.61, 44.4], [1.72, 1.72, 0.44], iron, 'Metal')
    prints.add('cross', x, 4.61, 44.633, 1.59, 1.59)
    panel([x, 1.92, 44.181], [2.78, 3.84, 0.044], '71867d', 'Plaster')
    for (let j = 0; j < 4; j++) fixed.box([x, 0.15 + 0.25 * j, 44.23], [2.77, 0.239, 0.039], jade)
  }
  for (const z of [32, 33.5, 35]) {
    fixed.box([61.8, 2.41, z], [0.1, 1.88, 1.28], iron)
    prints.add('blind', 61.74, 2.41, z, 1.14, 1.73, -half)
  }
  for (const z of [37.4, 40.2]) {
    fixed.rod([61.77, 0.11, z], [61.77, 4.71, z], 0.12, silver, 8)
    for (let j = 0; j < 4; j++) trim.box([61.77, 0.32 + j * 1.33, z], [0.21, 0.059, 0.181], iron)
  }
  prints.add('poster', 61.82, 2.16, 38.74, 1.39, 1.97, -half)
  fixed.box([62.68, 5.8, 45.43], [0.28, 2.12, 2.13], iron)
  for (const y of [5.1, 6.5]) fixed.box([62.68, y, 43.75], [0.14, 0.12, 1.63], silver)
  for (const s of [-1, 1]) prints.add('cross', 62.68 + s * 0.15, 5.8, 45.43, 2, 2, s * half)
  prints.add('poster', 75.99, 2.09, 44.235, 1.1, 1.53)
  const fittings = trim.build(w.e.metal)
  const signs = prints.build()
  fittings.layers.set(1)
  w.group.add(render.build(materials.solid), fixed.build(w.e.metal), fittings, signs)
  w.effects.push(() => {
    const eye = w.e.camera.position
    signs.visible &&= Math.abs(eye.x - 44) < 68 && Math.abs(eye.z - 49) < 58
    fittings.visible &&= Math.abs(eye.x - 51) < 49 && Math.abs(eye.z - 60) < 36
  })
}

export function waterfront(w: World, materials: DistrictMaterials) {
  const prints = new StreetPrint()
  blocks(w, prints, materials)
  gutters(w, materials)
  dressPharmacy(w, prints, materials)
}
