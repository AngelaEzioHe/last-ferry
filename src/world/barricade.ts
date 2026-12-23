import * as T from 'three'
import { Batch } from '../graphics/models'
import { canvasTexture, type Engine } from '../graphics/render'
import { bounds, clear, distance, obstacles, relocate, solid, zone, type Pos } from './layout'

const x = -53.5
const start = 8.4
const end = 6.1
const halfWidth = 1.18
const halfDepth = 0.37
const id = 'warehouse-barricade'
type Occupant = { pos: Pos; radius: number }

export class Barricade {
  readonly stops = [start, end]
  readonly rect = solid(x, start, 2 * halfWidth, 2 * halfDepth, 0, id)
  readonly body = new T.Group()
  progress?: number

  constructor(e: Engine) {
    const batch = new Batch()
    batch.model('Barrier', [0, 0, 0])
    const frame = batch.build(e.metal)
    frame.scale.set(0.73, 1.12, 0.96)
    frame.layers.enable(2)
    const label = canvasTexture(384, 96, (c) => {
      c.fillStyle = '#ebbc57'
      c.fillRect(0, 0, 384, 96)
      c.fillStyle = '#142027'
      c.fillRect(0, 0, 18, 96)
      c.fillRect(366, 0, 18, 96)
      c.font = 'bold 42px sans-serif'
      c.textAlign = 'center'
      c.fillText('可移  MOVABLE', 192, 63)
    })
    const sign = new T.Mesh(
      new T.PlaneGeometry(1.3, 0.32),
      new T.MeshBasicMaterial({ map: label, color: 0xe2dfcf }),
    )
    for (const side of [-1, 1]) {
      const face = sign.clone()
      face.position.set(0, 0.77, side * 0.233)
      face.rotation.y = side > 0 ? 0 : Math.PI
      this.body.add(face)
    }
    this.body.name = id
    this.body.add(frame)
    this.restore()
  }

  restore(progress?: number) {
    this.progress =
      typeof progress === 'number' && Number.isFinite(progress)
        ? T.MathUtils.clamp(progress, 0, 1)
        : undefined
    this.place()
  }

  approach(worker: Occupant, player: Pos) {
    const p = worker.pos
    if (
      this.progress !== undefined ||
      p.z < start + halfDepth + worker.radius ||
      p.z > start + 4.2 ||
      player.z >= start - halfDepth ||
      distance(p, player) > 8 ||
      !clear(p.x, p.z, player.x, player.z, 0.1, id) ||
      clear(p.x, p.z, player.x, player.z, 0.1)
    )
      return
    const point = { x, z: start + halfDepth + worker.radius + 0.09 }
    if (clear(p.x, p.z, point.x, point.z, worker.radius)) return point
  }

  canPush(player: Pos, workers: readonly Occupant[]) {
    return this.progress === undefined && this.vacant(start, end, player, workers)
  }

  push(player: Pos, workers: readonly Occupant[]) {
    if (!this.canPush(player, workers)) return false
    this.progress = 0
    return true
  }

  advance(dt: number, player: Pos, workers: readonly Occupant[]) {
    if (this.progress === undefined || this.progress === 1) return
    const next = Math.min(1, this.progress + dt / 0.48)
    if (!this.vacant(this.rect.z, this.position(next), player, workers)) return
    this.progress = next
    this.place()
  }

  updateView(player: Pos) {
    this.body.visible = zone(player) === 0 && distance(player, this.rect) < 54
  }

  private position(progress: number) {
    return T.MathUtils.lerp(start, end, T.MathUtils.smoothstep(progress, 0, 1))
  }

  private place() {
    const z = this.position(this.progress ?? 0)
    if (z !== this.rect.z) relocate(this.rect, x, z)
    this.body.position.set(x, 0, z)
  }

  private vacant(from: number, to: number, player: Pos, workers: readonly Occupant[]) {
    // The whole swept footprint is an axis-aligned rectangle. Use its axes
    // and both axes of each fixed collider so thin or rotated props count too.
    const z = (from + to) / 2
    const w = halfWidth
    const h = halfDepth + Math.abs(from - to) / 2
    const [left, right, near, far] = bounds[0]
    if (x - w <= left || x + w >= right || z - h <= near || z + h >= far) return false
    const overlaps = (p: Pos, r: number) => Math.abs(p.x - x) < w + r && Math.abs(p.z - z) < h + r
    if (overlaps(player, 0.36) || workers.some((worker) => overlaps(worker.pos, worker.radius))) return false
    for (const obstacle of obstacles) {
      if (!obstacle.active || obstacle === this.rect) continue
      const dx = obstacle.x - x
      const dz = obstacle.z - z
      const a = obstacle.w / 2
      const b = obstacle.h / 2
      if (Math.abs(dx) > w + a + b || Math.abs(dz) > h + a + b) continue
      const c = Math.cos(obstacle.angle)
      const s = Math.sin(obstacle.angle)
      const C = Math.abs(c)
      const S = Math.abs(s)
      if (
        Math.abs(dx) < w + C * a + S * b &&
        Math.abs(dz) < h + S * a + C * b &&
        Math.abs(c * dx - s * dz) < a + C * w + S * h &&
        Math.abs(s * dx + c * dz) < b + S * w + C * h
      )
        return false
    }
    return true
  }
}
