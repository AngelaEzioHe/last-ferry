import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// One atlas per district. Flush at visibility boundaries, sharing the material.
export class PrintBatch<Key extends string> {
  constructor(
    private tiles: Record<Key, number[]>,
    private material: T.MeshBasicMaterial,
  ) {}
  pieces: T.BufferGeometry[] = []
  add(key: Key, x: number, y: number, z: number, width: number, height: number, yaw = 0, pitch = 0) {
    const [u, v, w, h] = this.tiles[key]
    const { width: sheetW, height: sheetH } = this.material.map!.image as HTMLCanvasElement
    const g = new T.PlaneGeometry(width, height)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (u + 3 + (w - 6) * uv.getX(i)) / sheetW, 1 - (v + 3 + (h - 6) * (1 - uv.getY(i))) / sheetH)
    g.rotateX(pitch).rotateY(yaw).translate(x, y, z)
    this.pieces.push(g)
  }
  build() {
    const mesh = new T.Mesh(mergeGeometries(this.pieces)!, this.material)
    this.pieces = []
    return mesh
  }
}
