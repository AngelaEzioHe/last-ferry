import * as T from 'three'
import { Batch, modelRoot } from '../graphics/models'
import { PrintBatch } from '../graphics/printBatch'
import { canvasTexture, rng } from '../graphics/render'
import { SurfaceBatch } from '../graphics/weathering'
import { solid, zone } from './layout'
import type { DistrictMaterials } from './surfaces'
import { iron, steel, teal, type World } from './world'

const half = Math.PI / 2,
  tower = { x: 73, z: -17, lens: 24.32 },
  station = { x: 132, z: -49, y: 4 }

function lighthousePrint() {
  const tiles = {
    legacy: [0, 0, 512, 160],
    reserve: [512, 0, 512, 160],
    dial: [0, 160, 512, 160],
    pending: [512, 160, 256, 96],
    linked: [768, 160, 256, 96],
    stair: [512, 256, 512, 128],
    record: [0, 320, 512, 192],
  }
  const random = rng(836)
  const map = canvasTexture(1024, 512, (c) => {
    const navy = '#132b33',
      white = '#e1e9de',
      warm = '#f2c275'
    function text(value: string, x: number, y: number, height: number, width: number, color: string) {
      c.font = '900 ' + height + 'px Arial, "PingFang SC", sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.fillText(value, x, y, width)
    }
    function tile(key: keyof typeof tiles, color: string, draw: (w: number, h: number) => void) {
      const [x, y, w, h] = tiles[key]
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      c.fillStyle = color
      c.fillRect(0, 0, w, h)
      draw(w, h)
      for (let i = 0; i < (w * h) / 29; i++) {
        c.fillStyle = i % 2 ? '#d6d2b329' : '#06152140'
        c.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() * 7)
      }
      c.restore()
    }
    tile('legacy', '#4c3330', () => {
      text('旧频段  /  LEGACY VHF', 256, 46, 39, 474, '#f1d2b6')
      text('CH 16', 160, 113, 61, 194, white)
      c.strokeStyle = '#e68167'
      c.lineWidth = 7
      c.beginPath()
      c.moveTo(68, 135)
      c.lineTo(256, 90)
      c.stroke()
      text('停用', 374, 92, 32, 146, white)
      text('RETIRED', 374, 131, 25, 146, white)
    })
    tile('reserve', '#244752', () => {
      text('备用频段   /   RESERVE BAND', 256, 49, 45, 475, white)
      text('按海关校准结果调频', 256, 96, 28, 471, white)
      text('USE CUSTOMS CALIBRATION', 256, 130, 25, 471, '#b8dbde')
    })
    tile('dial', '#b4b39e', () => {
      c.fillStyle = '#4d665f'
      c.fillRect(20, 27, 472, 57)
      for (let i = 0; i <= 20; i++) {
        const x = 30 + i * 22.6
        c.fillStyle = i % 5 ? '#c7c9ad' : white
        c.fillRect(x, 63 - (i % 5 ? 0 : 15), i % 5 ? 3 : 5, i % 5 ? 17 : 32)
      }
      text('信号电平   /   SIGNAL LEVEL', 256, 127, 33, 465, navy)
    })
    tile('pending', '#43331d', () => {
      text('● 待调', 128, 29, 32, 218, warm)
      text('TUNE', 128, 70, 33, 218, warm)
    })
    tile('linked', '#15433b', () => {
      const mint = '#b9f6ce'
      text('● 已联络', 128, 29, 32, 222, mint)
      text('LINKED', 128, 70, 33, 222, mint)
    })
    tile('stair', navy, () => {
      text('↑  电 台', 256, 39, 45, 455, white)
      text('RADIO ROOM', 256, 89, 32, 455, '#9ccbd5')
    })
    tile('record', '#d4ccb4', () => {
      c.fillStyle = '#3d5755'
      c.fillRect(12, 10, 488, 57)
      text('透镜维护   /   LENS SERVICE', 256, 39, 34, 456, white)
      for (const [i, label] of [
        '擦拭盐霜   CLEAN SALT',
        '核对转速   CHECK ROTATION',
        '检视灯罩   INSPECT LENS',
      ].entries()) {
        text(label, 248, 90 + i * 38, 27, 417, navy)
        c.strokeStyle = '#686f62'
        c.strokeRect(20, 80 + i * 38, 23, 18)
      }
    })
  })
  map.anisotropy = 4
  return new PrintBatch(tiles, new T.MeshBasicMaterial({ map }))
}

