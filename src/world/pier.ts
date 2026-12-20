import * as T from 'three'
import { Batch, modelRoot, type Point } from '../graphics/models'
import { SurfaceBatch } from '../graphics/weathering'
import { bounds } from './layout'
import { pierPrint } from './pierPrint'
import type { DistrictMaterials } from './surfaces'
import type { World } from './world'

const half = Math.PI / 2
const iron = '192a34',
  steel = '819497',
  ochre = 'dc952c',
  red = 'b13c24',
  teal = '1b6870'
type Ink = ReturnType<typeof pierPrint>

function freight(w: World, ink: Ink) {
  // Preserve the footprint and prop order. The low-detail containers keep
  // the same colour blocks once the serials are too small to read.
  for (const [i, x] of [-78, -47, -34, 15, 27, 59].entries()) {
    const west = x < 0
    const yard = new Batch()
    for (const j of [0, 1]) {
      const y = 2.66 * j
      w.prop('Freight', x, -39, 0, west ? (j ? 'b4662f' : '934228') : j ? '28777a' : '234766', y, !j)
      for (const s of [-1, 1]) {
        ink.add('box' + (i * 2 + j), x, y + 2.14, -39 + s * 6.19, 1.97, 0.49, s < 0 ? Math.PI : 0)
        const z = j ? -39 : -39 + s * 3.71
        const width = j ? 4.26 : 2.25
        ink.add('box' + (i * 2 + j), x + s * 1.236, y + 1.51, z, width, width / 4, s * half)
        yard.box([x + s * 1.224, y + 1.46, z], [0.017, width / 4 + 0.16, width + 0.15], west ? ochre : teal)
        if (!j)
          for (let k = 0; k < 3; k++)
            yard.box(
              [x + s * 1.226, 1.32, -41.7 + s * 0.44 * k],
              [0.015, 2.34, 0.24],
              west ? ochre : '64b7b0',
            )
      }
    }
    for (const s of [-1, 1]) {
      yard.box([x + s * 1.44, 0.014, -39], [0.16, 0.018, 12.9], west ? ochre : teal)
      for (let j = 0; j < 6; j++)
        yard.box(
          [x + s * (0.2 + 0.46 * j), 0.013, -32.26],
          [0.22, 0.019, 0.64],
          west ? ochre : '70bbb8',
          0.43,
        )
    }
    if (i === 1 || i === 2) {
      const edge = x + (i === 1 ? 1 : -1)
      yard.box([edge, 5.78, -33.46], [0.08, 1.08, 0.08], steel)
      yard.box([edge, 6.28, -33.46], [1.63, 0.23, 0.47], iron)
      yard.box([edge, 6.15, -33.46], [1.5, 0.054, 0.38], 'Lffe2a6')
      w.lamp(edge, 6.08, -32.38, 0xffb962, 10, '', 2.2, 42).scale.set(1.56, 0.36, 1)
    }
    const marks = ink.build(),
      paint = yard.build(w.e.metal)
    for (const mesh of [marks, paint]) mesh.layers.set(1)
    w.group.add(marks, paint)
    w.effects.push(() => {
      const p = w.e.camera.position
      const near = Math.hypot(p.x - x, p.z + 39) < (w.e.low ? 32 : 48)
      marks.visible &&= near
      paint.visible &&= near
    })
    w.prop('Crate', x + 2, -31.5)
    w.prop('Forklift', x - 3.7, -44, 0.264)
  }
}

function orderDesk(w: World, ink: Ink) {
  const b = new Batch()
  for (const x of [-40.05, -37.95]) {
    b.box([x, 1.56, -57.41], [0.058, 3.12, 0.058], steel)
    b.box([x, 2.94, -57], [0.066, 0.07, 1.11], iron)
  }
  b.box([-39, 3.05, -57], [2.54, 0.17, 1.19], teal)
  b.box([-39, 2.92, -57], [1.84, 0.054, 0.12], 'Lffdc9d')
  b.box([-39, 2.42, -57.39], [2.08, 0.91, 0.09], iron)
  ink.add('order', -39, 2.42, -57.337, 1.73, 0.86)
  ink.add('order', -39, 2.42, -57.443, 1.73, 0.86, Math.PI)
  // A sloping clipboard facing the main approach, with a steel spring clip.
  const angle = -0.94
  b.add(
    new T.BoxGeometry(0.436, 0.58, 0.044).rotateX(angle),
    new T.Matrix4().makeTranslation(-39, 1.14, -56.91),
    red,
  )
  ink.add('sheet', -39, 1.164, -56.891, 0.389, 0.517, 0, angle)
  b.box([-39, 1.315, -57.105], [0.139, 0.04, 0.065], steel)
  b.box([-39, 1.012, -57.06], [0.079, 0.17, 0.074], iron)
  b.box([-39, 0.48, -57], [2.16, 0.74, 0.85], teal)
  for (let j = 0; j < 4; j++)
    b.box([-38.29, 0.974 + 0.04 * j, -57], [0.53, 0.038, 0.37], j % 2 ? iron : ochre, 0.05 * j)
  const paper = ink.build(),
    desk = b.build(w.e.metal)
  paper.layers.set(1)
  w.group.add(paper, desk)
}

