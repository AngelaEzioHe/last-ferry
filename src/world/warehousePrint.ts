import * as T from 'three'
import { PrintBatch } from '../graphics/printBatch'
import { canvasTexture, rng } from '../graphics/render'

const tiles = {
  desk: [0, 0, 768, 192],
  fault: [0, 192, 768, 192],
  log: [0, 384, 448, 320],
  tools: [448, 384, 576, 320],
  west: [768, 0, 256, 192],
  east: [768, 192, 256, 192],
  label: [0, 704, 512, 128],
  danger: [512, 704, 256, 320],
  stripes: [0, 832, 512, 64],
  truck: [768, 704, 256, 128],
  tag: [768, 832, 256, 192],
}
const navy = '#142933',
  cream = '#ebdfb7',
  ochre = '#edac39',
  red = '#ae341d'

export function warehousePrint() {
  const r = rng(907)
  const map = canvasTexture(1024, 1024, (c) => {
    function fill(x: number, y: number, w: number, h: number, color: string) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    function text(value: string, x: number, y: number, size: number, width: number, color = cream) {
      c.font = '900 ' + size + 'px Arial, "PingFang SC", sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.fillText(value, x, y, width)
    }
    function tile(key: keyof typeof tiles, color: string, draw: () => void) {
      const [x, y, w, h] = tiles[key]
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      fill(0, 0, w, h, color)
      draw()
      for (let i = 0; i < (w * h) / 39; i++)
        fill(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2, i % 2 ? '#ffffff23' : '#0d171e43')
      c.restore()
    }
    tile('desk', navy, () => {
      fill(0, 0, 185, 192, ochre)
      text('09', 92, 102, 131, 154, navy)
      text('夜 班 交 接', 471, 68, 83, 490)
      text('SHIFT  LOG', 471, 148, 45, 440, ochre)
    })
    tile('fault', red, () => {
      text('西 泵   /   熔 断 器', 384, 63, 76, 694)
      text('WEST PUMP    •    FUSE', 384, 148, 48, 690)
    })
    tile('log', cream, () => {
      fill(15, 16, 418, 65, navy)
      text('09   夜班交接    SHIFT LOG', 224, 50, 33, 394)
      text('01:15     西泵   WEST PUMP', 224, 113, 30, 388, navy)
      for (let i = 0; i < 6; i++) fill(26, 145 + i * 25, 396, 2, '#857864')
      text('故障  /  FAULT', 127, 166, 25, 190, red)
      text('熔断器   FUSE', 127, 214, 26, 190, navy)
      c.translate(330, 216)
      c.rotate(-0.24)
      c.strokeStyle = red
      c.lineWidth = 7
      c.strokeRect(-72, -36, 144, 72)
      text('待修', 0, -10, 31, 110, red)
      text('OPEN', 0, 17, 19, 110, red)
    })
    tile('tools', '#344447', () => {
      for (let i = 0; i < 29; i++) for (let j = 0; j < 16; j++) fill(8 + i * 20, 8 + j * 20, 6, 6, navy)
      for (let i = 0; i < 5; i++) {
        const x = 88 + i * 100
        const shade = i === 2 ? '#ed7238' : '#101920'
        fill(x - 14, 95, 28, 171, shade)
        fill(x - 34, 58, 68, 55, shade)
        fill(x - 16, 57, 32, 30, navy)
        fill(x - 21, 239, 42, 34, shade)
      }
    })
    tile('west', ochre, () => text('A', 128, 102, 171, 179, navy))
    tile('east', '#267379', () => text('B', 128, 102, 171, 179))
    tile('label', navy, () => text('备用   /   SPARE', 256, 67, 64, 470))
    tile('truck', navy, () => text('PM 09', 128, 69, 73, 220))
    tile('danger', ochre, () => {
      text('ϟ', 128, 111, 188, 168, navy)
      text('危险', 128, 227, 55, 200, navy)
      text('DANGER', 128, 284, 36, 210, navy)
    })
    tile('stripes', ochre, () => {
      c.transform(1, 0, -0.6, 1, 0, 0)
      for (let i = 0; i < 10; i++) fill(i * 64, 0, 32, 64, navy)
    })
    tile('tag', red, () => {
      text('故 障', 128, 62, 65, 211)
      text('FAULT', 128, 142, 57, 211)
    })
  })
  map.anisotropy = 4
  return new PrintBatch(tiles, new T.MeshBasicMaterial({ map }))
}
