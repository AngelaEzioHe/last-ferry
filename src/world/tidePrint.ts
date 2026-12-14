import * as T from 'three'
import { canvasTexture, rng } from '../graphics/render'

// All lettering and illustration is generated locally. The UVs in the GLB
// span a single print. The batcher remaps each print into its padded cell.
export function tidePrint(signRandom: () => number) {
  const cells = new Map<string, T.Vector4>()
  const r = rng(1875)
  const white = '#ffefca',
    red = '#db3422',
    blue = '#113338',
    teal = '#16877d',
    orange = '#ffac34'
  const texture = canvasTexture(2048, 2048, (c) => {
    function fill(colour: string, x: number, y: number, w: number, h: number) {
      c.fillStyle = colour
      c.fillRect(x, y, w, h)
    }
    function disk(colour: string, x: number, y: number, r: number) {
      c.fillStyle = colour
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
    function type(t: string, x: number, y: number, w: number, h: number, colour = white, bold = '900') {
      c.save()
      c.fillStyle = colour
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = bold + ' ' + h + 'px "Arial Black", "PingFang SC", sans-serif'
      c.translate(x, y)
      c.scale(w / c.measureText(t).width, 1)
      c.fillText(t, 0, 0)
      c.restore()
    }
    function cell(key: string, x: number, y: number, w: number, h: number, col: string, draw: () => void) {
      cells.set(key, new T.Vector4((x + 3) / 2048, (y + 3) / 2048, (w - 6) / 2048, (h - 6) / 2048))
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      fill(col, 0, 0, w, h)
      draw()
      for (let j = 0; j < (w * h) / 117; j++)
        fill(j % 2 ? '#30140b35' : '#fffada17', r() * w, r() * h, 1 + r() * 3, r() * 2)
      c.restore()
    }
    function sea(x: number, y: number, width: number, h: number, col: string) {
      c.beginPath()
      c.moveTo(x, y)
      for (let i = 0; i <= width; i += 2)
        c.lineTo(x + i, y + h * (0.13 * Math.sin((i / width) * 15) + 0.05 * Math.sin((i / width) * 27)))
      c.lineTo(x + width, y + h)
      c.lineTo(x, y + h)
      c.fillStyle = col
      c.fill()
    }
    function beacon(x: number, y: number, s: number) {
      c.save()
      c.translate(x, y)
      c.scale(s, s)
      disk(white, 0, 0, 66)
      disk(red, 0, 0, 58)
      c.beginPath()
      c.arc(0, 0, 58, 0, 2 * Math.PI)
      c.clip()
      fill(white, -10, -32, 20, 47)
      fill(white, -15, -21, 30, 5)
      fill(white, -13, -38, 26, 5)
      fill(orange, -6, -31, 12, 9)
      for (const d of [-1, 1]) {
        c.beginPath()
        c.moveTo(d * 11, -26)
        c.lineTo(d * 53, -34)
        c.lineTo(d * 53, -20)
        c.fillStyle = white
        c.fill()
      }
      for (const [i, col] of [white, blue, white, teal].entries()) sea(-60, i * 8 + 5, 120, 56, col)
      c.restore()
    }
    cell('Hero', 0, 0, 2048, 168, '#c12419', () => {
      for (const x of [0, 1643]) {
        for (let i = 0; i < 4; i++) fill([orange, white, teal, blue][i], x, 46 + i * 21, 405, 17)
      }
      beacon(529, 83, 1.11)
      for (let i = 5; i >= 0; i--) {
        const col = i ? '#7b150f' : white
        type('潮汐便利店', 870 + i, 87 + i, 457, 99, col)
        type('TIDE MART', 1379 + i, 87 + i, 448, 103, col, 'italic 900')
      }
      fill(orange, 1133, 36, 4, 92)
      for (let i = 0; i < 9; i++) fill('#40060148', i * 256, 0, 2, 168)
      // Match the original sign's wear sequence so downstream street props never move.
      for (let i = 0; i < 2100; i++)
        fill('#36090757', signRandom() * 2048, signRandom() * 168, signRandom() * 6, signRandom() * 3)
    })
    cell('Mural', 0, 168, 1536, 256, '#b5cabb', () => {
      disk('#dc5832', 493, 107, 86)
      for (let i = 0; i < 5; i++)
        sea(0, 126 + i * 25, 1536, 151, ['#6c9e92', '#ffe5b4', teal, blue, '#22656a'][i])
      type('子 午 港', 232, 86, 323, 82, blue)
      type('M E R I D I A N   •   1 9 8 6', 237, 151, 330, 23, blue)
      type('潮 汐   /   T I D E    M A R T', 1119, 96, 615, 57, blue)
      for (let i = 0; i < 9; i++) {
        const x = 590 + r() * 270,
          y = 20 + r() * 76
        c.beginPath()
        c.moveTo(x - 22, y - 6)
        c.quadraticCurveTo(x - 10, y - 8, x, y + 5)
        c.quadraticCurveTo(x + 10, y - 10, x + 20, y - 8)
        c.strokeStyle = blue
        c.lineWidth = 4
        c.stroke()
      }
    })
    cell('Round', 1536, 168, 256, 256, blue, () => beacon(128, 128, 1.95))
    cell('Sale', 1792, 168, 256, 88, '#092224', () => type('¥  18.50', 128, 46, 218, 65, '#7cdca6'))
    cell('Dial', 1792, 256, 256, 168, blue, () => {
      type('FM   88     94    102    108', 128, 40, 218, 24)
      for (let i = 0; i < 40; i++) fill(white, 21 + i * 5.5, 58, 2, i % 4 ? 26 : 51)
      fill(red, 146, 48, 4, 75)
      type('M A R I N E', 128, 134, 144, 19, orange)
    })
    function fruit(x: number, y: number, s: number) {
      disk(white, x, y, s)
      disk(orange, x, y, s * 0.91)
      for (let i = 0; i < 8; i++) {
        c.save()
        c.translate(x, y)
        c.rotate(i * 0.7854)
        fill(white, -2, -s * 0.95, 4, s)
        c.restore()
      }
    }
    cell('Citrus', 0, 424, 320, 480, red, () => {
      disk(orange, 155, 227, 131)
      sea(0, 318, 320, 180, teal)
      fruit(198, 244, 101)
      fruit(75, 319, 59)
      type('海 盐 柑 橘', 160, 65, 265, 61)
      type('S A L T   •   S O D A', 160, 116, 206, 20)
      type('2  /  ¥ 8.00', 160, 411, 250, 56)
      type('仅 限 夜 班    LATE SHIFT', 160, 455, 175, 17)
    })
    cell('Ice', 320, 424, 320, 480, teal, () => {
      disk('#98dace', 160, 235, 120)
      fill('#c77e47', 147, 254, 26, 108)
      c.fillStyle = white
      c.beginPath()
      c.roundRect(98, 142, 124, 168, [60, 60, 15, 15])
      c.fill()
      for (const x of [125, 152, 179]) fill('#e69d57', x, 190, 13, 95)
      type('白 礁 雪 糕', 160, 64, 259, 64)
      type('W H I T E   R E E F', 160, 115, 221, 25)
      type('¥ 3.50', 160, 416, 207, 72)
    })
    cell('Last', 640, 424, 320, 480, '#dbd3b7', () => {
      fill(red, 13, 15, 294, 89)
      type('紧急撤离', 160, 53, 249, 48)
      type('E V A C U A T I O N', 160, 88, 201, 17)
      type('04', 160, 206, 216, 162, blue)
      type('码头集合   /   PIER', 160, 298, 237, 31, blue)
      for (let i = 0; i < 5; i++) fill('#584d40', 34, 334 + i * 10, 217 + r() * 58, 4)
      c.rotate(-0.087)
      type('别等我了', 119, 441, 215, 42, red, 'italic 700')
    })
    cell('Bag', 960, 424, 320, 480, '#bf945e', () => {
      beacon(160, 221, 1.47)
      type('潮 汐 便 利 店', 160, 364, 251, 47, blue)
      type('T I D E   M A R T', 160, 409, 211, 24, blue)
    })
    cell('Slip', 1280, 424, 208, 480, '#dcd8b9', () => {
      type('潮汐便利店', 104, 43, 162, 31, blue)
      type('01:54  /  0319', 104, 87, 146, 21, blue)
      for (let i = 0; i < 15; i++) {
        fill(blue, 19, 113 + i * 12, 45 + r() * 46, 4)
        fill(blue, 128, 113 + i * 12, 51, 4)
      }
      type('TOTAL  18.50', 104, 325, 172, 23, blue)
      for (let i = 0; i < 40; i++) fill(blue, 21 + i * 4, 366, 1 + r() * 3, 61)
    })
    cell('Closed', 1488, 424, 560, 371, '#fff0c5', () => {
      fill(red, 15, 14, 530, 216)
      type('临时停业', 280, 113, 473, 113)
      type('C L O S E D', 280, 202, 225, 32)
      type('请去码头集合   /   PIER 04', 280, 291, 458, 46, blue)
    })
    cell('Facts', 1488, 795, 560, 109, white, () => {
      for (let i = 0; i < 12; i++) fill(blue, 29, 8 + 8 * i, 261 + r() * 74, 4)
      for (let i = 0; i < 40; i++) fill(blue, 368 + i * 4, 13, 1 + r() * 3, 82)
    })
    const labels = [
      ['Lime', '青柠', 'SALTY', teal, orange],
      ['Cola', '潮', 'COLA', red, blue],
      ['Sea', '浪', 'SURF', '#236bb2', teal],
      ['Bean', '红豆', 'BEANS', '#a32927', orange],
      ['Fish', '沙丁', 'SARDINE', blue, '#de7a35'],
      ['Oat', '谷物', 'OATS', '#dc7b2b', red],
      ['Tea', '绿茶', 'TEA', '#3c7137', blue],
      ['Chip', '脆薯', 'CRISP', '#d93719', orange],
      ['Nori', '海苔', 'NORI', blue, teal],
    ]
    labels.forEach(([name, cn, en, a, b], i) => {
      const w = i < 5 ? 384 : 256
      cell(name, i < 5 ? i * 384 : (i - 5) * 256, i < 5 ? 904 : 1160, w, 256, a, () => {
        const x = w / 2
        disk(b, x, 114, 96)
        sea(0, 169, w, 95, white)
        sea(0, 188, w, 104, b)
        if (i === 0 || i === 7) fruit(x, 129, 41)
        else if (i === 4) {
          c.fillStyle = white
          c.beginPath()
          c.ellipse(x, 124, 52, 21, -0.21, 0, Math.PI * 2)
          c.fill()
          disk(blue, x + 32, 113, 5)
        } else beacon(x, 118, 0.57)
        type(cn, x, 49, 120, 54)
        type(en, x, 207, 139, 44, white, 'italic 900')
        type('TIDE    •    ' + (i < 3 ? '330 ml' : '180 g'), x, 238, 118, 12)
        for (let j = 0; j < 20; j++) fill(white, 12, 36 + j * 5.5, 12 + r() * 19, 2)
      })
    })
    for (const [i, tag] of ['3.50', '6.90', '4.80'].entries())
      cell('Tag' + ['A', 'B', 'C'][i], 1024 + i * 256, 1160, 256, 110, i === 1 ? orange : white, () => {
        fill(red, 0, 0, 56, 110)
        type('¥', 29, 60, 37, 52)
        type(tag, 152, 58, 162, 78, blue)
      })
    cell('Deal', 1024, 1270, 704, 146, red, () => type('今日特价    /    SPECIAL', 352, 78, 641, 84))
    cell('Spare', 0, 1416, 1024, 176, '#a74316', () => {
      type('维修备件   /   SPARES', 512, 94, 879, 108)
    })
    cell('Desk', 1024, 1416, 1024, 176, blue, () => {
      beacon(165, 87, 1.2)
      type('收银台   /   CHECKOUT', 593, 92, 637, 93)
    })
    for (const [i, s] of [
      '01     食 品    /    PANTRY',
      '02     饮 品    /    DRINKS',
      '24 H    •    冷 藏    /    ICE',
      '24 H    |    欢 迎 光 临     WELCOME',
    ].entries())
      cell(
        ['Food', 'Bar', 'Cool', 'Hours'][i],
        (i % 2) * 1024,
        1592 + Math.floor(i / 2) * 128,
        1024,
        128,
        [red, teal, teal, blue][i],
        () => {
          type(s, 512, 67, 904, 79)
        },
      )
    cell('Memo', 1740, 1270, 288, 146, '#ead8a6', () => {
      type('阿岚，带件外套', 144, 38, 249, 32, blue, 'italic 700')
      type('码头见！', 144, 83, 143, 37, red, 'italic 700')
      type('MEET ME AT THE PIER', 144, 125, 209, 13, blue)
    })
    cell('Counter', 0, 1848, 1280, 200, '#b8ad91', () => {
      // Contact marks in the same local coordinates as the till props.
      c.scale(1280 / 3.95, 200 / 0.978)
      c.translate(-47.225, -51.511)
      for (const [x, z, w, h, a] of [
        [48.46, 51.989, 0.52, 0.406, 0],
        [49.51, 51.846, 0.377, 0.124, 0.28],
        [50.09, 52.052, 0.328, 0.184, 0.39],
        [49.756, 52.25, 0.22, 0.158, 0.15],
        [47.87, 51.893, 0.11, 0.11, 0],
        [49.935, 51.738, 0.082, 0.089, 0],
        [48.076, 52.113, 0.256, 0.117, 0],
      ]) {
        c.save()
        c.translate(x, z)
        c.rotate(a)
        for (let i = 0; i < 24; i++) {
          const d = i * 0.004
          c.beginPath()
          c.roundRect(-w / 2 - d, -h / 2 - d, w + 2 * d, h + 2 * d, 0.021 + d)
          c.fillStyle = '#20120909'
          c.fill()
        }
        c.restore()
      }
      for (const [x, z] of [
        [0, 0],
        [0.076, -0.023],
        [0.16, 0.012],
        [0.037, 0.059],
        [0.14, -0.075],
        [-0.145, 0.069],
        [0.085, 0.109],
      ]) {
        for (let i = 0; i < 6; i++) disk('#26170718', 48.98 + x, 52.162 + z, 0.018 + i * 0.002)
      }
      for (let i = 0; i < 550; i++)
        fill('#441b0e53', 47.26 + 3.88 * r(), 51.53 + r() * 0.95, 0.004 + r() ** 5 * 0.072, 0.004 * r())
      for (const [x, y] of [
        [47.61, 52.048],
        [47.67, 52.086],
        [50.64, 52.155],
      ]) {
        c.strokeStyle = '#723b267d'
        c.lineWidth = 0.006
        c.beginPath()
        c.arc(x, y, 0.072, 0, 5.6)
        c.stroke()
        for (let i = 0; i < 29; i++)
          disk('#56341249', x + 0.36 * r() - 0.18, y + 0.205 * r() - 0.09, 0.002 + 0.009 * r() ** 5)
      }
    })
    cell('Repair', 1280, 1930, 369, 118, '#f3d7a4', () => {
      type('冷柜检修单', 184, 31, 279, 38, red)
      type('备用传动带   × 1', 184, 75, 265, 30, blue)
      type('BELT   /   01:40', 184, 101, 184, 16, blue)
    })
    cell('Stripe', 1280, 1848, 768, 80, teal, () => {
      for (let i = 0; i < 3; i++) fill([red, orange, white][i], 0, i * 23, 2048, 22)
    })
  })
  // Shader uses the same display-space colour convention as Engine.metal.
  texture.colorSpace = T.NoColorSpace
  texture.flipY = false
  texture.anisotropy = 4
  return { texture, cells }
}
