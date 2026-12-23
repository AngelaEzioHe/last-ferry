export interface Pos {
  x: number
  z: number
}
export interface Rect extends Pos {
  w: number
  h: number
  angle: number
  id: string
  active: boolean
}
export const spawn = { x: 0, z: 70 }
export const generators = [
  { x: -14, z: 1 },
  { x: 14, z: -12 },
] // title tableau
export const dock = { x: 2, z: -24 }
export const bounds = [
  [-86, 86, -75, 78],
  [125, 139, 26, 64],
  [124, 140, -52, -30],
  [123, 141, -16, 16],
]
export const zone = (p: Pos) => (p.x < 100 ? 0 : p.z > 20 ? 1 : p.z < -24 ? 2 : 3)
export const inside = (x: number, z: number, b: { x: number; z: number; w: number; h: number }, r = 0) =>
  Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.h / 2 + r
export function elevation(x: number, z: number) {
  if (x >= -51 && x <= -29 && z >= 30 && z <= 44) return 4
  if (x >= -41.55 && x <= -38.45 && z >= 44 && z <= 52) return (52 - z) * 0.5
  if (x > 120 && z < -30) return Math.max(0, Math.min(4, (-z - 35) * 0.5))
  return 0
}
export const obstacles: Rect[] = []
const grid = new Map<number, Rect[]>()
const key = (x: number, z: number) => Math.floor(x / 6) * 100 + Math.floor(z / 6)
export function solid(x: number, z: number, w: number, h: number, angle = 0, id = '') {
  const b = { x, z, w, h, angle, id, active: true }
  obstacles.push(b)
  for (const k of cells(b)) {
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k)!.push(b)
  }
  return b
}
function* cells({ x, z, w, h }: Rect) {
  const radius = Math.hypot(w, h) / 2 + 1.3
  for (let i = Math.floor((x - radius) / 6); i <= Math.floor((x + radius) / 6); i++)
    for (let j = Math.floor((z - radius) / 6); j <= Math.floor((z + radius) / 6); j++) yield i * 100 + j
}
export function relocate(rect: Rect, x: number, z: number) {
  const next = new Set(cells({ ...rect, x, z }))
  for (const k of cells(rect)) {
    if (next.delete(k)) continue
    const entries = grid.get(k)!
    entries.splice(entries.indexOf(rect), 1)
    if (!entries.length) grid.delete(k)
  }
  rect.x = x
  rect.z = z
  for (const k of next) {
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k)!.push(rect)
  }
}
export function blocked(x: number, z: number, r = 0.36, ignore = '-') {
  const [a, b, c, d] = bounds[zone({ x, z })]
  if (x < a + r || x > b - r || z < c + r || z > d - r) return true
  for (const o of grid.get(key(x, z)) ?? []) {
    if (!o.active || o.id === ignore) continue
    if (!o.angle) {
      if (inside(x, z, o, r)) return true
      continue
    }
    const dx = x - o.x,
      dz = z - o.z,
      s = Math.sin(o.angle),
      c = Math.cos(o.angle)
    if (Math.abs(c * dx - s * dz) < o.w * 0.5 + r && Math.abs(s * dx + c * dz) < o.h * 0.5 + r) return true
  }
  return false
}
export function clear(x: number, z: number, X: number, Z: number, r = 0.3, ignore = '-') {
  const n = Math.ceil(Math.hypot(X - x, Z - z) / 0.22)
  for (let i = 1; i < n; i++)
    if (blocked(x + ((X - x) * i) / n, z + ((Z - z) * i) / n, r, ignore)) return false
  return true
}
export const distance = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.z - b.z)
export const rooms: { x: number; z: number; w: number; h: number }[] = []
export const indoors = (p: Pos) => zone(p) > 0 || rooms.some((o) => inside(p.x, p.z, o))
export type Kind =
  | 'doc'
  | 'door'
  | 'part'
  | 'machine'
  | 'cache'
  | 'hide'
  | 'passage'
  | 'person'
  | 'pad'
  | 'exit'
export interface Site extends Pos {
  id: string
  kind: Kind
  name: string
  y: number
  door?: Rect
  to?: Pos
  radius: number
}
export const sites: Record<string, Site> = {}
export const districts = [
  ['候船大厅|Passenger terminal', 0, 62],
  ['滨海街|Waterfront', 49, 52],
  ['西仓库|West warehouse', -57, 9],
  ['医疗营地|Field hospital', 3, 0],
  ['货运码头|Cargo docks', -13, -52],
  ['白礁灯塔|White Reef light', 73, -17],
  ['子午线号|Meridian', 1, -74],
] as const
export function area(p: Pos) {
  if (zone(p) === 1) return '检修隧道|Service tunnel'
  if (zone(p) === 2) return '灯塔控制室|Lantern room'
  if (zone(p) === 3) return districts[6][0]
  if (elevation(p.x, p.z) > 0) return '海关屋顶|Customs roof'
  return districts.reduce(
    (best, d) => (Math.hypot(p.x - d[1], p.z - d[2]) < Math.hypot(p.x - best[1], p.z - best[2]) ? d : best),
    districts[0] as (typeof districts)[number],
  )[0]
}
