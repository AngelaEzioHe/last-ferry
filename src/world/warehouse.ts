import * as T from 'three'
import { ceramicFloor, decals } from '../graphics/environment'
import { Batch, type Point } from '../graphics/models'
import { rng } from '../graphics/render'
import { SurfaceBatch } from '../graphics/weathering'
import type { DistrictMaterials } from './surfaces'
import { warehousePrint } from './warehousePrint'
import type { World } from './world'

const half = Math.PI / 2
const iron = '17272e',
  steel = '8b9da1',
  yellow = 'e89724',
  rubber = '161e20',
  red = 'b73822'

function tracks(w: World) {
  const r = rng(909)
  const marks = decals(-71, -5, 30, 26, (c) => {
    c.globalCompositeOperation = 'multiply'
    // Dark concrete with rain pooling just inside the loading door.
    c.fillStyle = '#b4ffff'
    c.fillRect(-71, -5, 30, 26)
    for (let i = 0; i < 152; i++) {
      c.fillStyle = '#963eae37'
      c.beginPath()
      c.ellipse(
        -56 + (r() - 0.5) * 3,
        21 - r() ** 2 * 4,
        0.08 + r() * 0.29,
        0.14 + r() * 0.54,
        r() * 0.4,
        0,
        2 * Math.PI,
      )
      c.fill()
    }
    c.fillStyle = '#777064'
    for (const x of [-65, -47])
      for (const z of [2, 12]) {
        c.fillRect(x - 1.08, z - 2.56, 2.16, 5.12)
        c.fillRect(x + 1.43, z + 0.91, 1.6, 1.55)
        c.fillRect(x + 1.71, z - 2.42, 1.58, 1.64)
      }
    c.fillRect(-52.25, 16.4, 2.5, 1.2)
    c.save()
    c.translate(-59, 11)
    c.rotate(0.92)
    c.fillRect(-0.97, -1.58, 1.94, 3.16)
    c.restore()
    // Offset each tread along the normal of the same reversing arc.
    const arc = new T.CubicBezierCurve(
      new T.Vector2(-56, 21),
      new T.Vector2(-56, 13),
      new T.Vector2(-53, 6.44),
      new T.Vector2(-59, 11),
    )
    for (let j = 0; j < 112; j++) {
      const t = j / 112
      const p = arc.getPointAt(t),
        v = arc.getTangentAt(t)
      c.save()
      c.translate(p.x, p.y)
      c.rotate(Math.atan2(-v.x, v.y))
      for (const s of [-1, 1]) {
        c.globalAlpha = (0.67 - 0.34 * t) * (0.51 + r() * 0.49)
        c.fillStyle = '#702ba5'
        c.fillRect(s * 0.83 - 0.151, -0.08, 0.302, 0.16)
        for (const k of [-1, 1]) {
          c.save()
          c.translate(s * 0.83 + k * 0.08, 0)
          c.rotate(k * 0.47)
          c.fillStyle = '#28133b'
          c.fillRect(-0.08, -0.04, 0.16, 0.08)
          c.restore()
        }
        c.fillStyle = '#76489959'
        c.fillRect(s * 0.83 + r() * 0.65 - 0.33, 0, 0.02 + r() * 0.06, 0.05 + r() * 0.09)
      }
      c.restore()
    }
    // A separate set of wet soles leaves the log and stops at the mat.
    const trail = new T.CatmullRomCurve3(
      [
        [-51, 0, 18],
        [-53, 0, 17.6],
        [-53.6, 0, 12],
        [-55, 0, 7],
        [-59.8, 0, -1],
      ].map((p) => new T.Vector3(...p)),
    )
    for (let i = 0; i < 38; i++) {
      const t = i / 38,
        p = trail.getPointAt(t),
        v = trail.getTangentAt(t),
        s = i % 2 ? 1 : -1
      c.save()
      c.translate(p.x, p.z)
      c.rotate(Math.atan2(-v.x, v.z) + s * 0.13)
      c.fillStyle = '#401853'
      c.globalAlpha = 0.85 - r() * 0.29
      for (let j = 0; j < 7; j++) if (j !== 2) c.fillRect(s * 0.14 - 0.072, j * 0.049, 0.144, 0.036)
      c.restore()
    }
  })
  const floor = ceramicFloor(w.e, -56, 8, 30, 26, marks, [
    [-56, 3, 18, 7, 0x90d2ed, 1.5],
    [-51, 2, 17, 5, 0xffbb53, 1.4],
    [-59, 3, 11, 7, 0xffad42, 1.1],
    [-60, 3, 0, 8, 0x80caee, 1.35],
  ])
  floor.position.y = 0.093
  return floor
}

