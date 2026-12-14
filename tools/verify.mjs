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
for (const name of names) {
  const buf = await readFile(dir + name + '.glb')
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', name)
  assert.equal(buf.readUInt32LE(8), buf.length)
  const doc = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
  assert(doc.meshes.length)
  if (name === 'FirstPerson') verifyPlayer(doc)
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
