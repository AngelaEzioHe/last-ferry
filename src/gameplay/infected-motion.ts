import * as T from 'three'
import { elevation } from '../world/layout'
import type { Phase } from './infected'

const { clamp, damp, lerp, smoothstep } = T.MathUtils
const sides = ['L', 'R'] as const
const upperLeg = 0.403
const lowerLeg = 0.385
const hipHeight = 0.89
const sole = 0.101
const up = new T.Vector3(0, 1, 0)
const forward = new T.Vector3(0, 0, 1)
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

interface ActorPose {
  body: T.Object3D
  parts: Record<string, T.Object3D>
  type: number
  id: number
  stride: number
  yaw: number
  attack: number
  stun: number
  state: string
  phase?: Phase
}

class Foot {
  point = new T.Vector2()
  rest = new T.Vector2()
  yaw = 0
  lift = 0
  pitch = 0
  normal = new T.Vector3()
  ankle = new T.Vector3()
}

export class InfectedMotion {
  private initialized = false
  private planted = false
  private lastX = 0
  private lastZ = 0
  private lastYaw = 0
  private move = new T.Vector2()
  private turning = 0
  private looking = 0
  private effort = 0
  private pursuit = 0
  private strike = 0
  private stagger = 0
  private pelvis = 0
  private windup = 0
  private drive = 0
  private breathless = 0
  private feet = [new Foot(), new Foot()]
  private swingFoot = -1
  private swingTime = 0
  private swingDuration = 0
  private swingFrom = new T.Vector2()
  private swingTo = new T.Vector2()
  private swingYaw = 0
  private swingTurn = 0
  private axis = new T.Vector3()
  private bend = new T.Vector3()
  private across = new T.Vector3()
  private thigh = new T.Vector3()
  private shin = new T.Vector3()
  private soleUp = new T.Vector3()
  private soleForward = new T.Vector3()
  private matrix = new T.Matrix4()
  private upper = new T.Quaternion()
  private lower = new T.Quaternion()
  private boot = new T.Quaternion()
  private tilt = new T.Quaternion()

  reset() {
    this.initialized = this.planted = false
    this.swingFoot = -1
    this.move.set(0, 0)
    this.turning = this.looking = this.effort = this.pursuit = this.strike = this.stagger = this.pelvis = 0
    this.windup = this.drive = this.breathless = 0
  }

  pose(actor: ActorPose, time: number, distance: number, dt: number, groundWeight: number, look: number) {
    const { body, parts, type, yaw, stride } = actor
    const { x, z } = body.position
    const gap = Math.hypot(x - this.lastX, z - this.lastZ)
    const wasTracking = this.initialized && gap < Math.max(0.75, dt * 7)
    const omega = wasTracking ? clamp(wrap(yaw - this.lastYaw) / Math.max(dt, 0.001), -5, 5) : 0
    const gain = 1 - Math.exp(-17 * dt)
    this.move.x = lerp(this.move.x, wasTracking && dt ? (x - this.lastX) / dt : 0, gain)
    this.move.y = lerp(this.move.y, wasTracking && dt ? (z - this.lastZ) / dt : 0, gain)
    this.lastX = x
    this.lastZ = z
    this.lastYaw = yaw
    this.initialized = true
    if (!wasTracking) this.planted = false

    this.turning = damp(this.turning, omega / 4.4, 11, dt)
    this.looking = damp(this.looking, Math.sin(look) * 0.56, 10, dt)
    this.effort = damp(this.effort, clamp(dt > 0 ? distance / dt / 2.12 : 0, 0, 1), 13, dt)
    this.pursuit = damp(this.pursuit, actor.state === 'pursue' ? 1 : 0, 7, dt)
    // Contact remains at 1.29 on the gameplay timer. The visual envelope
    // eases on both sides and blends out from its current value on a pulse.
    const reach =
      actor.stun > 0 ? 0 : smoothstep(1.72 - actor.attack, 0, 0.43) * smoothstep(actor.attack, 0.72, 1.29)
    this.strike = damp(this.strike, reach, 22, dt)
    this.stagger = damp(this.stagger, actor.stun > 0 ? 1 : 0, actor.stun > 0 ? 22 : 7, dt)
    if (type === 1 || type === 2) {
      this.windup = damp(this.windup, +(actor.phase === 'windup'), 13, dt)
      this.drive = damp(this.drive, +(actor.phase === 'surge' || actor.phase === 'shove'), 21, dt)
      this.breathless = damp(this.breathless, +(actor.phase === 'recover'), 9, dt)
    }

    const cycle = Math.sin(stride)
    const breath = time * [2.3, 3.8, 1.42, 2.82, 1.91][type] + actor.id * 3
    const limp = Math.sin(breath * 0.78)
    const active = 1 - this.stagger * 0.82
    const lean = this.effort * active
    const gait = this.effort * smoothstep(this.effort, 0, 0.29)
    const turnLean = this.turning * active
    const bracing = type === 2 ? this.windup : 0
    body.rotation.y = yaw
    parts.Spine.rotation.set(
      [0.259, 0.46, 0.118, 0.32, 0.54][type] +
        0.13 * lean +
        0.08 * this.pursuit * active +
        0.034 * limp +
        0.31 * this.stagger +
        0.19 * this.strike +
        (type === 1 ? 0.48 : 0.24) * this.windup +
        0.28 * this.drive +
        (0.17 + 0.085 * Math.sin(time * 16)) * this.breathless,
      0.13 * cycle * lean + 0.21 * turnLean - 0.08 * this.strike,
      [0.109, -0.126, 0.044, 0.185, -0.2][type] +
        0.071 * Math.sin(stride + 0.7) * lean -
        0.14 * turnLean +
        0.09 * this.stagger,
    )
    parts.Head.rotation.set(
      -0.09 +
        Math.sin(breath) * 0.078 +
        this.stagger * 0.48 -
        this.strike * 0.12 -
        0.27 * this.windup -
        0.19 * this.drive +
        0.15 * this.breathless,
      -0.11 * cycle * lean + 0.14 * limp + this.looking + 0.12 * turnLean,
      0.14 + Math.sin(breath * 1.3) * 0.1 - 0.07 * turnLean,
    )
    for (const [i, side] of sides.entries()) {
      const sign = i * 2 - 1
      parts['Arm' + side].rotation.set(
        (0.34 * lean * cycle - 0.09 * this.pursuit * active) * sign -
          [0.56, 0.29, 0.71, 1.09, 0.85][type] +
          0.263 * sign -
          0.78 * this.strike -
          0.5 * this.stagger +
          (type === 1 ? 0.69 + 0.19 * sign : -0.85) * this.windup -
          (type === 1 ? 0.58 - 0.43 * sign : 1.06) * this.drive +
          0.31 * this.breathless,
        0.13 * sign - 0.18 * turnLean,
        sign * (0.19 + 0.08 * limp + 0.28 * this.stagger + 0.1 * this.strike + 0.46 * bracing),
      )
      parts['Fore' + side].rotation.x =
        -0.42 +
        0.156 * sign -
        0.18 * lean * cycle * sign -
        0.12 * limp -
        0.36 * this.strike -
        0.79 * this.windup +
        (type === 1 ? -0.21 : 0.3) * this.drive +
        0.22 * this.stagger
    }
    this.poseFeet(actor, dt, groundWeight, gait)
  }

