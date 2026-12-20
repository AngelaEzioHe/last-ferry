import * as T from 'three'
import type { World } from './world'
import { canvasTexture, rng } from '../graphics/render'
import type { Point } from '../graphics/models'

// Art pass independent of gameplay RNG. Materially small features share the
// static mesh in their block, with a separate atlas for the evacuation notices.
export function details(w: World) {
  const r = rng(420)
  const steel = '657580',
    iron = '1c2b31',
    ochre = 'b68a41'
  function line(x: number, z: number, X: number, Z: number, h: number, sag: number, count: number) {
    const b = w.cell(x, z)
    for (let i = 0; i < count; i++) {
      const at = (t: number): Point => [
        x + (X - x) * t,
        h + 0.16 * i - (sag + i * 0.17) * Math.sin(t * Math.PI),
        z + (Z - z) * t + 0.155 * i,
      ]
      for (let j = 0; j < 18; j++) b.rod(at(j / 18), at((j + 1) / 18), 0.041, iron)
    }
  }
  for (const [x, z, X, Z] of [
    [-13, 38, 12, 38],
    [12, 38, 20, 23],
    [22, 61, 38, 59],
    [38, 59, 68, 60],
    [-75, 35, -46, 30],
    [-46, 30, -38, 19],
    [-46, -27, -21, -20],
    [2, -25, -3, -37],
    [-3, -37, 8, -49],
    [8, -49, 6, -68],
    [59, -29, 73, 12],
  ])
    line(x, z, X, Z, 7.32, 1.73, 3)
  // Broken fluorescent housing, evacuation papers, and wall-mounted mains.
  for (const [x, z, width, y, dir] of [
    [0, 50.25, 35.52, 5.13, 1],
    [0, 73.74, 35.52, 4.81, -1],
    [-56, -4.73, 29.43, 6.62, 1],
    [46, 41.34, 15.37, 3.89, 1],
    [70, 30.26, 15.4, 3.77, 1],
    [132, -15.66, 17.4, 3.65, 1],
  ]) {
    for (const d of [0, 0.17, 0.27])
      w.box(x, y + d, z, width, d ? 0.059 : 0.114, 0.104, d === 0.17 ? ochre : iron)
    for (let i = 0; i < width; i += 3.45) {
      w.box(x - width / 2 + i, y + 0.14, z + 0.07 * dir, 0.072, 0.44, 0.081, steel)
    }
  }
  for (const x of [-63, -49]) {
    for (const z of [2, 11, 18]) {
      w.box(x, 6.31, z, 3.1, 0.137, 0.49, iron)
      for (const d of [-1, 1]) {
        w.box(x + d * 1.42, 7.21, z, 0.033, 1.8, 0.029, steel)
        w.box(x, 6.21, z + d * 0.141, 2.83, 0.044, 0.07, x === -49 && z === 11 ? iron : 'Ladced6')
      }
    }
    for (const d of [-1, 1]) {
      w.box(x + d * 3.5, 0.104, 8, 0.136, 0.013, 25.62, ochre)
      for (let i = 0; i < 9; i++) w.box(x + d * 3.73, 0.107, -4 + i * 3, 0.61, 0.012, 0.131, ochre)
    }
  }
  line(-61, 4, -46, 7, 7.66, 2.41, 2)
  w.sign('09   /   干货区   DRY STORAGE', -49.9, 4.28, -4.803, 9.1, 1.6)
  w.sign('西泵站   WEST PUMP   →', -60.5, 4.37, -4.431, 4.86, 0.8, 0, '#d1a541')
  w.sign('I HEAR YOU, QING.', -62.3, 1.59, 20.71, 5.72, 0.7, Math.PI, '#cda989', '#352927', true)
  for (const z of [33, 43, 53]) {
    for (const s of [-1, 1]) {
      w.box(132 + 4.78 * s, 3.11, z, 4.28, 0.155, 0.21, iron)
      w.box(132 + s * 6.73, 1.92, z, 0.233, 3.4, 0.4, steel)
      w.box(132 + s * 6.67, 1.22, z, 0.31, 0.52, 0.489, ochre)
    }
    w.box(132, 3.28, z, 13.95, 0.15, 0.28, iron)
    w.box(132, 0.104, z, 2.38, 0.015, 0.131, ochre)
  }
  // Water-stained announcements held down by two lengths of tape.
  const flyer = canvasTexture(384, 512, (c) => {
    c.fillStyle = '#bcb8a4'
    c.fillRect(0, 0, 384, 512)
    c.fillStyle = '#97352c'
    c.fillRect(20, 20, 344, 106)
    c.fillStyle = '#ece3cc'
    c.textAlign = 'center'
    c.font = '900 42px sans-serif'
    c.fillText('紧 急 撤 离', 192, 77)
    c.font = 'bold 22px sans-serif'
    c.fillText('E V A C U A T I O N', 192, 109)
    c.fillStyle = '#364048'
    c.font = '900 111px sans-serif'
    c.fillText('04 ↑', 192, 251)
    c.font = 'bold 26px sans-serif'
    c.fillText('持证登船  /  PASS ONLY', 192, 299)
    for (let i = 0; i < 10; i++) c.fillRect(29, 325 + 13 * i, 240 + 81 * r(), 5)
    c.fillStyle = '#963928'
    c.rotate(-0.12)
    c.font = 'italic 38px cursive'
    c.fillText('keep quiet', 149, 503)
    c.fillStyle = '#45321824'
    for (let i = 0; i < 20000; i++) c.fillRect(r() * 460 - 60, r() * 600, r() * 4, r() * 4)
  })
  const mat = new T.MeshBasicMaterial({ map: flyer, color: 0xc2cacc })
  const sheet = new T.PlaneGeometry(0.82, 1.095)
  for (const [x, y, z, yaw] of [
    [-2.74, 1.64, 50.29, 0],
    [10.18, 1.67, 61.14, 0],
    [-12.7, 1.49, 73.73, Math.PI],
    [40.1, 1.77, 55.19, 0],
    [51.64, 1.91, 55.19, 0],
    [64.31, 1.62, 44.21, 0],
    [-53.13, 1.61, 21.21, 0],
    [127.61, 1.83, -6.83, 0],
    [138.66, 1.6, 15.78, Math.PI],
  ]) {
    const angle = r() * 0.25 - 0.13
    if (z === 55.19) continue // Tide Mart supplies its own window prints. Preserve the wear sequence.
    const poster = new T.Mesh(sheet, mat)
    poster.position.set(x, y, z)
    poster.rotation.set(0, yaw, angle)
    w.group.add(poster)
    for (const s of [-1, 1]) w.box(x, y + 0.542 * s, z + 0.005 * Math.cos(yaw), 0.37, 0.077, 0.018, '998c69')
  }
  // The closed ticket counters still hold claim slips and desk terminals.
  for (const x of [-5.28, 5.28]) {
    w.box(x + 1, 1.45, 53.176, 0.56, 0.389, 0.023, '132a34')
    w.box(x + 1, 1.28, 53.19, 0.09, 0.02, 0.01, 'Lffc460')
    for (let j = 0; j < 11; j++) {
      w.box(
        x - 1.18 + r() * 0.59,
        1.149 + j * 0.002,
        52.88 + r() * 0.26,
        0.19,
        0.002,
        0.27,
        'b09f81',
        r() * 0.65,
      )
    }
  }
  // Patch plates and drains follow the pier edge.
  for (const x of [-77, -53, -29, -5, 19, 43, 67]) {
    w.box(x, 0.009, -68, 4.32, 0.016, 0.56, iron)
    for (let k = 0; k < 25; k++) w.box(x + k * 0.176 - 2.11, 0.023, -68, 0.049, 0.018, 0.59, steel)
    for (let k = 0; k < 7; k++) w.box(x + k * 0.6 - 1.8, 0.019, -70.3, 0.214, 0.017, 0.71, ochre, 0.38)
  }
}
