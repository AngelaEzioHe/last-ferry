import * as T from 'three'
import type { Game } from '../gameplay/game'
import { blocked, obstacles, type Site } from '../world/layout'
import { batchGlove, gloveMaterial } from './gloveMaterial'
import { playerRig } from './models'
import type { Engine } from './render'

const { damp, clamp, smoothstep } = T.MathUtils
const fingers = ['Index', 'Middle', 'Ring', 'Little']
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

// Rotations are offsets in the Blender rest frame. Retain the authored bone rolls and pivots.
class Joint {
  rest: T.Quaternion
  axes: T.Quaternion
  inverse: T.Quaternion
  delta = new T.Quaternion()
  angles = new T.Euler()

  constructor(public bone: T.Bone) {
    this.rest = bone.quaternion.clone()
    this.axes = bone.parent!.getWorldQuaternion(new T.Quaternion())
    this.inverse = this.axes.clone().invert()
  }
  turn(x: number, y = 0, z = 0) {
    this.pose(this.delta.setFromEuler(this.angles.set(x, y, z)))
  }
  pose(q: T.Quaternion) {
    this.bone.quaternion.copy(this.inverse).multiply(q).multiply(this.axes).multiply(this.rest)
  }
}

function clearance(g: Game) {
  const { pos, yaw } = g.s
  const s = Math.sin(yaw),
    c = Math.cos(yaw)
  // Sample both the bezel and the centre of the path, including angled walls and closed doors.
  for (let i = 3; i <= 11; i++) {
    const d = i * 0.08
    for (const x of [0, 0.21]) {
      if (blocked(pos.x - d * s + c * x, pos.z - d * c - s * x, 0.083)) return 1 - smoothstep(d, 0.28, 0.9)
    }
  }
  return 0
}

export class FirstPerson {
  private rig = playerRig()
  private joints: Record<string, Joint> = {}
  private left: T.SkinnedMesh
  private material: T.ShaderMaterial
  private wall = 0
  private sprint = 0
  private sneak = 0
  private walk = 0
  private off = 0
  private yaw = 0
  private lag = 0
  private level = -1
  private pressTime = 1
  private reach = 0
  private gesture = 0
  private curl = 0
  private target = new T.Vector3()
  private tool = false
  private twist = 0
  private point = vec(0, 0, 0)
  private grip = new T.Vector3()
  private gripOffset: T.Vector3
  private buttonHeight: number
  private rotation = new T.Quaternion()
  private forearm = new T.Quaternion()
  private angles = new T.Euler()
  private wrist = new T.Vector3()

  constructor(e: Engine) {
    this.material = gloveMaterial(e)
    this.rig.updateMatrixWorld()
    batchGlove(this.rig.getObjectByName('GloveR')!, this.material)
    this.left = batchGlove(this.rig.getObjectByName('GloveL')!, this.material)
    this.rig.traverse((o) => {
      if (o instanceof T.Bone) this.joints[o.name] = new Joint(o)
    })
    const { ForeR, Grip, Button } = this.joints
    this.gripOffset = ForeR.bone.position.clone().sub(Grip.bone.getWorldPosition(new T.Vector3()))
    this.buttonHeight = Button.bone.position.z
    this.hide()
    e.scene.add(this.rig)
  }

  hide() {
    // Free-camera previews call Engine.render directly between gameplay frames.
    this.rig.visible = false
  }

  reset() {
    this.hide()
    this.level = -1
    this.pressTime = 1
    this.reach = this.gesture = this.curl = this.sprint = this.walk = this.twist = 0
    this.left.visible = this.tool = false
  }

