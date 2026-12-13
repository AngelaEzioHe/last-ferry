import * as T from 'three'
import { Batch } from './models'

// Keep the distant silhouette and lamp colours. A loaded cell shares the same
// instance transforms and collision data at both levels of geometric detail.
export function silhouette(name: string, colour: string, material: T.Material) {
  const b = new Batch()
  switch (name) {
    case 'Freight':
      b.box([0, 1.32, 0], [2.42, 2.61, 12.04], colour || '94472b')
      for (const s of [-1, 1])
        for (const x of [-0.91, -0.19, 0.19, 0.91]) b.box([x, 1.32, s * 6.04], [0.067, 2.37, 0.09], '81898b')
      break
    case 'Hauler':
      b.box([0, 0.91, 0], [2.26, 0.67, 7.6], '141e24')
      b.box([0, 2.51, -1.28], [2.53, 2.4, 5.26], '435452')
      b.box([0, 1.67, 2.57], [2.43, 1.02, 2.26], 'c7cab8')
      b.box([0, 2.68, 2.5], [2.32, 1.12, 2.08], '102330')
      b.box([0, 3.32, 2.46], [2.47, 0.28, 2.32], 'c7cab8')
      for (const s of [-1, 1]) b.box([s, 1.35, 3.71], [0.34, 0.16, 0.12], 'Lffdf9d')
      for (const z of [-2.88, -1.54, 2.44]) b.rod([-1.28, 0.6, z], [1.28, 0.6, z], 1.19, '15191b', 10)
      break
    case 'Sedan':
      b.box([0, 0.68, 0], [1.92, 0.7, 4.39], colour || '46606a')
      b.box([0, 1.21, -0.31], [1.54, 0.55, 2.48], '102330')
      b.box([0, 1.46, -0.31], [1.49, 0.087, 2.4], colour || '46606a')
      for (const s of [-1, 1]) b.rod([-0.98, 0.35, s * 1.43], [0.98, 0.35, s * 1.43], 0.69, '15191b', 8)
      break
    case 'Tank':
      b.rod([0, 0, 0], [0, 7.8, 0], 4.82, '838f91', 14)
      b.rod([0, 7.8, 0], [0, 8.61, 0], 4.82, '838f91', 14, 0.34)
      for (let j = 0; j < 5; j++) b.rod([0, 1 + j * 1.673, 0], [0, 1.11 + j * 1.673, 0], 4.94, '86482d', 14)
      break
    default:
      return
  }
  return b.build(material).geometry
}
