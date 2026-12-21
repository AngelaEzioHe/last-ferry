import * as T from 'three'
import { Batch, modelRoot } from '../graphics/models'
import { PrintBatch } from '../graphics/printBatch'
import { canvasTexture, rng } from '../graphics/render'
import { solid } from './layout'
import { iron, steel, teal, gold, white, type World } from './world'

const center = 132,
  half = Math.PI / 2,
  ledger = { x: 125, z: 11 },
  helm = { x: 132, z: -13 }
const luggage = [
  [127, 7],
  [135, 10],
  [138, -1],
  [129, -4],
] as const
const rows = [9, 5, 1, -3]

function cabinPrint() {
  const tiles = {
    roster: [0, 0, 512, 256],
    cover: [512, 0, 256, 256],
    tag: [768, 0, 128, 192],
    damp: [0, 256, 256, 224],
    floor: [256, 256, 256, 224],
    jacket: [512, 256, 256, 128],
    arrow: [768, 256, 256, 224],
    radar: [0, 512, 256, 192],
    course: [256, 512, 256, 192],
    depart: [512, 512, 256, 192],
    glass: [0, 704, 768, 320],
  }
  const random = rng(951)
  const map = canvasTexture(1024, 1024, (c) => {
    const ivory = '#f0e2bf',
      jade = '#a8e5d2',
      navy = '#172e36'
    function text(value: string, x: number, y: number, height: number, width: number, color: string) {
      c.font = '900 ' + height + 'px Arial, "PingFang SC", sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.fillText(value, x, y, width)
    }
    function tile(key: keyof typeof tiles, color: string, draw: (w: number, h: number) => void) {
      const [x, y, w, h] = tiles[key]
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      if (color) {
        c.fillStyle = color
        c.fillRect(0, 0, w, h)
      }
      draw(w, h)
      c.globalCompositeOperation = 'source-atop'
      for (let i = 0; i < (w * h) / 50; i++) {
        c.fillStyle = i % 2 ? '#11182545' : '#bec4ac32'
        c.fillRect(random() * w, random() * h, 1 + random() * 4, 1 + random() * 5)
      }
      c.restore()
    }
    tile('roster', navy, (w, h) => {
      c.strokeStyle = ivory
      c.lineWidth = 5
      c.strokeRect(11, 11, w - 22, h - 22)
      text('乘 员 名 册', 256, 93, 77, 440, ivory)
      text('CREW LEDGER', 256, 178, 53, 440, ivory)
    })
    tile('cover', '#654435', () => {
      c.fillStyle = '#b89864'
      c.fillRect(0, 0, 26, 256)
      c.strokeStyle = '#c9aa73'
      c.lineWidth = 4
      c.strokeRect(37, 15, 204, 226)
      text('子 午 线 号', 137, 62, 28, 194, ivory)
      text('乘员名册', 137, 125, 41, 194, ivory)
      text('CREW LEDGER', 137, 172, 22, 194, ivory)
    })
    tile('tag', '#c9b47f', () => {
      c.fillStyle = '#374653'
      c.beginPath()
      c.arc(64, 26, 9, 0, Math.PI * 2)
      c.fill()
      text('04', 64, 78, 61, 105, navy)
      text('行李牌', 64, 125, 24, 108, navy)
      text('BAGGAGE', 64, 158, 19, 108, navy)
    })
    tile('jacket', '#8c4c31', (w) => {
      text('救生衣', w / 2, 38, 40, w - 28, ivory)
      text('LIFEJACKET', w / 2, 92, 29, w - 24, ivory)
    })
    for (const key of ['damp', 'floor'] as const)
      tile(key, '', (w, h) => {
        for (let i = 0; i < (key === 'floor' ? 38 : 62); i++) {
          const x = w * (0.14 + random() * 0.72),
            y = h * (0.14 + random() * 0.72),
            rx = 7 + random() * 23,
            ry = 5 + random() * 13
          const water = c.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry))
          water.addColorStop(0, i % 5 ? '#122c3372' : '#97b2b745')
          water.addColorStop(1, '#122c3300')
          c.fillStyle = water
          c.beginPath()
          c.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2)
          c.fill()
        }
      })
    tile('arrow', '', () => text('↑', 128, 111, 195, 207, '#bac2a095'))
    tile('radar', '#142f36', () => {
      c.strokeStyle = '#7cb4a55e'
      c.lineWidth = 2
      for (const r of [18, 36, 53]) {
        c.beginPath()
        c.arc(128, 72, r, 0, Math.PI * 2)
        c.stroke()
      }
      c.fillStyle = '#78ae9a58'
      c.beginPath()
      c.moveTo(128, 72)
      c.arc(128, 72, 55, -0.86, -0.25)
      c.fill()
      text('雷达  /  RADAR', 128, 151, 26, 223, jade)
    })
    tile('course', '#17323a', () => {
      c.fillStyle = '#568278'
      for (let i = 0; i < 19; i++) c.fillRect(22 + i * 11.5, 60, 2, i % 3 ? 13 : 26)
      text('W    N    E', 128, 38, 24, 221, jade)
      text('航向  /  HEADING', 128, 150, 25, 228, jade)
    })
    tile('depart', '#493c29', (w, h) => {
      c.strokeStyle = '#e5ae64'
      c.lineWidth = 5
      c.strokeRect(11, 11, w - 22, h - 22)
      text('离 港', 128, 74, 51, 202, '#f6d49a')
      text('CAST OFF', 128, 130, 33, 210, '#f6d49a')
    })
    tile('glass', '#172b38', (w, h) => {
      const fog = c.createLinearGradient(0, 0, 0, h)
      fog.addColorStop(0, '#131e2a')
      fog.addColorStop(0.59, '#243643')
      fog.addColorStop(1, '#536e75')
      c.fillStyle = fog
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 440; i++) {
        const x = random() * w,
          y = random() * h
        c.fillStyle = i % 3 ? '#bfd3d62b' : '#acbdba16'
        c.fillRect(x, y, 1 + random() * 2, 7 + random() * 40)
      }
    })
  })
  map.anisotropy = 4
  return new PrintBatch(
    tiles,
    new T.MeshBasicMaterial({ map, alphaTest: 0.07, transparent: true, depthWrite: false }),
  )
}