function navigationLight(w: World, materials: DistrictMaterials) {
  const { x, z, lens } = tower
  const skin = new SurfaceBatch()
  modelRoot('BeaconTower').traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    const paint: string = part.material.name
    const plaster = paint === 'c7cab8' || paint === 'aa3926'
    const color =
      paint === 'c7cab8' ? 'e4dfce' : paint === 'aa3926' ? 'bb5743' : paint === 'Lffdf9d' ? 'Lfff2d4' : paint
    skin.surface(
      part.geometry,
      part.matrixWorld,
      color,
      paint.startsWith('L') ? 'L' : plaster ? 'Concrete' : 'Metal',
    )
  })
  skin.surface(
    new T.CylinderGeometry(3.178, 3.178, 0.1, 40, 1, true),
    new T.Matrix4().makeTranslation(0, 22.025, 0),
    'Ldbc9a7',
    'L',
  )
  const landmark = skin.build(materials.solid)
  landmark.name = 'WhiteReefTower'
  landmark.position.set(x, 0, z)
  w.group.add(landmark)

  const random = rng(777)
  const saltMap = canvasTexture(512, 256, (c) => {
    for (let i = 0; i < 490; i++) {
      const px = random() * 512,
        py = 243 * (1 - random() ** 3),
        h = 3 + random() * 44
      const streak = c.createLinearGradient(px, py, px, py + h)
      streak.addColorStop(0, '#ddd7bd00')
      streak.addColorStop(0.77, i % 3 ? '#d2d0b740' : '#b9c3af29')
      streak.addColorStop(1, '#ddd7bd00')
      c.fillStyle = streak
      c.fillRect(px, py, 0.8 + random() * 2.1, h)
    }
  })
  const salt = new T.Mesh(
    new T.CylinderGeometry(3.515, 3.707, 2.86, 40, 1, true),
    new T.MeshBasicMaterial({ map: saltMap, transparent: true, depthWrite: false }),
  )
  salt.position.set(x, 2.36, z)
  salt.name = 'WhiteReefSalt'
  salt.layers.set(1)
  w.group.add(salt)

  const halo = w.flare(x, lens, z, 0xffedc5, 13, 0.79)
  const sweep = w.flare(x, lens + 0.08, z, 0xfff2d8, 20, 0.15)
  const shaft = new T.Mesh(
    new T.ConeGeometry(4.6, 57, 24, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;void main(){float falloff=v.y*v.y;gl_FragColor=vec4(1.,.9,.7,.103*falloff);}',
    }),
  )
  shaft.geometry.translate(0, -28.5, 0)
  shaft.geometry.rotateZ(-half)
  shaft.position.set(x, lens, z)
  shaft.name = 'WhiteReefBeam'
  w.group.add(shaft)
  w.effects.push((time) => {
    const p = w.e.camera.position
    const dx = p.x - x,
      dz = p.z - z,
      distance = Math.hypot(dx, dz)
    const aboveGround = zone(p) === 0
    shaft.visible = halo.visible = sweep.visible = aboveGround
    salt.visible = aboveGround && distance < 22
    const angle = (shaft.rotation.y = time * 0.27)
    const facing = Math.max(0, (-dx * Math.cos(angle) + dz * Math.sin(angle)) / Math.max(1, distance))
    sweep.material.opacity = 0.12 + 0.66 * facing ** 12
  })
}

function dressOperations(w: World) {
  const metal = new Batch(),
    print = lighthousePrint()
  const { x, y, z } = station
  // The original relay stand and controls keep their interaction footprint.
  const translate = new T.Matrix4().makeTranslation(x, y, z)
  modelRoot('Relay').traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    const paint: string = part.material.name
    metal.add(
      part.geometry,
      translate.clone().multiply(part.matrixWorld),
      paint.startsWith('L') ? '213639' : paint,
    )
  })

  const front = z + 0.297
  print.add('dial', x - 0.433, y + 1.43, front, 0.565, 0.186)
  metal.box([x, y + 1.7, z + 0.06], [1.83, 0.12, 0.49], '253943')
  print.add('reserve', x, y + 2.03, z + 0.18, 1.67, 0.49)
  metal.box([x, y + 2.03, z + 0.145], [1.72, 0.52, 0.052], iron)
  print.add('legacy', x + 2.17, y + 1.9, -51.79, 1.72, 0.54)
  metal.box([x + 2.17, y + 1.9, -51.82], [1.79, 0.595, 0.049], iron)
  metal.rod([x + 0.83, y + 0.98, z - 0.34], [x + 0.83, y + 2.44, z - 0.33], 0.071, steel, 8)
  metal.rod([x + 0.83, y + 2.44, z - 0.33], [x + 0.47, y + 2.39, z + 0.25], 0.065, iron, 8)
  metal.box([x + 0.43, y + 2.354, z + 0.31], [0.52, 0.122, 0.33], '253943')
  metal.box([x + 0.43, y + 2.288, z + 0.31], [0.39, 0.035, 0.22], 'Lfdedc5')
  w.lamp(x + 0.43, y + 2.2, z + 0.42, 0xffe5be, 5.4, '', 2.4, 18).scale.set(0.46, 0.28, 1)

  for (const side of [-1, 1]) {
    const window = x + side * 7.52
    for (const pos of [-51.28, -49.1, -46.9, -44.69])
      metal.box([window, 6.46, pos], [0.15, 2.33, 0.092], '5d7072')
    metal.box([window, 7.64, -48], [0.29, 0.1, 6.85], iron)
    metal.box([window, 5.31, -48], [0.28, 0.13, 6.85], steel)
    w.lamp(x + side * 6.62, 6.85, -48, 0x83becf, 8.2, '', 1.83, 24).scale.set(1.55, 0.63, 1)

    for (const step of [1, 7, 13, 19]) {
      const stepZ = -35.2 - 0.4 * step
      metal.box([x + side * 1.1, 0.205 + 0.2 * step, stepZ + 0.156], [0.42, 0.015, 0.057], 'b5b3a0')
    }
  }
  const stairX = x - 1.456
  print.add('stair', stairX, 2.26, -36.91, 1.02, 0.39, half)
  metal.box([stairX - 0.017, 2.26, -36.91], [0.03, 0.43, 1.06], iron)
  metal.box([x, 4.022, -43.08], [2.07, 0.019, 0.062], 'L91bdba')
  w.lamp(x, 3.18, -35.29, 0xc9e2df, 6.4, '', 1.4, 24).scale.set(1.06, 0.39, 1)
  w.lamp(x, 6.06, -42.77, 0x96d9da, 7.2, '', 1.63, 24).scale.set(1.08, 0.41, 1)

  const room = metal.build(w.e.metal),
    panels = print.build()
  panels.layers.set(1)
  w.group.add(room, panels)
  for (const [key, isLinked] of [
    ['pending', false],
    ['linked', true],
  ] as const) {
    print.add(key, x + 0.433, y + 1.43, front, 0.565, 0.186)
    const screen = print.build()
    screen.name = isLinked ? 'WhiteReefLinked' : 'WhiteReefPending'
    screen.layers.set(1)
    w.group.add(screen)
    w.effects.push((_, flags) => {
      screen.visible = zone(w.e.camera.position) === 2 && flags.includes('radio') === isLinked
    })
  }
  print.add('record', 76.35, 0.956, -28.95, 0.65, 0.25, 0.18, -half)
  const record = print.build()
  record.layers.set(1)
  w.group.add(record)
}

