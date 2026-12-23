import { details } from './details'
import { silhouette } from '../graphics/lod'
import * as T from 'three'
import { Batch, rig, type Point } from '../graphics/models'
import { glowMap } from './harbor'
import { Engine, canvasTexture, rng } from '../graphics/render'
import { sites, solid, rooms, distance, zone, elevation, type Pos, type Site, type Kind } from './layout'
import { buildTown } from './districts'
import { Barricade } from './barricade'

export const iron = '283841',
  rust = '94452d',
  steel = '849094',
  teal = '215465',
  white = 'c9c6b4',
  gold = 'db932e',
  red = 'bd3417'
const sizes: Record<string, number[]> = {
  Bench: [3.66, 0.93],
  Counter: [3.96, 0.98],
  Suitcase: [0.61, 0.39],
  Cart: [0.84, 1.2],
  Locker: [1.46, 0.63],
  Cabinet: [1.38, 0.72],
  Cooler: [1.33, 0.94],
  Gondola: [2.45, 0.86],
  Payphone: [1, 1.44],
  Cot: [1.05, 2.1],
  IV: [0.28, 0.28],
  Monitor: [0.81, 0.72],
  Pallet: [1.51, 1.46],
  Crate: [1.51, 1.58],
  Forklift: [1.91, 4.6],
  Rack: [4.9, 1.97],
  Tank: [5, 5],
  Switchboard: [1.77, 0.7],
  Relay: [1.92, 1.09],
  Aerial: [2.81, 3.59],
  RadioMast: [0.41, 0.51],
  BridgeDesk: [3.26, 1.35],
  Bollard: [0.6, 0.6],
  Barrier: [3.21, 0.74],
  Drum: [0.79, 0.79],
  Dumpster: [2.4, 1.32],
  BenchTable: [2.52, 2.22],
  Fan: [1.55, 0.95],
  Desk: [2.44, 1.08],
  BoatSeat: [0.7, 0.76],
  Spool: [1.48, 1.48],
  Chair: [0.68, 0.73],
  Vent: [2.55, 1.53],
  CardReader: [0.34, 0.34],
  Hauler: [2.69, 7.98],
  Sedan: [2.03, 4.54],
  Ambulance: [2.27, 5.93],
  Freight: [2.49, 12.27],
  Diesel: [2.29, 1.4],
  Streetlight: [0.4, 0.4],
  Derrick: [9, 7],
}
type Lamp = {
  x: number
  y: number
  z: number
  c: number
  radius: number
  power: string
  s: T.Sprite
  intensity: number
  visibleRange: number
}
export class World {
  group = new T.Group()
  boat = new T.Group()
  scenery: { mesh: T.Mesh; p: Pos; r: number; near: T.BufferGeometry; far?: T.BufferGeometry }[] = []
  simplified = new Map<T.BufferGeometry, T.BufferGeometry>()
  people = new Map<string, ReturnType<typeof solid>[]>()
  blackout = false
  departure = 0
  cells = new Map<string, Batch>()
  lights: Lamp[] = []
  panels = new Map<string, T.Object3D>()
  readonly barricade: Barricade
  models = new Map<string, T.BufferGeometry>()
  stamps = new Map<string, T.Matrix4[]>()
  glow = glowMap()
  indicators = new Map<string, T.Sprite>()
  effects: ((t: number, flags: string[]) => void)[] = []
  random = rng(1021)
  constructor(public e: Engine) {
    e.scene.add(this.group)
    this.barricade = new Barricade(e)
    this.group.add(this.barricade.body)
    buildTown(this)
    details(this)
    for (const cell of this.cells.values()) if (cell.pieces.length) this.group.add(cell.build(e.metal))
    for (const [key, matrices] of this.stamps) {
      const geometry = this.models.get(key.split(':')[0])!
      if (matrices.length === 1) {
        const m = new T.Mesh(geometry, e.metal)
        m.applyMatrix4(matrices[0])
        this.group.add(m)
      } else {
        const m = new T.InstancedMesh(geometry, e.metal, matrices.length)
        matrices.forEach((matrix, i) => m.setMatrixAt(i, matrix))
        m.computeBoundingSphere()
        this.group.add(m)
      }
    }
    this.stamps.clear()
    // Distant signs and small fittings do not contribute to silhouettes.
    // Bucket static cells by layer so detached interiors never appear on the horizon.
    this.group.add(this.boat)
    for (const child of this.group.children) {
      if (!(child instanceof T.Mesh) || this.panels.has(child.name)) continue
      if (child instanceof T.InstancedMesh) child.computeBoundingSphere()
      else child.geometry.computeBoundingSphere()
      const bounds = child instanceof T.InstancedMesh ? child.boundingSphere! : child.geometry.boundingSphere!
      child.updateMatrix()
      const center = bounds.center.clone().applyMatrix4(child.matrix)
      this.scenery.push({
        mesh: child,
        p: center,
        r: bounds.radius * child.matrix.getMaxScaleOnAxis(),
        near: child.geometry,
        far: this.simplified.get(child.geometry),
      })
    }
    for (const site of Object.values(sites)) {
      if (site.kind === 'hide') continue
      const m = this.flare(site.x, site.y + 0.25, site.z, 0xffbb58, 0.86, 0.87)
      this.indicators.set(site.id, m)
    }
    for (const child of this.group.children) {
      if (!(child instanceof T.Mesh)) continue
      if (child.geometry.attributes.tint && child.layers.isEnabled(0)) child.layers.enable(2)
    }
  }
  cell(x: number, z: number) {
    const k = Math.floor(x / 26) + ',' + Math.floor(z / 26)
    if (!this.cells.has(k)) this.cells.set(k, new Batch())
    return this.cells.get(k)!
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c = steel, a = 0) {
    this.cell(x, z).box([x, y, z], [w, h, d], c, a)
  }
  wall(x: number, z: number, w: number, d: number, h = 4.6, c = teal) {
    this.box(x, h / 2, z, w, h, d, c)
    solid(x, z, w, d)
  }
  shade(x: number, z: number, w: number, d: number, a = 0) {
    const c = (this.e.ao.image as HTMLCanvasElement).getContext('2d')!
    c.save()
    c.translate(512, 512)
    c.scale(1024 / 260, 1024 / 180)
    c.translate(x - 35, z)
    c.rotate(-a)
    c.filter = 'blur(4px)'
    c.fillStyle = '#0009'
    c.fillRect(-w / 2 - 0.36, -d / 2 - 0.36, w + 0.72, d + 0.72)
    c.restore()
  }
  prop(name: string, x: number, z: number, a = 0, color = '', y = 0, collide = true, scale = 1, id = '') {
    const k = name + color
    if (!this.models.has(k)) {
      const batch = new Batch()
      batch.model(name, [0, 0, 0], 0, color || undefined)
      const geometry = batch.build(this.e.metal).geometry
      this.models.set(k, geometry)
      const far = silhouette(name, color, this.e.metal)
      if (far) this.simplified.set(geometry, far)
    }
    const chunk = k + ':' + Math.floor(x / 40) + ',' + Math.floor(z / 40)
    if (!this.stamps.has(chunk)) this.stamps.set(chunk, [])
    this.stamps.get(chunk)!.push(
      new T.Matrix4()
        .makeRotationY(a)
        .scale(new T.Vector3(scale, scale, scale))
        .setPosition(x, y, z),
    )
    if (collide) this.footprint(name, x, z, a, scale, id)
  }
  footprint(name: string, x: number, z: number, a: number, scale = 1, id = '') {
    if (sizes[name]) {
      const [w, h] = sizes[name]
      solid(x, z, w * scale, h * scale, a, id)
      this.shade(x, z, w * scale, h * scale, a)
    }
  }
  sign(
    message: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    a = 0,
    fg = '#f7daa0',
    bg = '#122833',
    script = false,
  ) {
    const tex = canvasTexture(768, 160, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, 768, 160)
      c.fillStyle = fg
      c.fillRect(9, 9, 750, 3)
      c.fillRect(9, 148, 750, 3)
      c.font = script ? 'italic 95px cursive' : '900 94px Arial'
      c.translate(384, 0)
      c.scale(704 / c.measureText(message).width, 1)
      c.textAlign = 'center'
      c.fillText(message, 0, 114)
      c.resetTransform()
      c.globalCompositeOperation = 'destination-out'
      for (let j = 0; j < 2100; j++)
        c.fillRect(this.random() * 768, this.random() * 160, this.random() * 5, this.random() * 3)
    })
    tex.anisotropy = 4
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, transparent: true, opacity: 0.91 }),
    )
    mesh.position.set(x, y, z)
    mesh.rotation.y = a
    this.group.add(mesh)
    return mesh
  }
  flare(x: number, y: number, z: number, c: number, w: number, intensity: number) {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: this.glow,
        color: c,
        transparent: true,
        opacity: intensity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    m.position.set(x, y, z)
    m.scale.set(w, w, 1)
    this.group.add(m)
    return m
  }
  lamp(
    x: number,
    y: number,
    z: number,
    c = 0xffb35d,
    radius = 14,
    power = '',
    intensity = 2.52,
    visibleRange = 78,
  ) {
    const s = this.flare(x, y, z, c, Math.min(radius * 0.54, 8), 0.73)
    this.lights.push({ x, y, z, c, radius, power, s, intensity, visibleRange })
    return s
  }
  site(id: string, kind: Kind, name: string, x: number, z: number, y = 1.28, radius = 2.58): Site {
    const item = { id, kind, name, x, z, y: y + elevation(x, z), radius }
    sites[id] = item
    return item
  }
  cache(id: string, x: number, z: number, model = 'Cabinet', a = 0) {
    const y = elevation(x, z)
    this.prop(model, x, z, a, '', y, true, 1, id)
    this.site(
      id,
      'cache',
      (
        {
          Locker: '储物柜|Locker',
          Sedan: '弃置车辆|Car',
          Crate: '货箱|Crate',
          Cooler: '冷柜|Cooler',
          AidBox: '急救箱|First aid',
          Suitcase: '行李箱|Luggage',
        } as Record<string, string>
      )[model] ?? '抽屉|Drawers',
      x,
      z,
      model === 'Sedan' ? 1.46 : model === 'Locker' ? 2.06 : 1.17,
      model === 'Sedan' ? 3.48 : 2.51,
    )
  }
  note(id: string, name: string, x: number, z: number, a = 0) {
    const y = elevation(x, z)
    this.prop('Desk', x, z, a, '', y, true, 1, id)
    this.site(id, 'doc', name, x, z, 1.16)
    this.lamp(x, 1.42 + y, z + 0.2, 0xffc77d, 4)
  }
  door(id: string, name: string, x: number, z: number, kind: Kind = 'door') {
    const site = this.site(id, kind, name, x, z, 1.58)
    site.door = solid(x, z, 2.25, 0.29, 0, id)
    const batch = new Batch()
    batch.model('Hatch', [0, 0, 0])
    const panel = batch.build(this.e.metal)
    panel.position.set(x, 0, z)
    this.group.add(panel)
    this.panels.set(id, panel)
    this.box(x, 3.8, z, 2.25, 2, 0.28, iron)
  }
  passage(id: string, name: string, x: number, z: number, X: number, Z: number) {
    const p = this.site(id, 'passage', name, x, z)
    p.to = { x: X, z: Z }
  }
  room(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    c: string,
    openBack = false,
    frontWindowWidth = 0,
    fittings: { floor?: boolean; lights?: boolean } = {},
  ) {
    rooms.push({ x, z, w, h: d })
    if (fittings.floor !== false) this.box(x, 0.046, z, w, 0.088, d, '525b5f')
    this.box(x, h, z, w, 0.22, d, iron)
    for (const s of [-1, 1]) {
      this.wall(x + (s * w) / 2, z, 0.32, d, h, c)
      for (const t of [-1, 1]) {
        if (t < 0 && !openBack) continue
        const center = x + s * (w / 4 + 0.99),
          width = w / 2 - 1.98,
          face = z + (t * d) / 2
        if (t > 0 && frontWindowWidth) {
          // Glazing replaces only the visible wall. AI and interaction rays still stop here.
          solid(center, face, width, 0.32)
          this.box(center + (s * frontWindowWidth) / 2, h / 2, face, width - frontWindowWidth, h, 0.32, c)
        } else this.wall(center, face, width, 0.32, h, c)
      }
      this.box(x, h - 0.54, z + (s * d) / 2, w, 1.14, 0.331, iron)
    }
    if (!openBack) this.wall(x, z - d / 2, w, 0.32, h, c)
    if (fittings.lights !== false)
      for (const s of [-1, 1]) {
        this.box(x + s * w * 0.244, h - 0.206, z, 3.27, 0.112, 0.24, 'Lc1eee9')
        this.lamp(x + s * w * 0.244, h - 0.31, z, 0xbfeaff, Math.min(16, w * 0.95))
      }
  }
  human(id: string, name: string, x: number, z: number, color: string) {
    const actor = rig('Refugee', this.e.metal, color)
    actor.name = 'Survivor-' + id
    actor.position.set(x, 0, z)
    this.group.add(actor)
    this.site(id, 'person', name, x, z, 1.86, 3.1)
    const waiting = solid(x, z, 0.52, 0.52, 0, id)
    const seat = solid(id === 'lin' ? 126 : 138, 7, 0.52, 0.52, 0, id)
    seat.active = false
    this.people.set(id, [waiting, seat])
    this.effects.push((t, flags) => {
      const rescued = flags.includes(id)
      const c = this.e.camera.position
      actor.position.set(rescued ? seat.x : x, 0.085, rescued ? seat.z : z)
      actor.visible = zone(actor.position) === zone(c) && distance(actor.position, c) < 41
      actor.rotation.y = Math.atan2(c.x - actor.position.x, c.z - actor.position.z)
      actor.getObjectByName('Spine')!.rotation.x = 0.044 * Math.sin(t * 2) + 0.092
      actor.getObjectByName('Head')!.rotation.y = 0.14 * Math.sin(t * 0.79)
    })
  }
  sync(flags: string[]) {
    for (const [id, [waiting, seat]] of this.people) {
      waiting.active = !flags.includes(id)
      seat.active = !waiting.active
    }
    for (const [id, m] of this.panels) {
      const site = sites[id],
        open = flags.includes(id)
      site.door!.active = !open
      m.position.x = site.x + (open ? 2.244 : 0)
    }
  }
  update(t: number, p: Pos, flags: string[], blackout: boolean) {
    this.blackout = blackout
    this.barricade.updateView(p)
    this.boat.position.set(
      -Math.min(90, this.departure ** 1.4),
      Math.sin(t * 0.64) * 0.064,
      -Math.min(26, this.departure * 1.41),
    )
    for (const { mesh, p: center, r, near, far } of this.scenery) {
      const d = distance(center, p)
      if (far) {
        const threshold = [36, 47, 63, 78][this.e.preset] + (mesh.geometry === far ? -3 : 3)
        mesh.geometry = d - r > threshold ? far : near
      }
      mesh.visible = zone(center) === zone(p) && d < Math.min(178, Math.max(34, r * 34)) + r
    }
    for (const fn of this.effects) fn(t, flags)
    for (const [id, m] of this.indicators) {
      const d = distance(p, sites[id])
      m.visible = !flags.includes(id) && d < 19
      m.material.opacity = (0.81 + 0.18 * Math.sin(t * 3)) * Math.min(1, (19 - d) / 7)
    }
    const nearest = this.lights
      .filter((l) => {
        l.s.visible =
          zone(l) === zone(p) &&
          distance(l, p) < l.visibleRange &&
          (!l.power || (flags.includes(l.power) && !blackout))
        if (l.c === 0xff4017) l.s.material.opacity = 0.53 + 0.4 * Math.sin(t * 5 + l.z)
        return l.s.visible
      })
      .sort((a, b) => distance(a, p) - distance(b, p))
    for (let i = 0; i < 14; i++) {
      const l = nearest[i]
      if (!l || distance(l, p) > 40) {
        this.e.light(i, 0, 0, 0, 0.1, 0, 0, 0)
        continue
      }
      const f = (l.intensity * (l.c === 0xff4017 ? l.s.material.opacity : 1)) / 255
      this.e.light(i, l.x, l.y, l.z, l.radius, (l.c >> 16) * f, ((l.c >> 8) & 255) * f, (l.c & 255) * f)
    }
  }
}