  update(g: Game, dt: number) {
    if (!g.settings.arms || g.shot || g.state !== 'running' || g.s.hide) {
      this.reset()
      return
    }
    this.rig.visible = true
    const { s, settings, stride } = g
    const speed = g.velocity.length()
    const motion = settings.calm ? 0 : 1
    const wall = clearance(g)
    if (this.level < 0) {
      this.yaw = s.yaw
      this.lag = 0
      this.wall = wall
      this.sneak = +s.crouch
      this.off = +(s.torch === 0)
    } else if (this.level !== s.torch && s.battery > 0) this.pressTime = 0
    const speedYaw = (s.yaw - this.yaw) / Math.max(0.001, dt)
    this.yaw = s.yaw
    this.lag = damp(this.lag, motion * clamp(speedYaw, -3, 3), 10, dt)
    this.level = s.torch
    this.pressTime += dt
    const press = smoothstep(this.pressTime, 0, 0.075) * (1 - smoothstep(this.pressTime, 0.09, 0.24))
    this.wall = damp(this.wall, wall, wall > this.wall ? 19 : 9, dt)
    this.sneak = damp(this.sneak, +s.crouch, 10, dt)
    this.off = damp(this.off, +(s.torch === 0), 9, dt)
    this.sprint = damp(this.sprint, smoothstep(speed, 2.6, 4.8), 10, dt)
    this.walk = damp(this.walk, Math.min(1, speed / 2.5), 12, dt)
    this.material.uniforms.wet.value = 0.44 + 0.56 * g.rainfall * (1 - g.e.uniforms.shelter.value)
    this.reaching(g, dt, g.progress > 0 ? g.current : undefined)

    const step = motion * this.walk * (1 - 0.55 * this.sneak)
    const swing = Math.sin(stride) * step
    const bounce = Math.sin(stride * 2 - 0.6) * step
    const breath = motion * Math.sin(s.elapsed * 1.87) * (0.004 - 0.002 * this.walk)
    const lower = Math.max(this.wall, this.sprint, this.off * 0.45, this.reach * 0.23)
    const lift = this.sneak * 0.022
    this.grip.set(
      0.181 * Math.min(1, g.e.camera.aspect / 1.8) +
        swing * (0.007 + 0.011 * this.sprint) -
        this.wall * 0.04 -
        this.sprint * 0.012 +
        this.lag * 0.003,
      -0.153 + breath - 0.06 * lower - 0.006 * press + bounce * 0.009 + lift,
      -0.39 + 0.117 * this.wall + 0.019 * this.sprint - 0.013 * this.sneak + 0.005 * bounce,
    )
    // Roll about the optical axis. The bore stays parallel to the camera's -Z light ray.
    const roll =
      0.11 +
      this.lag * 0.024 +
      swing * 0.065 +
      this.sprint * 0.38 +
      this.wall * 0.28 -
      press * 0.115 -
      this.sneak * 0.18
    this.rotation.setFromEuler(this.angles.set(0, 0, roll))
    const j = this.joints
    this.wrist.copy(this.gripOffset).applyQuaternion(this.rotation).add(this.grip)
    j.ForeR.bone.position.copy(this.wrist)
    this.forearm.setFromEuler(
      this.angles.set(0.29 + 0.12 * lower, -0.78 + 0.04 * swing, -0.025 + roll * 0.33),
    )
    j.ForeR.pose(this.forearm)
    j.WristR.pose(this.forearm.invert().multiply(this.rotation))
    j.Thumb1R.turn(-0.008 * press)
    j.Thumb2R.turn(-0.019 * press)
    j.Thumb3R.turn(-0.052 * press)
    j.Cord.turn(bounce * 0.11, -0.17 * swing - this.lag * 0.039, -0.13 * swing + breath * 8)
    j.Button.bone.position.z = this.buttonHeight - 0.0017 * press
  }

