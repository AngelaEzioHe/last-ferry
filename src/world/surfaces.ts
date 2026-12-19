import * as T from 'three'
import { decals } from '../graphics/environment'
import { Batch, modelRoot } from '../graphics/models'
import { rng } from '../graphics/render'
import { SurfaceBatch, weatheredMaterials } from '../graphics/weathering'
import type { World } from './world'

const apron = { x: 70, z: 46.6, width: 8, depth: 5 }

export function districtMaterials(w: World) {
  const { x, z, width, depth } = apron
  const r = rng(613)
  const marks = decals(
    x - width / 2,
    z - depth / 2,
    width,
    depth,
    (c) => {
      // Water drips off both corners of the awning, then runs towards the street.
      c.globalCompositeOperation = 'multiply'
      for (const side of [-1, 1]) {
        for (let i = 0; i < 88; i++) {
          const t = r()
          c.beginPath()
          c.ellipse(
            x + side * (2.2 - t * 0.87) + (r() - 0.5) * 1.6,
            45.7 + t * t * 2.32,
            0.06 + r() * 0.37,
            0.03 + r() * 0.14,
            -side * 0.31,
            0,
            Math.PI * 2,
          )
          c.fillStyle = '#ec5aff70'
          c.fill()
        }
      }
      // Staggered tread marks lose definition as the water thins.
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1
        c.save()
        c.translate(x - 0.38 + side * 0.14 + i * 0.14, 45.06 + i * 0.53)
        c.rotate(0.26 - side * 0.16)
        c.fillStyle = '#66319a'
        c.globalAlpha = 0.79 - 0.085 * i
        for (let j = 0; j < 8; j++) {
          if (j === 3) continue
          const b = j === 0 || j === 7 ? 0.04 : 0.057
          c.fillRect(-b, 0.12 - j * 0.036, 2 * b, 0.025)
        }
        c.restore()
      }
    },
    512,
  )
  return weatheredMaterials(w.e, marks)
}
export type DistrictMaterials = ReturnType<typeof districtMaterials>

export function switchboard(w: World, materials: DistrictMaterials) {
  const work = new SurfaceBatch()
  const root = modelRoot('Switchboard')
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const code: string = o.material.name
    const kind = code.startsWith('L') ? 'L' : code === '15191b' || code === '838f91' ? 'Resin' : 'Metal'
    work.surface(o.geometry, o.matrixWorld, code, kind)
  })
  // A damp backing and the worn service pad share the cabinet draw.
  work.surface(
    new T.BoxGeometry(3.68, 2.37, 0.052),
    new T.Matrix4().makeTranslation(0, 1.185, -1.83),
    '778082',
    'Concrete',
  )
  work.surface(
    new T.BoxGeometry(3.68, 0.02, 3.45),
    new T.Matrix4().makeTranslation(0, 0.089, -0.08),
    '788080',
    'Concrete',
  )
  const cabinet = work.build(materials.solid)
  cabinet.position.set(-60, 0, -3)
  cabinet.name = 'FuseBay'
  w.group.add(cabinet)
  w.footprint('Switchboard', -60, -3, 0, 1, 'fuse')
}

export function pharmacyFront(w: World, materials: DistrictMaterials) {
  const front = new Batch(),
    windows = new SurfaceBatch()
  // Keep the original frame, kick plates and awning. Omit the opaque shard slot.
  modelRoot('ShopFront').traverse((o) => {
    if (o instanceof T.Mesh && o.material.name !== '64737a')
      front.add(o.geometry, o.matrixWorld, o.material.name === 'aa3926' ? '18715e' : o.material.name)
  })
  for (const side of [-1, 1]) {
    windows.surface(
      new T.PlaneGeometry(3.2, 2.66),
      new T.Matrix4().makeTranslation(side * 3.2, 2.3, 0),
      'aad8dd',
      'Glass',
    )
    front.box([side * 3.2, 3.56, 0], [3.12, 0.14, 0.16], '334048')
    front.box([side * 3.2, 1.01, 0], [3.12, 0.047, 0.19], '838f91')
  }
  const frame = front.build(w.e.metal),
    pane = windows.build(materials.pane)
  frame.position.set(70, 0, 44.35)
  pane.position.copy(frame.position)
  pane.name = 'PharmacyGlass'
  pane.layers.set(1)
  const { x, z, width, depth } = apron
  const patch = new SurfaceBatch()
  patch.surface(
    new T.PlaneGeometry(width, depth),
    new T.Matrix4().makeRotationX(-Math.PI / 2),
    '353d43',
    'Asphalt',
  )
  const road = patch.build(materials.road)
  road.name = 'PharmacyApron'
  road.position.set(x, 0, z)
  road.layers.set(1)
  road.renderOrder = -1
  w.group.add(frame, pane, road)
  w.effects.push(() => {
    const eye = w.e.camera.position
    // Allow the entire patch to fade before skipping its draw.
    road.visible &&= Math.hypot(eye.x - x, eye.z - z) < 31
    pane.visible &&= Math.hypot(eye.x - x, eye.z - pane.position.z) < 46
  })
}
