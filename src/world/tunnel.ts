import * as T from 'three'
import { decals } from '../graphics/environment'
import { Batch } from '../graphics/models'
import { PrintBatch } from '../graphics/printBatch'
import { canvasTexture, rng } from '../graphics/render'
import { SurfaceBatch } from '../graphics/weathering'
import type { DistrictMaterials } from './surfaces'
import { iron, steel, type World } from './world'

const half = Math.PI / 2,
  center = 132,
  length = 38,
  mid = 45
const exits = [
  { z: 26.48, dir: 1, id: '01', name: '医疗营   FIELD HOSPITAL', accent: '80d6c4', light: 0x8adccd },
  { z: 63.58, dir: -1, id: '09', name: '仓库   WAREHOUSE', accent: 'efb466', light: 0xffbd75 },
] as const

function tunnelPrint() {
  const tiles = {
    tide: [0, 0, 192, 480],
    east: [192, 0, 320, 112],
    west: [192, 112, 320, 112],
    eastArrow: [192, 224, 160, 160],
    westArrow: [352, 224, 160, 160],
    junction: [192, 384, 320, 96],
  }
  const random = rng(731)
  const map = canvasTexture(512, 512, (c) => {
    function text(value: string, x: number, y: number, height: number, width: number, color: string) {
      c.font = '900 ' + height + 'px Arial, "PingFang SC", sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.fillText(value, x, y, width)
    }
    function tile(key: keyof typeof tiles, draw: (w: number, h: number) => void) {
      const [x, y, w, h] = tiles[key]
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      draw(w, h)
      c.globalCompositeOperation = 'source-atop'
      for (let i = 0; i < (w * h) / 20; i++) {
        c.fillStyle = i % 2 ? '#171b1f43' : '#bac5a527'
        c.fillRect(random() * w, random() * h, 1 + random() * 4, 2 + random() * 8)
      }
      c.restore()
    }
    tile('tide', (w, h) => {
      c.fillStyle = '#c8c6a8'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#263d44'
      c.fillRect(6, 6, w - 12, 94)
      text('旧 潮 痕', 96, 33, 29, 150, '#e6dec0')
      text('HIGH WATER', 96, 69, 17, 153, '#e6dec0')
      for (let i = 0; i <= 15; i++) {
        const y = 127 + i * 22,
          major = i % 5 === 0
        c.fillStyle = major ? '#562e24' : '#495058'
        c.fillRect(16, y, major ? 83 : 40, major ? 5 : 3)
        if (major) text(((15 - i) / 10).toFixed(1) + ' m', 140, y, 19, 73, '#303b40')
      }
      c.fillStyle = '#89432f82'
      c.fillRect(8, 249, w - 16, 9)
      c.fillStyle = '#5e635971'
      c.fillRect(6, 337, w - 12, 137)
    })
    for (const [key, label, english, color] of [
      ['east', '01   医疗营  ↑', 'FIELD HOSPITAL', '#8bc9b9'],
      ['west', '09   仓库  ↑', 'WAREHOUSE', '#d7ab75'],
      ['junction', 'T-02  排水', 'DRAIN', '#949e92'],
    ] as const)
      tile(key, (w, h) => {
        c.fillStyle = '#1b2e34'
        c.fillRect(0, 0, w, h)
        c.strokeStyle = color
        c.lineWidth = 4
        c.strokeRect(8, 8, w - 16, h - 16)
        text(label, w / 2, h * 0.36, 42, w - 48, color)
        text(english, w / 2, h * 0.75, 25, w - 48, color)
      })
    for (const [key, color] of [
      ['eastArrow', '#75bbaaab'],
      ['westArrow', '#d9ae76b2'],
    ] as const)
      tile(key, () => text('↑', 80, 81, 158, 137, color))
  })
  map.anisotropy = 4
  return new PrintBatch(
    tiles,
    new T.MeshBasicMaterial({ map, alphaTest: 0.075, transparent: true, depthWrite: false }),
  )
}