export function buildLighthouse(w: World, materials: DistrictMaterials) {
  navigationLight(w, materials)
  solid(73, -17, 7.72, 7.78, 0, 'climb')
  w.passage('climb', '灯塔入口|Enter lighthouse', 73, -12.64, 132, -32.34)
  w.prop('Aerial', 64, -17)
  w.sign('白礁灯塔  /  WHITE REEF', 73, 3.78, -12.81, 5.29, 0.776, 0, '#e1eee4', '#25424c')
  w.lamp(73, 2.91, -11.92, 0xbddef0, 8, '', 2.04).scale.set(1.35, 0.73, 1)
  w.sign('WR–01', 73, 2.79, -12.65, 1.15, 0.31, 0, '#e0e1cd', '#42565c')
  for (let j = 0; j < 12; j++) {
    w.prop('Breakwater', 87, 28 - j * 6, j * 0.5, '', -1.7, false, 0.61 + w.random() * 0.58)
    w.box(82, 0.651, 28 - j * 6, 0.13, 1.302, 0.13, steel)
    if (j !== 6 && j !== 1) w.box(82, 1.27, 25 - j * 6, 0.084, 0.079, 6, iron)
  }
  for (let i = 0; i < 6; i++) {
    w.prop('Breakwater', 62 - i * 1.91, 16 - i * 5.9, i, '', -1.1, false, 0.68)
    solid(62 - i * 1.91, 16 - i * 5.9, 5.6, 5.6)
  }
  w.prop('Launch', 94, -9, 0.422)
  w.note('watch', '守塔人手记|Keeper’s notes', 76, -29)
  w.prop('Bench', 77, 4, -half)
  w.cache('coast', 70, -4, 'Crate')

  w.room(132, -41, 16, 22, 9, teal, false, 0, { lights: false })
  w.wall(132, -30, 4, 0.25, 8.99, teal)
  w.wall(126.77, -38.98, 7.51, 0.29, 8, iron)
  w.wall(137.23, -38.98, 7.51, 0.29, 8, iron)
  w.prop('Steps', 132, -39)
  for (const side of [-1, 1]) {
    w.wall(132 + side * 1.54, -39, 0.129, 8, 4, iron)
    w.box(132 + side * 4.8, 2, -39, 6.4, 4, 8, iron)
    solid(132 + side * 4.8, -39, 6.4, 8)
    w.box(132 + side * 7.68, 6.47, -48, 0.076, 2.4, 6.91, 'L476d7d')
  }
  w.box(132, 2, -47.53, 15.96, 4, 9.06, steel)
  w.footprint('Relay', station.x, station.z, 0, 1, 'radio')
  w.site('radio', 'pad', '海事紧急广播|Emergency band', station.x, station.z, 1.75)
  w.sign('白礁调频台    /    WHITE REEF RADIO', 132, 6.98, -51.72, 6.52, 0.79, 0, '#dceaea', '#1b3640')
  w.passage('down', '下塔|Leave tower', 132, -31.25, 73, -10.51)
  w.sign('下塔  /  EXIT', 132, 2.24, -30.253, 3.65, 0.82, Math.PI, '#a5d9cf', '#1d403e')
  w.cache('keeper', 126, -46, 'Cabinet')
  dressOperations(w)
}
