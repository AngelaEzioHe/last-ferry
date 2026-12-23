import * as T from 'three'
import { Engine, canvasTexture, rng } from '../graphics/render'
import { infectedRig } from '../graphics/models'
import { distance, blocked, clear, elevation, zone, type Pos } from '../world/layout'
import type { Run } from './quest'
import type { Sound } from '../audio/audio'
import { path } from '../world/path'

export const types = ['Deckhand', 'Sprinter', 'Rigger', 'Listener', 'Bloom']
const starts = [
  [0, -6, 36],
  [1, 24, 52],
  [0, 60, 51],
  [3, 45, 36],
  [2, -50, 9],
  [0, -66, 27],
  [0, -25, 19],
  [1, -8, -8],
  [3, 14, 12],
  [2, -57, -40],
  [0, -31, -52],
  [1, 27, -31],
  [0, 42, -55],
  [3, 66, -6],
  [4, 13, -57],
  [0, -47, 61],
  [1, 6, -31],
  [3, 132, 37],
  [0, 53, 2],
  [2, 30, 14],
  [0, -74, -8],
  [1, -40, -15],
]
const patch = canvasTexture(96, 96, (c) => {
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#000')
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
})
export class Worker {
  body: T.Object3D
  parts: Record<string, T.Object3D> = {}
  shadow = new T.Mesh(
    new T.PlaneGeometry(2.2, 2.2),
    new T.MeshBasicMaterial({ map: patch, transparent: true, opacity: 0.91, depthWrite: false }),
  )
  strideDistance = 0
  animationAt = 0
  stun = 0
  attack = 0
  stride = 0
  yaw = 0
  delay = 0
  speed = 0
  memory = 0
  turn = 0
  voice = 0
  state = 'patrol'
  target: Pos = { x: 0, z: 0 }
  home: Pos = { x: 0, z: 0 }
  goal: Pos = { x: 0, z: 0 }
  random = rng(1)
  type: number
  radius: number
  constructor(
    e: Engine,
    public id: number,
  ) {
    this.type = id < 0 ? 0 : starts[id][0]
    const k = this.type
    this.radius = k === 2 || k === 4 ? 0.49 : 0.37
    this.body = infectedRig(types[k], e.metal, ['be711e', '7c3031', '87724a', '778984', '52384b'][k])
    this.body.traverse((o) => {
      this.parts[o.name] = o
      if (o instanceof T.Mesh) o.layers.enable(2)
    })
    this.body.scale.set(
      ...([
        [1, 1, 1],
        [0.85, 0.975, 0.94],
        [1.35, 1.14, 1.28],
        [0.92, 1.11, 0.95],
        [1.22, 1.24, 1.26],
      ][k] as [number, number, number]),
    )
    e.scene.add(this.body, this.shadow)
  }
  get pos() {
    return this.body.position
  }
  reset(seed: number) {
    this.random = rng(seed + this.id * 57322)
    const [, x, z] = starts[this.id]
    let X = x,
      Z = z
    for (let n = 0; n < 50; n++) {
      X = x + this.random() * 7 - 3.5
      Z = z + this.random() * 7 - 3.5
      if (!blocked(X, Z, 0.59)) break
    }
    this.pos.set(X, 0, Z)
    this.home = this.goal = this.target = { x: X, z: Z }
    this.strideDistance = this.animationAt = 0
    this.stun = this.memory = this.attack = this.delay = this.speed = 0
    this.state = 'patrol'
    this.stride = this.random() * 6
    this.yaw = this.random() * 6
    this.voice = 1 + this.random() * 4
    this.animate(0, 0)
  }
  hear(pos: Pos, range: number) {
    if (
      zone(pos) !== zone(this.pos) ||
      distance(pos, this.pos) > range * (this.type === 3 ? 1.75 : 1) ||
      this.state === 'pursue'
    )
      return
    this.goal = { ...pos }
    this.state = 'investigate'
    this.memory = 5
    this.delay = 0
  }
  update(
    dt: number,
    s: Run,
    noise: number,
    others: Worker[],
    hurt: (n: number) => void,
    audio: Sound,
    visibility: number,
  ) {
    const pos = this.pos,
      d = distance(pos, s.pos),
      k = this.type,
      t = s.elapsed
    this.body.visible = this.shadow.visible = zone(s.pos) === zone(pos) && d < 52
    this.stun = Math.max(0, this.stun - dt)
    if (!this.body.visible) return
    const old = this.attack
    this.attack = Math.max(0, this.attack - dt)
    this.memory -= dt
    this.delay -= dt
    this.voice -= dt
    const angle = Math.atan2(s.pos.x - pos.x, s.pos.z - pos.z)
    this.turn = Math.atan2(Math.sin(angle - this.yaw), Math.cos(angle - this.yaw))
    if (this.delay <= 0) {
      this.delay = d > 27 ? 1.8 : 0.26 + this.random() * 0.25
      const los = d < 25 && clear(pos.x, pos.z, s.pos.x, s.pos.z, 0.1)
      const sight =
        (k === 3 ? 2.3 : k === 4 ? 19 : 13) * (s.crouch ? 0.55 : 1) * (1 + s.torch * 0.19) * visibility
      const heard = noise * (k === 3 ? 2.25 : 1) * (los ? 1 : 0.53)
      if (
        !s.hide &&
        los &&
        (d < 1.95 || (d < sight && (Math.abs(this.turn) < 1.21 || this.state === 'pursue')) || d < heard)
      ) {
        this.goal = { ...s.pos }
        this.memory = k === 4 ? 11 : 5.6
        if (this.state !== 'pursue') {
          s.stats.alarms++
          this.voice = 0
        }
        this.state = 'pursue'
      } else if (!s.hide && d < heard) this.hear(s.pos, heard)
      else if (this.memory < 0 || (s.hide && this.state === 'pursue')) {
        if (this.state === 'pursue') {
          this.state = 'investigate'
          this.memory = 3.5
        } else if (this.state === 'investigate' || distance(pos, this.home) > 13) {
          this.state = 'return'
          this.goal = this.home
          this.memory = 8
        } else {
          this.state = 'patrol'
          this.memory = 5 + this.random() * 6
          for (let i = 0; i < 9; i++) {
            const a = this.random() * 6.28,
              x = this.home.x + 5 * Math.sin(a),
              z = this.home.z + 5 * Math.cos(a)
            if (!blocked(x, z, 0.55)) {
              this.goal = { x, z }
              break
            }
          }
        }
      }
      const g = this.goal
      this.target = clear(pos.x, pos.z, g.x, g.z, this.radius)
        ? g
        : (path(pos, g, this.radius, 1.26, 1450)[0] ?? this.home)
    }
    const awake = this.state === 'pursue'
    if (d < 18 && this.voice <= 0 && !this.stun) {
      this.voice = (awake ? 2 : 5) + this.random() * 4
      audio.call(k, d, Math.sin(angle + s.yaw) * -1)
    }
    const a = Math.atan2(this.target.x - pos.x, this.target.z - pos.z) - this.yaw
    const delta = Math.atan2(Math.sin(a), Math.cos(a))
    if (!this.stun && distance(pos, this.target) > 0.11)
      this.yaw += T.MathUtils.clamp(delta, -dt * 4.4, dt * 4.4)
    const speed = awake
      ? [1.68, 3.61 + 0.83 * Math.sin(t * 3.72), 1.41, 2.83, 3.32][k] * [0.69, 0.96, 1.14][s.difficulty]
      : this.state === 'investigate'
        ? 1.38
        : 0.65
    this.speed = T.MathUtils.damp(
      this.speed,
      this.stun || distance(pos, this.target) < 0.21 || d < 0.91 ? 0 : speed * Math.max(0, Math.cos(delta)),
      10,
      dt,
    )
    let dx = Math.sin(this.yaw) * this.speed,
      dz = Math.cos(this.yaw) * this.speed
    const repel = (p: Pos, r: number) => {
      const l = distance(pos, p)
      if (l > r || l < 0.0001) return
      dx += ((pos.x - p.x) * (r - l) * 10) / l
      dz += ((pos.z - p.z) * (r - l) * 10) / l
    }
    repel(s.pos, 0.85)
    for (const w of others) if (w !== this) repel(w.pos, this.radius + w.radius + 0.14)
    const x = pos.x,
      z = pos.z
    if (!blocked(x + dx * dt, z, this.radius)) pos.x += dx * dt
    if (!blocked(pos.x, z + dz * dt, this.radius)) pos.z += dz * dt
    const canHit =
      !this.stun && !s.hide && d < 1.52 && Math.abs(this.turn) < 1.58 && clear(x, z, s.pos.x, s.pos.z, 0.08)
    if (canHit && !this.attack) this.attack = 1.72
    if (canHit && old > 1.29 && this.attack <= 1.29) hurt([14, 13, 29, 16, 26][k])
    this.strideDistance += Math.hypot(pos.x - x, pos.z - z)
    if (d < 28 || t >= this.animationAt) {
      this.animate(t, this.strideDistance)
      this.strideDistance = 0
      this.animationAt = t + 0.08
    }
  }
  animate(t: number, dist: number) {
    const a = this.parts
    const lean = Math.min(1, this.speed / 2.12)
    this.stride += dist * [4.34, 4.91, 3.81, 4.17, 3.63][this.type]
    const gait = this.stride,
      cycle = Math.sin(gait),
      breath = t * [2.3, 3.8, 1.42, 2.82, 1.91][this.type] + this.id * 3
    const limp = Math.sin(breath * 0.78),
      sway = Math.sin(gait + 0.7)
    const stun = Math.min(1, this.stun * 3),
      reach = Math.max(0, 1 - Math.abs(1.29 - this.attack) * 2.79)
    this.body.rotation.y = this.yaw
    this.pos.y = -0.027 + (-0.05 + 0.041 * Math.cos(gait * 2)) * lean
    this.shadow.position.set(this.pos.x, elevation(this.pos.x, this.pos.z) + 0.105, this.pos.z)
    a.Spine.rotation.set(
      [0.259, 0.46, 0.118, 0.32, 0.54][this.type] + 0.15 * lean + 0.045 * limp + 0.26 * stun + 0.17 * reach,
      0.15 * cycle * lean,
      [0.109, -0.126, 0.044, 0.185, -0.2][this.type] + 0.084 * sway * lean,
    )
    a.Head.rotation.set(
      -0.09 + Math.sin(breath) * 0.088 + stun * 0.53,
      -0.13 * cycle + 0.17 * limp + T.MathUtils.clamp(this.turn, -0.64, 0.64) * 0.75,
      0.14 + Math.sin(breath * 1.3) * 0.12,
    )
    for (const s of [-1, 1]) {
      const side = s === 1 ? 'R' : 'L',
        step = cycle * s
      // A linear stance phase plants the foot in world space. Solve the two
      // leg segments for the ankle, lifting the other boot over the puddles.
      const lift = Math.max(0, s * Math.cos(gait))
      const walking = Math.min(1, this.speed / 0.56)
      const stride = lift > 0 ? step * 1.57 : Math.asin(step)
      const z = (stride / 4.34) * walking + 0.064 * s * (1 - walking)
      const y = 0.89 + this.pos.y - 0.106 - lift * lift * 0.116 * walking
      const len = Math.min(0.787, Math.hypot(y, z))
      const hip = -Math.atan2(z, y) - Math.acos((len * len + 0.403 ** 2 - 0.385 ** 2) / (2 * len * 0.403))
      const knee = Math.PI - Math.acos((0.403 ** 2 + 0.385 ** 2 - len * len) / (2 * 0.403 * 0.385))
      a['Thigh' + side].rotation.set(hip, 0, 0.073 * s)
      a['Shin' + side].rotation.x = knee
      a['Boot' + side].rotation.x = -hip - knee + 0.24 * lift * walking
      a['Arm' + side].rotation.set(
        0.38 * lean * step -
          [0.56, 0.29, 0.71, 1.09, 0.85][this.type] +
          0.263 * s -
          0.71 * reach -
          0.57 * stun,
        0.13 * s,
        s * (0.193 + 0.086 * limp + 0.32 * stun),
      )
      a['Fore' + side].rotation.x = -0.42 + 0.156 * s - 0.21 * lean * step - 0.13 * limp
    }
    this.pos.y += elevation(this.pos.x, this.pos.z)
  }
}
export function population(e: Engine) {
  return starts.map((_, i) => new Worker(e, i))
}