function safetyVests(dressing: Batch) {
  const vest = new T.Shape()
  vest.moveTo(-0.24, 0.04)
  vest.lineTo(-0.21, 0.63)
  vest.lineTo(-0.08, 0.69)
  vest.lineTo(0, 0.47)
  vest.lineTo(0.08, 0.69)
  vest.lineTo(0.21, 0.63)
  vest.lineTo(0.24, 0.04)
  vest.lineTo(0.03, 0.01)
  vest.lineTo(0, 0.15)
  vest.lineTo(-0.03, 0.01)
  vest.closePath()
  const foam = new T.ExtrudeGeometry(vest, {
    depth: 0.081,
    bevelThickness: 0.026,
    bevelSize: 0.031,
    bevelSegments: 2,
  })
  // Batch also merges indexed stock meshes and boxes.
  foam.setIndex(Array.from({ length: foam.attributes.position.count }, (_, i) => i))
  for (const [x, y, z] of [
    [129.07, 0.73, 9.335],
    [134.93, 0.73, 5.335],
    [127.76, 0.73, -2.665],
  ]) {
    dressing.add(foam, new T.Matrix4().makeTranslation(x, y, z), 'd4824c')
    for (const s of [-1, 1])
      dressing.box([x + s * 0.141, y + 0.51, z + 0.091], [0.076, 0.17, 0.033], 'c7c6ab')
    dressing.box([x, y + 0.27, z + 0.107], [0.55, 0.048, 0.032], iron)
    dressing.box([x + 0.054, y + 0.272, z + 0.138], [0.102, 0.074, 0.035], steel)
  }
}