  private reaching(g: Game, dt: number, site?: Site) {
    const { progress, e } = g
    let contact = 0,
      signal = 0,
      close = 0
    if (site) {
      const { x, y, z, kind } = site
      const tool = ['door', 'pad', 'machine', 'exit'].includes(kind)
      const paper = kind === 'doc'
      // Site coordinates often describe the centre of a table or housing. Aim at its near face.
      const eye = e.camera.position
      const box = obstacles.find((o) => o.active && o.id === site.id)
      const p = this.point.set(x - eye.x, 0, z - eye.z)
      if (box) {
        const c = Math.cos(box.angle),
          s = Math.sin(box.angle)
        const edge = Math.min(
          (box.w * 0.5) / Math.abs(c * p.x - s * p.z),
          (box.h * 0.5) / Math.abs(s * p.x + c * p.z),
        )
        p.multiplyScalar(1 - Math.min(0.75, edge * (paper ? 0.58 : 0.92)))
      }
      p.y = y - eye.y - (paper ? 0.19 : 0)
      const distance = Math.hypot(p.x + 0.16 * Math.cos(g.s.yaw), p.y + 0.29, p.z - 0.16 * Math.sin(g.s.yaw))
      p.add(eye).applyMatrix4(e.camera.matrixWorldInverse)
      const facing = p.z < -0.16 && Math.abs(p.x) < -0.8 * p.z && Math.abs(p.y) < -0.68 * p.z
      if (facing && distance <= 0.84 && (tool || paper || kind === 'cache' || kind === 'part')) {
        this.tool = tool
        p.set(
          clamp(p.x - 0.132, -0.32, -0.09),
          clamp(p.y + (tool ? -0.052 : paper ? 0.158 : 0.103), -0.115, 0.08),
          clamp(p.z + 0.15, -0.62, -0.277),
        )
        // Smooth small aim changes while holding E. Start a fresh reach at its own target.
        this.target.lerp(p, this.reach < 0.015 ? 1 : 1 - Math.exp(-21 * dt))
        contact = smoothstep(progress, 0, paper ? 0.48 : tool ? 0.31 : 0.42)
        close = smoothstep(progress, 0.46, 0.93) * (paper ? 0.52 : 1)
      } else signal = Math.sin(Math.min(1, progress * (kind === 'machine' ? 5 : 1.1)) * Math.PI)
    }
    this.reach = damp(this.reach, contact, contact > this.reach ? 32 : 12, dt)
    this.gesture = damp(this.gesture, signal, 18, dt)
    this.curl = damp(this.curl, close, 18, dt)
    const r = this.reach,
      hint = this.gesture
    this.left.visible = r + hint > 0.015
    if (!this.left.visible) return
    const j = this.joints
    const wrist = this.wrist
      .set(-0.27 + 0.048 * hint, -0.362 + 0.21 * hint, -0.251 - 0.079 * hint)
      .lerp(this.target, r)
    const operate = this.tool ? r : 0
    const twist = operate * Math.sin(progress * Math.PI * 4) * (g.settings.calm ? 0.25 : 1)
    this.twist = damp(this.twist, twist, 24, dt)
    wrist.y -= 0.015 * this.twist
    wrist.z -= 0.018 * operate * this.curl
    j.ForeL.bone.position.copy(wrist)
    this.forearm.setFromUnitVectors(vec(0, 0, 1), vec(-0.245, -0.44, 0.015).sub(wrist).normalize())
    j.ForeL.pose(this.forearm)
    this.rotation.setFromEuler(
      this.angles.set(
        0.23 + 0.12 * operate + 0.18 * hint,
        -0.6 + 0.04 * r,
        0.12 + 0.93 * operate + 0.18 * this.twist,
      ),
    )
    j.WristL.pose(this.forearm.invert().multiply(this.rotation))
    j.PalmL.turn(-0.095 * r)
    fingers.forEach((name, i) => {
      const fold = this.tool ? (i ? 0.83 * r : 0.14 * this.curl) : this.curl * 0.5
      j[name + '1L'].turn(-fold * 0.54 - 0.14 * hint, (0.015 * i - 0.025) * r)
      j[name + '2L'].turn(-fold - 0.12 * hint)
      j[name + '3L'].turn(-fold * 0.59)
    })
    j.Thumb1L.turn(0, 0.18 * this.curl, -0.14 * r)
    j.Thumb2L.turn(-0.23 * this.curl)
  }
}
