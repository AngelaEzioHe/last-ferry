import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Point = [number, number, number]
const models: Record<string, T.Group> = {}
export async function loadModels(progress = (n: number) => {}) {
  const loader = new GLTFLoader()
  const embedded = (window as Window & { harborAssets?: Record<string, string> }).harborAssets
  const files: string[] = embedded
    ? Object.keys(embedded)
    : await (await fetch('./models/manifest.json')).json()
  let loaded = 0
  await Promise.all(
    files.map(async (name) => {
      const gltf = await loader.loadAsync(embedded?.[name] ?? './models/' + name + '.glb')
      models[name] = gltf.scene
      progress(++loaded / files.length)
    }),
  )
}
export function modelRoot(name: string) {
  const root = models[name].getObjectByName(name)!
  root.updateMatrixWorld()
  return root
}
// The two skins share one animated skeleton, used only by the player.
export function playerRig() {
  return models.FirstPerson
}
const cube = new T.BoxGeometry()
const yAxis = new T.Vector3(0, 1, 0)
const v = (p: Point) => new T.Vector3(...p)
function matrix(p: Point, s: Point, yaw = 0) {
  return new T.Matrix4().compose(v(p), new T.Quaternion().setFromAxisAngle(yAxis, yaw), v(s))
}
// Combine per-material Blender primitives into a single batch with per-vertex paint.
export class Batch {
  pieces: T.BufferGeometry[] = []
  add(shape: T.BufferGeometry, transform: T.Matrix4, paint: string, vertexPaint = false) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', shape.attributes.position.clone())
    g.setAttribute('normal', shape.attributes.normal.clone())
    if (shape.attributes.skinIndex) {
      g.setAttribute('skinIndex', shape.attributes.skinIndex.clone())
      g.setAttribute('skinWeight', shape.attributes.skinWeight.clone())
    }
    g.setIndex(shape.index?.clone() || null)
    g.applyMatrix4(transform)
    const count = g.attributes.position.count
    const attr = new T.BufferAttribute(new Float32Array(count * 4), 4)
    const color = parseInt(paint.slice(-6), 16)
    const colors = vertexPaint ? shape.attributes.color : undefined
    // glTF stores linear colors, while the storm shader's tint uses RGB paint values.
    for (let i = 0; i < count; i++)
      attr.setXYZW(
        i,
        ((color >> 16) / 255) * (colors ? colors.getX(i) ** (1 / 2.2) : 1),
        (((color >> 8) & 255) / 255) * (colors ? colors.getY(i) ** (1 / 2.2) : 1),
        ((color & 255) / 255) * (colors ? colors.getZ(i) ** (1 / 2.2) : 1),
        paint.startsWith('L') ? 1 : 0,
      )
    g.setAttribute('tint', attr)
    this.pieces.push(g)
  }
  box(p: Point, s: Point, c: string, yaw = 0) {
    this.add(cube, matrix(p, s, yaw), c)
  }
  rod(a: Point, b: Point, width: number, c: string, sides = 0, rTop = 1) {
    const dir = v(b).sub(v(a)),
      mid = v(a).add(v(b)).multiplyScalar(0.5)
    const size = new T.Vector3(width, dir.length(), width)
    const q = new T.Quaternion().setFromUnitVectors(yAxis, dir.normalize())
    this.add(
      sides ? new T.CylinderGeometry(0.5 * rTop, 0.5, 1, sides) : cube,
      new T.Matrix4().compose(mid, q, size),
      c,
    )
  }
  model(name: string, p: Point, yaw = 0, color?: string, scale = 1) {
    const root = models[name]
    root.updateMatrixWorld()
    const m = matrix(p, [scale, scale, scale], yaw)
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const paint = o.material.name
      this.add(o.geometry, m.clone().multiply(o.matrixWorld), paint[0] === 'P' && color ? color : paint)
    })
  }
  build(material: T.Material) {
    const g = mergeGeometries(this.pieces)!
    this.pieces = []
    return new T.Mesh(g, material)
  }
}
export function rig(name: string, material: T.Material, color?: string) {
  function convert(obj: T.Object3D) {
    const batch = new Batch()
    const parts: T.Object3D[] = []
    function collect(node: T.Object3D) {
      if (node instanceof T.Mesh) {
        const paint = node.material.name
        batch.add(node.geometry, new T.Matrix4(), paint[0] === 'P' && color ? color : paint, true)
      }
    }
    collect(obj)
    for (const child of obj.children) {
      // Only glTF mesh primitives can join their parent's draw batch. A
      // single-primitive glTF node still owns its named animated pivot.
      if (child instanceof T.Mesh && !child.children.length && !child.userData.name) collect(child)
      else parts.push(convert(child))
    }
    const result = batch.pieces.length ? batch.build(material) : new T.Group()
    result.position.copy(obj.position)
    result.quaternion.copy(obj.quaternion)
    result.name = obj.name.replace(name + '_', '')
    parts.forEach((child) => result.add(child))
    return result
  }
  return convert(models[name].getObjectByName(name)!)
}