function floor(w: World, materials: DistrictMaterials) {
  // Keep the slab out of the mirrored pass. Its underside would cover every fixture reflection.
  const slab = new Batch()
  slab.box([center, 0.046, mid], [14, 0.088, length], '4c5659')
  const base = slab.build(w.e.metal)
  base.layers.set(1)

  const random = rng(810)
  const marks = decals(125, 26, 14, length, (c) => {
    c.globalCompositeOperation = 'multiply'
    for (const { z, dir } of exits)
      for (let i = 0; i < 190; i++) {
        const run = random()
        c.fillStyle = i % 5 ? '#d37ff870' : '#8977da64'
        c.beginPath()
        c.ellipse(
          center + (random() - 0.5) * (2.2 + run * 0.6),
          z + dir * (0.9 + run * run * 10),
          0.09 + random() * 0.39,
          0.18 + random() * 1.36,
          (random() - 0.5) * 0.15,
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    // Silt sits along the curb and across the sunken joints.
    c.fillStyle = '#968abb87'
    for (const x of [125.63, 138.15]) c.fillRect(x, 26.3, 0.25, 37.3)
    for (let z = 29.3; z < 63; z += 3.4) c.fillRect(125, z, 14, 0.026)
  })
  const film = new SurfaceBatch()
  film.surface(
    new T.PlaneGeometry(14, length),
    new T.Matrix4().makeRotationX(-half).setPosition(center, 0.093, mid),
    '344346',
    'Asphalt',
  )
  const wet = film.build(materials.asphalt(marks))
  wet.name = 'TunnelWetFloor'
  wet.layers.set(1)
  wet.renderOrder = -1
  w.group.add(base, wet)
}

export function buildTunnel(w: World, materials: DistrictMaterials) {
  w.room(center, mid, 14, length, 3.8, iron, false, 0, { floor: false, lights: false })
  w.prop('Spool', 131, 42)
  w.prop('Crate', 134, 49)
  w.cache('buried', 136, 39, 'Locker')
  w.note('tunnelDoc', '潮位表|Tide sheet', 128, 52)
  w.passage('backWest', '回到仓库|West hatch', 132, 62.9, -45, 27.4)
  w.passage('backEast', '前往医疗营|Hospital hatch', 132, 27.1, -10, -12)
  floor(w, materials)

  const structure = new Batch(),
    print = tunnelPrint()
  for (const side of [-1, 1]) {
    const main = center + side * 5.86,
      returnX = center + side * 6.39,
      y = side === -1 ? 2.91 : 2.61
    structure.box([center + side * 6.87, 0.31, mid], [0.11, 0.44, length], '41494a')
    structure.rod([main, y, 26.15], [main, y, 63.85], 0.32, side === -1 ? '895741' : '4a7677', 14)
    structure.rod([returnX, y + 0.5, 26.15], [returnX, y + 0.5, 63.85], 0.14, '596467', 10)
    for (const z of [29, 34.7, 40.4, 46.1, 51.8, 57.5, 62.2]) {
      structure.rod([main, y, z - 0.14], [main, y, z + 0.14], 0.43, steel, 14)
      for (const offset of [-0.12, 0.12])
        structure.rod([main, y, z + offset - 0.014], [main, y, z + offset + 0.014], 0.475, iron, 14)
      structure.box([center + side * 6.48, y - 0.25, z], [1.015, 0.095, 0.19], steel)
      structure.box([center + side * 6.79, 1.85, z], [0.25, 3.56, 0.28], '3a4d51')
    }
  }
  for (const z of [32.5, 42.5, 52.5, 61.4]) {
    structure.box([center, 3.44, z], [13.85, 0.28, 0.43], '26353c')
    structure.box([center, 3.29, z], [13.76, 0.045, 0.42], '516068')
  }

  for (const { z, dir, id, name, accent, light } of exits) {
    const yaw = dir > 0 ? 0 : Math.PI
    structure.box([center, 1.3, z - dir * 0.09], [3.44, 2.58, 0.28], '17262b')
    structure.box([center, 2.81, z], [5.08, 0.89, 0.28], iron)
    w.sign(id + '  ' + name + '  ↑', center, 2.81, z + dir * 0.16, 4.96, 0.75, yaw, '#' + accent, '#182a31')
    for (const side of [-1, 1]) {
      const x = center + side * 1.62
      structure.box([x, 1.25, z], [0.18, 2.34, 0.39], steel)
      structure.box([center + side * 1.92, 1.33, z - dir * 0.14], [0.54, 2.67, 0.24], iron)
      structure.box([x + side * 0.21, 1.55, z + dir * 0.17], [0.055, 1.38, 0.055], 'L' + accent)
    }
    for (let y = 0.25; y < 2.5; y += 0.19)
      structure.box([center, y, z + dir * 0.075], [2.94, 0.036, 0.09], '3c4846')
    for (const d of [1.26, 5.96]) {
      const lampZ = z + dir * d
      structure.box([center, 3.52, lampZ], [2.3, 0.19, 0.39], iron)
      structure.box([center, 3.41, lampZ], [2.05, 0.052, 0.183], 'L' + accent)
      w.lamp(center, 3.31, lampZ, light, d < 2 ? 7.2 : 6.1, '', d < 2 ? 2.78 : 1.68, 38).scale.set(
        1.06,
        0.62,
        1,
      )
    }
    // Keep the exit arrow between its gate and the arrival point from above.
    print.add(id === '01' ? 'eastArrow' : 'westArrow', center, 0.098, z + dir * 1.4, 1.34, 1.55, yaw, -half)
  }

  // Keep the original reading spot. The wall gauge is a historical mark on the dry side.
  structure.box([125.28, 1.31, 52.38], [0.079, 2.01, 0.82], iron)
  print.add('tide', 125.324, 1.31, 52.38, 0.8, 1.99, half)
  for (const z of [48.1, 49.6, 51.4, 52.82, 54.2, 55.86]) {
    structure.box([125.172, 0.75, z], [0.022, 0.032, 1.21], '766846')
    structure.box([125.174, 0.73, z + 0.16], [0.023, 0.07, 0.66], '4c4f40')
  }
  print.add('east', 128.35, 2.29, 41.5, 1.84, 0.64)
  print.add('west', 135.65, 2.29, 47.8, 1.84, 0.64, Math.PI)
  for (const [x, z, yaw] of [
    [128.35, 41.46, 0],
    [135.65, 47.84, Math.PI],
  ]) {
    structure.box([x, 2.29, z], [1.91, 0.7, 0.063], '293c43', yaw)
    for (const s of [-1, 1]) structure.box([x + s * 0.67, 3.09, z], [0.06, 0.94, 0.063], iron)
  }
  print.add('junction', 138.812, 1.5, 43, 1.35, 0.41, -half)
  const frames = structure.build(w.e.metal),
    plates = print.build()
  plates.layers.set(1)
  w.group.add(frames, plates)
}
