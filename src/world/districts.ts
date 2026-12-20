import { dressPier } from './pier'
import { dressClinic } from './clinic'
import { dressWarehouse } from './warehouse'
import { pharmacyFront, switchboard, districtMaterials, type DistrictMaterials } from './surfaces'
import { dressTerminal } from './terminal'
import { waterfront } from './waterfront'
import { tideMart } from './tideMart'
import { World, iron, rust, red, teal, steel, gold, white } from './world'
import { rooms, sites, solid } from './layout'
import { rig, Batch } from '../graphics/models'
import * as T from 'three'
const pi = Math.PI,
  half = pi / 2
const blue = 0x98dfff,
  alert = 0xff4017,
  amber = 0xffb557
function terminal(w: World) {
  w.room(0, 62, 36, 24, 5.8, '41606c', true)
  for (const s of [-1, 1]) {
    for (const x of [4, 8, 12, 16]) {
      w.box(s * x, 2.86, 49.73, 0.19, 5.81, 0.34, steel)
      w.box(s * x, 2.44, 49.779, 3.82, 3.37, 0.14, '132a34')
      w.box(s * x, 2.44, 50.21, 3.82, 3.37, 0.054, '1b3440')
      if (x < 10)
        for (const z of [59, 65]) {
          w.prop('Bench', s * x, z, z === 59 ? pi : 0, x === 4 ? teal : iron)
          if (s * x === 4 || s * x === -8)
            w.prop('Suitcase', s * x + 1.16, z + 1.06, 0, z === 59 ? rust : gold)
        }
    }
    for (const x of [2.22, 10.36, 16.21]) {
      w.wall(x * s, 63, 0.34, 0.49, 5.81, steel)
      w.box(x * s, 0.53, 63, 0.43, 1.06, 0.55, iron)
      w.box(x * s, 1.61, 63, 0.4, 0.183, 0.56, gold)
    }
    w.prop('Counter', s * 5.28, 53)
    w.box(s * 9, 5.43, 60, 0.154, 0.19, 19, 'Lb9e5ea')
    w.box(s * 9, 5.43, 70, 10.8, 0.18, 0.266, steel)
    w.prop('Cart', s * 6.5, 69, -0.89)
    w.prop('Suitcase', s * 6.5, 69, -0.89, s > 0 ? teal : rust, 0.24, false)
    w.prop('Streetlight', s * 8, 45, pi)
    w.lamp(s * 8, 7.36, 42.85)
    for (let i = 0; i < 4; i++)
      w.prop('Suitcase', s * (10 + i * 1.29), 72, w.random() * 3, [iron, red, teal, gold][i])
  }
  w.sign('04   /   PORT MERIDIAN     客运站', 0, 4.57, 49.52, 16.4, 1.56, pi)
  w.sign('04    ↑    北门出站   NORTH EXIT', 0, 3.56, 50.37, 6.25, 1.09)
  w.lamp(0, 4.91, 55.3, blue, 17, '', 3.4)
  w.sign('售票   /   TICKETS', -5.82, 2.59, 53.47, 3.76, 0.68)
  w.sign('问讯   /   INFO', 5.82, 2.59, 53.47, 3.79, 0.68)
  w.sign('玛拉，等我   MARA, WAIT HERE.', -17.78, 1.84, 65, 4, 0.72, half, '#bb3a20', '#dad0b1', true)
  w.door('front', '刷卡出站|Terminal exit', 0, 50)
  w.door('rear', '南门|South exit', 0, 74)
  for (const z of [50, 74]) for (const s of [-1, 1]) w.wall(s * 1.57, z, 0.87, 0.33, 4.67, steel)
  w.prop('Desk', -11, 55, 0, '', 0, true, 1, 'log')
  w.site('log', 'doc', '末班调度单|Last dispatch', -11, 55, 1.16)
  w.lamp(-11.54, 1.33, 55.05, 0xffc77d, 4).scale.setScalar(0.64)
  w.lamp(-11, 2.74, 55.14, amber, 9, '', 3.4).scale.setScalar(2.1)
  w.wall(9, 55.5, 0.22, 11, 4.6, teal)
  w.wall(10.45, 61, 2.85, 0.22, 4.6, teal)
  w.wall(16, 61, 4, 0.22, 4.6, teal)
  w.door('office', '值班室密码锁|Staff keypad', 12.96, 61, 'pad')
  w.sign('值班室    STAFF OFFICE', 12.96, 3.49, 61.24, 4.88, 0.83, 0, '#e5fbff', '#19527a')
  w.prop('CardReader', 11.12, 61.5)
  w.lamp(11.12, 1.53, 61.84, alert, 4).scale.setScalar(0.76)
  w.prop('Desk', 14, 53, 0, '', 0, true, 1, 'card')
  w.site('card', 'part', '疏散通行证|Evacuation pass', 14, 53)
  w.prop('Chair', 15, 54.51, pi + 0.49)
  w.cache('staff', 16.65, 57, 'Locker', -half)
  w.lamp(14, 3.4, 54, amber, 9)
  w.human('lin', '林师傅|Lin', -13, 69, '8e463a')
  w.lamp(-13, 2.5, 69, amber, 6)
  w.cache('bag', -7, 67, 'Suitcase')
  w.cache('desk', 13, 67)
  w.prop('Locker', -17, 60, half, '', 0, true, 1, 'hide1')
  w.site('hide1', 'hide', '寄存柜|Left luggage', -17, 60)
  w.prop('Chair', 9, 68, -0.33, '', 0, false)
  // Abandoned checkpoint. Torn gate tickets, emergency lamps and lane guides.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 10; j++) {
      w.box(s * 1.48, 0.095, 51.4 + j * 2.18, 0.061, 0.011, 1.944, gold)
      w.box(s * 1.63, 0.095, 51.4 + j * 2.18, 0.03, 0.013, 1.944, gold)
    }
    for (let j = 0; j < 3; j++) {
      w.box(3.86 * s, 1.25, 55.6 + j * 1.09, 0.058, 0.032, 0.058, white)
      w.box(3.86 * s, 0.64, 55.6 + j * 1.09, 0.037, 1.216, 0.037, steel)
      w.box(3.86 * s, 0.114, 55.6 + j * 1.09, 0.357, 0.064, 0.357, iron)
      if (j < 2) w.box(3.86 * s, 1.11, 56.145 + j * 1.09, 0.046, 0.128, 1.09, red)
    }
    w.box(2.22 * s, 2.64, 63.326, 0.38, 0.127, 0.254, 'Lff3010')
    w.lamp(2.22 * s, 2.62, 63.56, alert, 5, '', 3.81)
    w.box(6 * s, 2.229, 53.41, 0.077, 0.872, 0.077, iron)
  }
  const chair = new Batch()
  chair.model('Chair', [0, 0, 0], 0, teal)
  const overturned = chair.build(w.e.metal)
  overturned.rotation.z = 1.595
  overturned.rotation.y = 0.56
  overturned.position.set(4.8, 0.46, 67)
  w.group.add(overturned)
  w.prop('Suitcase', -2.91, 66, 0.86, rust)
  w.prop('Suitcase', 4.52, 62, -0.42, teal)
  for (let i = 0; i < 156; i++) {
    const x = (w.random() - 0.5) * 17,
      z = w.random() * 19 + 52
    w.box(x, 0.101 + i * 0.00005, z, 0.147, 0.006, 0.261, i % 7 ? '817b65' : 'b3a983', w.random() * pi)
  }
  // Reuse the old timetable sign slots to preserve downstream wear and scenery RNG.
  w.sign('寄存柜   /   LOCKERS', -17.71, 2.68, 60, 3.14, 0.59, half)
  w.sign('候船区   /   WAITING', -17.74, 3.15, 69.4, 5.1, 0.82, half)
  w.sign('出门右转    北门   NORTH EXIT  ↱', 12.94, 3.44, 60.79, 5.9, 0.74, pi)
  w.sign('疏散通行证   /   PASSES', 14, 2.65, 50.48, 3.68, 0.61)
  w.sign('南门出站    SOUTH EXIT', 0, 3.65, 73.71, 6.25, 1.09, pi)
}
function street(w: World, materials: DistrictMaterials) {
  tideMart(w)
  w.room(70, 37, 16, 14, 4.64, '859c96', false, 2.72)
  pharmacyFront(w, materials)
  w.sign('海 岸 药 房   /   PHARMACY', 70, 4.43, 44.59, 9.63, 0.997, 0, '#e0ffeb', '#076052')
  w.lamp(70, 3.25, 45.3, blue, 10)
  for (const s of [-1, 1]) {
    w.prop('Gondola', 70 + 3.54 * s, 37, half)
    w.prop('Cooler', 70 + s * 6.96, 34.66, -s * half)
    w.prop('Vent', 70 + s * 4.06, 36, 0, '', 11.15, false)
  }
  w.cache('ice70', 66.2, 32, 'Cooler')
  w.cache('drugs70', 76.03, 40)
  w.prop('Counter', 73.2, 41)
  w.prop('Cabinet', 49, 43, 0, '', 0, true, 1, 'belt')
  w.site('belt', 'part', '冷柜传动带|Refrigerator belt', 49, 43)
  w.prop('Relay', 69, 32, 0, '', 0, true, 1, 'parcel')
  w.site('parcel', 'part', '冷藏药包|Sealed medicine', 69, 32)
  w.note('receipt', '背面有字的收据|Scrawled receipt', 64, 40)
  waterfront(w, materials)
  w.prop('BusStop', 29, 47)
  solid(29, 47, 6.3, 2.16)
  w.sign('7 • 岬角线   HEADLAND', 29, 1.66, 46.25, 5.6, 1)
  w.prop('Payphone', 34, 48)
  for (const [i, x] of [24, 30, 36, 51, 57, 65, 73, 79].entries()) {
    const z = 67 + Math.sin(i) * 1.81
    w.box(x - 2.41, 0.02, 67, 0.097, 0.034, 9, white)
    if (i === 1 || i === 5) w.cache('car' + i, x, z, 'Sedan', i % 2 ? -0.28 : 0.15)
    else w.prop('Sedan', x, z, i * 0.267, [teal, iron, rust, white][i % 4])
  }
  w.prop('Ambulance', 64, 56, 1.23)
  w.lamp(64, 3.11, 56, alert, 12)
  w.prop('Hauler', 25, 28, -0.49)
  w.prop('Barrier', 32, 34, 0.298)
  w.prop('Dumpster', 58, 32, -0.9)
  w.prop('Locker', 39, 33, 0, '', 0, true, 1, 'hide2')
  w.site('hide2', 'hide', '维修柜|Utility locker', 39, 33)
  w.prop('Cabinet', 26, 38, 0, '', 0, true, 1, 'key')
  w.site('key', 'part', '海关铜钥匙|Brass customs key', 26, 38)
  // The customs roof is reached by walking up the exterior stairs.
  w.box(-40, 2, 37, 22, 4, 14, '475969')
  for (const s of [-1, 1]) {
    w.wall(-40 + s * 11, 37, 0.3, 14.25, 4.71, steel)
    w.wall(-40 + s * 6.25, 44, 9.5, 0.32, 4.71, steel)
    w.wall(-40 + s * 1.5, 48, 0.16, 8, 0.08, iron)
    w.prop('Vent', -40 + s * 7, 35, 0, '', 4)
  }
  w.wall(-40, 30, 22, 0.25, 4.73, steel)
  w.prop('Steps', -40, 48)
  w.prop('Aerial', -46, 39, 0, '', 4)
  w.prop('Relay', -37, 33, 0, '', 4, true, 1, 'array')
  w.site('array', 'machine', '天线校准器|Antenna trim', -37, 33)
  w.lamp(-37, 6.2, 33, alert, 9)
  w.lamp(-46, 20, 39, alert, 11)
  w.sign('海关  ↑  RADIO', -45.71, 2, 44.24, 5.12, 0.94)
  w.cache('roof', -33, 40)
  w.room(-64, 54, 13, 13, 4.6, iron)
  for (const s of [-1, 1]) w.wall(-64 + s * 1.57, 60.5, 0.87, 0.33)
  w.door('vault', '上锁的海关库|Sealed customs annex', -64, 60.5)
  w.sign('保税库   07', -64, 3.38, 60.71, 5, 0.924)
  w.prop('Switchboard', -64, 50, 0, '', 0, true, 1, 'upgrade')
  w.site('upgrade', 'part', '脉冲电容|Pulse capacitor', -64, 50)
  w.note('memo', '扣留清单|Confiscation list', -68, 57)
  w.cache('vaultKit', -60, 51, 'Crate')
}
function industrial(w: World, materials: DistrictMaterials) {
  w.room(-56, 8, 30, 26, 8.1, '425657', true)
  for (const x of [-63.5, -48.5]) for (const z of [-4.68, 20.57]) w.prop('WarehouseBay', x, z, 0, rust)
  w.sign('09   维修仓库   MAINTENANCE', -56, 6.2, 21.29, 18, 1.49)
  for (const x of [-65, -47])
    for (const z of [2, 12]) {
      w.prop('Rack', x, z, half)
      w.prop('Crate', x + 2.5, z - 1.6, -0.21)
      w.prop('Pallet', x + 2.23, z + 1.68)
    }
  w.prop('Forklift', -59, 11, -0.92)
  w.lamp(-59, 3.71, 11, amber, 11)
  switchboard(w, materials)
  w.site('fuse', 'part', '陶瓷熔断器|Ceramic fuse', -60, -3, 1.66)
  w.note('orders', '夜班交接簿|Night shift book', -51, 17)
  w.cache('supply', -69, 16, 'Locker')
  w.prop('Locker', -43, 7, -half, '', 0, true, 1, 'hide3')
  w.site('hide3', 'hide', '工装柜|Coat locker', -43, 7)
  dressWarehouse(w, materials)
  for (const [i, x] of [-79, -34, -27, -19].entries())
    for (const z of [-7, 14, 31]) {
      if (x === -19 && z !== 31) continue
      for (let j = 0; j < 1 + ((i + z + 12) % 3); j++)
        w.prop('Freight', x, z, 0, [rust, '175463', '774932', '943624'][(j + i) % 4], 2.66 * j, j === 0)
      w.sign('PM   /   W' + (i + 1) + '   ' + (110 + z + i), x, 1.51, z + 6.18, 1.86, 0.45)
    }
  for (const x of [-77, -51, -25]) w.prop('Tank', x, -18)
  w.prop('Hauler', -62, 35, -1.2)
  w.prop('Spool', -50, 25)
  w.cache('cargo', -32, 4, 'Crate')
  w.prop('CardReader', -45, 25, 0, '', 0, true, 1, 'tunnel')
  w.passage('tunnel', '下至检修隧道|Descend to service tunnel', -45, 25, 132, 60)
  w.sign('T-01   隧道   ↓', -45, 2.54, 25, 3.78, 0.65)
  w.room(132, 45, 14, 38, 3.8, iron)
  for (const s of [-1, 1])
    for (let z = 29; z <= 61; z += 6) {
      w.prop('Pipes', 132 + s * 5.1, z, 0, '', 2.77, false)
      w.box(132 + 5 * s, 1.61, z, 0.213, 3.24, 0.22, steel)
      w.box(132 + s * 3, 3.51, z, 0.131, 0.082, 2.76, 'L7de2e3')
      if (s === 1) w.lamp(132, 3.2, z, z === 41 ? alert : blue, 8)
    }
  w.prop('Spool', 131, 42)
  w.prop('Crate', 134, 49)
  w.cache('buried', 136, 39, 'Locker')
  w.note('tunnelDoc', '潮位表|Tide sheet', 128, 52)
  w.passage('backWest', '回到仓库|West hatch', 132, 62.9, -45, 27.4)
  w.passage('backEast', '前往医疗营|Hospital hatch', 132, 27.1, -10, -12)
  w.sign('01  ↑  医疗营', 132, 2.14, 26.3, 6, 1)
  w.sign('09  ↑  仓库', 132, 2.14, 63.7, 6, 1, pi)
}
function clinic(w: World) {
  for (const [x, title, canvas, color, light] of [
    [-9, '01   分诊   TRIAGE', '9c7955', '#ffd9a1', 0xffc47c],
    [5, '02   救援   RESCUE', '497382', '#c9f1ff', blue],
    [19, '03   重症   CRITICAL', '835955', '#ffcab9', 0xff9d84],
  ] as const) {
    w.prop('Tent', x, 4, 0, canvas)
    rooms.push({ x, z: 4, w: 8, h: 10 })
    w.lamp(x, 3.08, 4, light, 10, '', 2.65)
    for (const s of [-1, 1]) {
      w.box(x, 3, 4 + s * 4.63, 2.29, 0.09, 0.151, 'Lcdedea')
      w.sign(title, x, 2.98, 4 + s * 5.17, 5.77, 0.74, s > 0 ? 0 : pi, color, '#203138')
      w.wall(x + s * 4, 4, 0.155, 10, 2.48, '98a69b')
      for (const t of [-1, 1]) {
        solid(x + s * 3, 4 + t * 5, 2.1, 0.186)
        if (t === 1 || s === -1) {
          w.prop('Cot', x + 2.63 * s, 4 + t * 2, 0, x === -9 ? '77634e' : '5c868e')
          w.prop('IV', x + 1.88 * s, 4 + t * 2 - 0.8)
        }
      }
    }
  }
  w.human('mei', '护士阿梅|Nurse Mei', 6.15, 1.46, '41687a')
  w.footprint('Monitor', -6.43, 1.84, 0, 1, 'tape')
  w.site('tape', 'machine', '分诊录音机|Triage recorder', -6.43, 1.84, 1.53)
  w.prop('Monitor', 21.7, 2)
  w.cache('bandage', 19.5, 5.45, 'AidBox')
  w.prop('Ambulance', -6, 16, 1.3)
  w.lamp(-3.85, 3.08, 16, alert, 10)
  w.prop('Ambulance', 14, -6, -1.32)
  w.note('chart', '未寄出的信|Unsent letter', 10, -12)
  w.prop('CardReader', -10, -14, 0, '', 0, true, 1, 'tunnel2')
  w.passage('tunnel2', '下至检修隧道|Descend to tunnel', -10, -14, 132, 29)
  for (const x of [-15, 1, 17]) w.prop('Barrier', x, 18, 0.18)
  w.prop('RadioMast', -1, 10)
  w.sign('←  01 分诊 TRIAGE    •    02 救援 RESCUE  →', -1, 3.64, 10.63, 7.1, 0.88, 0, '#e9dfc2', '#253f48')
  w.prop('BenchTable', 6, 15)
  w.cache('food', 8, 14, 'Crate')
  dressClinic(w)
}
function harbor(w: World, materials: DistrictMaterials) {
  const hull = new Batch()
  hull.model('Meridian', [2, -0.28, -82])
  const boardGlow = (x: number, y: number, z: number, c: number, width: number, alpha: number) => {
    w.boat.add(w.flare(x, y, z, c, width, alpha))
  }
  for (const x of [-9, -4, 1, 6, 11]) {
    boardGlow(x, 4.15, -77, 0xffb554, 9, 0.72)
    boardGlow(x, 6.34, -77, 0xffb75e, 8, 0.68)
  }
  for (const s of [-1, 1]) {
    w.wall(2 + s * 2.33, -73, 0.37, 0.39, 4.14, steel)
    w.box(2 + s * 2.33, 1.1, -75, 0.131, 0.11, 5.72, gold)
    for (let i = 0; i < 15; i++) w.prop('Bollard', 2 + s * (i * 5 + 4), -73.55)
    w.prop('Launch', s * 34, -80, half)
    hull.box([2 + s * 1.7, 1.9, -76.98], [0.35, 3.8, 0.76], white)
  }
  w.box(2, 0.035, -75.41, 4.83, 0.121, 4.81, steel)
  w.box(2, 3.83, -73, 5.12, 1.36, 0.422, iron)
  hull.box([2, 1.51, -77.22], [3.1, 3, 0.29], iron)
  // A recessed, ship-lit threshold remains visible during shore outages.
  hull.box([2, 1.51, -77.04], [2.64, 2.91, 0.055], '714832')
  hull.box([2, 2.79, -76.86], [2.35, 0.11, 0.32], 'Lffdb86')
  hull.box([2, 0.18, -76.85], [2.65, 0.13, 0.66], gold)
  for (let j = 0; j < 3; j++) {
    hull.box([2, 2.74, -76.94 + j * 0.215], [2.59, 0.066, 0.084], steel)
    hull.box([2, 0.26 + j * 0.21, -76.87 - j * 0.052], [2.54, 0.077, 0.18], iron)
  }
  for (const s of [-1, 1]) {
    hull.box([2 + s * 1.08, 1.57, -76.98], [0.081, 2.28, 0.07], 'Lffb351')
    hull.box([2 + s * 0.48, 1.95, -76.974], [0.82, 1.13, 0.071], 'Lad7442')
    hull.rod([2 + s * 1.16, 1.23, -76.53], [2 + s * 0.96, 1.38, -77.01], 0.058, gold, 8)
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++)
      hull.box([2 + s * (1.31 + j * 0.09), 1.51, -76.99 + j * 0.19], [0.08, 3, 0.12], steel)
  const shutter = new Batch()
  shutter.box([2, 1.51, -76.65], [3.1, 3, 0.38], teal)
  shutter.box([2, 2.09, -76.37], [2.89, 1.114, 0.061], 'Lffd897')
  const hatch = shutter.build(w.e.metal)
  hatch.name = 'PierHatch'
  w.boat.add(hatch)
  w.boat.add(hull.build(w.e.metal))
  const gate = w.sign('禁止登船   /   HOLD', 2, 0.96, -74.905, 4.26, 0.714, 0, '#f9dbc9', '#ad3920')
  const access = w.sign('通行   /   BOARD NOW', 2, 3.11, -72.72, 4.23, 0.514, 0, '#c6ffd9', '#136354')
  gate.name = 'PierHold'
  access.name = 'PierOpen'
  w.effects.push((_, f) => {
    hatch.visible = !f.includes('radio')
    gate.visible &&= hatch.visible
    access.visible &&= f.includes('radio') && !w.blackout
  })
  w.sign('第四泊位   /   PIER 04', 2, 3.94, -72.71, 4.14, 0.73)
  w.lamp(2, 4.53, -72.42, amber, 13, 'grid', 2.1, 58).scale.set(2.8, 0.64, 1)
  w.passage('board', '进入子午线号|Board Meridian', 2, -72.64, 132, 12.6)
  for (const [x, z, a] of [
    [-66, -63, 0.28],
    [-28, -63, -0.34],
    [28, -61, 3.22],
    [68, -63, 2.72],
  ]) {
    w.prop('Derrick', x, z, a, '', 0, true, 1.41)
    w.flare(x, 28, z, alert, 8, 0.8)
    w.lamp(x, 10.8, z + 4, amber, 23)
  }
  for (const [x, z] of [
    [-67, -33],
    [43, -46],
  ]) {
    const id = x < 0 ? 'west' : 'east'
    w.site(
      id,
      'machine',
      x < 0 ? '西泵站 · 熔断器|West pump · Fuse' : '东泵站 · 传动带|East pump · Belt',
      x,
      z,
      1.9,
      3,
    )
    const diesel = rig('Diesel', w.e.metal)
    diesel.position.set(x, 0, z)
    w.group.add(diesel)
    solid(x, z, 2.3, 1.48, 0, id)
    const lever = diesel.getObjectByName('Switch')!
    const bulb = diesel.getObjectByName('Beacon')!
    const light = w.lamp(x - 0.76, 2.04, z, alert, 9)
    w.effects.push((t, f) => {
      const on = f.includes(id)
      lever.rotation.x = on ? -0.1 : 1.61
      bulb.visible = !on
      light.material.color.setHex(on ? 0x38eebb : alert)
      diesel.position.x = x + (on ? 0.007 * Math.sin(t * 26) : 0)
    })
    w.sign(x < 0 ? 'A    WEST' : 'B    EAST', x, 2.79, z - 1.26, 4.21, 0.84)
    for (const s of [-1, 1]) w.box(x + s * 1.88, 1.24, z - 1.26, 0.11, 2.48, 0.1, iron)
    w.lamp(x, 3.26, z + 0.94, 0x43ffc3, 14, id, 4)
    w.prop('Tank', x - 6, z - 1)
    w.prop('Pipes', x - 3, z + 2)
    w.prop('Fan', x + 3, z)
    for (let j = 0; j < 10; j++) {
      const X = x * (1 - j * 0.1),
        Z = z + (-60 - z) * 0.1 * j
      w.flare(X, 0.183, Z, 0x36ffbc, 0.92, 0.79).visible = false
      const m = w.group.children.at(-1)!
      w.effects.push((_, f) => {
        m.visible = f.includes(id) && !w.blackout
      })
    }
  }
  w.footprint('Switchboard', -12, -52, 0, 1, 'grid')
  w.site('grid', 'pad', '港区总闸|Main switch', -12, -52, 1.67)
  w.sign('港区总闸   /   MAIN SWITCH', -12, 2.966, -51.986, 3.51, 0.57)
  w.lamp(-12, 3.38, -51.68, amber, 6, '', 2.1, 48).scale.set(1.52, 0.51, 1)
  w.lamp(-12, 2.14, -51.1, 0x57ffcd, 8, 'grid', 2.7, 53).scale.set(1.11, 0.47, 1)
  // Winch and suspended cargo start moving when the grid comes online.
  const rigging = new Batch()
  rigging.model('Crate', [0, 0, 0])
  for (const x of [-0.65, 0.65]) rigging.rod([x, 1.42, 0], [0, 2.7, 0], 0.052, iron)
  const line = new Batch()
  line.rod([0, 0, 0], [0, -1, 0], 0.052, iron, 6)
  const cable = line.build(w.e.metal)
  cable.name = 'PierCable'
  cable.position.set(-3, 25, -57.14)
  const crane = w.cell(-3, -57)
  crane.rod([-2.75, 25, -54.07], [-3, 25, -57.14], 0.23, rust)
  crane.rod([-2.75, 26.1, -54.07], [-3, 25, -57.14], 0.106, steel)
  crane.rod([-3.46, 25, -57.14], [-2.54, 25, -57.14], 0.74, gold, 12)
  const hoist = rigging.build(w.e.metal)
  hoist.name = 'PierHoist'
  w.group.add(hoist, cable)
  w.effects.push((t, f) => {
    hoist.position.set(
      -3,
      f.includes('grid') && !w.blackout ? 3.89 + 1.27 * Math.sin(t * 0.62) : 0.04,
      -57.14,
    )
    cable.scale.y = cable.position.y - hoist.position.y - 2.7
  })
  solid(-3, -57.14, 1.56, 1.56)
  w.prop('Hauler', -9, -43, -0.3)
  w.note('manifest', '封港令|Harbor order', -39, -57)
  w.cache('pier', 19, -64, 'Locker')
  dressPier(w, materials)
  w.prop('RadioMast', -4, -67)
  w.prop('Barrier', 4, -59, -0.23)
  w.prop('Barrier', -3, -54, 0.4)
  w.prop('Hauler', 12, -54, 2.7)
  w.prop('Derrick', -89, -28, 0, '', 0, false, 2.15)
}
function cliff(w: World) {
  w.prop('BeaconTower', 73, -17)
  solid(73, -17, 7.72, 7.78, 0, 'climb')
  w.passage('climb', '灯塔入口|Enter lighthouse', 73, -12.64, 132, -32.34)
  w.prop('Aerial', 64, -17)
  w.sign('白礁灯塔  /  WHITE REEF', 73, 3.78, -12.81, 5.29, 0.776)
  w.lamp(73, 3, -11.55, amber, 13)
  w.flare(73, 24.4, -17, amber, 20, 0.93)
  const beam = w.flare(73, 24.5, -17, 0xffe5b5, 31, 0.86)
  const shaft = new T.Mesh(
    new T.ConeGeometry(4.85, 52, 20, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;void main(){gl_FragColor=vec4(1.,.78,.44,v.y*v.y*.088);}',
    }),
  )
  shaft.geometry.translate(0, -26, 0)
  shaft.geometry.rotateZ(-half)
  shaft.position.set(73, 24.32, -17)
  w.group.add(shaft)
  w.effects.push((t, f) => {
    shaft.rotation.y = t * (f.includes('radio') ? 0.76 : 0.27)
  })
  const beacon = w.sign('CH 16', 73, 2.47, -12.649, 1.44, 0.46)
  w.effects.push((t, f) => {
    beam.material.opacity = 0.24 + 0.73 * Math.max(0, Math.cos(t * 1.46))
    beacon.visible = f.includes('radio')
  })
  for (let j = 0; j < 12; j++) {
    w.prop('Breakwater', 87, 28 - j * 6, j * 0.5, '', -1.7, false, 0.61 + w.random() * 0.58)
    w.box(82, 0.651, 28 - j * 6, 0.13, 1.302, 0.13, steel)
    if (j !== 6 && j !== 1) w.box(82, 1.27, 25 - j * 6, 0.084, 0.079, 6, iron)
  }
  for (let i = 0; i < 6; i++) {
    w.prop('Breakwater', 62 - i * 1.91, 16 - i * 5.9, i, '', -1.1, false, 0.68)
    solid(62 - i * 1.91, 16 - i * 5.9, 5.6, 5.6)
  }
  w.prop('Launch', 94, -9, 0.422)
  w.note('watch', '守塔人手记|Keeper’s notes', 76, -29)
  w.prop('Bench', 77, 4, -half)
  w.cache('coast', 70, -4, 'Crate')
  // Lantern gallery, climb the stairs from the lower stairwell
  w.room(132, -41, 16, 22, 9, teal)
  w.wall(132, -30, 4, 0.25, 8.99, teal)
  w.wall(126.77, -38.98, 7.51, 0.29, 8, iron)
  w.wall(137.23, -38.98, 7.51, 0.29, 8, iron)
  w.prop('Steps', 132, -39)
  for (const s of [-1, 1]) {
    w.wall(132 + s * 1.54, -39, 0.129, 8, 4, iron)
    w.box(132 + s * 4.8, 2, -39, 6.4, 4, 8, iron)
    solid(132 + s * 4.8, -39, 6.4, 8)
    w.box(132 + s * 7.68, 6.47, -48, 0.076, 2.4, 6.91, '254553')
    w.box(132 + s * 7.58, 6.47, -48, 0.077, 0.13, 6.91, steel)
  }
  w.box(132, 2, -47.53, 15.96, 4, 9.06, steel)
  w.prop('Relay', 132, -49, 0, '', 4, true, 1, 'radio')
  w.site('radio', 'pad', '海事紧急广播|Emergency band', 132, -49, 1.75)
  w.lamp(132, 7, -48, amber, 12)
  w.sign('VHF    /    CH 16', 132, 6.9, -51.72, 6.52, 0.99)
  w.passage('down', '下塔|Leave tower', 132, -31.25, 73, -10.51)
  w.sign('出口   EXIT', 132, 2.24, -30.253, 3.65, 0.82, pi)
  w.cache('keeper', 126, -46, 'Cabinet')
}
function vessel(w: World) {
  w.room(132, 0, 18, 32, 4.23, '455c68')
  w.wall(132, 15.89, 4.06, 0.21, 4.45)
  w.passage('ashore', '返回码头|Go ashore', 132, 14.83, 2, -70.66)
  w.sign('04   回到岸上   QUAY', 132, 2.46, 15.73, 5.6, 0.783, pi)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      w.box(132 + s * 8.72, 2.19, 12 - i * 4, 0.227, 1.53, 2.86, iron)
      w.box(132 + s * 8.572, 2.19, 12 - i * 4, 0.073, 1.266, 2.548, '1c3643')
      w.box(132 + s * 6, 3.91, 12 - i * 4, 1.72, 0.1, 0.242, 'Lfff2cf')
    }
    for (const z of [9, 5, 1, -3]) {
      for (let i = 0; i < 3; i++)
        w.prop('BoatSeat', 132 + s * (2.93 + i * 1.31), z, pi, i === 1 ? teal : '6f3431')
    }
    w.wall(132 + s * 5.1, -7, 7.85, 0.285, 4.2, white)
    w.prop('LifeRing', 132 + s * 3.08, -6.687, 0, '', 1.71)
    w.lamp(132 + s * 4.4, 3.66, 4, amber, 11)
  }
  for (const x of [130.19, 133.81]) {
    w.box(x, 0.096, 4, 0.071, 0.008, 22, gold)
    for (const z of [-5, 3, 11]) {
      solid(x, z, 0.12, 0.12)
      w.box(x, 2.05, z, 0.108, 4.1, 0.108, steel)
      w.box(x, 0.67, z, 0.169, 1.32, 0.17, iron)
    }
  }
  for (const [x, z] of [
    [127, 7],
    [135, 10],
    [138, -1],
    [129, -4],
  ])
    w.prop('Suitcase', x, z, 0.39, rust, 0.09)
  w.sign('请勿回应广播  /  DO NOT ANSWER', 132, 3.18, 1, 6.56, 0.654, 0, '#e3ca9d', '#972e19')
  for (const s of [-1, 1]) w.box(132 + 3 * s, 3.83, 1, 0.03, 0.69, 0.031, iron)
  w.door('bridge', '驾驶室门|Bridge door', 132, -7)
  w.sign('驾驶室   /   BRIDGE', 132, 3.41, -6.804, 6.21, 0.77)
  w.note('ledger', '乘员名册|Crew ledger', 125, 11, half)
  w.cache('ship', 139, 12, 'Suitcase')
  w.prop('BridgeDesk', 132, -13, 0, '', 0, true, 1, 'leave')
  w.site('leave', 'exit', '确认离港|Cast off', 132, -13, 1.62, 3)
  w.lamp(132, 3.09, -12, 0x66e1cf, 11)
  w.prop('Relay', 138, -11, -half)
  w.prop('BoatSeat', 128, -10, pi)
  w.sign('子午线号   /   MERIDIAN', 132, 2.62, -15.78, 8.17, 0.827)
}
export function buildTown(w: World) {
  terminal(w)
  const materials = districtMaterials(w)
  dressTerminal(w, materials)
  street(w, materials)
  industrial(w, materials)
  clinic(w)
  harbor(w, materials)
  cliff(w)
  vessel(w)
  const r = w.random
  for (let i = 0; i < 32; i++) {
    const x = -83 + i * 5.35,
      h = 7 + r() * 13
    w.box(x, h / 2, 84, 5.31, h, 10, i % 2 ? iron : teal)
    for (let j = 2; j < h - 1; j += 3)
      for (let k = -1; k < 2; k++)
        w.box(x + k * 1.49, j, 78.921, 0.91, 1.412, 0.16, r() > 0.89 ? 'Lffc978' : '112731')
    w.box(x, h + 0.63, 83, 2, 1.26, 3, steel)
  }
  for (let i = 0; i < 15; i++) {
    w.prop('Breakwater', -91, -72 + i * 10, i, '', -1, false, 1.7)
    if (i % 2) w.prop('Tank', -96, -72 + i * 10, 0, '', 0, false, 2)
  }
  for (const [x, z, a] of [
    [-13, 38, 0],
    [12, 38, 0],
    [22, 61, -1],
    [38, 59, 0],
    [68, 60, -2],
    [59, 25, 1],
    [38, 21, 0],
    [20, 23, 0],
    [-20, 23, 1],
    [-38, 19, 0],
    [-46, 30, -1],
    [-75, 35, 1],
    [-29, 53, 0],
    [-56, 65, 0],
    [-18, 68, 0],
    [-18, 2, 1],
    [28, -9, 0],
    [44, -17, 0],
    [-21, -20, 1],
    [-46, -27, 1],
    [2, -25, 0.3],
    [-3, -37, 1],
    [8, -49, 3],
    [6, -68, -1],
    [37, -65, 0],
    [73, 12, 3],
    [59, -29, 0],
    [-52, -54, 1],
    [-21, -53, 1],
  ]) {
    w.prop('Streetlight', x, z, a)
    w.lamp(
      x + 2.21 * Math.sin(a),
      7.41,
      z + 2.21 * Math.cos(a),
      x < 0 ? blue : amber,
      18,
      x === 6 || x === 8 ? 'grid' : '',
      3.21,
    )
  }
  // Fenced reservoir with a seeded shortcut, plus alternative paths around it.
  for (const s of [-1, 1]) {
    w.wall(34 + s * 4.49, 7, 6.8, 0.26, 2.92, steel)
    w.wall(34 + s * 7.86, 0, 0.23, 14, 2.92, iron)
  }
  w.door('cut', '市政便门|Service gate', 34, 7)
  w.sign('供水站  /  WATER', 34, 3.51, 7.31, 5.66, 0.867)
  w.cache('shortcut', 38, 1, 'Crate')
  for (const [x, z] of [
    [-20, 48],
    [-75, -10],
    [36, -26],
    [22, 26],
    [13, -24],
    [-8, 26],
    [-4, -33],
    [48, 67],
    [-26, 70],
    [-49, -63],
    [-29, -23],
    [15, -69],
  ]) {
    w.prop('Sedan', x, z, r() * 2.8, r() > 0.5 ? '723321' : teal)
    w.prop('Barrier', x + 3, z + 3, r())
    w.prop('Drum', x + 2, z - 2, r(), rust)
  }
  for (let j = 0; j < 124; j++) {
    const x = r() * 163 - 82,
      z = r() * 145 - 72
    for (let k = 0; k < 18; k++) {
      const s = 0.04 + r() * 0.24
      w.box(x + r() * 6, 0.016, z + r() * 4, s, 0.024, s * 1.59, k % 6 === 0 ? '96998c' : '222729', r() * pi)
    }
  }
  for (let i = -8; i <= 8; i++) {
    w.box(10 * i, 0.68, -75, 0.154, 1.36, 0.14, iron)
    if (i !== 0) w.box(10 * i + 5, 1.14, -75, 10, 0.069, 0.077, steel)
    if (i > -8) w.box(84, 0.58, i * 9, 0.141, 1.16, 0.145, steel)
  }
}