function dressCabin(w: World) {
  const print = cabinPrint(),
    fittings = new Batch()
  safetyVests(fittings)

  // Keep the survivors' two cross-aisle bays clear at z=7. Dress seats, rather than that standing space.
  for (const s of [-1, 1]) {
    for (const [row, z] of rows.entries()) {
      for (let seat = 0; seat < 3; seat++) {
        if ((row + seat + s + 1) % 4 === 0) continue
        const x = center + s * (2.93 + seat * 1.31)
        print.add('damp', x + 0.026 * s, 0.571, z - 0.07, 0.52, 0.43, Math.PI * (row % 2), -half)
      }
      print.add('floor', center + s * 4.92, 0.093, z + 0.58, 2.47, 1.73, s * row * 0.41, -half)
    }
    const x = center + s * 8.64
    fittings.box([x, 1.37, 8.12], [0.09, 0.43, 0.98], iron)
    print.add('jacket', x - s * 0.049, 1.37, 8.12, 0.95, 0.4, -s * half)
  }
  for (const [x, z] of [...luggage, [139, 12] as const]) {
    const a = x === 139 ? 0 : 0.39
    const X = x + 0.19 * Math.cos(a) + 0.226 * Math.sin(a),
      Z = z - 0.19 * Math.sin(a) + 0.226 * Math.cos(a),
      y = (x === 139 ? 0 : 0.09) + 0.599
    print.add('tag', X, y, Z, 0.12, 0.181, a)
  }
  print.add('arrow', center, 0.098, 3.1, 1.02, 1.39, 0, -half)
  print.add('arrow', center, 0.098, -4.66, 1.02, 1.39, 0, -half)
  fittings.box([123.509, 1.88, ledger.z], [0.069, 0.81, 1.78], iron)
  print.add('roster', 123.549, 1.88, ledger.z, 1.73, 0.77, half)
  fittings.box([ledger.x + 0.11, 0.977, ledger.z], [0.35, 0.105, 0.46], '584539', 0.13)
  fittings.box([ledger.x + 0.108, 0.984, ledger.z], [0.337, 0.054, 0.445], 'c6b894', 0.13)
  print.add('cover', ledger.x + 0.11, 1.031, ledger.z, 0.45, 0.339, half + 0.13, -half)

  const model = new T.Matrix4().makeTranslation(helm.x, 0, helm.z)
  modelRoot('BridgeDesk').traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    const paint: string = part.material.name
    if (!paint.startsWith('L')) fittings.add(part.geometry, model.clone().multiply(part.matrixWorld), paint)
  })
  for (const [i, key] of (['radar', 'course', 'depart'] as const).entries())
    print.add(key, helm.x + i - 1, 1.41, helm.z - 0.266, 0.817, 0.515)
  const wheel = new T.TorusGeometry(0.217, 0.028, 8, 24)
  const wheelY = 1.13,
    wheelZ = helm.z + 0.754
  fittings.add(wheel, new T.Matrix4().makeTranslation(helm.x, wheelY, wheelZ), '6a6b62')
  fittings.rod([helm.x, wheelY - 0.11, wheelZ - 0.25], [helm.x, wheelY, wheelZ], 0.105, iron, 8)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    fittings.rod(
      [helm.x, wheelY, wheelZ],
      [helm.x + Math.cos(a) * 0.214, wheelY + Math.sin(a) * 0.214, wheelZ],
      0.032,
      steel,
      6,
    )
  }
  fittings.box([helm.x + 1.4, 1.097, helm.z + 0.4], [0.24, 0.1, 0.27], iron)
  fittings.rod([helm.x + 1.4, 1.115, helm.z + 0.4], [helm.x + 1.47, 1.26, helm.z + 0.51], 0.05, steel, 8)
  fittings.rod(
    [helm.x + 1.37, 1.257, helm.z + 0.51],
    [helm.x + 1.57, 1.257, helm.z + 0.51],
    0.081,
    'db9464',
    10,
  )
  for (const x of [128.15, 132, 135.85]) {
    fittings.box([x, 2.35, -15.75], [3.67, 1.64, 0.15], iron)
    print.add('glass', x, 2.35, -15.667, 3.49, 1.46)
  }

  const shell = fittings.build(w.e.metal),
    inks = print.build()
  inks.layers.set(1)
  w.group.add(shell, inks)
}