function moorings(w: World, panels: SurfaceBatch) {
  const b = new Batch(),
    lines = new Batch()
  const tyre = new T.TorusGeometry(0.51, 0.17, 8, 24)
  const bead = new T.TorusGeometry(0.43, 0.024, 4, 20)
  for (const s of [-1, 1]) {
    // Anchor the lines on the coping, beyond the walkable strip behind the bollards.
    const x = 2 + 9 * s
    b.box([x, 1.25, -75.53], [1.85, 0.21, 0.81], steel)
    for (const dx of [-0.61, 0.61]) {
      b.box([x + dx, 1.52, -75.57], [0.17, 0.59, 0.76], ochre)
      b.rod([x + dx - 0.05, 1.83, -75.57], [x + dx + 0.05, 1.83, -75.57], 1.26, iron, 18)
    }
    b.rod([x - 0.91, 1.83, -75.57], [x + 0.91, 1.83, -75.57], 0.36, steel, 12)
    for (let j = 0; j < 12; j++) {
      const start = x - 0.55 + j * 0.092
      b.rod([start, 1.83, -75.57], [start + 0.084, 1.83, -75.57], 0.81, j % 3 ? '856442' : 'ae8550', 16)
    }
    const cleat = 2 + s * 4.38
    b.rod([cleat, 1.18, -75.49], [cleat, 1.67, -75.49], 0.317, iron, 10)
    b.rod([cleat - 0.34, 1.63, -75.49], [cleat + 0.34, 1.63, -75.49], 0.168, ochre, 10)
    for (const drum of [false, true]) {
      const at = (t: number): Point => [
        (drum ? x : cleat) + s * t * (drum ? 2.2 : 2.64),
        (drum ? 2.22 : 1.5) + (drum ? 0.22 : 0.94) * t - 0.29 * Math.sin(t * Math.PI),
        (drum ? -75.57 : -75.49) - t * 2.53,
      ]
      for (let i = 0; i < 10; i++) lines.rod(at(i / 10), at((i + 1) / 10), 0.094, 'caa677', 7)
    }
    for (let i = 0; i < 6; i++) {
      const X = 2 + s * (3.45 + 2.38 * i)
      panels.surface(
        new T.BoxGeometry(2.34, 1.34, 0.3),
        new T.Matrix4().makeTranslation(X, 0.484, -75.48),
        '818985',
        'Concrete',
      )
      b.box([X, 1.16, -75.48], [2.36, 0.095, 0.4], iron)
      b.add(tyre, new T.Matrix4().makeTranslation(X, 0.59, -75.16), '172126')
      b.add(bead, new T.Matrix4().makeTranslation(X, 0.59, -75.017), '374247')
      for (const k of [-1, 1]) {
        b.rod([X + k * 0.32, 0.94, -75.09], [X + k * 0.52, 1.24, -75.45], 0.057, steel, 6)
        b.box([X + k * 0.61, 1.18, -75.46], [0.28, 0.095, 0.43], ochre)
      }
    }
  }
  const fittings = b.build(w.e.metal),
    ropes = lines.build(w.e.metal)
  ropes.name = 'PierLines'
  fittings.layers.set(1)
  ropes.layers.set(1)
  w.group.add(fittings, ropes)
  w.effects.push(() => {
    const p = w.e.camera.position
    fittings.visible &&= Math.hypot(p.x - 2, p.z + 75) < (w.e.low ? 30 : 48)
    ropes.visible &&= fittings.visible && w.departure === 0
  })
}

