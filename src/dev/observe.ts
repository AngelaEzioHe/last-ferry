import * as T from 'three'
import type { Game } from '../gameplay/game'
import { bounds, elevation, indoors, obstacles, zone } from '../world/layout'
import areas from './areas.json'

export const bookmarks: [string, number[]][] = [
  ['候船厅|Terminal', areas['01-Terminal']],
  ['便利店外|Storefront', areas['02-Waterfront']],
  ['工业仓库|Warehouse', areas['03-Industry']],
  ['医疗站|Hospital', areas['04-Medical']],
  ['码头|Docks', areas['05-Docks']],
  ['灯塔|Lighthouse', areas['06-Lighthouse']],
  ['潮汐便利店 · 货架|Tide Mart · shelves', [46.35, 1.56, 51.2, 0.67, -0.09]],
]

// The collision grid contains footprints, not mesh heights. Draw them only in the main pass.
function footprints(game: Game) {
  const geo = new T.BufferGeometry()
  const lines = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: 0x47ffc9,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      depthWrite: false,
    }),
  )
  lines.layers.set(1)
  lines.renderOrder = 100
  lines.frustumCulled = false
  game.e.scene.add(lines)
  const buffer = new T.BufferAttribute(new Float32Array((obstacles.length + 1) * 24), 3)
  geo.setAttribute('position', buffer)
  let last = ''
  return {
    update() {
      const p = game.e.camera.position
      const key = [Math.floor(p.x), Math.floor(p.z)].join(',')
      if (key === last) return
      last = key
      let i = 0
      function rect(x: number, z: number, w: number, h: number, angle: number) {
        const c = Math.cos(angle),
          s = Math.sin(angle)
        for (const sign of [-1, 1]) {
          const a = (sign * w) / 2,
            b = (sign * h) / 2
          for (const [dx, dz] of [
            [a, b],
            [a, -b],
            [a, -b],
            [-a, -b],
          ]) {
            const X = x + c * dx + s * dz,
              Z = z - s * dx + c * dz
            vertex(X, Z)
          }
        }
      }
      for (const o of obstacles) {
        if (
          o.active &&
          zone(o) === zone(p) &&
          Math.hypot(p.x - o.x, p.z - o.z) < 16 + Math.hypot(o.w, o.h) / 2
        )
          rect(o.x, o.z, o.w, o.h, o.angle)
      }
      const [a, b, c, d] = bounds[zone(p)]
      // Limit outer edges to the local neighbourhood too, so they don't cross the horizon.
      const x0 = Math.max(a, p.x - 16),
        x1 = Math.min(b, p.x + 16)
      const z0 = Math.max(c, p.z - 16),
        z1 = Math.min(d, p.z + 16)
      function vertex(x: number, z: number) {
        buffer.setXYZ(i++, x, elevation(x, z) + 0.13, z)
      }
      if (x0 < x1 && z0 < z1) {
        for (const x of [a, b])
          if (x >= x0 && x <= x1) {
            vertex(x, z0)
            vertex(x, z1)
          }
        for (const z of [c, d])
          if (z >= z0 && z <= z1) {
            vertex(x0, z)
            vertex(x1, z)
          }
      }
      buffer.needsUpdate = true
      geo.setDrawRange(0, i)
    },
    dispose() {
      lines.removeFromParent()
      geo.dispose()
      lines.material.dispose()
    },
  }
}

export function observe(game: Game, signal: AbortSignal) {
  const { e, s } = game
  const { camera, uniforms: u } = e
  const hud = document.getElementById('hud')!
  const original = {
    position: camera.position.clone(),
    rotation: camera.rotation.clone(),
    hidden: hud.hidden,
    haze: u.haze.value,
    shelter: u.shelter.value,
    rain: game.rainfall,
    locked: !!document.pointerLockElement,
  }
  const keys = new Set<string>()
  let dragging = false
  let lines: ReturnType<typeof footprints> | undefined
  const canvas = e.renderer.domElement
  const capture = { capture: true, signal }
  // Game.release() would discard the interaction hold. Disarm its unlock-to-pause handler first.
  game.keys.clear()
  game.dragging = game.locked = false
  if (document.pointerLockElement) document.exitPointerLock()
  document.addEventListener(
    'pointerlockchange',
    (event) => {
      game.locked = false
      event.stopImmediatePropagation()
      if (document.pointerLockElement) document.exitPointerLock()
    },
    capture,
  )
  hud.hidden = true
  hud.inert = true
  canvas.addEventListener(
    'mousedown',
    (event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      dragging = event.button === 0
    },
    capture,
  )
  window.addEventListener(
    'mouseup',
    () => {
      dragging = false
    },
    capture,
  )
  window.addEventListener(
    'mousemove',
    (event) => {
      if (!dragging) return
      camera.rotation.y -= event.movementX * 0.003
      camera.rotation.x = T.MathUtils.clamp(camera.rotation.x - event.movementY * 0.003, -1.55, 1.55)
      view.bookmark = -1
    },
    capture,
  )
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault()
      view.speed = T.MathUtils.clamp(view.speed * 2 ** -Math.sign(event.deltaY), 0.5, 32)
    },
    { ...capture, passive: false },
  )

  const view = {
    original,
    hud,
    keys,
    speed: 4,
    bookmark: -1,
    rain: original.rain,
    haze: original.haze,
    bounds(on: boolean) {
      lines?.dispose()
      lines = on ? footprints(game) : undefined
    },
    jump(index: number) {
      view.bookmark = index
      if (index < 0) {
        camera.position.copy(original.position)
        camera.rotation.copy(original.rotation)
      } else {
        const [x, y, z, yaw, pitch] = bookmarks[index][1]
        camera.position.set(x, y, z)
        camera.rotation.set(pitch, yaw, 0, 'YXZ')
      }
      e.frame = 0
    },
    render(dt: number) {
      if (keys.size) {
        const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
        const step = Math.min(dt, 0.05) * view.speed
        camera.translateX(axis('KeyD', 'KeyA') * step)
        camera.translateZ(axis('KeyS', 'KeyW') * step)
        camera.position.y += axis('KeyE', 'KeyQ') * step
        view.bookmark = -1
      }
      lines?.update()
      const inside = indoors(camera.position)
      u.shelter.value = Number(inside)
      u.haze.value = view.haze
      // Reuse the last rendered instant. Advancing storm time would also schedule lightning.
      game.weatherFX(game.time, game.settings.reduce, () => {}, view.rain, inside)
      game.world.update(game.time, camera.position, s.flags, s.blackout > 0)
      e.render(game.time)
    },
    restore() {
      lines?.dispose()
      hud.inert = false
      u.haze.value = original.haze
      u.shelter.value = original.shelter
      game.keys.clear()
      game.held = game.dragging = false
      if (game.s !== s || game.state === 'menu') return
      view.jump(-1)
      camera.updateMatrixWorld()
      game.weatherFX(game.time, game.settings.reduce, () => {}, original.rain, indoors(camera.position))
      game.world.update(game.time, camera.position, s.flags, s.blackout > 0)
      if (game.state === 'running') hud.hidden = original.hidden
    },
  }
  return view
}
export type View = ReturnType<typeof observe>
