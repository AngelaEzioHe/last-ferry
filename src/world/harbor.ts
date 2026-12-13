import * as T from 'three'
import { Engine, canvasTexture, rng } from '../graphics/render'
import { Batch, rig, type Point } from '../graphics/models'
import { dock, generators } from './layout'

const steel = '69757a',
  iron = '273642',
  rust = '81412c',
  white = 'cbd1c5',
  gold = 'efa52c',
  red = 'c84221'
const r = rng(42)
function range(a: number, b: number) {
  return a + (b - a) * r()
}
export function glowMap() {
  const tex = canvasTexture(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (const [t, a] of [
      [0, 1],
      [0.055, 0.72],
      [0.18, 0.32],
      [0.45, 0.107],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
  return tex
}
export function harbor(e: Engine) {
  const generatorFX: ((on: boolean, time: number) => void)[] = []
  const { scene, metal } = e,
    b = new Batch(),
    map = glowMap()
  let parent: T.Object3D = scene
  const box = b.box.bind(b),
    rod = b.rod.bind(b)
  function glow(x: number, y: number, z: number, c: number, w: number, h = w, strength = 0.63) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: c,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: strength,
      }),
    )
    sprite.position.set(x, y, z)
    sprite.scale.set(w, h, 1)
    parent.add(sprite)
    return sprite
  }
  function shadow(x: number, z: number, w: number, h: number, angle = 0) {
    const c = (e.ao.image as HTMLCanvasElement).getContext('2d')!
    c.save()
    c.translate(512, 512)
    c.scale(1024 / 60, 1024 / 60)
    c.translate(x, z)
    c.rotate(-angle)
    c.filter = 'blur(11px)'
    c.fillStyle = 'rgba(0,0,0,.78)'
    c.fillRect(-w / 2, -h / 2, w, h)
    c.restore()
  }
  function prop(x: number, z: number, w: number, h: number, yaw = 0) {
    shadow(x, z, w + 0.6, h + 0.6, yaw)
  }
  function sign(text: string, p: Point, w: number, h: number, yaw = 0, color = '#e4e0c7', bg = '', rot = 0) {
    const tex = canvasTexture(768, 128, (c) => {
      if (bg) {
        c.fillStyle = bg
        c.fillRect(0, 0, 768, 128)
      }
      c.fillStyle = color
      c.font = '900 105px Arial'
      c.textAlign = 'center'
      c.translate(384, 0)
      c.scale(733 / c.measureText(text).width, 1)
      c.fillText(text, 0, 102)
      c.resetTransform()
      c.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 5600; i++) c.fillRect(r() * 768, r() * 128, r() * 4, r() * 3)
    })
    tex.anisotropy = 4
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
        side: T.DoubleSide,
      }),
    )
    m.position.set(...p)
    m.rotation.order = 'YXZ'
    m.rotation.y = yaw
    m.rotation.x = rot
    parent.add(m)
  }
  const fleet = ['83381f', '203f50', '24515a', '9d4131', '546264', '363d45', 'a76429']
  function stack(x: number, z: number, num: number, first: number, yaw = 0) {
    prop(x, z, 2.5, 12.25, yaw)
    for (let j = 0; j < num; j++) {
      const y = j * 2.66
      b.model('Freight', [x, y, z], yaw, fleet[(first + j * 2) % fleet.length])
      if (j <= 1) {
        const s = x > 0 ? -1 : 1
        sign(
          j ? 'NORTH   LINE' : 'M E R I D I A N',
          [x + s * 1.226 * Math.cos(yaw), y + 1.59, z - s * 1.226 * Math.sin(yaw)],
          5.4,
          0.79,
          yaw + (s * Math.PI) / 2,
          '#81867e',
        )
      }
    }
  }
  stack(7.5, 4, 3, 0)
  stack(10.2, 4, 2, 1)
  stack(8, -12.5, 2, 2)
  stack(18.9, 1, 3, 4)
  stack(17.3, 15.3, 2, 1, -0.14)
  stack(-7.7, -9.7, 2, 0)
  stack(-10.25, -10, 3, 5)
  stack(-18, -14.85, 2, 1)
  stack(-18, 14.7, 2, 3)
  stack(-11, 17, 1, 2, 1.57)
  stack(8, 20.5, 1, 5, Math.PI * 0.5)
  stack(-13, -21, 1, 4, Math.PI * 0.5)
  b.model('Terminal', [-18, 0, 0], Math.PI / 2)
  prop(-18.64, 0, 4.91, 17)
  sign('04    /    FERRY TERMINAL', [-16.26, 4.48, 0.6], 11, 0.83, Math.PI / 2, '#c5cdc6')
  // Emergency quarantine desk and the last service on the departure board.
  box([-18.07, 1.98, 4.85], [0.15, 2.3, 6.24], '17242a')
  const board = canvasTexture(1536, 512, (c) => {
    c.fillStyle = '#101b20'
    c.fillRect(0, 0, 1536, 512)
    c.fillStyle = '#caf3ff'
    c.font = 'bold 66px Arial'
    c.fillText('DEPARTURES     /     PIER 04', 53, 85)
    for (let i = 0; i < 4; i++) {
      const y = 181 + i * 90
      c.fillStyle = '#263439'
      c.fillRect(44, y - 61, 1443, 76)
      c.font = 'bold 53px monospace'
      c.fillStyle = i === 3 ? '#ffc752' : '#c8c5b7'
      c.fillText(
        ['00:15     GREY ROCK', '00:40     LONG ISLAND', '01:20     SAINT HELEN', '02:01     MERIDIAN'][i],
        70,
        y,
      )
      c.fillStyle = i === 3 ? '#ffc752' : '#ff604e'
      c.fillText(i === 3 ? 'LAST CALL' : 'CANCELLED', 1136, y)
    }
    c.fillStyle = '#040b0e44'
    for (let y = 0; y < 512; y += 5) c.fillRect(0, y, 1536, 2)
  })
  board.anisotropy = 8
  const timetable = new T.Mesh(new T.PlaneGeometry(6.04, 2.1), new T.MeshBasicMaterial({ map: board }))
  timetable.position.set(-17.97, 2, 4.85)
  timetable.rotation.y = Math.PI / 2
  scene.add(timetable)
  sign('QUARANTINE    /    NO ENTRY', [-16.34, 1.81, -4.1], 6.73, 0.51, Math.PI / 2, '#f1d8aa', '#a52914')
  for (let i = 0; i < 3; i++) {
    const z = -2.5 - 1.55 * i
    box([-16.51, 1.39, z], [0.06, 0.33, 0.25], white)
    sign('MISSING', [-16.47, 1.476, z], 0.225, 0.08, Math.PI / 2, '#190d0b')
    box([-16.472, 1.345, z], [0.01, 0.12, 0.11], iron)
  }
  for (const z of [-3, -5.8, 4.82, 6.9]) {
    prop(-15.98, z, 0.69, 1.66)
    for (const y of [0.46, 0.58, 0.73, 0.88]) {
      box(
        [y === 0.46 ? -15.98 : -16.22, y, z],
        [y === 0.46 ? 0.56 : 0.074, 0.113, 1.63],
        y === 0.46 ? steel : iron,
      )
    }
    for (const s of [-1, 1]) box([-16, 0.23, z + s * 0.66], [0.38, 0.46, 0.085], steel)
  }
  for (const [i, z] of [4.59, 5.45, -5.82].entries()) {
    const x = i === 1 ? -14.46 : -15.12,
      y = i === 1 ? 0.53 : 0.36
    box([x, y, z], [0.39, y * 2, 0.62], i === 1 ? '703426' : '1c292b')
    for (const t of [-1, 1]) {
      box([x, y, z + t * 0.194], [0.411, y * 2 + 0.011, 0.043], steel)
      rod([x, 2 * y, z + t * 0.093], [x, 2 * y + 0.126, z + t * 0.093], 0.018, steel)
    }
    rod([x, 2 * y + 0.126, z - 0.093], [x, 2 * y + 0.126, z + 0.093], 0.038, iron)
    shadow(x, z, 0.83, 0.83)
  }
  b.model('Terminal', [-7, 0, 24], Math.PI)
  sign('P O R T    M E R I D I A N', [-7, 4.48, 22.26], 12, 0.86, Math.PI)
  for (const [x, z, a] of [
    [-5, 7, 0.26],
    [13.56, 13, -0.3],
    [-3.9, -15.4, 2.98],
  ]) {
    b.model('Hauler', [x, 0, z], a)
    prop(x, z, 2.68, 7.92, a)
    for (const s of [-1, 1]) {
      const X = x + Math.sin(a) * 3.93 + s * Math.cos(a),
        Z = z + 3.93 * Math.cos(a) - s * Math.sin(a)
      glow(X, 1.39, Z, 0xffc57c, 3.7, 3.7, 0.75)
      glow(X, 1.39, Z, 0xffdcc3, 4, 0.19, 0.53)
      glow(
        x - Math.sin(a) * 3.84 + s * Math.cos(a),
        0.76,
        z - 3.84 * Math.cos(a) - s * Math.sin(a),
        0xff2510,
        3,
      )
    }
    e.light(
      x < 0 ? (z > 0 ? 0 : 1) : 2,
      x + Math.sin(a) * 5.5,
      1.8,
      z + 5.5 * Math.cos(a),
      8,
      1.68,
      1.1,
      0.49,
    )
  }
  // Quay rails, waterline, gangway and ferry
  const ship = new Batch(),
    ferry = new T.Group()
  scene.add(ferry)
  parent = ferry
  ship.model('Meridian', [3, -0.63, -32])
  // Watertight boarding vestibule and recessed door panels.
  ship.box([2, 1.4, -27.07], [3.48, 2.95, 0.84], iron)
  for (const s of [-1, 1]) {
    const X = 2 + s * 1.59
    ship.box([X, 1.33, -26.55], [0.22, 2.66, 0.36], white)
    for (let i = 0; i < 10; i++)
      ship.box([X, 0.116 + i * 0.26, -26.36], [0.175, 0.112, 0.041], i % 2 ? gold : iron)
    const dx = 2 + s * 0.72
    ship.box([dx, 1.33, -26.61], [1.397, 2.63, 0.12], '624b35')
    ship.box([dx, 1.73, -26.52], [0.88, 1.04, 0.096], iron)
    ship.box([dx, 1.73, -26.463], [0.77, 0.94, 0.049], 'Lffc35c')
    ship.box([2 + s * 0.137, 1.2, -26.506], [0.042, 0.412, 0.085], steel)
    for (let j = 0; j < 7; j++) ship.box([dx, 0.26 + 0.09 * j, -26.532], [0.76, 0.042, 0.052], iron)
  }
  ship.box([2, 2.81, -26.49], [3.61, 0.22, 0.65], white)
  ship.box([2, 2.683, -26.47], [2.85, 0.047, 0.39], 'Lffdca7')
  ferry.add(ship.build(metal))
  glow(2, 2.54, -26.24, 0xffb341, 5, 3, 0.63)
  parent = scene
  parent = ferry
  for (const x of [-8, -4, 0, 4, 8, 12]) {
    glow(x, 4.02, -26.98, 0xffab41, 9, 7, 0.44)
    glow(x, 6.4, -27.06, 0xffbc49, 7, 6, 0.41)
    if (x > 4) glow(x, 8.57, -27, 0xffce67, 7, 6, 0.41)
  }
  for (const x of [6, 11]) glow(x, 13.38, -32, 0xff2606, 3, 3, 0.78)
  sign('M E R I D I A N', [8, 0.63, -27.27], 3.74, 0.47, 0, '#e4bb79')
  parent = scene
  const gateBatch = new Batch()
  gateBatch.box([2, 1.24, -24.98], [4.41, 0.204, 0.121], iron)
  for (let i = 0; i < 19; i++)
    gateBatch.box([0.07 + i * 0.217, 1.24, -24.906], [0.202, 0.17, 0.04], i % 2 ? white : red)
  const gate = gateBatch.build(metal)
  scene.add(gate)
  parent = gate
  sign('STOP', [2, 1.26, -24.855], 0.98, 0.38, 0, '#ffffff', '#a92716')
  parent = scene
  for (let s of [-1, 1]) {
    const x = dock.x + s * 2.32
    box([x, 1.98, -24.91], [0.3, 3.96, 0.32], steel)
    for (const y of [0.51, 1.08]) {
      rod([x, y, -23.6], [x, y + 0.1, -28], 0.086, gold)
      rod([x, y, -25.45], [s * 21, y, -25.45], 0.068, steel)
    }
    for (let i = 0; i < 10; i++) {
      const xx = x + s * 1.77 * i
      box([xx, 0.6, -25.45], [0.084, 1.2, 0.084], steel)
      if (i % 2 === 0) {
        box([xx, 0.23, -24.71], [0.46, 0.45, 0.53], iron)
        box([xx, 0.54, -24.71], [0.51, 0.21, 0.55], gold)
      }
    }
    for (let i = -23; i < 24; i += 2) {
      box([s * 20.96, 1.47, i], [0.13, 2.96, 0.13], iron)
      for (const y of [0.5, 1.29, 2.78]) box([s * 20.96, y, i], [0.09, 0.09, 2.1], rust)
    }
  }
  box([dock.x, 0.021, -26.43], [4.65, 0.102, 4.4], steel)
  box([dock.x, 3.85, -24.91], [5.12, 1.2, 0.32], iron)
  sign('FERRY    ↑    04', [dock.x, 3.88, -24.73], 4.38, 0.85, 0, '#fbd996')
  const path: T.Sprite[][] = [[], []]
  const indicator = glow(2, 3.13, -24.42, 0xff420b, 5, 4, 0.8)
  box([2, 3.18, -24.69], [1.09, 0.061, 0.063], 'Lfee3bd')
  // Rusted overhead cranes and sagging service lines
  for (const [x, z, a, s] of [
    [-13, -28, -0.27, 1.35],
    [23, -13, 3.46, 1.14],
    [-26, 8, 1.08, 1.2],
    [19, 31, 2.66, 1.54],
    [-43, -51, 0.3, 2],
    [42, -58, 3, 1.9],
  ]) {
    b.model('Derrick', [x, -0.15, z], a, undefined, s)
    glow(x - s * Math.cos(a), 20 * s, z + s * Math.sin(a), 0xff320c, 4.6)
    glow(x + 19 * s * Math.cos(a), 18.7 * s, z - 19 * s * Math.sin(a), 0xff370b, 3.2)
  }
  for (let i = 0; i < 76; i++) {
    const a = range(0, 6.28),
      d = range(46, 93),
      x = d * Math.sin(a),
      z = d * Math.cos(a),
      h = range(6, 24)
    box([x, h * 0.5 - 2, z], [range(4, 15), h, range(5, 17)], iron)
    for (let j = 0; j < 4; j++) box([x + j * 1.7, h - 1, z], [1.1, range(1, 8), 1.9], steel)
    if (i % 4 === 0) {
      rod([x, 0, z], [x, h + 16, z], 2, rust, 12, 0.58)
      for (let j = 0; j < 3; j++) rod([x, h + 9 + j * 2, z], [x, h + 10 + j * 2, z], 1.6, white, 12)
      glow(x, h + 16, z, 0xff411a, 5)
    }
  }
  const emergency: T.Sprite[] = []
  function barrier(x: number, z: number, yaw: number) {
    prop(x, z, 2.54, 0.6, yaw)
    box([x, 0.21, z], [2.51, 0.41, 0.59], '53595c', yaw)
    box([x, 0.62, z], [2.49, 0.62, 0.32], '7b7669', yaw)
    for (let i = -4; i < 5; i++) {
      const u = i * 0.262
      const p = (t: number, y: number): Point => [
        x + t * Math.cos(yaw) + 0.165 * Math.sin(yaw),
        y,
        z - t * Math.sin(yaw) + 0.165 * Math.cos(yaw),
      ]
      rod(p(u - 0.09, 0.46), p(u + 0.09, 0.91), 0.134, i % 2 ? white : red)
    }
    const X = x + Math.cos(yaw),
      Z = z - Math.sin(yaw)
    rod([X, 0.94, Z], [X, 1.1, Z], 0.132, 'Lff4514', 8)
    emergency.push(glow(X, 1.13, Z, 0xff3106, 3.8))
  }
  barrier(4.3, 10.74, -0.18)
  barrier(-3.21, -0.26, 0.43)
  barrier(4.9, -9.71, 0.33)
  barrier(-11.3, 5.9, -0.27)
  barrier(15.9, -5.66, -0.12)
  barrier(-0.61, -20.09, 0.1)
  for (const [x, z] of [
    [2.37, 11.5],
    [2.81, 11.89],
    [5.7, 12.05],
    [-2.17, 9],
    [-1.49, 0.48],
    [5.2, -8.7],
    [-10, 7],
    [0.79, -19],
    [4, -22],
  ]) {
    shadow(x, z, 0.79, 0.79)
    box([x, 0.046, z], [0.398, 0.092, 0.398], iron)
    rod([x, 0.092, z], [x, 0.72, z], 0.327, red, 14, 0.21)
    rod([x, 0.36, z], [x, 0.46, z], 0.236, white, 14, 0.76)
    rod([x, 0.54, z], [x, 0.61, z], 0.153, white, 14, 0.78)
  }
  for (const [x, z] of [
    [-5, 15],
    [5.38, 6.5],
    [-5.4, -6],
    [6, -17.6],
    [-15, 5.4],
    [16, -14],
    [15, 19],
    [-12, -17],
  ]) {
    const s = Math.sign(x),
      X = x - s * 1.6
    rod([x, 0, z], [x, 8.2, z], 0.18, iron, 10, 0.58)
    rod([x, 0, z], [x, 1, z], 0.31, steel, 10, 0.84)
    rod([x, 8.19, z], [X, 8.48, z], 0.116, steel, 8)
    box([X, 8.51, z], [0.83, 0.159, 0.48], iron)
    box([X, 8.399, z], [0.78, 0.056, 0.42], x < 0 ? 'Lceebff' : 'Lffc874')
    const color = x < 0 ? 0xb0e6ff : 0xffa347
    glow(X, 8.31, z, color, 8, 8, 0.89)
    glow(X, 8.31, z, color, 7, 0.141, 0.43)
    glow(X, 6.81, z, color, 5, 8, 0.15)
    if (z === 6.5 || z === -6 || z === -17.6 || z === 15 || z === 5.4) {
      const id = z === 6.5 ? 3 : z === -6 ? 4 : z === -17.6 ? 5 : z === 15 ? 6 : 7
      e.light(id, X, 7.6, z, 14, ...((x < 0 ? [1.26, 1.94, 2.48] : [3.18, 1.7, 0.54]) as Point))
    }
    prop(x, z, 0.28, 0.28)
    if (z < 10) {
      for (let k = 0; k < 3; k++) {
        const path = (t: number): Point => [
          x + s * t * 16,
          7.84 - 3.24 * Math.sin(t * 3.14) + t * 2 + k * 0.16,
          z + t * 5.1 + k * 0.46,
        ]
        for (let j = 0; j < 16; j++) rod(path(j / 16), path((j + 1) / 16), 0.033, iron)
      }
    }
  }
  for (let i = 0; i < 2; i++) {
    const { x, z } = generators[i]
    for (let j = 0; j < 6; j++) {
      const X = i === 0 ? -2.1 : 3.48,
        Z = 5 - j * 4.9
      box([X, 0.03, Z], [0.21, 0.064, 0.37], steel)
      path[i].push(glow(X, 0.13, Z, 0x39ffcd, 1.89))
    }
    prop(x, z, 2.31, 1.42)
    const rigged = rig('Diesel', metal)
    rigged.position.set(x, 0, z)
    scene.add(rigged)
    const y = 3.18
    for (const s of [-1, 1]) box([x + s * 1.28, 1.8, z - 0.92], [0.069, 3.6, 0.084], iron)
    box([x, y, z - 0.92], [2.63, 0.77, 0.075], iron)
    for (const s of [-1, 1])
      sign(
        'GENERATOR   ' + (i ? 'B' : 'A'),
        [x, y, z - 0.92 + s * 0.046],
        2.49,
        0.51,
        s === 1 ? 0 : Math.PI,
        '#ffd481',
      )
    const sprite = glow(x - 0.75, 2.053, z, 0xff2709, 4.38)
    const lever = rigged.getObjectByName('Switch')!,
      beacon = rigged.getObjectByName('Beacon') as T.Mesh
    const light = beacon.geometry.attributes.tint as T.BufferAttribute
    generatorFX.push((on, t) => {
      sprite.material.color.setHex(on ? 0x2cf3ac : 0xff2709)
      sprite.material.opacity = on ? 0.74 : 0.49 + 0.31 * Math.sin(t * 4)
      e.light(8 + i, x, 2.33, z + 0.78, 7, ...((on ? [0.15, 2.1, 1.1] : [2.3, 0.42, 0.12]) as Point))
      const angle = on ? -0.26 : 1.65
      if (lever.rotation.x !== angle) {
        lever.rotation.x = angle
        for (let k = 0; k < light.count; k++) light.setXYZ(k, on ? 0.15 : 1, on ? 1 : 0.2, on ? 0.62 : 0.06)
        light.needsUpdate = true
      }
      path[i].forEach((o) => (o.visible = on))
    })
  }
  e.light(10, 4.2, 1.49, 11, 5, 2.3, 0.24, 0.057)
  e.light(11, 2, 4, -24, 12, 2.58, 1.68, 0.65)
  e.light(12, -15, 3, 0.5, 7, 0.45, 0.94, 1.48)
  e.light(13, 15, 5, 5, 15, 1.34, 1.76, 2.04)
  sign('04   ↑', [0.1, 0.013, -6], 3.28, 3.48, 0, '#a19a75', '', -Math.PI / 2)
  sign('←   A', [0.27, 0.014, 1.95], 3.22, 1.86, 0, '#ada581', '', -Math.PI / 2)
  // Bent rebar, loose paper, shattered pieces of concrete and abandoned cargo.
  for (let i = 0; i < 780; i++) {
    const x = range(-19, 19),
      z = range(-23, 21),
      s = range(0.028, 0.23)
    if (Math.abs(x) < 2.4 && r() < 0.74) continue
    box(
      [x, 0.009, z],
      [s, 0.016 + s * (i % 7 === 0 ? 0.42 : 0), s * range(0.44, 1.6)],
      i % 8 === 0 ? '959b8c' : i % 3 ? '202629' : '48423c',
      r() * 6,
    )
  }
  for (const [x, z] of [
    [6, 9],
    [5.47, -2],
    [-6, -5],
    [16, 6],
    [-12, -14],
    [-9, 13],
    [-2.91, 18],
    [11, -16],
  ]) {
    prop(x, z, 1.48, 1.14)
    for (let j = 0; j < 2; j++) {
      const a = x + j * 0.68 - 0.34
      rod([a, 0, z], [a, 0.92, z], 0.61, j ? iron : rust, 16)
      for (const y of [0.08, 0.31, 0.62, 0.893]) rod([a, y, z], [a, y + 0.035, z], 0.642, steel, 16)
    }
  }
  scene.add(b.build(metal))
  let last = 0,
    open = 0
  return (time: number, power: boolean[], departure: number) => {
    const dt = Math.min(0.15, time - last)
    last = time
    ferry.position.x = departure > 0 ? -Math.min(56, departure ** 1.4 * 1.03) : 0
    ferry.position.z = departure > 0 ? -Math.min(22, departure * 1.11) : 0
    open = power.every(Boolean) ? Math.min(1, open + dt * 1.4) : 0
    gate.position.y = open * 1.81
    generatorFX.forEach((fn, i) => fn(power[i], time))
    const ready = power.every(Boolean)
    indicator.material.color.setHex(ready ? 0x2fffb1 : 0xff4011)
    indicator.material.opacity = 0.69 + Math.sin(time * 3) * 0.28
    emergency.forEach(
      (glow, i) => (glow.material.opacity = 0.22 + Math.pow(Math.max(0, Math.sin(time * 3.8 + i)), 4) * 0.68),
    )
    e.uniforms.colors.value[10].set(2.8, 0.32, 0.056).multiplyScalar(emergency[0].material.opacity)
    e.uniforms.colors.value[7].set(1.26, 1.94, 2.48).multiplyScalar(Math.sin(time * 1.9) > 0.88 ? r() : 1)
  }
}