type InfectedSkin = {
  geometry: T.BufferGeometry
  joints: { name: string; parent: number; offset: T.Vector3 }[]
}
const infectedSkins = new Map<string, InfectedSkin>()

export function infectedRig(name: string, material: T.Material, color: string) {
  const key = name + ':' + color
  let skin = infectedSkins.get(key)
  if (!skin) {
    const root = modelRoot(name)
    const toRoot = root.matrixWorld.clone().invert()
    const primitives: T.SkinnedMesh[] = []
    root.traverse((part) => {
      if (part instanceof T.SkinnedMesh) primitives.push(part)
    })
    if (!primitives.length) throw new Error('Missing infected skin: ' + name)
    const batch = new Batch()
    for (const primitive of primitives) {
      const paint = (primitive.material as T.Material).name
      batch.add(
        primitive.geometry,
        toRoot.clone().multiply(primitive.matrixWorld),
        paint.startsWith('P') ? color : paint,
        true,
      )
    }
    const bones = primitives[0].skeleton.bones
    const centers = bones.map((bone) =>
      new T.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toRoot),
    )
    // Worker.animate uses the old game-space axes at every pivot. Keep
    // the exported joint centers and order, with neutral axes in model space.
    const joints = bones.map((bone, i) => {
      const parent = bones.indexOf(bone.parent as T.Bone)
      return {
        name: bone.name.replace(name + '_', ''),
        parent,
        offset: parent < 0 ? centers[i] : centers[i].clone().sub(centers[parent]),
      }
    })
    skin = { geometry: mergeGeometries(batch.pieces)!, joints }
    infectedSkins.set(key, skin)
  }
  const root = new T.Group()
  root.name = name
  const bones = skin.joints.map(({ name, offset }) => {
    const bone = new T.Bone()
    bone.name = name
    bone.position.copy(offset)
    return bone
  })
  skin.joints.forEach(({ parent }, i) => (parent < 0 ? root : bones[parent]).add(bones[i]))
  const mesh = new T.SkinnedMesh(skin.geometry, material)
  mesh.name = 'Surface'
  // One envelope for the full pose range avoids CPU skinning during culling.
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.5)
  root.add(mesh)
  root.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton(bones))
  return root
}

// Keep a single lightweight inspector context and render only on open or rotation.
// The diorama uses the original glTF materials instead of the storm shaders.
const equipment: Record<string, string> = {
  kit: 'TraumaKit',
  cell: 'DryCell',
  water: 'Flask',
  ration: 'FieldRation',
  chip: 'Circuit',
  key: 'CustomsKey',
  parcel: 'Medicine',
  upgrade: 'Capacitor',
  card: 'Pass',
  array: 'Receiver',
  belt: 'FanBelt',
  fuse: 'LinkFuse',
}
class Turntable {
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  camera = new T.PerspectiveCamera(37, 2.2, 0.12, 16)
  scene = new T.Scene()
  pivot = new T.Group()
  render = () => this.renderer.render(this.scene, this.camera)
  constructor() {
    this.camera.position.z = 3.35
    const light = (color: number, strength: number, x: number, y: number, z: number) => {
      const l = new T.DirectionalLight(color, strength)
      l.position.set(x, y, z)
      this.scene.add(l)
    }
    light(0xffe6bd, 2.3, -3, 4, 4)
    light(0x85cdff, 4.7, 4, 2, -3)
    this.scene.add(this.pivot, new T.HemisphereLight(0xf4faff, 0x7398ac, 1.25))
    this.renderer.setSize(880, 400, false)
    const c = this.renderer.domElement
    c.tabIndex = 0
    c.onpointerdown = (e) => c.setPointerCapture(e.pointerId)
    c.onpointermove = (e) => {
      if (c.hasPointerCapture(e.pointerId)) {
        this.pivot.rotation.y += e.movementX * 0.019
        this.pivot.rotation.x += e.movementY * 0.019
        this.render()
      }
    }
    c.onkeydown = (e) => {
      if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        this.pivot.rotation.y += (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')) * 0.26
        this.pivot.rotation.x += (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')) * 0.26
        this.render()
      }
    }
  }
  show(k: string, container: HTMLElement) {
    const model = models[equipment[k]].clone()
    const size = new T.Box3().setFromObject(model).getBoundingSphere(new T.Sphere())
    model.position.sub(size.center)
    this.pivot.clear().add(model)
    this.pivot.scale.setScalar(0.96 / size.radius)
    this.pivot.rotation.set(0.25, -0.37, -0.12)
    container.append(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-label', container.textContent ?? '')
    this.render()
  }
}
let table: Turntable | undefined
export function inspectItem(k: string, container: HTMLElement) {
  if (!equipment[k]) return
  table ??= new Turntable()
  table.show(k, container)
}
