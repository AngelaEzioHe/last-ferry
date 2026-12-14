import type { Game } from '../gameplay/game'
import { area, elevation, indoors } from '../world/layout'
import type { View } from './observe'

export function pose(game: Game) {
  const { position: p, rotation: r } = game.e.camera
  return [p.x, p.y, p.z, r.y, r.x, r.z].map((n) => n.toFixed(4)).join(', ')
}

export class Metrics {
  private frames: { at: number; ms: number }[] = []
  private last = 0
  private next = 0
  private passes = 0
  private calls = 0
  private triangles = 0

  constructor(private game: Game) {}

  measure(now: number, dt: number, view?: View) {
    const info = this.game.e.renderer.info
    const { autoReset, render } = info
    const start = render.frame
    // Reset once for the full frame, including only passes actually submitted by Engine.render.
    info.autoReset = false
    info.reset()
    try {
      if (view) view.render(dt)
      else this.game.frame(dt)
      this.passes = render.frame - start
      this.calls = render.calls
      this.triangles = render.triangles
    } finally {
      info.autoReset = autoReset
    }
    if (this.last && now > this.last) this.frames.push({ at: now, ms: now - this.last })
    this.last = now
    while (this.frames.length && this.frames[0].at <= now - 5000) this.frames.shift()
    if (now < this.next) return false
    this.next = now + 250
    return true
  }

  read(view?: View) {
    const {
      s,
      e,
      settings,
      ui: { tr },
      workers,
    } = this.game
    const p = e.camera.position
    const { width, height } = e.renderer.domElement
    const preset = tr(['低|Low', '中|Medium', '高|High', '极高|Ultra'][e.preset])
    const auto = settings.adaptive ? Math.round(e.adaptive * 100) + '%' : tr('关|Off')
    const times = this.frames.map((f) => f.ms)
    const fps = times.length ? ((times.length * 1000) / times.reduce((a, b) => a + b)).toFixed(1) : '–'
    const p95 = times.length
      ? times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1].toFixed(1)
      : '–'
    const coords = (...v: number[]) => v.map((n) => n.toFixed(2)).join('  ')
    const shelter = indoors(p) ? tr('室内 · 遮雨|Indoors · sheltered') : tr('室外|Outdoors')
    const rows = [
      [tr('分辨率|Buffer'), width + ' × ' + height],
      [tr('画质 / 自适应|Preset / Adaptive'), preset + ' / ' + auto],
      [tr('区域 / 种子|Area / Seed'), tr(area(s.pos)) + ' / ' + s.seed],
      [
        tr('活动感染者|Active infected'),
        workers.filter((w) => w.body.visible).length + ' / ' + workers.length,
      ],
      [tr('绘制调用 / 遍数|Draw calls / Passes'), this.calls + ' / ' + this.passes],
      [tr('三角形|Triangles'), this.triangles.toLocaleString('en-US')],
      [tr('玩家|Player') + ' XYZ', coords(s.pos.x, elevation(s.pos.x, s.pos.z), s.pos.z)],
      [tr('相机|Camera') + ' XYZ', coords(p.x, p.y, p.z)],
    ]
    const summary = [
      'Last Ferry · ' + (view ? tr('冻结观察|Frozen') : tr('实时监测|Live')),
      'FPS ' + fps + ' · p95 ' + p95 + ' ms / 5 s',
      ...rows.map((row) => row.join('  ')),
      'XYZ, yaw, pitch, roll (YXZ, rad)  ' + pose(this.game),
      tr('相机区域|Camera area') + '  ' + tr(area(p)) + ' · ' + shelter,
      (view ? tr('预览|Preview') : tr('动态|Dynamic')) +
        '  ' +
        tr('雨量|Rain') +
        ' ' +
        (view?.rain ?? this.game.rainfall).toFixed(2) +
        ' · ' +
        tr('雾气|Haze') +
        ' ' +
        (view?.haze ?? e.uniforms.haze.value).toFixed(2),
    ].join('\n')
    return { fps, p95, rows, summary, shelter }
  }

  graph() {
    // A five-second strip. The centre line is 16.7 ms; clip only the graph at 33.3 ms.
    return this.frames
      .map(
        ({ at, ms }) =>
          (100 - (this.last - at) / 50).toFixed(1) + ',' + Math.max(0, 32 - ms * 0.96).toFixed(1),
      )
      .join(' ')
  }
}
