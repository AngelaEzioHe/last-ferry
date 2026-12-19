import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { canvasTexture, rng } from '../graphics/render'

// A single sheet for the street. The canopy and guide signs stay readable in
// the rain, while the paper and carton faces drop out with their parent props.
const tiles = {
  exit: [0, 0, 768, 256],
  turn: [768, 0, 768, 256],
  cross: [1536, 0, 256, 256],
  slip: [1792, 0, 256, 512],
  desk: [0, 256, 640, 160],
  cold: [640, 256, 704, 160],
  till: [1344, 256, 448, 160],
  wall: [0, 416, 768, 320],
  arrow: [768, 416, 448, 144],
  pickup: [1216, 416, 544, 144],
  gauze: [768, 560, 256, 176],
  drops: [1024, 560, 256, 176],
  salt: [1280, 560, 256, 176],
  radio: [1536, 560, 512, 176],
  poster: [0, 736, 208, 288],
  schedule: [208, 736, 208, 288],
  meds: [416, 736, 768, 144],
  care: [416, 880, 768, 144],
  blind: [1184, 736, 432, 288],
  curtain: [1616, 736, 432, 288],
}
type Tile = keyof typeof tiles
const white = '#f1f2d9',
  green = '#076052',
  mint = '#77ffd1',
  navy = '#0e303b',
  amber = '#ffc468'

