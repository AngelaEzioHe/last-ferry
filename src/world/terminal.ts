import * as T from 'three'
import { ceramicFloor, decals } from '../graphics/environment'
import { Batch, type Point } from '../graphics/models'
import { rng } from '../graphics/render'
import { SurfaceBatch } from '../graphics/weathering'
import type { DistrictMaterials } from './surfaces'
import { terminalPrint } from './terminalPrint'
import type { World } from './world'

const iron = '192c36',
  steel = '819196',
  gold = 'dd932c',
  oak = '835638',
  teal = '20505a',
  ivory = 'c8c7ac'
const half = Math.PI / 2

function concourse(w: World) {
  const r = rng(418)
  const marks = decals(-18, 50, 36, 24, (c) => {
    c.fillStyle = '#948d80'
    for (const side of [-1, 1]) {
      for (const z of [59, 65]) for (const x of [4, 8]) c.fillRect(side * x - 1.82, z - 0.53, 3.64, 1.06)
      c.fillRect(side * 5.28 - 2, 52.44, 4, 1.12)
    }
    c.fillRect(-12.3, 54.39, 2.6, 1.22)
    c.fillRect(12.7, 52.39, 2.6, 1.22)
    for (const [x, z, radius] of [
      [-2.91, 66, 0.56],
      [-2.44, 66.25, 0.39],
      [-7, 67, 0.56],
      [-6.84, 66.06, 0.5],
      [4.52, 62, 0.54],
    ]) {
      const shade = c.createRadialGradient(x, z, 0, x, z, radius)
      shade.addColorStop(0, '#16161a')
      shade.addColorStop(1, '#16161a00')
      c.fillStyle = shade
      c.fillRect(x - radius, z - radius, 2 * radius, 2 * radius)
    }
    // Rain tracked in at both doors peters out in the waiting area.
    c.globalCompositeOperation = 'multiply'
    for (const end of [-1, 1]) {
      for (let i = 0; i < 108; i++) {
        c.beginPath()
        c.ellipse(
          (r() - 0.5) * 2.6,
          62 + end * (12 - 4 * r() ** 2),
          0.09 + r() * 0.32,
          0.18 + r() * 0.49,
          r(),
          0,
          Math.PI * 2,
        )
        c.fillStyle = '#b870af42'
        c.fill()
      }
      for (let j = 0; j < 14; j++) {
        c.save()
        c.translate((j % 2 ? -0.17 : 0.17) + end * (0.35 + j * 0.035), 62 + end * (11.8 - j * 0.48))
        c.rotate((j % 2 ? -0.21 : 0.12) + r() * 0.1)
        c.fillStyle = '#643b76'
        c.globalAlpha = 0.93 - j * 0.056
        for (let k = 0; k < 8; k++) if (k !== 2) c.fillRect(-0.059, k * 0.037, 0.118, 0.027)
        c.restore()
      }
    }
  })
  const floor = ceramicFloor(w.e, 0, 62, 36, 24, marks, [
    [-11, 2.3, 55.45, 6.3, 0xffa93d, 2.3],
    [13, 2.9, 61.85, 5, 0x72c7ff, 1.7],
    [14, 2.3, 53.3, 4, 0xffb561, 1.8],
    [0, 4.5, 60, 8, 0x9dcfd8, 1.05],
  ])
  floor.position.y = 0.092
  return floor
}

