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
for (const name of names) {
  const buf = await readFile(dir + name + '.glb')
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', name)
  assert.equal(buf.readUInt32LE(8), buf.length)
  const doc = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
  assert(doc.meshes.length)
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
console.log('Verified ' + names.length + ' GLBs, colour factors and six joint hierarchies.')