export function dressPier(w: World, materials: DistrictMaterials) {
  const ink = pierPrint(),
    panels = new SurfaceBatch(),
    b = new Batch(),
    lights = new Batch()
  const metal = (p: Point, size: Point, color: string) =>
    panels.surface(new T.BoxGeometry(...size), new T.Matrix4().makeTranslation(...p), color, 'Metal')
  orderDesk(w, ink)
  freight(w, ink)
  moorings(w, panels)
  // The grid uses a separate set of lenses from the warehouse's amber cabinet.
  const base = new T.Matrix4().makeTranslation(-12, 0, -52)
  modelRoot('Switchboard').traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const code = o.material.name
    panels.surface(
      o.geometry,
      base.clone().multiply(o.matrixWorld),
      code.startsWith('L') ? iron : code,
      code === '15191b' ? 'Resin' : 'Metal',
    )
  })
  metal([-12, 2.72, -52.15], [3.74, 1.16, 0.28], iron)
  metal([-12, 3.35, -52.08], [3.99, 0.12, 0.72], ochre)
  metal([-12, 1.22, -51.58], [0.46, 0.74, 0.074], ochre)
  ink.add('keys', -12, 1.22, -51.537, 0.402, 0.505)
  b.box([-12, 0.56, -51.672], [1.64, 0.156, 0.15], iron)
  ink.add('stripe', -12, 0.56, -51.59, 1.61, 0.13)
  for (const s of [-1, 1]) {
    b.box([-12 + s * 0.75, 2.08, -52.18], [0.096, 0.44, 0.09], steel)
    b.box([-12 + s * 0.519, 1.23, -51.57], [0.103, 0.45, 0.093], iron)
    b.box([-12 + s * 0.519, 1.29, -51.496], [0.257, 0.073, 0.075], red)
    for (let j = 0; j < 9; j++)
      b.box([-12 + s * 1.15, 0.014, -51.8 + j * 0.215], [0.55, 0.014, 0.104], ochre, 0.36)
    lights.box([-12 + s * 1.64, 2.72, -51.99], [0.061, 0.85, 0.08], 'L8bffde')
  }
  // The original collision posts support the high berth number.
  for (const s of [-1, 1]) {
    const x = 2 + s * 2.33
    metal([x, 4.87, -73], [0.26, 2.28, 0.32], ochre)
    metal([x, 0.47, -73], [0.395, 0.93, 0.412], red)
    for (let j = 0; j < 4; j++) b.box([x, 0.24 + 0.186 * j, -72.781], [0.391, 0.071, 0.032], ochre)
    for (let j = 0; j < 9; j++) {
      const z = -72.21 + j * 1.37
      b.box([x, 0.017, z], [0.167, 0.02, 0.86], steel)
      lights.box([x, 0.036, z], [0.121, 0.021, 0.71], 'L8feaff')
    }
    for (const z of [-74.9, -76.9]) b.box([x, 0.59, z], [0.116, 1.12, 0.11], ochre)
    b.box([x, 3.45, -72.7], [0.39, 1.96, 0.23], iron)
    lights.box([x, 3.49, -72.55], [0.193, 1.73, 0.086], 'L91eaff')
    w.lamp(x, 3.4, -72.32, 0x7eeaff, 9, 'grid', 2.8, 59).scale.set(1.13, 2.3, 1)
  }
  b.box([2, 3.14, -72.85], [4.24, 0.763, 0.23], iron)
  metal([2, 5.37, -73], [4.91, 2.09, 0.26], iron)
  ink.add('pier', 2, 5.37, -72.858, 4.01, 2.0)
  for (let i = 0; i < 12; i++) b.box([2, 0.107, -73.48 - 0.27 * i], [4.44, 0.026, 0.046], iron)
  ink.add('yard', 2, 0.023, -63.5, 3.7, 0.97, 0, -half)
  const signs = ink.build()
  // The stop beam meets the end of the navigable ramp. Actual passage
  // still goes through the existing board site and its radio prerequisite.
  const stop = new Batch()
  stop.box([2, 0.96, bounds[0][2]], [4.56, 0.79, 0.168], iron)
  for (const y of [0.42, 1.48]) stop.box([2, y, -75], [4.56, 0.1, 0.17], red)
  for (let j = 0; j < 14; j++) stop.box([-0.05 + j * 0.315, 0.48, -74.896], [0.162, 0.173, 0.061], ochre)
  const barrier = stop.build(w.e.metal)
  barrier.name = 'PierStop'
  const powered = lights.build(w.e.metal)
  powered.name = 'ShoreLights'
  const structure = b.build(w.e.metal),
    weathered = panels.build(materials.solid)
  w.group.add(structure, weathered, barrier, signs, powered)
  const status = ['off', 'live', 'trip'].map((key, i) => {
    ink.add(key, -12, 2.394, -51.993, 1.95, 0.48)
    for (const dx of [-0.52, 0, 0.52]) ink.add(key + 'Lens', -12 + dx, 1.664, -51.66, 0.31, 0.081)
    const mesh = ink.build()
    mesh.name = ['GridOff', 'GridLive', 'GridTrip'][i]
    w.group.add(mesh)
    return mesh
  })
  const cue = ['wait', 'backup', 'trip'].map((key) => {
    ink.add(key, 2, 3.11, -72.69, 3.48, 0.68)
    const mesh = ink.build()
    mesh.name = 'Pier-' + key
    w.group.add(mesh)
    return mesh
  })
  w.effects.push((_, flags) => {
    const live = flags.includes('grid') && !w.blackout
    const open = flags.includes('radio')
    const index = w.blackout ? 2 : live ? 1 : 0
    powered.visible &&= live
    barrier.visible &&= !open
    for (const [i, m] of status.entries()) m.visible &&= i === index
    cue[0].visible &&= live && !open
    cue[1].visible &&= w.blackout && open
    cue[2].visible &&= w.blackout && !open
  })
}
