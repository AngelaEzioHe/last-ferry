// Verify every exported asset can be located, decoded, and shaded even
// outside the town renderer (e.g. the turntable and other glTF viewers).
import { readFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = 'public/models/'
const names = JSON.parse(await readFile(dir + 'manifest.json', 'utf8'))
assert.deepEqual(
  (await readdir(dir)).filter((x) => x.endsWith('.glb')).sort(),
  names.map((x) => x + '.glb').sort(),
)
const rigs = ['Deckhand', 'Rigger', 'Bloom', 'Listener', 'Refugee', 'Sprinter']
assert(names.includes('FirstPerson'))
assert(names.includes('TideMart'))
function verifyMarket(doc) {
  const root = doc.nodes.find((o) => o.name === 'TideMart')
  assert(root?.children?.length && !root.translation && !root.rotation && !root.scale)
  const parts = root.children.map((i) => doc.nodes[i])
  for (const name of [
    'Shell_Fascia',
    'Fit_Gondola',
    'Pane_Windows',
    'Prop_Register',
    'Prop_Basket',
    'Fit_BeltStand',
  ])
    assert(
      parts.some((o) => o.name === name),
      'Missing shop part ' + name,
    )
  const stock = new Map()
  for (const part of parts) {
    const mesh = doc.meshes[part.mesh]
    assert(mesh && !part.children, 'Use one mesh per assembly')
    if (part.name.startsWith('Stock_')) {
      const key = part.name.split('.')[0]
      if (stock.has(key)) assert.equal(stock.get(key), part.mesh, 'Link copies of ' + key)
      stock.set(key, part.mesh)
    }
  }
  for (const { primitives } of doc.meshes)
    for (const { attributes, material } of primitives) {
      assert('NORMAL' in attributes)
      if (/^L?Ink/.test(doc.materials[material].name)) assert('TEXCOORD_0' in attributes)
    }
  assert.equal(stock.size, 9)
}
function verifyPlayer(doc) {
  const joints = new Set(doc.skins[0].joints)
  function child(name, parent) {
    const index = doc.nodes.findIndex((o) => o.name === name)
    assert(joints.has(index), 'Missing player bone ' + name)
    const node = doc.nodes.find((o) => o.name === parent)
    assert(node?.children.includes(index), name + ' must follow ' + parent)
  }
  for (const side of ['L', 'R']) {
    child('Fore' + side, 'FirstPerson')
    child('Wrist' + side, 'Fore' + side)
    child('Palm' + side, 'Wrist' + side)
    for (const digit of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) {
      child(digit + '1' + side, 'Palm' + side)
      child(digit + '2' + side, digit + '1' + side)
      child(digit + '3' + side, digit + '2' + side)
    }
    const glove = doc.nodes.find((o) => o.name === 'Glove' + side)
    assert.equal(glove?.skin, 0)
    const parts = doc.meshes[glove.mesh].primitives
    assert(parts.length > 1)
    for (const { attributes, material } of parts) {
      for (const attr of ['POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0'])
        assert(attr in attributes, glove.name + ' missing ' + attr)
      assert(/^(Rubber|Weave|Fabric|Tape|Metal|Enamel|Lamp)[0-9a-f]{6}$/i.test(doc.materials[material].name))
    }
  }
  child('Grip', 'PalmR')
  child('Button', 'Grip')
  child('Cord', 'Grip')
}
function verifyInfected(doc, name, bytes) {
  const [skin] = doc.skins ?? []
  assert.equal(doc.skins?.length, 1, name + ' skin')
  const root = doc.nodes.find((node) => node.name === name)
  assert(root && !root.translation && !root.rotation && !root.scale, name + ' root')
  const jointNames = skin.joints.map((index) => doc.nodes[index].name.replace(name + '_', ''))
  const hierarchy = { Pelvis: name, Spine: 'Pelvis', Head: 'Spine' }
  for (const side of ['L', 'R'])
    Object.assign(hierarchy, {
      ['Arm' + side]: 'Spine',
      ['Fore' + side]: 'Arm' + side,
      ['Thigh' + side]: 'Pelvis',
      ['Shin' + side]: 'Thigh' + side,
      ['Boot' + side]: 'Shin' + side,
    })
  assert.deepEqual([...jointNames].sort(), Object.keys(hierarchy).sort(), name + ' joints')
  for (const [joint, parent] of Object.entries(hierarchy)) {
    const index = skin.joints[jointNames.indexOf(joint)]
    const parentNode = joint === 'Pelvis' ? root : doc.nodes[skin.joints[jointNames.indexOf(parent)]]
    assert(parentNode.children.includes(index), name + ' parent of ' + joint)
  }
  const inverse = doc.accessors[skin.inverseBindMatrices]
  assert.equal(inverse.type, 'MAT4')
  assert.equal(inverse.count, skin.joints.length)
  const nodes = doc.nodes.filter((node) => node.skin === 0)
  assert.equal(nodes.length, 1, name + ' skinned surface')
  const bin = 28 + bytes.readUInt32LE(12)
  function attribute(index, kind) {
    const accessor = doc.accessors[index]
    const view = doc.bufferViews[accessor.bufferView]
    const component = accessor.componentType
    const width = { 5121: 1, 5123: 2, 5126: 4 }[component]
    assert(width && accessor.type === kind)
    const stride = view.byteStride ?? width * (kind === 'MAT4' ? 16 : 4)
    const start = bin + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const divisor = accessor.normalized ? (component === 5121 ? 255 : 65535) : 1
    return (vertex, channel) => {
      const offset = start + stride * vertex + width * channel
      if (component === 5126) return bytes.readFloatLE(offset)
      return bytes.readUIntLE(offset, width) / divisor
    }
  }
  const matrix = attribute(skin.inverseBindMatrices, 'MAT4')
  for (let i = 0; i < skin.joints.length; i++)
    for (let c = 0; c < 16; c++) assert(Number.isFinite(matrix(i, c)), name + ' inverse bind')
  const blendedPairs = new Set()
  for (const { attributes } of doc.meshes[nodes[0].mesh].primitives) {
    for (const attr of ['POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0'])
      assert(attr in attributes, name + ' missing ' + attr)
    const count = doc.accessors[attributes.POSITION].count
    assert.equal(doc.accessors[attributes.JOINTS_0].count, count)
    assert.equal(doc.accessors[attributes.WEIGHTS_0].count, count)
    const joint = attribute(attributes.JOINTS_0, 'VEC4')
    const weight = attribute(attributes.WEIGHTS_0, 'VEC4')
    for (let i = 0; i < count; i++) {
      const active = []
      let total = 0
      for (let c = 0; c < 4; c++) {
        const j = joint(i, c)
        const w = weight(i, c)
        assert(Number.isInteger(j) && j >= 0 && j < skin.joints.length, name + ' joint index')
        assert(Number.isFinite(w) && w >= 0 && w <= 1, name + ' valid influence')
        total += w
        if (w > 0.02) active.push(jointNames[j])
      }
      assert(Math.abs(total - 1) < 0.0002, name + ' normalized weights')
      for (const a of active) for (const b of active) blendedPairs.add(a + '/' + b)
    }
  }
  for (const side of ['L', 'R'])
    for (const [a, b] of [
      ['Spine', 'Arm' + side],
      ['Arm' + side, 'Fore' + side],
      ['Thigh' + side, 'Shin' + side],
    ])
      assert(blendedPairs.has(a + '/' + b), name + ' missing blend across ' + a + '/' + b)
  assert(blendedPairs.has('Spine/Pelvis'), name + ' missing waist blend')
}

for (const name of names) {
  const buf = await readFile(dir + name + '.glb')
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', name)
  assert.equal(buf.readUInt32LE(8), buf.length)
  const doc = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
  assert(doc.meshes.length)
  if (name === 'FirstPerson') verifyPlayer(doc)
  if (name === 'TideMart') verifyMarket(doc)
  if (rigs.includes(name)) {
    for (const pivot of [
      'Head',
      'Spine',
      'ThighL',
      'ThighR',
      'ShinL',
      'ShinR',
      'BootL',
      'BootR',
      'ArmL',
      'ArmR',
      'ForeL',
      'ForeR',
    ]) {
      assert(
        doc.nodes.some((o) => o.name?.replace(name + '_', '') === pivot),
        name + ' ' + pivot,
      )
    }
    if (name !== 'Refugee') verifyInfected(doc, name, buf)
  }
  for (const mat of doc.materials) {
    const rgb = Buffer.from(mat.name.slice(-6), 'hex')
    const rgba = mat.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]
    assert(
      rgb.length === 3 && rgb.every((v, i) => Math.abs((v / 255) ** 2.2 - rgba[i]) < 0.001),
      name + ' ' + mat.name,
    )
  }
}
console.log(
  'Verified ' + names.length + ' GLBs, colour factors and the six characters plus the first-person rig.',
)
