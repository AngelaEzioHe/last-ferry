import { districts, obstacles, sites, zone, bounds, type Pos } from '../world/layout'
import { objectives, optional, type Run } from '../gameplay/quest'
export function chart(
  canvas: HTMLCanvasElement,
  s: Run,
  tr: (v: string) => string,
  select: (id: string, p: Pos) => void,
) {
  const ctx = canvas.getContext('2d')!
  const layer = zone(s.pos)
  const [x0, x1, z0, z1] = bounds[layer]
  const k = Math.min(844 / (x1 - x0), 740 / (z1 - z0))
  const X = (x: number) => 480 + (x - (x0 + x1) / 2) * k,
    Z = (z: number) => 440 + (z - (z0 + z1) / 2) * k
  ctx.fillStyle = '#081820'
  ctx.fillRect(0, 0, 960, 880)
  ctx.fillStyle = '#1d3139'
  ctx.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k)
  for (const b of obstacles) {
    if (zone(b) !== layer || !b.active) continue
    ctx.save()
    ctx.translate(X(b.x), Z(b.z))
    ctx.rotate(-b.angle)
    ctx.fillStyle = '#678088'
    ctx.fillRect((-b.w * k) / 2, (-b.h * k) / 2, Math.max(2, b.w * k), Math.max(2, b.h * k))
    ctx.restore()
  }
  ctx.strokeStyle = '#9ec7ca20'
  for (let i = 0; i < 960; i += 64) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, 880)
    ctx.moveTo(0, i)
    ctx.lineTo(960, i)
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  ctx.font = 'bold 22px Arial'
  ctx.fillStyle = '#a6c1ca'
  ctx.shadowBlur = 6
  ctx.shadowColor = 'black'
  if (!layer) for (const [name, x, z] of districts) ctx.fillText(tr(name), X(x), Z(z) - 19)
  ctx.fillText('↑ N', 898, 46)
  const ids = [
    ...objectives(s),
    ...optional(s),
    ...Object.keys(sites).filter((k) => sites[k].kind === 'passage' && !['climb', 'board'].includes(k)),
  ]
  const pins = [...new Set(ids)].filter((k) => zone(sites[k]) === layer)
  pins.forEach((id) => {
    const p = sites[id],
      i = ids.indexOf(id)
    ctx.beginPath()
    ctx.arc(X(p.x), Z(p.z), 16, 0, Math.PI * 2)
    ctx.fillStyle = s.track === id ? '#fff' : objectives(s).includes(id) ? '#ffbc41' : '#7cbdba'
    ctx.fill()
    ctx.fillStyle = '#081820'
    ctx.fillText(i < objectives(s).length + optional(s).length ? String(i + 1) : '⇅', X(p.x), Z(p.z) + 8)
  })
  if (s.pin && zone(s.pin) === layer) {
    ctx.fillStyle = '#fcb179'
    ctx.font = '42px Arial'
    ctx.fillText('×', X(s.pin.x), Z(s.pin.z) + 12)
  }
  ctx.translate(X(s.pos.x), Z(s.pos.z))
  ctx.rotate(-s.yaw)
  ctx.beginPath()
  ctx.moveTo(0, -19)
  ctx.lineTo(13, 13)
  ctx.lineTo(0, 7)
  ctx.lineTo(-13, 13)
  ctx.closePath()
  ctx.fillStyle = '#fff'
  ctx.fill()
  canvas.onclick = (e) => {
    const box = canvas.getBoundingClientRect(),
      x = ((e.clientX - box.left) / box.width) * 960,
      z = ((e.clientY - box.top) / box.height) * 880
    const id = pins.find((i) => Math.hypot(X(sites[i].x) - x, Z(sites[i].z) - z) < 22)
    const point = { x: (x - 480) / k + (x0 + x1) / 2, z: (z - 440) / k + (z0 + z1) / 2 }
    if (id || (point.x > x0 && point.x < x1 && point.z > z0 && point.z < z1)) select(id ?? '', point)
  }
}
