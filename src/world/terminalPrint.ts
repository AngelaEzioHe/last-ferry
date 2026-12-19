import * as T from 'three'
import { PrintBatch } from '../graphics/printBatch'
import { canvasTexture, rng } from '../graphics/render'

// Static port stationery and signs. The lock combination belongs to the
// translated document and keypad only, never the physical docket.
const tiles = {
  board: [0, 0, 1280, 384],
  clock: [1280, 0, 384, 384],
  slip: [1664, 0, 384, 512],
  dispatch: [0, 384, 832, 208],
  office: [832, 384, 832, 208],
  arrow: [0, 592, 832, 208],
  pass: [832, 592, 384, 240],
  ticket: [1216, 592, 448, 192],
  bag: [1664, 512, 384, 192],
  machine: [1664, 704, 384, 320],
  chart: [0, 800, 512, 224],
  sheet: [512, 800, 160, 224],
  stub: [672, 800, 160, 224],
  north: [832, 832, 832, 192],
}
const ink = '#10212b',
  cream = '#fff0c8',
  amber = '#ffc058',
  blue = '#155687',
  coral = '#ed643e'

export function terminalPrint() {
  const r = rng(614)
  const map = canvasTexture(2048, 1024, (c) => {
    function fill(x: number, y: number, w: number, h: number, color: string) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    function label(str: string, x: number, y: number, w: number, h: number, color = cream) {
      c.font = 'bold ' + h + 'px Arial, "PingFang SC", sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = color
      c.fillText(str, x, y, w)
    }
    function tile(key: keyof typeof tiles, bg: string, draw: () => void) {
      const [x, y, w, h] = tiles[key]
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      fill(0, 0, w, h, bg)
      draw()
      for (let i = 0; i < (w * h) / 46; i++)
        fill(r() * w, r() * h, r() * 3 + 1, r() * 3 + 1, i % 2 ? '#ffffff26' : '#04132635')
      c.restore()
    }
    tile('board', ink, () => {
      fill(0, 0, 1280, 84, amber)
      label('航 班 动 态     DEPARTURES', 392, 43, 708, 54, ink)
      label('子午港    PORT MERIDIAN', 1030, 43, 433, 33, ink)
      for (const [y, time, route, status, color] of [
        [155, '01:45', '东湾   EAST BAY', '取消  CANCELLED', coral],
        [295, '02:15', '子午线号   MERIDIAN', '末班  LAST FERRY', amber],
      ] as const) {
        for (let i = 0; i < 22; i++) fill(21 + i * 56, y - 52, 54, 109, '#1d3039')
        label(time, 168, y, 284, 100, color)
        label(route, 577, y, 488, 69, cream)
        label(status, 1040, y, 409, 60, color)
        fill(20, y - 2, 1230, 4, '#0007')
      }
      fill(0, 376, 1280, 6, amber)
    })
    tile('clock', ink, () => {
      function disc(radius: number, col: string) {
        c.beginPath()
        c.arc(192, 192, radius, 0, Math.PI * 2)
        c.fillStyle = col
        c.fill()
      }
      disc(188, '#8a9287')
      disc(178, '#eee3c1')
      for (let i = 0; i < 60; i++) {
        c.save()
        c.translate(192, 192)
        c.rotate((i * Math.PI) / 30)
        fill(-2, -169, i % 5 ? 3 : 8, i % 5 ? 10 : 22, ink)
        c.restore()
      }
      for (let i = 1; i <= 12; i++)
        label(
          String(i),
          192 + 119 * Math.sin((i * Math.PI) / 6),
          194 - 119 * Math.cos((i * Math.PI) / 6),
          64,
          38,
          ink,
        )
      for (const [time, length, width, col] of [
        [1 + 54 / 60, 88, 14, ink],
        [10.8, 139, 9, ink],
        [6.35, 153, 4, '#bf412e'],
      ] as const) {
        c.save()
        c.translate(192, 192)
        c.rotate((time * Math.PI) / 6)
        fill(-width / 2, -length, width, length + 24, col)
        c.restore()
      }
      disc(12, coral)
    })
    for (const [id, cn, en, bg, arrow] of [
      ['dispatch', '末班调度单', 'LAST DISPATCH', '#693619', ''],
      ['arrow', '调度单', 'DISPATCH', '#693619', '↖'],
      ['office', '值班室', 'STAFF OFFICE', blue, '→'],
      ['north', '北门出站', 'NORTH EXIT', '#16544e', '→'],
    ] as const) {
      tile(id, bg, () => {
        const x = arrow === '↖' ? 574 : arrow ? 333 : 416
        const color = bg === blue ? '#b3edff' : amber
        fill(10, 10, 812, 6, color)
        label(cn, x, 73, 566, 88)
        label(en, x, 153, 596, 54, color)
        if (arrow) label(arrow, x > 416 ? 112 : 720, 97, 164, 148)
      })
    }
    tile('slip', '#e5dbbb', () => {
      fill(14, 18, 356, 94, ink)
      label('末 班 调 度 单', 192, 49, 314, 38)
      label('LAST DISPATCH', 192, 89, 268, 22, amber)
      label('01:48     子午港   MERIDIAN', 192, 144, 318, 23, ink)
      for (let i = 0; i < 8; i++) fill(32, 180 + 16 * i, 160 + 150 * r(), 6, '#60594f')
      fill(26, 327, 332, 4, ink)
      label('东侧值班室   →', 192, 379, 313, 42, '#a03821')
      label('EAST OFFICE', 192, 432, 292, 31, '#a03821')
      fill(26, 475, 332, 4, ink)
    })
    tile('ticket', '#e8d9b3', () => {
      fill(0, 0, 448, 55, coral)
      label('子午线号   MERIDIAN', 165, 30, 310, 30, ink)
      label('02:15', 102, 122, 173, 57, ink)
      label('04', 262, 122, 106, 73, ink)
      for (let x = 347; x < 432; x += 6) fill(x, 72, 1 + 4 * r(), 102, ink)
      for (let y = 0; y < 192; y += 14) fill(321, y, 3, 7, ink)
    })
    tile('pass', '#efe8cf', () => {
      fill(0, 0, 384, 75, amber)
      label('疏散通行证', 192, 42, 330, 45, ink)
      label('EVACUATION PASS', 192, 110, 355, 31, ink)
      for (let x = 22; x < 222; x += 6) fill(x, 150, 2 + 3 * r(), 65, ink)
      label('04', 302, 190, 121, 74, blue)
    })
    tile('bag', amber, () => {
      label('搜寻行李', 192, 65, 331, 64, ink)
      label('SEARCH', 192, 144, 291, 45, ink)
    })
    tile('machine', '#12313b', () => {
      label('自助售票', 192, 58, 330, 58)
      label('TICKETS', 192, 124, 280, 46, amber)
      fill(26, 170, 332, 2, amber)
      label('请取票   /   TAKE TICKET', 192, 211, 340, 28)
      label('↓', 192, 271, 96, 67, amber)
    })
    tile('chart', '#234953', () => {
      label('子午港   /   PORT MERIDIAN', 236, 41, 460, 31)
      for (let i = 0; i < 7; i++) {
        const x = 38 + i * 67,
          y = 111 + Math.sin(i) * 29
        if (i < 6) fill(x, y, 68, 6, cream)
        fill(x, y, 6, 45, cream)
        fill(x - 7, y - 8, 21, 21, i === 4 ? coral : amber)
      }
    })
    for (const key of ['sheet', 'stub'] as const)
      tile(key, '#c9c2a7', () => {
        fill(13, 14, 134, 28, key === 'sheet' ? blue : '#963c27')
        for (let i = 0; i < 12; i++) fill(14, 55 + i * 13, 64 + 66 * r(), 4, '#535456')
      })
  })
  map.anisotropy = 4
  return new PrintBatch(tiles, new T.MeshBasicMaterial({ map }))
}