function printSheet() {
  const r = rng(4702)
  const tex = canvasTexture(2048, 1024, (c) => {
    function fill(col: string, x: number, y: number, w: number, h: number) {
      c.fillStyle = col
      c.fillRect(x, y, w, h)
    }
    function text(str: string, x: number, y: number, w: number, h: number, col = white) {
      c.save()
      c.translate(x, y)
      c.font = '900 ' + h + 'px Arial, "PingFang SC", sans-serif'
      c.scale(w / c.measureText(str).width, 1)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = col
      c.fillText(str, 0, 0)
      c.restore()
    }
    function tile(id: Tile, color: string, draw: (w: number, h: number) => void) {
      const [x, y, w, h] = tiles[id]
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      fill(color, 0, 0, w, h)
      draw(w, h)
      for (let i = 0; i < (w * h) / 94; i++)
        fill(i % 2 ? '#171a192f' : '#fffce51b', r() * w, r() * h, r() * 4 + 1, r() * 3)
      c.restore()
    }
    function cross(x: number, y: number, s: number, col: string) {
      fill(col, x - s * 0.5, y - s * 0.17, s, s * 0.34)
      fill(col, x - s * 0.17, y - s * 0.5, s * 0.34, s)
    }
    for (const id of ['exit', 'turn'] as const)
      tile(id, navy, (w) => {
        for (const y of [7, 248]) fill('#97b5ad', 8, y, w - 16, 3)
        fill('#a33529', 18, 23, 12, 96)
        fill(green, 18, 137, 12, 96)
        text('潮汐便利店', 174, 72, 247, 46)
        text('TIDE MART', 470, 72, 260, 47)
        text('海 岸 药 房', 174, 184, 247, 46, mint)
        text('PHARMACY', 470, 184, 260, 47, mint)
        text(id === 'exit' ? '↗' : '→', 690, 72, 92, 105)
        text(id === 'exit' ? '↗' : '→', 690, 184, 92, 105, mint)
        fill('#789090', 43, 126, 680, 2)
      })
    tile('cross', '#083934', () => {
      for (const s of [240, 219]) {
        c.strokeStyle = mint
        c.lineWidth = s === 240 ? 6 : 2
        c.strokeRect(128 - s / 2, 128 - s / 2, s, s)
      }
      cross(128, 128, 164, mint)
    })
    for (const [id, num, cn, en] of [
      ['desk', '01', '收 据', 'RECEIPTS'],
      ['cold', '02', '冷 藏 取 药', 'COLD PICKUP'],
      ['till', '+', '配 药', 'DISPENSARY'],
    ] as const) {
      const col = id === 'desk' ? amber : mint
      tile(id, navy, (w) => {
        fill(col, 0, 0, 148, 160)
        text(num, 74, 83, 100, 89, navy)
        text(cn, (w + 148) / 2, 58, (w - 148) * 0.74, 66)
        text(en, (w + 148) / 2, 123, (w - 148) * 0.72, 32, col)
      })
    }
    tile('wall', '#164448', () => {
      fill('#e6aa59', 0, 0, 768, 14)
      text('滨 海 街', 228, 115, 372, 105)
      text('WATERFRONT', 228, 211, 368, 49, '#91cdc4')
      c.fillStyle = '#eb7545'
      c.beginPath()
      c.arc(610, 150, 104, 0, Math.PI * 2)
      c.fill()
      for (let i = 0; i < 4; i++)
        for (let x = 0; x < 768; x++)
          fill(
            i % 2 ? '#52968c' : navy,
            x,
            242 + i * 22 + Math.sin(x * 0.016 + i) * 17 - (36 * x) / 768,
            1,
            62,
          )
      for (let i = 0; i < 3; i++) fill(white, 559, 99 + i * 26, 102, 9)
      fill(white, 601, 76, 18, 140)
    })
    for (const [id, str, col] of [
      ['arrow', '←  收据   RECEIPTS', amber],
      ['pickup', '↖    02   取药   PICKUP', mint],
      ['meds', 'A     绷带    /    BANDAGES', white],
      ['care', 'B     护理    /    CARE', white],
    ] as const)
      tile(id, navy, (w, h) => {
        fill(col, 0, 0, w, 9)
        text(str, w / 2, h * 0.54, w * 0.89, 59, col)
      })
    tile('slip', '#e4dacc', (w) => {
      text('海岸药房', 128, 42, 186, 39, navy)
      text('COAST   PHARMACY', 128, 84, 183, 17, navy)
      text('01   /   收据   RECEIPT', 128, 139, 204, 20, navy)
      for (const y of [109, 164, 264]) fill(navy, 20, y, w - 40, 2)
      text('牛奶   MILK      × 2', 128, 195, 192, 21, navy)
      text('绷带   BANDAGE   × 1', 128, 235, 192, 21, navy)
      c.save()
      c.translate(125, 333)
      c.rotate(-0.15)
      text('林  LIN    →    02', 0, 0, 201, 37, '#a63724')
      c.restore()
      for (let x = 27; x < 224; x += 6) fill(navy, x, 404, 1 + r() * 4, 56)
      text('0 2   0 7   1 8   0 4', 128, 478, 175, 14, navy)
    })
    for (const [id, cn, en, col] of [
      ['gauze', '纱布', 'GAUZE', '#b75739'],
      ['drops', '滴剂', 'DROPS', '#467496'],
      ['salt', '盐水', 'SALINE', green],
    ] as const)
      tile(id, '#cccfc3', (w) => {
        fill(col, 0, 112, w, 64)
        cross(47, 56, 60, col)
        text(cn, 162, 49, 118, 43, navy)
        text(en, 162, 90, 116, 19, col)
        for (let j = 0; j < 3; j++) fill(white, 21, 127 + 10 * j, 100 + r() * 92, 4)
      })
    tile('radio', '#192a30', () => {
      text('FM    88   92    96    100    104   108', 256, 40, 458, 31, amber)
      for (let j = 0; j < 60; j++) fill(amber, 20 + j * 8, 73, 2, j % 5 ? 22 : 38)
      fill('#ef5534', 254, 17, 6, 110)
      text('子 午   /   MERIDIAN', 256, 145, 230, 20)
    })
    tile('poster', '#e2e5cf', () => {
      cross(104, 83, 99, green)
      text('海岸药房', 104, 178, 169, 35, green)
      text('PHARMACY', 104, 217, 163, 25, green)
      fill(green, 0, 243, 208, 45)
      text('冷藏   /   COLD', 104, 265, 157, 21)
    })
    tile('schedule', '#cad7c7', () => {
      text('07    岬角线', 104, 36, 172, 34, navy)
      text('HEADLAND', 104, 76, 172, 23, navy)
      for (let i = 0; i < 9; i++) fill(i === 6 ? '#bb462d' : navy, 21, 107 + 18 * i, 100 + 63 * r(), 6)
    })
    for (const id of ['blind', 'curtain'] as const)
      tile(id, id === 'blind' ? '#966b45' : '#41636a', (w, h) => {
        for (let j = 0; j < 30; j++) fill('#111f2b65', j * 15, 0, 6 + r() * 7, h)
        fill('#13262fb3', 0, 0, w, 42)
        fill('#0b1720d9', 0, h - 45, w, 45)
        for (let j = 0; j < 15; j++) fill('#101f27c4', r() * w, 168 + r() * 52, 15 + r() * 90, 100)
        if (id === 'blind') for (let j = 0; j < 15; j++) fill('#28201996', 0, j * 19, w, 6)
      })
  })
  tex.anisotropy = 4
  return new T.MeshBasicMaterial({ map: tex })
}

export class StreetPrint {
  material = printSheet()
  pieces: T.BufferGeometry[] = []
  add(key: Tile, x: number, y: number, z: number, width: number, height: number, yaw = 0, pitch = 0) {
    const [u, v, w, h] = tiles[key]
    const g = new T.PlaneGeometry(width, height)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (u + 3 + (w - 6) * uv.getX(i)) / 2048, 1 - (v + 3 + (h - 6) * (1 - uv.getY(i))) / 1024)
    g.rotateX(pitch).rotateY(yaw).translate(x, y, z)
    this.pieces.push(g)
  }
  build() {
    const mesh = new T.Mesh(mergeGeometries(this.pieces)!, this.material)
    this.pieces = []
    return mesh
  }
}