export function dressTerminal(w: World, materials: DistrictMaterials) {
  const b = new Batch(),
    props = new Batch(),
    shells = new SurfaceBatch(),
    ink = terminalPrint()
  function panel(
    p: Point,
    size: Point,
    color: string,
    finish: 'Metal' | 'Plaster' | 'Wood' | 'Resin' = 'Metal',
  ) {
    shells.surface(new T.BoxGeometry(...size), new T.Matrix4().makeTranslation(...p), color, finish)
  }
  // Keep the centre of the aisle open below the last departure and stopped clock.
  panel([0, 4.42, 56.35], [7.14, 1.71, 0.28], iron)
  ink.add('clock', -2.677, 4.42, 56.5, 1.585, 1.585)
  ink.add('board', 0.82, 4.42, 56.5, 5.35, 1.585)
  for (const s of [-1, 1]) {
    b.box([s * 3.01, 5.5, 56.35], [0.098, 0.48, 0.108], steel)
    b.box([s * 3.01, 5.65, 56.35], [0.45, 0.08, 0.44], iron)
    b.box([s * 4.31, 4.02, 63], [3.94, 1.04, 0.18], iron)
    ink.add(s < 0 ? 'arrow' : 'office', s * 4.31, 4.02, 63.1, 3.84, 0.96)
    b.box([s * 6.03, 5.06, 63], [0.042, 1.24, 0.06], steel)
    // Ribbed ceiling, wall panelling and skirting.
    for (let j = 0; j < 9; j++) {
      const z = 51.6 + j * 2.6
      b.box([s * 8.96, 5.61, z], [17.9, 0.14, 0.12], iron)
      b.box([s * 17.76, 1.22, z], [0.09, 2.28, 0.06], steel)
    }
    panel([s * 17.805, 0.78, 62], [0.057, 1.38, 23.68], teal, 'Plaster')
    for (const y of [0.18, 1.5, 3.95]) b.box([s * 17.736, y, 62], [0.134, 0.1, 23.64], steel)
    for (const z of [56, 62, 68]) {
      b.box([s * 5.86, 5.47, z], [3.38, 0.17, 0.47], iron)
      for (const dz of [-0.11, 0.11])
        b.box([s * 5.86, 5.36, z + dz], [3.17, 0.052, 0.071], z === 56 && s < 0 ? steel : 'L92bbb9')
    }
    // Tall mullions and dim blind slats break up the blank north windows.
    for (const x of [4, 8, 12, 16]) {
      b.box([s * x, 2.43, 50.27], [0.066, 3.4, 0.071], steel)
      b.box([s * x, 0.72, 50.28], [3.91, 0.09, 0.19], steel)
      for (let j = 0; j < 7; j++)
        b.box([s * x, 4.08 - j * 0.114, 50.31], [3.8, 0.075, 0.06], j % 2 ? iron : '3d5963')
    }
    for (const z of [50.28, 73.72]) b.box([s * 1.22, 1.48, z], [0.092, 2.85, 0.068], 'L84d7b7')
  }
  b.box([-3.36, 2.87, 61.14], [0.13, 0.83, 3.31], iron)
  ink.add('north', -3.285, 2.87, 61.14, 3.21, 0.74, half)
  for (const z of [59.67, 62.61]) b.box([-3.36, 4.48, z], [0.044, 2.45, 0.052], steel)
  // Suspended task light and a projecting sign readable from the central aisle.
  for (const s of [-1, 1]) {
    b.box([-11 + s * 1.31, 4.89, 54.59], [0.036, 1.66, 0.036], steel)
    b.box([-11 + s * 1.07, 3.04, 54.59], [0.035, 0.72, 0.035], steel)
  }
  b.box([-11, 3.64, 54.59], [3.96, 1.04, 0.16], iron)
  ink.add('dispatch', -11, 3.64, 54.68, 3.88, 0.97)
  b.box([-11, 2.76, 54.88], [2.48, 0.16, 0.82], gold)
  b.box([-11, 2.664, 54.91], [2.34, 0.046, 0.64], 'Lffcc78')
  panel([-11, 1.78, 50.32], [5.58, 2.92, 0.14], oak, 'Wood')
  ink.add('chart', -11, 2.1, 50.399, 4.46, 1.94)
  for (let j = 0; j < 6; j++) b.box([-10.18 - j * 0.65, 0.107, 56.94], [0.45, 0.009, 0.108], gold)
  // The west-facing blade belongs to the same blue fascia as the keypad.
  panel([8.848, 3.44, 58.72], [0.124, 1.43, 5.56], iron)
  ink.add('office', 8.776, 3.44, 58.72, 5.46, 1.36, -half)
  panel([12.98, 3.48, 61.138], [7.92, 1.18, 0.13], iron)
  w.lamp(12.92, 2.94, 61.41, 0x89ceff, 6, '', 2.1, 26).scale.setScalar(1.3)
  b.box([12.96, 2.88, 61.23], [2.3, 0.084, 0.136], 'L95daff')
  for (const s of [-1, 1]) {
    b.box([12.96 + s * 1.176, 1.44, 61.16], [0.103, 2.84, 0.106], '386ea2')
    for (const y of [0.25, 1.16, 2.37]) b.box([12.96 + s * 1.176, y, 61.22], [0.106, 0.14, 0.024], ivory)
  }
  // Office records, returned passes and the night shift's pinboard.
  panel([14, 2.19, 50.35], [5.54, 2.63, 0.14], oak, 'Wood')
  panel([9.17, 2.08, 55.28], [0.094, 3.95, 9.96], '9c9c86', 'Plaster')
  b.box([9.25, 2.14, 55.3], [0.105, 1.99, 4.79], oak)
  ink.add('chart', 9.313, 2.14, 55.3, 4.57, 1.82, half)
  for (let i = 0; i < 5; i++) {
    const x = 12.04 + i * 0.98
    ink.add(i % 2 ? 'sheet' : 'stub', x, 1.735, 50.426, 0.622, 0.882)
    b.box([x, 2.116, 50.444], [0.082, 0.067, 0.043], i % 2 ? gold : 'bb452a')
  }
  for (let j = 0; j < 4; j++) {
    b.box([11 + j * 1.58, 5, 53], [0.08, 1.4, 0.068], iron)
    b.box([11 + j * 1.58, 4.32, 53], [0.24, 0.16, 0.56], iron)
  }
  b.box([13.37, 4.17, 53], [5.21, 0.056, 0.16], 'Lffc46a')
  // Wrap the near column in office blue where it overlaps the door from the seats.
  panel([10.36, 2.52, 63], [0.38, 1.53, 0.52], '265784', 'Resin')
  for (const y of [1.86, 3.18]) b.box([10.36, y, 63], [0.4, 0.05, 0.54], 'L89c3ff')
  const signs = ink.build()

  // The ticket printer sits entirely on the existing west counter.
  panel([-5.28, 1.57, 53.12], [0.927, 0.85, 0.58], 'ad5336', 'Resin')
  b.box([-5.28, 1.711, 53.422], [0.734, 0.544, 0.04], iron)
  ink.add('machine', -5.28, 1.711, 53.447, 0.612, 0.502)
  b.box([-5.28, 1.318, 53.426], [0.68, 0.13, 0.072], iron)
  b.box([-5.28, 1.387, 53.464], [0.53, 0.012, 0.012], 'Lffaf36')
  ink.add('ticket', -5.28, 1.282, 53.534, 0.393, 0.166, 0, -1.07)
  // The only searchable case has a pair of bright webbing straps and a tag.
  for (const x of [-7.21, -6.79]) props.box([x, 0.4, 67], [0.064, 0.776, 0.405], gold)
  props.box([-7, 0.931, 67.056], [0.47, 0.243, 0.043], iron)
  ink.add('bag', -7, 0.931, 67.082, 0.452, 0.226)
  // Stranded stuffed bear by the small red case.
  function plush(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: string) {
    props.add(
      new T.SphereGeometry(1, 14, 10),
      new T.Matrix4().makeScale(rx, ry, rz).setPosition(-2.44 + x, y, 66.22 + z),
      color,
    )
  }
  const fur = 'c08243'
  plush(0, 0.279, 0, 0.163, 0.193, 0.122, fur)
  plush(0, 0.492, 0, 0.176, 0.154, 0.138, fur)
  for (const s of [-1, 1]) {
    plush(0.136 * s, 0.605, 0, 0.062, 0.063, 0.045, fur)
    plush(0.136 * s, 0.605, 0.027, 0.046, 0.044, 0.032, ivory)
    plush(0.075 * s, 0.518, 0.124, 0.017, 0.023, 0.014, iron)
    plush(0.159 * s, 0.29, 0.045, 0.053, 0.098, 0.054, fur)
    plush(0.106 * s, 0.17, 0.14, 0.076, 0.077, 0.107, fur)
    plush(0.106 * s, 0.17, 0.21, 0.056, 0.059, 0.043, ivory)
  }
  plush(0, 0.454, 0.117, 0.091, 0.06, 0.05, ivory)
  plush(0, 0.473, 0.164, 0.033, 0.021, 0.014, iron)
  plush(0, 0.378, 0, 0.158, 0.037, 0.145, 'c93424')
  props.box([-2.4, 0.302, 66.351], [0.082, 0.153, 0.03], 'bc3625')
  // Paperwork, ring binders, pens and half-finished drinks on both desks.
  for (const [x, z] of [
    [-11, 55],
    [14, 53],
  ]) {
    for (let i = 0; i < 6; i++) {
      const X = x + 0.596 + i * 0.094
      props.box([X, 1.13, z - 0.25], [0.086, 0.429, 0.324], i % 3 === 0 ? '963725' : teal)
      props.box([X, 1.212, z - 0.084], [0.057, 0.142, 0.01], ivory)
      props.rod([X, 1.005, z - 0.086], [X, 1.005, z - 0.071], 0.033, iron, 8)
    }
    props.rod([x + 0.784, 0.916, z + 0.248], [x + 0.784, 1.11, z + 0.248], 0.146, ivory, 16, 1.13)
    props.rod([x + 0.784, 1.109, z + 0.248], [x + 0.784, 1.115, z + 0.248], 0.14, '412619', 16)
    props.box([x + 0.569, 0.961, z + 0.24], [0.022, 0.024, 0.265], teal, -0.37)
    for (let i = 0; i < 9; i++)
      props.box(
        [x - 0.737, 0.957 + 0.012 * i, z + 0.218],
        [0.37, 0.012, 0.478],
        i % 3 ? ivory : oak,
        i * 0.023,
      )
    ink.add('sheet', x - 0.737, 1.062, z + 0.218, 0.34, 0.45, 0, -half)
  }
  const angle = -0.83
  const board = new T.BoxGeometry(0.493, 0.66, 0.046).rotateX(angle)
  shells.surface(board, new T.Matrix4().makeTranslation(-10.76, 1.209, 55.142), oak, 'Wood')
  props.box([-10.76, 1.071, 54.938], [0.08, 0.321, 0.09], iron)
  props.box([-10.76, 0.962, 55.12], [0.56, 0.049, 0.527], iron)
  props.box([-10.76, 1.433, 54.936], [0.179, 0.046, 0.045], steel)
  ink.add('slip', -10.76, 1.231, 55.162, 0.434, 0.583, 0, angle)
  const paper = ink.build()

  // A tilted pass in the return tray. Only the card goes away on pickup.
  props.box([14, 0.965, 53.14], [0.63, 0.044, 0.422], iron)
  props.box([14, 1.034, 53.073], [0.37, 0.099, 0.074], steel)
  props.box([14, 1.012, 53.264], [0.467, 0.056, 0.034], gold)
  ink.add('pass', 14, 1.125, 53.174, 0.426, 0.266, 0, -0.632)
  const pass = ink.build()
  pass.name = 'EvacuationPass'
  const small = props.build(w.e.metal),
    floor = concourse(w)
  for (const mesh of [pass, small, paper, signs]) mesh.layers.set(1)
  w.group.add(b.build(w.e.metal), shells.build(materials.solid), signs, pass, small, paper, floor)
  w.effects.push((_, flags) => {
    const { x, z } = w.e.camera.position
    const near = Math.abs(x) < 21 && z > 46 && z < 78
    small.visible &&= near
    paper.visible &&= near
    floor.visible &&= near
    signs.visible &&= near
    pass.visible &&= near && !flags.includes('card')
  })
}
