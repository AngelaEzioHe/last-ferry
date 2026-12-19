import * as T from 'three'
import { ceramicFloor, decals } from '../graphics/environment'
import { Batch, type Point } from '../graphics/models'
import { rng } from '../graphics/render'
import { SurfaceBatch } from '../graphics/weathering'
import type { DistrictMaterials } from './surfaces'
import type { StreetPrint } from './streetPrint'
import type { World } from './world'

const enamel = 'c4d2c6',
  ink = '163038',
  jade = '136e64',
  brass = 'c99441'
const half = Math.PI / 2

function tileFloor(w: World) {
  const marks = decals(
    62,
    30,
    16,
    14,
    (c) => {
      c.fillStyle = '#9a9995'
      for (const [x, z, width, depth] of [
        [64, 40, 2.49, 1.13],
        [69, 32, 2.1, 1.32],
        [66.46, 37, 1, 2.6],
        [73.54, 37, 1, 2.6],
        [73.2, 41, 4.16, 1.17],
      ]) {
        c.fillRect(x - width / 2, z - depth / 2, width, depth)
      }
      const r = rng(828)
      c.fillStyle = '#97619247'
      for (let i = 0; i < 135; i++) {
        c.beginPath()
        c.ellipse(
          70 + (r() - 0.5) * 2.95,
          44 - r() ** 2 * 3,
          0.09 + r() * 0.24,
          0.13 + r() * 0.2,
          0,
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    },
    512,
  )
  const floor = ceramicFloor(w.e, 70, 37, 15.77, 13.8, marks, [
    [69, 2.12, 32.8, 4.2, 0x78ffe1, 1.21],
    [64, 1.52, 40.2, 3.15, 0xffac58, 1.25],
  ])
  floor.position.y = 0.098
  w.group.add(floor)
  return floor
}

export function dressPharmacy(w: World, prints: StreetPrint, materials: DistrictMaterials) {
  const shell = new Batch(),
    trim = new SurfaceBatch(),
    detail = new Batch()
  const r = rng(497)
  const box = (p: Point, size: Point, color: string) => shell.box(p, size, color)
  // Wainscot and a pair of luminous rails frame the central aisle.
  for (const s of [-1, 1]) {
    const x = 70 + s * 7.8
    box([x, 0.73, 37], [0.116, 1.46, 13.8], jade)
    box([x, 1.49, 37], [0.19, 0.073, 13.81], enamel)
    box([x, 3.34, 37], [0.15, 0.28, 13.77], jade)
    box([70 + s * 1.72, 4.13, 37], [0.26, 0.105, 11.4], ink)
    for (let j = 0; j < 4; j++) {
      box([70 + s * 1.72, 4.066, 32.8 + j * 2.76], [0.14, 0.035, 2.44], 'Ld6f4e4')
      box([70 + s * 1.72, 4.3, 32.8 + j * 2.76], [0.05, 0.42, 0.053], ink)
    }
    for (let i = 0; i < 11; i++) box([70 + s * 7.72, 0.77, 31 + i * 1.27], [0.047, 1.39, 0.038], ink)
  }
  box([70, 0.75, 30.22], [15.67, 1.5, 0.11], jade)
  box([70, 1.49, 30.25], [15.67, 0.08, 0.16], enamel)
  box([70, 3.34, 30.23], [15.67, 0.28, 0.11], jade)
  for (let i = 0; i < 8; i++) box([70, 4.48, 31 + i * 1.74], [15.85, 0.09, 0.074], '587170')
  // The warm side of the room. Hang the first sign above the desk, aligned
  // with the left shop window. Keep the approach to the desk clear.
  function header(x: number, y: number, z: number, width: number, height: number) {
    box([x, y, z], [width, height, 0.11], ink)
    for (const side of [-1, 1])
      box([x + side * width * 0.37, (4.54 + y) / 2, z], [0.026, 4.54 - y, 0.026], ink)
  }
  header(64.16, 2.55, 40, 2.9, 0.77)
  prints.add('desk', 64.16, 2.55, 40.061, 2.84, 0.71)
  header(69.56, 3.09, 43.34, 1.98, 0.62)
  prints.add('arrow', 69.56, 3.09, 43.401, 1.94, 0.58)
  header(73.34, 2.61, 41, 2.15, 0.76)
  prints.add('till', 73.34, 2.61, 41.061, 2.08, 0.71)
  // Clipboard angled towards the entrance. Stand, clip, pen and torn receipt.
  const board = new T.BoxGeometry(0.38, 0.61, 0.035)
  board.rotateX(-0.69)
  trim.surface(board, new T.Matrix4().makeTranslation(64.46, 1.174, 40.13), '865533', 'Wood')
  detail.box([64.46, 1.417, 39.95], [0.162, 0.038, 0.052], ink)
  detail.box([64.46, 1.014, 39.954], [0.096, 0.22, 0.086], ink)
  detail.box([64.46, 0.924, 40.04], [0.45, 0.036, 0.46], brass)
  detail.box([64.08, 0.954, 40.31], [0.026, 0.026, 0.21], jade, -0.36)
  for (let j = 0; j < 7; j++)
    detail.box(
      [63.91 + r() * 0.034, 0.96 + j * 0.011, 39.73],
      [0.42, 0.011, 0.31],
      j % 2 ? 'a6b1a6' : enamel,
      0.05 * j,
    )
  // At the back, an insulated niche frames the radio described by the receipt.
  box([69, 2.12, 30.48], [6.15, 3.98, 0.36], ink)
  for (let i = 0; i < 23; i++) box([66.21 + i * 0.254, 1.97, 30.71], [0.231, 3.44, 0.13], '507573')
  box([69, 3.34, 30.86], [5.84, 0.96, 0.27], jade)
  prints.add('cold', 69, 3.34, 31, 4, 0.89)
  box([69, 2.77, 31.4], [5.98, 0.18, 1.82], ink)
  box([69, 2.668, 32.18], [5.82, 0.04, 0.104], 'L74ffed')
  for (const s of [-1, 1]) {
    box([69 + s * 1.227, 1.39, 31.06], [0.18, 2.72, 0.66], enamel)
    box([69 + s * 1.227, 1.49, 31.405], [0.087, 2.32, 0.048], 'L68efce')
  }
  box([69, 0.5, 32], [1.61, 0.81, 0.908], jade)
  for (let j = 0; j < 9; j++) detail.box([69, 0.27 + j * 0.061, 32.461], [1.25, 0.035, 0.021], ink)
  box([69, 1.644, 32], [1.71, 0.063, 0.53], '54452c')
  for (const x of [68.567, 69.433]) prints.add('radio', x, 1.43, 32.296, 0.586, 0.199)
  const med = new Batch()
  med.model('Medicine', [0, 0, 0], 0, undefined, 2.95)
  const parcel = med.build(w.e.metal)
  parcel.name = 'ColdParcel'
  parcel.position.set(69, 1.677, 32.038)
  w.group.add(parcel)
  w.lamp(69, 2.55, 32.08, 0x70ffdd, 5.85, '', 2.3, 20).scale.setScalar(1.54)
  // Mark the turn at the end of the first rack. Floor stripes follow the open aisle.
  for (let j = 0; j < 9; j++) {
    box([68.09, 0.105, 34 + j * 0.82], [0.105, 0.007, 0.71], jade)
    if (j < 5) box([65.1 + j * 0.65, 0.105, 41.59], [0.55, 0.007, 0.105], brass)
  }
  for (const s of [-1, 1]) shell.box([68.09 + s * 0.124, 0.112, 34.13], [0.083, 0.008, 0.41], jade, s * 0.72)
  for (const s of [-1, 1]) {
    const x = 70 + s * 3.54
    box([x, 1.01, 38.235], [0.85, 1.86, 0.066], jade)
    prints.add('poster', x, 1.26, 38.276, 0.74, 1.04)
    box([x, 2.105, 37], [0.88, 0.3, 2.49], ink)
    prints.add(s < 0 ? 'meds' : 'care', x - s * 0.447, 2.105, 37, 2.4, 0.29, -s * half)
    if (s < 0) prints.add('pickup', x - 0.447, 2.105, 37, 1.16, 0.29, -half)
  }
  const signs = prints.build()
  signs.layers.set(1)
  prints.add('slip', 64.46, 1.184, 40.152, 0.273, 0.542, 0, -0.69)
  for (const x of [66.46, 73.54]) {
    // Fill the unstocked side of each original Gondola with small medicine cartons.
    for (let row = 0; row < 5; row++) {
      const y = 0.201 + row * 0.402
      for (let col = 0; col < 10; col++) {
        if (r() < 0.18) continue
        const z = 35.95 + col * 0.23,
          X = x - 0.269,
          h = 0.129 + r() * 0.085
        detail.box([X, y + h / 2, z], [0.238, h, 0.196], enamel)
        prints.add(
          (row + Math.floor(col / 4)) % 3 === 0 ? 'salt' : row % 2 ? 'drops' : 'gauze',
          X - 0.121,
          y + h / 2,
          z,
          0.191,
          h,
          -half,
        )
      }
      detail.box([x - 0.426, y - 0.012, 37], [0.031, 0.048, 2.4], jade)
    }
  }
  // Small vials and packaged gauze beside the amber task light.
  for (const [x, z, y] of [
    [64.78, 39.91, 0.909],
    [72.86, 41.15, 1.151],
    [75.78, 40, 1.244],
  ]) {
    for (let j = 0; j < 3; j++) {
      const X = x + j * 0.124
      detail.rod([X, y, z], [X, y + 0.172, z], 0.094, '805131', 12)
      detail.rod([X, y + 0.171, z], [X, y + 0.213, z], 0.08, enamel, 12)
      detail.rod([X, y + 0.031, z], [X, y + 0.121, z], 0.096, 'd9d7b8', 12)
      detail.rod([X, y + 0.091, z], [X, y + 0.104, z], 0.098, j ? jade : 'a75a32', 12)
    }
    detail.box([x + 0.11, y + 0.074, z + 0.187], [0.242, 0.146, 0.127], enamel)
    prints.add('gauze', x + 0.11, y + 0.074, z + 0.253, 0.239, 0.141)
  }
  const floor = tileFloor(w)
  const props = detail.build(w.e.metal),
    papers = prints.build(),
    furniture = shell.build(w.e.metal)
  const clipboard = trim.build(materials.solid)
  props.layers.set(1)
  papers.layers.set(1)
  clipboard.layers.set(1)
  w.group.add(furniture, props, papers, clipboard, signs)
  w.effects.push((_, flags) => {
    const eye = w.e.camera.position
    const d = Math.hypot(eye.x - 70, eye.z - 37)
    const near = d < (w.e.low ? 18 : 26)
    props.visible &&= near
    clipboard.visible &&= near
    papers.visible &&= near
    signs.visible &&= d < 39
    furniture.visible &&= d < 46
    floor.visible &&= d < 38
    parcel.visible &&= near && !flags.includes('parcel')
  })
}