  private poseFeet(actor: ActorPose, dt: number, weight: number, gait: number) {
    const { body, parts, yaw, stride } = actor
    const { x, z } = body.position
    const scale = body.scale
    const ground = elevation(x, z)
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const speed = this.move.length()
    const pelvis =
      -0.039 -
      0.062 * gait +
      0.014 * Math.cos(stride * 2) * gait -
      0.041 * this.stagger -
      (actor.type === 1 ? 0.16 : 0.076) * this.windup -
      0.065 * this.breathless
    let available = pelvis
    if (weight > 0) {
      for (const [i, foot] of this.feet.entries()) {
        const width = (i * 2 - 1) * 0.129 * scale.x
        foot.rest.set(x + c * width, z - s * width)
        if (!this.planted) {
          foot.point.copy(foot.rest)
          foot.yaw = yaw
          foot.pitch = foot.lift = 0
        }
      }
      if (!this.planted) this.swingFoot = -1
      this.planted = true
      this.stepFeet(dt, yaw, speed, scale.z)
      for (const [i, foot] of this.feet.entries()) {
        const dx = foot.point.x - x,
          dz = foot.point.y - z
        const localX = (c * dx - s * dz) / scale.x - (i * 2 - 1) * 0.108
        const localZ = (s * dx + c * dz) / scale.z
        const floor = clamp(elevation(foot.point.x, foot.point.y) - ground, -0.35, 0.35)
        const spread = 0.1
        const slopeX = clamp(
          (elevation(foot.point.x + c * spread, foot.point.y - s * spread) -
            elevation(foot.point.x - c * spread, foot.point.y + s * spread)) /
            (2 * spread),
          -0.65,
          0.65,
        )
        const slopeZ = clamp(
          (elevation(foot.point.x + s * spread, foot.point.y + c * spread) -
            elevation(foot.point.x - s * spread, foot.point.y - c * spread)) /
            (2 * spread),
          -0.65,
          0.65,
        )
        foot.normal.set((-slopeX * scale.x) / scale.y, 1, (-slopeZ * scale.z) / scale.y).normalize()
        const height = floor / scale.y + sole / foot.normal.y + foot.lift
        foot.ankle.set(localX, height - hipHeight, localZ)
        const extension = Math.sqrt(Math.max(0.2, 0.787 ** 2 - localX ** 2 - localZ ** 2))
        available = Math.min(available, height + extension - hipHeight)
      }
    } else {
      this.planted = false
    }
    this.pelvis = damp(this.pelvis, lerp(pelvis, Math.max(pelvis - 0.12, available), weight), 19, dt)
    body.position.y = ground + this.pelvis * scale.y

    for (const [i, side] of sides.entries()) {
      const sign = i * 2 - 1
      const foot = this.feet[i]
      const cycle = Math.sin(stride) * sign
      const lift = Math.max(0, Math.cos(stride) * sign)
      const swing = lift > 0 ? cycle * 1.57 : Math.asin(clamp(cycle, -1, 1))
      const z = lerp(0.055 * sign, swing / 4.34, clamp(gait * 4, 0, 1))
      this.axis.set(sign * 0.023, sole - hipHeight - this.pelvis + 0.105 * lift * lift * gait, z)
      if (weight > 0) {
        foot.ankle.y -= this.pelvis
        this.axis.lerp(foot.ankle, weight)
      }
      this.solveLeg(parts, side)
      this.soleUp.copy(up)
      if (weight > 0) this.soleUp.lerp(foot.normal, weight).normalize()
      this.boot.setFromUnitVectors(up, this.soleUp)
      this.tilt.setFromAxisAngle(up, weight * clamp(wrap(foot.yaw - yaw), -0.9, 0.9))
      this.boot.multiply(this.tilt)
      this.tilt.setFromAxisAngle(this.across.set(1, 0, 0), lerp(0.2 * lift * gait, foot.pitch, weight))
      this.boot.multiply(this.tilt)
      parts['Boot' + side].quaternion.copy(this.lower.invert()).multiply(this.boot)
    }
  }

