import * as T from 'three'
import { Batch } from '../graphics/models'
import { PrintBatch } from '../graphics/printBatch'
import { canvasTexture, rng } from '../graphics/render'
import { iron, steel, type World } from './world'

const half = Math.PI / 2
const tiles = {
  lane: [0, 0, 512, 192],
  hatch: [512, 0, 512, 192],
  supply: [0, 192, 384, 128],
  chart: [384, 192, 384, 128],
  paper: [0, 320, 224, 320],
  arrow: [224, 320, 192, 192],
  tracks: [416, 320, 128, 320],
  triage: [544, 320, 192, 192],
  rescue: [736, 320, 192, 192],
}
const green = '#9cd9b6',
  ivory = '#eee4c7',
  ink = '#192d31'

function clinicPrint() {
  const r = rng(601)
  const map = canvasTexture(1024, 640, (c) => {
    function text(value: string, x: number, y: number, height: number, width: number, color: string) {
      c.font = '900 ' + height + 'px Arial, "PingFang SC", sans-serif'
      c.fillStyle = color
      c.textAlign = 'center'
      c.textBaseline = 'middle'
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
      for (let i = 0; i < (w * h) / 21; i++) {
        const x = r() * w,
          y = r() * h
        c.globalCompositeOperation = 'source-atop'
        c.fillStyle = i % 2 ? '#15242837' : '#d9e1ce29'
        c.fillRect(x, y, 1 + r() * 3, 2 + r() * 11)
      }
      c.restore()
    }
    function sign(
      key: 'lane' | 'hatch' | 'supply' | 'chart',
      zh: string,
      en: string,
      fg: string,
      bg: string,
    ) {
      tile(key, (w, h) => {
        c.fillStyle = bg
        c.fillRect(0, 0, w, h)
        c.strokeStyle = fg
        c.lineWidth = 4
        c.strokeRect(10, 10, w - 20, h - 20)
        text(zh, w / 2, h * 0.37, h * 0.39, w - 44, fg)
        text(en, w / 2, h * 0.75, h * 0.22, w - 44, fg)
      })
    }
    sign('lane', '撤离通道', 'EVAC LANE', green, '#20453b')
    sign('hatch', '↓  检修隧道', 'SERVICE TUNNEL', green, '#20453b')
    sign('supply', '救 援 补 给', 'RELIEF SUPPLIES', '#d3ebf4', '#254c62')
    sign('chart', '病 历 登 记', 'PATIENT RECORDS', ivory, '#5a4c45')

    tile('paper', (w, h) => {
      c.fillStyle = '#bcb9a4'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#656e65'
      c.fillRect(12, 15, 200, 49)
      text('病历  /  CHART', 112, 42, 28, 181, '#e6ddc3')
      for (let i = 0; i < 10; i++) {
        c.fillStyle = i === 2 || i === 7 ? '#856a60' : '#7c8176'
        c.fillRect(21, 89 + i * 21, 110 + r() * 74, i % 3 ? 2 : 5)
      }
      c.fillStyle = '#54665c27'
      c.beginPath()
      c.ellipse(185, 260, 90, 53, -0.6, 0, Math.PI * 2)
      c.fill()
    })
    tile('arrow', () => {
      c.fillStyle = '#8fbf9eb8'
      c.beginPath()
      c.moveTo(96, 16)
      c.lineTo(178, 94)
      c.lineTo(146, 104)
      c.lineTo(116, 76)
      c.lineTo(115, 176)
      c.lineTo(78, 176)
      c.lineTo(77, 77)
      c.lineTo(46, 106)
      c.lineTo(14, 95)
      c.fill()
    })
    tile('tracks', (w, h) => {
      // Two narrow caster trails with runoff and gaps where the tires lifted.
      for (const x of [24, w - 24])
        for (let i = 0; i < 880; i++) {
          const spread = (r() - 0.5) * 20,
            y = r() * h
          if (y < 18 || y > 280 || (y > 103 && y < 123)) continue
          c.fillStyle = i % 5 ? '#6f695c1c' : '#aa968036'
          c.fillRect(x + spread + 2 * Math.sin(y * 0.04), y, 1 + r() * 4, 3 + r() * 15)
        }
    })
    for (const [key, number, color] of [
      ['triage', '01', '#d9a664a8'],
      ['rescue', '02', '#87becba8'],
    ] as const)
      tile(key, () => text(number, 96, 96, 129, 174, color))
  })
  map.anisotropy = 4
  return new PrintBatch(
    tiles,
    new T.MeshBasicMaterial({ map, alphaTest: 0.06, transparent: true, depthWrite: false }),
  )
}

