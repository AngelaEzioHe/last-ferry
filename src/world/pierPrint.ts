import * as T from 'three'
import { PrintBatch } from '../graphics/printBatch'
import { canvasTexture, rng } from '../graphics/render'

const navy = '#112631',
  chalk = '#f1e5c8',
  orange = '#e59937',
  mint = '#88eccd'
const tiles = {
  offLens: [1664, 992, 128, 32],
  liveLens: [1792, 992, 128, 32],
  tripLens: [1920, 992, 128, 32],
  pier: [0, 768, 512, 256],
  order: [512, 768, 512, 256],
  off: [1024, 0, 640, 160],
  live: [1024, 160, 640, 160],
  trip: [1024, 320, 640, 160],
  wait: [1024, 480, 640, 160],
  backup: [1024, 640, 640, 160],
  keys: [1664, 0, 384, 480],
  sheet: [1664, 480, 384, 512],
  stripe: [1024, 800, 640, 80],
  yard: [1024, 880, 640, 144],
}

export function pierPrint() {
  const cells: Record<string, number[]> = { ...tiles }
  const r = rng(410)
  const map = canvasTexture(2048, 1024, (c) => {
    function fill(x: number, y: number, w: number, h: number, color: string) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    function text(value: string, x: number, y: number, h: number, w: number, color = chalk) {
      c.font = '900 ' + h + 'px Arial, "PingFang SC", sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = color
      c.fillText(value, x, y, w)
    }
    function tile(name: string, color: string, draw: () => void) {
      const [x, y, w, h] = cells[name]
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      fill(0, 0, w, h, color)
      draw()
      for (let i = 0; i < (w * h) / 37; i++)
        fill(r() * w, r() * h, r() * 5 + 1, r() * 2 + 1, i % 2 ? '#0c172844' : '#ffffff20')
      c.restore()
    }
    for (let i = 0; i < 12; i++) {
      const key = 'box' + i
      const west = i < 6
      cells[key] = [(i % 2) * 512, Math.floor(i / 2) * 128, 512, 128]
      tile(key, navy, () => {
        fill(0, 0, 130, 128, west ? orange : mint)
        text((west ? 'W' : 'E') + (1 + Math.floor((i % 6) / 2)), 65, 68, 62, 107, navy)
        text('PM  ' + (40718 + i * 13), 322, 48, 60, 340)
        text('港务货运   /   PORT CARGO', 322, 100, 23, 330, west ? orange : mint)
      })
    }
    tile('pier', navy, () => {
      text('04', 250, 138, 254, 461, orange)
      for (const x of [14, 482]) fill(x, 24, 14, 208, orange)
    })
    tile('order', '#873822', () => {
      text('04    封 港 令', 256, 89, 92, 453)
      text('HARBOR ORDER', 256, 195, 51, 455)
    })
    for (const [key, label, color] of [
      ['off', '未送电    /    OFFLINE', '#963019'],
      ['live', '已送电    /    ONLINE', '#086652'],
      ['trip', '临时停电    /    OUTAGE', '#9d510f'],
      ['wait', '等待许可    /    AWAIT RADIO', '#8c4318'],
      ['backup', '停电 · 可登船    /    BOARD NOW', '#14614e'],
    ])
      tile(key, color, () => {
        fill(13, 13, 614, 134, navy)
        fill(23, 23, 594, 114, color)
        text(label, 320, 84, 69, 552)
      })
    fill(1664, 992, 128, 32, '#ef4930')
    fill(1792, 992, 128, 32, mint)
    fill(1920, 992, 128, 32, orange)
    tile('keys', navy, () => {
      text('输入序列    /    CODE', 192, 47, 38, 338, orange)
      for (let i = 0; i < 12; i++) {
        const x = 35 + (i % 3) * 110,
          y = 88 + Math.floor(i / 3) * 94
        fill(x, y, 92, 76, i === 11 ? mint : '#abb9b5')
        text('123456789×0✓'[i], x + 46, y + 42, 54, 70, navy)
      }
    })
    tile('sheet', chalk, () => {
      fill(14, 15, 356, 86, navy)
      text('港务处    /    PORT', 192, 60, 41, 324)
      text('封港令   04', 192, 150, 56, 332, navy)
      for (let j = 0; j < 8; j++) fill(30, 201 + 20 * j, 185 + r() * 145, 6, '#696963')
      c.translate(201, 419)
      c.rotate(-0.14)
      fill(-156, -44, 312, 88, '#a53c27')
      text('静默撤离  SILENT EVAC', 0, 2, 34, 286)
    })
    tile('stripe', orange, () => {
      c.transform(1, 0, -0.51, 1, 0, 0)
      for (let j = 0; j < 10; j++) fill(j * 80, 0, 40, 80, navy)
    })
    tile('yard', navy, () => text('04    泊位   /   PIER    ↑', 320, 77, 70, 584, orange))
  })
  map.anisotropy = 4
  return new PrintBatch(cells, new T.MeshBasicMaterial({ map }))
}