export function dressWarehouse(w: World, materials: DistrictMaterials) {
  const frame = new Batch(),
    detail = new Batch(),
    panels = new SurfaceBatch(),
    ink = warehousePrint()
  function plate(p: Point, size: Point, color: string, kind: 'Metal' | 'Resin' | 'Wood' = 'Metal') {
    panels.surface(new T.BoxGeometry(...size), new T.Matrix4().makeTranslation(...p), color, kind)
  }
  // Preserve the corrugated roof silhouette but span the open, walkable centre aisle.
  const roof = new Batch()
  for (const x of [-63.5, -48.5]) roof.model('WarehouseBay', [x, 0, 8], 0, '94452d')
  for (const g of roof.pieces) {
    const v = g.attributes.position
    for (let i = 0; i < v.count; i++) if (v.getY(i) < 5.95) v.setY(i, 5.95)
  }
  roof.box([-56, 5.96, 8], [29.7, 0.29, 0.32], iron)
  for (let x = -69; x < -42; x += 2) {
    roof.rod([x, 6, 8], [x + 1, 7.8, 8], 0.11, steel)
    roof.rod([x + 1, 7.8, 8], [x + 2, 6, 8], 0.11, steel)
  }
  w.group.add(roof.build(w.e.metal))
  for (const x of [-65, -47])
    for (const z of [2, 12])
      for (const s of [-1, 1]) {
        const end = z + s * 2.45
        plate([x, 3.61, end], [1.94, 1.17, 0.088], iron)
        ink.add(x === -65 ? 'west' : 'east', x, 3.61, end + s * 0.05, 1.48, 1.1, s < 0 ? Math.PI : 0)
        for (const side of [-1, 1]) plate([x + side * 0.9, 0.46, z + s * 2.35], [0.17, 0.72, 0.19], yellow)
        frame.rod([x - 0.91, 1.67, end], [x + 0.91, 3, end], 0.053, steel)
        frame.rod([x + 0.91, 1.67, end], [x - 0.91, 3, end], 0.053, steel)
      }
  // Empty returns at the forks, using the existing pallet footprint.
  for (let i = 1; i <= 2; i++) frame.model('Pallet', [-62.77, 0.225 * i, 13.68], i * 0.033)
  const truck = new Batch()
  truck.box([0, 1.09, -0.17], [0.87, 0.17, 0.64], rubber)
  truck.box([0, 1.46, -0.45], [0.87, 0.69, 0.16], rubber)
  truck.rod([0, 0.89, 0.68], [0, 1.39, 0.43], 0.061, steel, 8)
  truck.add(
    new T.TorusGeometry(0.239, 0.026, 6, 18).rotateX(1.12),
    new T.Matrix4().makeTranslation(0, 1.39, 0.43),
    rubber,
  )
  for (const s of [-1, 1]) {
    truck.box([s * 0.55, 2.43, 0.69], [0.24, 0.15, 0.18], iron)
    truck.box([s * 0.55, 2.43, 0.79], [0.18, 0.093, 0.035], 'Lffdd90')
    truck.rod([s * 0.43, 0.81, 1.48], [s * 0.43, 3.07, 1.48], 0.08, steel, 8)
  }
  truck.rod([0.52, 2.4, -0.46], [0.52, 2.61, -0.46], 0.178, 'Lff9318', 12)
  for (const g of truck.pieces) frame.pieces.push(g.rotateY(-0.92).translate(-59, 0, 11))
  ink.add('truck', -58.47, 0.63, 11.69, 0.7, 0.35, half - 0.92)
  frame.box([-59, 3.88, 11], [1.68, 0.21, 0.43], iron)
  frame.box([-59, 3.76, 11], [1.49, 0.05, 0.28], 'Lffc578')
  for (const x of [-59.6, -58.4]) frame.box([x, 5.92, 11], [0.035, 4.08, 0.035], steel)
  // Double-sided shift sign, readable from the loading door and the return aisle.
  const yaw = -0.66
  frame.box([-52, 3.04, 16.24], [3.4, 0.91, 0.13], iron, yaw)
  for (const s of [-1, 1]) {
    ink.add('desk', -52 - s * 0.044, 3.04, 16.24 + s * 0.057, 3.28, 0.82, yaw + (s < 0 ? Math.PI : 0))
    frame.box([-52 + s * 1.04, 5.72, 16.24 + s * 0.81], [0.047, 4.52, 0.047], steel)
  }
  plate([-51, 0.53, 17], [2.17, 0.65, 0.76], '28616a')
  for (const z of [16.6, 17.4]) {
    for (const y of [0.37, 0.67]) {
      frame.box([-51, y, z], [2.06, 0.26, 0.06], iron)
      frame.box([-51, y, z], [0.44, 0.04, 0.125], steel)
    }
  }
  plate([-51, 0.957, 17.2], [0.57, 0.045, 0.51], '794121', 'Wood')
  detail.box([-51, 0.997, 17.2], [0.53, 0.041, 0.47], 'cdbf9d')
  ink.add('log', -51, 1.02, 17.2, 0.52, 0.405, 0, -half)
  for (let i = 0; i < 9; i++) detail.box([-51.254, 1.014, 17.03 + i * 0.042], [0.057, 0.022, 0.009], iron)
  plate([-50.3, 1.32, 16.68], [1.01, 0.81, 0.066], yellow)
  ink.add('tools', -50.3, 1.32, 16.719, 0.97, 0.54)
  function wrench(x: number, y: number, z: number) {
    detail.box([x, y, z], [0.033, 0.298, 0.028], steel)
    detail.box([x, y + 0.144, z], [0.097, 0.041, 0.031], steel)
    for (const s of [-1, 1]) detail.box([x + s * 0.036, y + 0.18, z], [0.025, 0.058, 0.031], steel)
    detail.box([x, y - 0.128, z], [0.045, 0.14, 0.046], red)
    detail.rod([x, y + 0.097, z - 0.05], [x, y + 0.097, z + 0.036], 0.024, iron, 8)
  }
  for (const i of [-2, -1, 1, 2]) wrench(-50.3 + i * 0.17, 1.296, 16.75)
  // The missing tool is clipped at the tripped centre breaker. Only the spare comes away.
  plate([-60, 2.84, -3.14], [3.06, 0.82, 0.16], iron)
  ink.add('fault', -60, 2.84, -3.05, 2.96, 0.74)
  for (const s of [-1, 1]) {
    frame.box([-60 + s * 0.72, 2.23, -3.15], [0.073, 0.54, 0.08], steel)
    frame.box([-60 + s * 0.67, 2.23, -2.86], [0.06, 0.06, 0.62], iron)
    // Rigid sleeves return to the wall behind the cabinet.
    const conduit = -60 + s * 0.61
    frame.rod([conduit, 1.81, -3.18], [conduit, 1.81, -4.62], 0.135, iron, 10)
    frame.rod([conduit, 1.81, -4.62], [-60 + s * 1.2, 1.81, -4.62], 0.135, iron, 10)
    for (let i = 0; i < 3; i++) {
      const x = -60 + s * (1.08 + i * 0.122)
      frame.rod([x, 0.12, -4.62], [x, 6.65, -4.62], 0.096, i === 1 ? yellow : steel, 8)
    }
    for (const y of [0.67, 2.16, 4.15, 5.81]) frame.box([-60 + s * 1.2, y, -4.54], [0.48, 0.067, 0.075], iron)
  }
  frame.box([-60, 2.23, -2.46], [1.82, 0.119, 0.31], iron)
  frame.box([-60, 2.16, -2.46], [1.7, 0.034, 0.19], 'Lcaefff')
  w.lamp(-60, 2.14, -2.28, 0xb2eaff, 6, '', 3.1, 32).scale.set(0.68, 0.31, 1)
  plate([-60, 0.121, -1.86], [2.29, 0.038, 1.19], rubber, 'Resin')
  for (let i = 0; i < 28; i++) detail.box([-61.05 + i * 0.078, 0.144, -1.86], [0.035, 0.009, 0.96], '344043')
  ink.add('stripes', -60, 0.142, -1.338, 2.21, 0.115, 0, -half)
  detail.box([-60.52, 0.51, -2.668], [0.255, 0.319, 0.092], iron)
  ink.add('danger', -60.52, 0.51, -2.617, 0.245, 0.307)
  plate([-60, 1.29, -2.577], [0.41, 0.47, 0.067], iron)
  detail.box([-60, 1.37, -2.507], [0.31, 0.102, 0.081], red)
  ink.add('tag', -60, 1.18, -2.536, 0.304, 0.207)
  wrench(-60.214, 0.847, -2.542)
  plate([-59.48, 1.28, -2.57], [0.43, 0.61, 0.07], yellow)
  detail.box([-59.48, 1.327, -2.511], [0.327, 0.404, 0.062], iron)
  ink.add('label', -59.48, 1.067, -2.524, 0.386, 0.095)
  for (const y of [1.203, 1.454]) detail.box([-59.48, y, -2.445], [0.198, 0.038, 0.102], steel)
  const link = new Batch()
  link.model('LinkFuse', [-59.48, 1.201, -2.407], 0, undefined, 2.35)
  const fuse = link.build(w.e.metal)
  fuse.name = 'WarehouseFuse'
  const floor = tracks(w),
    signs = ink.build(),
    fittings = frame.build(w.e.metal),
    small = detail.build(w.e.metal),
    shells = panels.build(materials.solid)
  for (const mesh of [signs, small, fuse]) mesh.layers.set(1)
  const local = [floor, signs, fittings, shells]
  w.group.add(floor, signs, fittings, small, shells, fuse)
  w.effects.push((_, flags) => {
    const { x, z } = w.e.camera.position
    const near = Math.abs(x + 56) < 20 && z > -20 && z < 39
    for (const mesh of local) mesh.visible &&= near
    small.visible &&= near && z > -12 && z < 29
    fuse.visible &&= near && !flags.includes('fuse')
  })
}