  private stepFeet(dt: number, yaw: number, speed: number, scale: number) {
    if (this.swingFoot < 0) {
      // Use travel relative to the hip to trigger a step. A turn can need
      // a placement even when the collision solver reports zero travel.
      const threshold = (0.105 + Math.min(0.105, speed * 0.032)) * scale
      const left = this.demand(this.feet[0], yaw, threshold)
      const right = this.demand(this.feet[1], yaw, threshold)
      if (Math.max(left, right) < 1) return
      this.swingFoot = left >= right ? 0 : 1
      const foot = this.feet[this.swingFoot]
      this.swingTime = 0
      this.swingDuration = lerp(0.27, 0.145, smoothstep(speed, 0.25, 3.4))
      this.swingFrom.copy(foot.point)
      this.swingYaw = foot.yaw
      this.swingTurn = wrap(yaw - foot.yaw)
    }
    const foot = this.feet[this.swingFoot]
    this.swingTime += dt
    const time = clamp(this.swingTime / this.swingDuration, 0, 1)
    const ease = smoothstep(time, 0, 1)
    // Retarget early in the swing for a turn or a stop. Near touchdown,
    // hold the destination still so the last frames do not skate.
    if (this.swingTime === dt || time < 0.72) {
      const lead = Math.min(0.29 * scale, speed * (0.135 + this.swingDuration - this.swingTime))
      this.swingTo.copy(foot.rest).addScaledVector(this.move, lead / Math.max(speed, 0.001))
      this.swingTurn = wrap(yaw - this.swingYaw)
    }
    foot.point.copy(this.swingFrom).lerp(this.swingTo, ease)
    foot.lift = Math.sin(Math.PI * time) ** 2 * (0.08 + Math.min(0.05, speed * 0.016))
    foot.pitch = Math.sin(2 * Math.PI * time) * 0.14
    foot.yaw = this.swingYaw + this.swingTurn * ease
    if (time === 1) {
      this.swingFoot = -1
      foot.lift = foot.pitch = 0
    }
  }

  private demand(foot: Foot, yaw: number, threshold: number) {
    return Math.max(foot.point.distanceTo(foot.rest) / threshold, Math.abs(wrap(yaw - foot.yaw)) / 0.62)
  }

  private solveLeg(parts: Record<string, T.Object3D>, side: (typeof sides)[number]) {
    const len = clamp(this.axis.length(), 0.16, upperLeg + lowerLeg - 0.001)
    this.axis.normalize()
    const along = (upperLeg ** 2 - lowerLeg ** 2 + len ** 2) / (2 * len)
    this.bend.copy(forward).addScaledVector(this.axis, -this.axis.z).normalize()
    this.across.crossVectors(this.bend, this.axis).normalize()
    this.thigh
      .copy(this.axis)
      .multiplyScalar(along)
      .addScaledVector(this.bend, Math.sqrt(Math.max(0, upperLeg ** 2 - along ** 2)))
    this.shin.copy(this.axis).multiplyScalar(len).sub(this.thigh)
    this.thigh.normalize().negate()
    this.shin.normalize().negate()
    this.soleForward.crossVectors(this.across, this.thigh)
    this.upper.setFromRotationMatrix(this.matrix.makeBasis(this.across, this.thigh, this.soleForward))
    this.soleForward.crossVectors(this.across, this.shin)
    this.lower.setFromRotationMatrix(this.matrix.makeBasis(this.across, this.shin, this.soleForward))
    parts['Thigh' + side].quaternion.copy(this.upper)
    parts['Shin' + side].quaternion.copy(this.upper.invert()).multiply(this.lower)
  }
}