export function buildMeridian(w: World) {
  w.room(center, 0, 18, 32, 4.23, '455c68')
  w.wall(center, 15.89, 4.06, 0.21, 4.45)
  w.passage('ashore', '返回码头|Go ashore', center, 14.83, 2, -70.66)
  w.sign('04   回到岸上   QUAY', center, 2.46, 15.73, 5.6, 0.783, Math.PI)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      w.box(center + s * 8.72, 2.19, 12 - i * 4, 0.227, 1.53, 2.86, iron)
      w.box(center + s * 8.572, 2.19, 12 - i * 4, 0.073, 1.266, 2.548, '1c3643')
      w.box(center + s * 6, 3.91, 12 - i * 4, 1.72, 0.1, 0.242, 'Lfff2cf')
    }
    for (const z of rows)
      for (let i = 0; i < 3; i++)
        w.prop('BoatSeat', center + s * (2.93 + i * 1.31), z, Math.PI, i === 1 ? teal : '604743')
    w.wall(center + s * 5.1, -7, 7.85, 0.285, 4.2, white)
    w.prop('LifeRing', center + s * 3.08, -6.687, 0, '', 1.71)
    w.lamp(center + s * 4.4, 3.66, 4, 0xffc58b, 11, '', 1.79).scale.set(1.42, 0.73, 1)
  }
  for (const x of [130.19, 133.81]) {
    w.box(x, 0.096, 4, 0.071, 0.008, 22, gold)
    for (const z of [-5, 3, 11]) {
      solid(x, z, 0.12, 0.12)
      w.box(x, 2.05, z, 0.108, 4.1, 0.108, steel)
      w.box(x, 0.67, z, 0.169, 1.32, 0.17, iron)
    }
  }
  for (const [x, z] of luggage) w.prop('Suitcase', x, z, 0.39, '765b46', 0.09)
  // The face guides passengers from the gangway. The return aisle has its own quay sign.
  const ledgerSign = w.sign(
    '← 名册   /   CREW LEDGER',
    131.43,
    2.82,
    9.72,
    3.22,
    0.49,
    0,
    '#efe0be',
    '#24414a',
  )
  ledgerSign.material.side = T.FrontSide
  w.box(131.43, 2.82, 9.678, 3.24, 0.51, 0.072, iron)
  for (const s of [-1, 1]) w.box(131.43 + 1.38 * s, 3.59, 9.678, 0.03, 1.16, 0.031, iron)
  w.door('bridge', '驾驶室门|Bridge door', center, -7)
  w.sign('驾驶室   /   BRIDGE', center, 3.41, -6.804, 6.21, 0.77, 0, '#d7ece4', '#214a47')
  w.note('ledger', '乘员名册|Crew ledger', ledger.x, ledger.z, half)
  w.cache('ship', 139, 12, 'Suitcase')
  w.footprint('BridgeDesk', helm.x, helm.z, 0, 1, 'leave')
  w.site('leave', 'exit', '确认离港|Cast off', helm.x, helm.z, 1.62, 3)
  w.lamp(center, 2.89, -12.1, 0x92d8cf, 8.9, '', 2.3).scale.set(1.45, 0.73, 1)
  w.prop('Relay', 138, -11, -half)
  w.prop('BoatSeat', 128, -10, Math.PI)
  w.sign('子午线号   /   MERIDIAN', center, 3.36, -15.78, 6.7, 0.37)
  dressCabin(w)
}
