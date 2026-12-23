import * as T from 'three'
import { Engine, canvasTexture, rng } from '../graphics/render'
import { infectedRig } from '../graphics/models'
import { distance, blocked, clear, elevation, zone, type Pos } from '../world/layout'
import type { Run } from './quest'
import type { Sound } from '../audio/audio'
import { path } from '../world/path'
import { InfectedMotion } from './infected-motion'
import { Tracking, type NoiseSource } from './tracking'
import type { Barricade } from '../world/barricade'

export const types = ['Deckhand', 'Sprinter', 'Rigger', 'Listener', 'Bloom']
const damage = [14, 13, 29, 16, 26]
const windup = [0.78, 1.12]
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
export type Phase = 'windup' | 'surge' | 'shove' | 'recover'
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
  private poseElapsed = 0
  private motion = new InfectedMotion()
  stun = 0
  attack = 0
  phase?: Phase
  private phaseTime = 0
  private phaseYaw = 0
  private readyAt = 0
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
  readonly tracking?: Tracking
  constructor(
    e: Engine,
    public id: number,
  ) {
    this.type = id < 0 ? 0 : starts[id][0]
    const k = this.type
    if (k === 0 || k === 3 || k === 4) this.tracking = new Tracking(k)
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
    this.strideDistance = this.animationAt = this.poseElapsed = 0
    this.motion.reset()
    this.tracking?.reset()
    this.phase = undefined
    this.readyAt = this.phaseTime = 0
    this.stun = this.memory = this.attack = this.delay = this.speed = 0
    this.state = 'patrol'
    this.stride = this.random() * 6
    this.yaw = this.random() * 6
    this.voice = 1 + this.random() * 4
    this.animate(0, 0, 0)
  }
  hear(pos: Pos, range: number, source: NoiseSource = 'equipment', time = 0, origin = pos) {
    if (this.tracking) {
      this.tracking.hear(this, origin, range, source, time)
      return
    }
    if (
      source === 'footstep' ||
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
  interrupt(stun: number) {
    this.stun = stun
    this.attack = 0
    if (this.phase) this.speed = 0
    this.phase = undefined
  }
  update(
    dt: number,
    s: Run,
    noise: number,
    others: Worker[],
    hurt: (n: number) => void,
    audio: Sound,
    visibility: number,
    barricade?: Barricade,
  ) {
    const pos = this.pos,
      d = distance(pos, s.pos),
      k = this.type,
      t = s.elapsed
    const wasVisible = this.body.visible
    this.body.visible = this.shadow.visible = zone(s.pos) === zone(pos) && d < 52
    this.stun = Math.max(0, this.stun - dt)
    if (!this.body.visible) {
      if (wasVisible) {
        this.phase = undefined
        this.strideDistance = this.animationAt = this.poseElapsed = 0
        this.motion.reset()
        if (this.tracking && this.state !== 'patrol') {
          this.tracking.reset()
          this.tracking.returnHome(this)
          this.delay = 0
        }
      }
      return
    }
    const old = this.attack
    this.attack = Math.max(0, this.attack - dt)
    this.memory -= dt
    this.delay -= dt
    this.voice -= dt
    const angle = Math.atan2(s.pos.x - pos.x, s.pos.z - pos.z)
    this.turn = wrap(angle - this.yaw)
    const approach =
      k === 2 && !this.stun && !s.hide && !this.phase && !this.attack && t >= this.readyAt
        ? barricade?.approach(this, s.pos)
        : undefined
    const brace = approach && barricade?.canPush(s.pos, others) ? approach : undefined
    if (this.delay <= 0) {
      this.delay = d > 27 ? 1.8 : 0.26 + this.random() * 0.25
      const los = d < 25 && clear(pos.x, pos.z, s.pos.x, s.pos.z, 0.1)
      const sight =
        (k === 3 ? 2.3 : k === 4 ? 19 : 13) * (s.crouch ? 0.55 : 1) * (1 + s.torch * 0.19) * visibility
      const seen =
        los && !s.hide && (d < 1.95 || (d < sight && (Math.abs(this.turn) < 1.21 || this.state === 'pursue')))
      const heard = this.tracking ? 0 : noise * (los ? 1 : 0.53)
      if (this.tracking) {
        if (seen && !this.stun && this.state !== 'pursue') {
          s.stats.alarms++
          this.voice = 0
        }
        this.tracking.observe(this, seen && !this.stun ? s.pos : undefined, t)
        if (this.state === 'patrol' && this.memory <= 0) this.patrol()
      } else if (seen || brace || (!s.hide && los && d < heard)) {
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
          this.patrol()
        }
      }
      const g = this.goal
      // A source can sit inside its own casing. Path to a reachable point
      // beside it instead of trying to walk through the machine.
      const reach = this.tracking && this.state === 'investigate' ? this.tracking.hearingReach : 1.26
      this.target = clear(pos.x, pos.z, g.x, g.z, this.radius)
        ? g
        : (path(pos, g, this.radius, reach, 1450)[0] ??
          (this.tracking && distance(pos, g) <= reach ? { x: pos.x, z: pos.z } : this.home))
    }
    const awake = this.state === 'pursue'
    const pan = -Math.sin(angle + s.yaw)
    if (awake && !this.phase && !this.stun && !this.attack && !s.hide && t >= this.readyAt) {
      const charge =
        k === 1 &&
        d >= 2.8 &&
        d <= 5.65 &&
        Math.abs(this.turn) < 0.64 &&
        clear(pos.x, pos.z, s.pos.x, s.pos.z, 0.11)
      const push = brace && distance(pos, brace) < 0.31
      if (charge || push) {
        this.phase = 'windup'
        this.phaseTime = windup[k - 1]
        this.readyAt = t + (k === 1 ? 5.3 : 4.4)
        this.phaseYaw = k === 1 ? angle : Math.PI
        this.speed = 0
        this.voice = 2.3
        audio.pursuit(k === 1 ? 'charge' : 'brace', pan)
      }
    }
    if (d < 18 && this.voice <= 0 && !this.stun && !this.phase) {
      this.voice = (awake ? 2 : 5) + this.random() * 4
      audio.call(k, d, pan)
    }
    const x = pos.x,
      z = pos.z
    if (this.phase) this.maneuver(dt, s, others, hurt, audio, pan, barricade)
    else {
      const target = brace ?? this.target
      const gap = distance(pos, target)
      const delta = wrap(Math.atan2(target.x - x, target.z - z) - this.yaw)
      if (!this.stun && gap > 0.11) this.yaw += T.MathUtils.clamp(delta, -dt * 4.4, dt * 4.4)
      const speed = awake
        ? [1.68, 3.61 + 0.83 * Math.sin(t * 3.72), 1.41, 2.83, 3.32][k] * [0.69, 0.96, 1.14][s.difficulty]
        : this.state === 'investigate' || this.state === 'search'
          ? 1.38
          : 0.65
      this.speed = T.MathUtils.damp(
        this.speed,
        this.stun || gap < 0.21 || d < 0.91 ? 0 : speed * Math.max(0, Math.cos(delta)),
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
      if (!blocked(x + dx * dt, z, this.radius)) pos.x += dx * dt
      if (!blocked(pos.x, z + dz * dt, this.radius)) pos.z += dz * dt
      const canHit =
        !this.stun && !s.hide && d < 1.52 && Math.abs(this.turn) < 1.58 && clear(x, z, s.pos.x, s.pos.z, 0.08)
      if (canHit && !this.attack) this.attack = 1.72
      if (canHit && old > 1.29 && this.attack <= 1.29) hurt(damage[k])
    }
    this.strideDistance += Math.hypot(pos.x - x, pos.z - z)
    this.poseElapsed += dt
    // Update the rendered root on every simulation step. Bones and terrain
    // contacts can be sampled less often at a distance.
    if (d < 24 || t >= this.animationAt) {
      this.animate(t, this.strideDistance, this.poseElapsed, 1 - T.MathUtils.smoothstep(d, 14, 22))
      this.strideDistance = this.poseElapsed = 0
      this.animationAt = t + 0.09
    } else {
      this.body.rotation.y = this.yaw
      const ground = elevation(pos.x, pos.z)
      pos.y += ground - elevation(x, z)
      this.shadow.position.set(pos.x, ground + 0.105, pos.z)
    }
  }
  private maneuver(
    dt: number,
    s: Run,
    others: readonly Worker[],
    hurt: (n: number) => void,
    audio: Sound,
    pan: number,
    barricade?: Barricade,
  ) {
    this.phaseTime -= dt
    if (this.phase === 'windup') {
      this.yaw += T.MathUtils.clamp(wrap(this.phaseYaw - this.yaw), -5 * dt, 5 * dt)
      if (this.phaseTime > 0) return
      if (this.type === 1) {
        this.phase = 'surge'
        this.phaseTime = 0.53
      } else if (barricade?.push(s.pos, others)) {
        this.phase = 'shove'
        this.phaseTime = 0.48
        audio.pursuit('shove', pan)
      } else this.recover()
      return
    }
    if (this.phase === 'recover') {
      if (this.phaseTime <= 0) this.phase = undefined
      return
    }
    const surge = this.phase === 'surge'
    const speed = surge ? [7.75, 8.4, 8.9][s.difficulty] : 2.4
    const dx = Math.sin(this.yaw),
      dz = Math.cos(this.yaw)
    const next = {
      x: this.pos.x + dx * speed * dt,
      z: this.pos.z + dz * speed * dt,
    }
    const blockedStep =
      this.phaseTime <= 0 ||
      blocked(next.x, next.z, this.radius) ||
      others.some(
        (w) =>
          w !== this &&
          distance(next, w.pos) < this.radius + w.radius &&
          distance(next, w.pos) < distance(this.pos, w.pos),
      )
    if (blockedStep) {
      this.recover()
      return
    }
    const gap = distance(next, s.pos)
    const ahead = (s.pos.x - this.pos.x) * dx + (s.pos.z - this.pos.z) * dz > 0
    if (surge && !s.hide && ahead && gap < 0.92 && clear(this.pos.x, this.pos.z, s.pos.x, s.pos.z, 0.08)) {
      hurt(damage[1])
      this.recover()
    } else if (gap < this.radius + 0.36) {
      this.recover()
    } else {
      this.pos.x = next.x
      this.pos.z = next.z
    }
  }
  private recover() {
    this.phase = 'recover'
    this.phaseTime = this.type === 1 ? 0.94 : 1.12
    this.speed = 0
  }
  animate(t: number, dist: number, dt = 1 / 60, groundWeight = 1) {
    this.stride += dist * [4.34, 4.91, 3.81, 4.17, 3.63][this.type]
    const looking =
      !this.tracking || this.state === 'pursue'
        ? this.turn
        : this.state === 'investigate' || this.state === 'search'
          ? Math.atan2(this.goal.x - this.pos.x, this.goal.z - this.pos.z) - this.yaw
          : 0
    this.motion.pose(this, t, dist, dt, groundWeight, this.phase ? 0 : looking)
    this.shadow.position.set(this.pos.x, elevation(this.pos.x, this.pos.z) + 0.105, this.pos.z)
  }
  private patrol() {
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
export function population(e: Engine) {
  return starts.map((_, i) => new Worker(e, i))
}