// Keep the old Monitor footprint and interaction anchor used by tape.
function recorder(batch: Batch) {
  const x = -6.43,
    z = 1.84
  batch.box([x, 0.86, z], [0.81, 0.085, 0.7], '687775')
  for (const dx of [-0.35, 0.35]) {
    for (const dz of [-0.27, 0.27]) batch.box([x + dx, 0.43, z + dz], [0.049, 0.86, 0.049], iron)
    batch.box([x + dx, 0.25, z], [0.042, 0.044, 0.58], steel)
  }
  batch.box([x, 1.163, z], [0.72, 0.52, 0.48], '393b38')
  batch.box([x, 1.192, z + 0.248], [0.65, 0.412, 0.023], '292c2c')
  for (const dx of [-0.167, 0.167]) {
    batch.rod([x + dx, 1.238, z + 0.258], [x + dx, 1.238, z + 0.288], 0.256, 'd3c8ad', 16)
    batch.rod([x + dx, 1.238, z + 0.285], [x + dx, 1.238, z + 0.302], 0.168, iron, 16)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      const end = [x + dx + Math.cos(a) * 0.093, 1.238 + Math.sin(a) * 0.093, z + 0.306] as const
      batch.rod([x + dx, 1.238, z + 0.306], [...end], 0.038, 'a99b83')
    }
    batch.box([x + dx, 1.45, z - 0.045], [0.037, 0.14, 0.05], '88908a')
  }
  batch.box([x, 1.514, z - 0.045], [0.379, 0.048, 0.074], iron)
  for (let i = 0; i < 5; i++)
    batch.box([x - 0.212 + i * 0.077, 1.021, z + 0.271], [0.046, 0.035, 0.031], steel)
  batch.box([x + 0.255, 1.021, z + 0.271], [0.052, 0.035, 0.032], 'Lcb764b')
}

export function dressClinic(w: World) {
  const props = new Batch(),
    print = clinicPrint(),
    r = rng(604)
  recorder(props)

  // The back of Tent 03 opens onto the fire lane. The green signs face the
  // apron and the rear approaches so that the hatch can be found from either end.
  const plate = (
    key: 'lane' | 'hatch' | 'supply' | 'chart',
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    yaw = 0,
  ) => {
    props.box([x, y, z], [width, height, 0.057], iron, yaw)
    print.add(key, x + 0.033 * Math.sin(yaw), y, z + 0.033 * Math.cos(yaw), width - 0.02, height - 0.02, yaw)
  }
  plate('lane', 16.18, 1.89, -0.89, 2.08, 0.78)
  plate('lane', 16.18, 1.89, -1.12, 2.08, 0.78, Math.PI)
  plate('lane', 2.15, 2.22, -0.89, 2.08, 0.74)
  plate('hatch', -10, 1.97, -14.77, 3.12, 1.1)
  for (const dx of [-1.34, 1.34]) {
    props.box([-10 + dx, 0.96, -14.77], [0.065, 1.92, 0.075], steel)
    props.box([-10 + dx, 0.08, -14.77], [0.22, 0.16, 0.21], iron)
  }
  props.box([-10, 1.37, -14.7], [1.23, 0.08, 0.125], 'L96c8a9')
  w.lamp(-10, 1.38, -14.53, 0x9bd3b6, 5, '', 1.45, 24).scale.set(0.57, 0.27, 1)
  plate('chart', 10, 1.61, -12.49, 1.84, 0.6)
  for (const dx of [-0.78, 0.78]) props.box([10 + dx, 1.12, -12.49], [0.036, 0.47, 0.036], steel)
  plate('supply', 8, 1.18, 14.783, 1.27, 0.395)

  print.add('triage', -9, 0.025, 10.25, 1.42, 1.4, 0, -half)
  print.add('rescue', 5, 0.025, 10.25, 1.42, 1.4, 0, -half)
  for (const z of [-3.3, -6.4, -11.5])
    print.add('tracks', z < -9 ? -9.81 : 19, 0.029, z, 0.88, 3.62, 0, -half)
  print.add('tracks', 18.1, 0.029, -8.65, 0.88, 2.42, 1.09, -half)
  for (let x = 15.65; x > -9; x -= 3.42) print.add('tracks', x, 0.029, -9.03, 0.88, 3.75, half, -half)
  print.add('tracks', -9.2, 0.029, -9.64, 0.88, 2.13, 0.76, -half)
  for (const [x, z, yaw] of [
    [19, -6, 0],
    [16.2, -9.03, half],
    [9.2, -9.03, half],
    [2.2, -9.03, half],
    [-5.2, -9.03, half],
    [-9.81, -12.1, 0],
  ])
    print.add('arrow', x, 0.031, z, 1.03, 1.37, yaw, -half)
  // Sheets lie flat in the runoff or on the chart desk. They have no sites.
  for (const [x, z] of [
    [-7.1, 2.66],
    [-7.7, 1.14],
    [17.86, -3.01],
    [18.42, -3.72],
    [12.1, -10.6],
    [9.34, -11.28],
    [9.92, -12.83],
    [10.92, -12.61],
  ])
    print.add('paper', x, 0.032 + r() * 0.003, z, 0.21, 0.3, (r() - 0.5) * 6, -half)
  print.add('paper', 10.64, 0.934, -12.15, 0.26, 0.36, 0.52, -half)

  const fittings = props.build(w.e.metal),
    signs = print.build()
  signs.layers.set(1)
  w.group.add(fittings, signs)
  w.effects.push(() => {
    const { x, z } = w.e.camera.position
    const near = x > -40 && x < 47 && z > -40 && z < 44
    fittings.visible &&= near
    signs.visible &&= near
  })
}
