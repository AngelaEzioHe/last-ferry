import { Batch } from '../graphics/models'
import { ceramicFloor, decals, environment, type Fitting } from '../graphics/environment'
import { rng } from '../graphics/render'
import { rooms, solid, zone } from './layout'
import { tidePrint } from './tidePrint'
import type { World } from './world'

function spills() {
  const r = rng(98)
  return decals(38, 41, 16, 14, (c) => {
    function mark(x: number, z: number, a: number, b: number, colour: string) {
      c.fillStyle = colour
      c.beginPath()
      c.ellipse(x, z, a, b, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.globalCompositeOperation = 'multiply'
    // Red controls albedo, green the liquid film, blue contact occlusion.
    for (const [x, z, a, b] of [
      [46, 54.81, 2.45, 1.97],
      [42.33, 43, 0.99, 1.77],
      [49.1, 48.1, 0.83, 0.53],
      [40, 45, 1.31, 1.1],
    ]) {
      for (let i = 0; i < 90; i++) {
        const t = r() * 6.283,
          rad = r()
        mark(
          x + Math.cos(t) * a * rad,
          z + Math.sin(t) * b * rad,
          0.04 + r() * 0.45,
          0.05 + r() * 0.187,
          '#d860ff6b',
        )
      }
    }
    for (let i = 0; i < 3600; i++) {
      const x = 38 + 16 * r(),
        z = 41 + 14 * r()
      mark(x, z, 0.004 + r() ** 4 * 0.073, 0.003 + r() * 0.018, '#635d5066')
    }
    for (const [x, z, w, h] of [
      [42.46, 48, 0.86, 2.45],
      [49.54, 48, 0.86, 2.45],
      [49.2, 52, 3.96, 0.98],
      [39.04, 45.66, 0.94, 1.33],
      [52.96, 45.66, 0.94, 1.33],
      [42.2, 43, 1.33, 0.94],
      [49, 43, 1.38, 0.72],
      [52.03, 51, 1.38, 0.72],
    ]) {
      for (let j = 1; j < 11; j++) {
        c.fillStyle = '#70601835'
        c.fillRect(x - w / 2 - 0.023 * j, z - h / 2 - 0.023 * j, w + 0.046 * j, h + 0.046 * j)
      }
    }
    for (let i = 0; i < 18; i++) {
      c.save()
      const s = i % 2 ? -1 : 1
      c.translate(45.72 + 2.28 * (1 - i / 17) ** 2 + s * 0.126 + r() * 0.052, 44.15 + i * 0.628)
      c.rotate(0.51 * (1 - i / 17) - s * 0.15 + r() * 0.11)
      c.scale(1.13 * s, 1.12)
      c.globalAlpha = 0.63 + r() * 0.35
      mark(0, -0.104, 0.056, 0.052, '#352764')
      mark(-0.009, 0.057, 0.062, 0.104, '#402e75')
      for (let j = 0; j < 8; j++) mark(r() * 0.154 - 0.081, r() * 0.29 - 0.132, 0.008, 0.012, '#190fab87')
      c.globalCompositeOperation = 'source-over'
      c.strokeStyle = '#998d7aae'
      c.lineWidth = 0.013
      for (let j = 0; j < 7; j++) {
        const y = j * 0.039 - 0.122
        c.beginPath()
        c.moveTo(-0.051, y)
        c.lineTo(0, y + 0.024)
        c.lineTo(0.043, y)
        c.stroke()
      }
      c.restore()
    }
    for (const [x, z] of [
      [48.77, 48.38],
      [48.69, 48.95],
      [43.18, 49.19],
      [43.4, 49.61],
      [43.8, 50.12],
      [43.89, 49.78],
    ])
      mark(x, z, 0.142, 0.089, '#71692e96')
  })
}

export function tideMart(w: World) {
  const e = w.e
  rooms.push({ x: 46, z: 48, w: 16, h: 14 })
  w.box(46, 4.64, 48, 16, 0.22, 14, '283841')
  for (const s of [-1, 1]) {
    w.wall(46 + s * 8, 48, 0.32, 14, 4.64, '215465')
    // Glass replaces the old opaque front. Both sliding doors are parked open.
    solid(46 + s * 4.99, 55, 6.02, 0.32)
  }
  w.wall(46, 41, 16, 0.32, 4.64, '215465')
  const lights: Fitting[] = [
    [48.93, 2.27, 52.116, 3.74, 0xffad5d, 1.94],
    [39.83, 1.46, 45.7, 3.53, 0x8bdcff, 2.16],
    [52.19, 1.46, 45.7, 3.27, 0x80deff, 1.89],
    [42.2, 1.46, 43.1, 2.51, 0x8addff, 1.82],
    [48.25, 2.21, 48.6, 3.24, 0xdaf7fd, 1.12],
    [43.93, 2.07, 47.65, 3.28, 0x87d7ff, 1.07],
    [45, 1.97, 56.13, 3.44, 0xff4222, 1.47],
  ]
  const shop = environment(e, 'TideMart', tidePrint(w.random), lights)
  shop.name = 'TideMart'
  const ranges = shop.children.map((mesh) => ({ mesh, layer: mesh.name.split('_')[0] }))
  shop.position.set(46, 0, 48)
  w.group.add(shop, ceramicFloor(e, 46, 48, 16, 14, spills(), lights))
  w.lamp(42.096, 4.05, 48, 0xa7dded, 9, '', 1.44).scale.setScalar(3.2)
  w.lamp(49.904, 4.05, 48, 0xb2dfdf, 8, '', 1.31).scale.setScalar(3.1)
  w.lamp(46, 3.25, 56.3, 0xff4017, 10, '', 3.16)
  w.lamp(49, 2.48, 42.51, 0xffb15a, 4.8, '', 1.81, 16).scale.setScalar(1.26)
  for (const s of [-1, 1]) {
    w.footprint('Gondola', 46 + 3.54 * s, 48, Math.PI / 2)
    w.footprint('Cooler', 46 + s * 6.96, 45.66, (-s * Math.PI) / 2)
    w.prop('Vent', 46 + s * 4.06, 47, 0, '', 4.78, false)
  }
  w.footprint('Cooler', 42.2, 43, 0, 1, 'ice46')
  w.site('ice46', 'cache', '冷柜|Cooler', 42.2, 43, 1.17, 2.51)
  w.cache('drugs46', 52.03, 51)
  w.footprint('Counter', 49.2, 52, 0)
  // Keep the existing cabinet and interaction. Its actual inventory mesh
  // sits on the lid until collected, including after loading a save.
  const batch = new Batch()
  batch.model('FanBelt', [0, 0, 0], 0, undefined, 1.22)
  const belt = batch.build(e.metal)
  belt.layers.enable(2)
  shop.add(belt)
  belt.name = 'FanBelt'
  belt.position.set(3, 1.299, -4.971)
  belt.rotation.x = -0.043
  w.effects.push((_, flags) => {
    const p = e.camera.position
    const distance = Math.hypot(p.x - 46, p.z - 48)
    shop.visible = zone(p) === 0 && distance < 178
    if (!shop.visible) return
    for (const { mesh, layer } of ranges) {
      mesh.visible =
        layer === 'Shell' || distance < (layer === 'Stock' || layer === 'Detail' ? (e.low ? 16 : 23) : 40)
    }
    belt.visible = distance < 22 && !flags.includes('belt')
  })
}
