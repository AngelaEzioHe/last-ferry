import * as T from 'three'
import { Batch, modelRoot } from './models'
import { common, canvasTexture, type Engine } from './render'

// Diffuse reflectance lives in tint.rgb. UV, metalness, roughness, wear and
// printed coverage survive consolidation, without creating one draw per slot.
type Atlas = { texture: T.Texture; cells: Map<string, T.Vector4> }
export const finishes = {
  Metal: [0.85, 0.28, 0.55],
  Resin: [0, 0.46, 0.15],
  Paper: [0, 0.91, 0.23],
  Enamel: [0.16, 0.52, 0.69],
  Wall: [0, 0.86, 1],
  Tile: [0.03, 0.31, 0.36],
  Ink: [0, 0.64, 0.21],
  L: [0, 0.32, 0.12],
  Glass: [0.05, 0.12, 0.1],
  Concrete: [0, 0.79, 0.87],
  Asphalt: [0, 0.88, 0.94],
  Wood: [0, 0.68, 0.58],
  Plaster: [0, 0.93, 0.73],
} satisfies Record<string, [number, number, number]>

export const environmentVertex = /*glsl*/ `
attribute vec4 tint, finish;
varying vec3 p,N;
varying vec4 paint, surface;
varying vec2 st;
void main(){
  mat4 world=modelMatrix;
  #ifdef USE_INSTANCING
    world=world*instanceMatrix;
  #endif
  vec4 v=world*vec4(position,1.);
  N=normalize(mat3(world)*normal);
  p=v.xyz;
  paint=tint; surface=finish; st=uv;
  gl_Position=projectionMatrix*viewMatrix*v;
}`

const material = /*glsl*/ `
varying vec3 p,N;
varying vec4 paint, surface;
varying vec2 st;
uniform sampler2D atlas;
`
const localLighting = /*glsl*/ `
uniform vec4 fittings[COUNT];
uniform vec3 radiance[COUNT];
vec3 localLights(vec3 p,vec3 n,vec3 ray,vec3 albedo,float gloss){
  vec3 result=vec3(0.);
  for(int i=0;i<COUNT;i++){
    vec3 v=fittings[i].xyz-p;
    float falloff=sat(1.-length(v)/fittings[i].w);
    vec3 l=normalize(v);
    float shine=pow(sat(dot(n,normalize(l-ray))),12.+gloss*72.);
    result+=radiance[i]*falloff*falloff*(albedo*(.25+max(0.,dot(n,l)))+shine*gloss*.56);
  }
  return result;
}`
const finishShader = /*glsl*/ `
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  vec3 ray=normalize(p-cameraPosition);
  vec3 w=abs(n);
  vec2 uv=w.y>max(w.x,w.z)?p.xz:(w.x>w.z?p.zy:p.xy);
  vec4 grit=texture2D(grain,uv*.46);
  float graininess=grit.b-.5;
  float drip=fb(uv*vec2(.72,.043));
  float patina=fb(uv*.087)*.54+grit.g*.46;
  float dirt=smoothstep(.51,.78,.5*drip+.5*patina+.13*graininess);
  float fres=pow(sat(1.-abs(dot(n,ray))),3.);
  float d=length(p-cameraPosition);
#ifdef GLAZING
  float mist=smoothstep(.45,.67,patina+.11*graininess);
  vec3 reflected=reflect(ray,n);
  float bead=smoothstep(.77,.94,grit.a+.3*graininess);
  vec3 col=sky(reflected)*.67+vec3(.036,.091,.102);
  col+=vec3(.75,.91,1.)*(.18*mist+bead*.51);
  col+=vec3(.54,.65,.74)*pow(sat(abs(reflected.x)),27.);
  col+=localLights(p,n,ray,vec3(.04),1.);
  col+=illuminate(p,n,vec3(.04),ray,1.);
  gl_FragColor=vec4(film(atmosphere(col,p,ray,d)),.096+.42*fres+.19*mist+.21*dirt+.21*bead);
#else
  float metal=surface.x, rough=surface.y, wear=surface.z;
  vec3 base=paint.rgb;
  if(surface.w>.5)base=texture2D(atlas,st).rgb;
  float scratch=smoothstep(.68,.87,texture2D(grain,uv*vec2(.031,1.9)).a+.09*graininess);
  float flakes=smoothstep(.68,.83,grit.g+.27*graininess);
  base=mix(base,vec3(.23,.135,.072),sat(dirt*.92+flakes*.74)*wear);
  base*=clamp(.83+patina*.37+graininess*(.056+.22*wear)-.19*dirt,.35,1.24);
  base*=mix(.49,1.,smoothstep(-.1,.93,p.y+patina*.12));
  if(wear>.95){
    float tide=smoothstep(1.65,1.74,p.y+grit.g*.25);
    base*=mix(.56,1.,tide)*(.77+patina*.28);
    base*=1.-.52*smoothstep(.51,.7,drip)*smoothstep(3.12,4.7,p.y);
  }
  n=normalize(n+vec3(grit.r-.5,graininess,grit.a-.5)*(.008+rough*.053));
  float gloss=sat((1.-rough)*(.85+.38*grit.a)-.21*dirt);
  vec3 rgb=illuminate(p,n,base,ray,gloss)+localLights(p,n,ray,base,gloss);
  vec3 R=reflect(ray,n);
  vec3 env=mix(vec3(.07,.109,.12),vec3(.34,.46,.52),smoothstep(.12,.94,R.y));
  env+=vec3(.51,.64,.62)*pow(abs(R.y),38.);
  env+=vec3(.76,.91,.94)*smoothstep(.938,.998,abs(R.x))*(.7+.3*grit.g);
  rgb+=env*gloss*(vec3(.19*fres)+metal*base*(.61+scratch*.4));
  if(paint.w>.1) rgb=base*(1.06+.17*grit.r-.18*dirt)+.035;
  gl_FragColor=vec4(film(atmosphere(rgb,p,ray,d*(paint.w>.1?.46:1.))),1.);
#endif
}`
export type Fitting = [x: number, y: number, z: number, radius: number, colour: number, strength: number]

function lighting(fittings: Fitting[]) {
  return {
    fittings: { value: fittings.map(([x, y, z, r]) => new T.Vector4(x, y, z, r)) },
    radiance: {
      value: fittings.map(([, , , , c, f]) =>
        new T.Vector3(c >> 16, (c >> 8) & 255, c & 255).multiplyScalar(f / 255),
      ),
    },
  }
}
export function environment(e: Engine, name: string, atlas: Atlas, fittings: Fitting[]) {
  const uniforms = { ...e.uniforms, atlas: { value: atlas.texture }, ...lighting(fittings) }
  function shader(glass: boolean) {
    return new T.ShaderMaterial({
      defines: { COUNT: fittings.length, ...(glass ? { GLAZING: 1 } : {}) },
      uniforms,
      vertexShader: environmentVertex,
      fragmentShader: common + material + localLighting + finishShader,
      side: T.DoubleSide,
      transparent: glass,
      depthWrite: !glass,
      forceSinglePass: true,
    })
  }
  const opaque = shader(false),
    transparent = shader(true)
  const root = modelRoot(name)
  const batches = new Map<string, Batch>()
  const instances = new Map<string, T.Matrix4[]>()
  const group = new T.Group()
  function add(batch: Batch, node: T.Object3D, transform: T.Matrix4) {
    node.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const code: string = o.material.name
      const prefix = code.slice(0, -6)
      const key = prefix.replace(/^L?Ink/, '')
      const printed = key !== prefix
      const rect = printed ? atlas.cells.get(key) : null
      if (printed && !rect) throw Error('Missing print ' + key)
      const finish =
        finishes[(code.startsWith('L') ? 'L' : printed ? 'Ink' : prefix) as keyof typeof finishes]
      if (!finish) throw Error('Missing finish ' + prefix)
      batch.add(o.geometry, transform, code)
      const g = batch.pieces.at(-1)!
      const uv = o.geometry.attributes.uv
      const count = g.attributes.position.count
      const props = new T.BufferAttribute(new Float32Array(count * 4), 4)
      const st = new T.BufferAttribute(new Float32Array(count * 2), 2)
      for (let i = 0; i < count; i++) {
        props.setXYZW(i, ...finish, +printed)
        if (rect) st.setXY(i, rect.x + uv.getX(i) * rect.z, rect.y + uv.getY(i) * rect.w)
      }
      g.setAttribute('finish', props)
      g.setAttribute('uv', st)
    })
  }
  for (const obj of root.children) {
    const [layer, model] = obj.name.split('_')
    const stock = layer === 'Stock'
    const key = stock ? 'Stock_' + model.replace(/\d+$/, '') : layer
    if (stock) {
      if (!instances.has(key)) instances.set(key, [])
      instances.get(key)!.push(obj.matrix.clone())
      if (batches.has(key)) continue
    }
    if (!batches.has(key)) batches.set(key, new Batch())
    add(batches.get(key)!, obj, stock ? new T.Matrix4() : obj.matrix)
  }
  for (const [key, batch] of batches) {
    const glass = key === 'Pane'
    const base = batch.build(glass ? transparent : opaque)
    const matrices = instances.get(key)
    let mesh: T.Mesh = base
    if (matrices) {
      const copies = new T.InstancedMesh(base.geometry, opaque, matrices.length)
      matrices.forEach((m, i) => copies.setMatrixAt(i, m))
      copies.computeBoundingSphere()
      mesh = copies
    }
    mesh.name = key
    if (!glass) mesh.layers.enable(2)
    // Tiny labels, products and loose change aren't resolved in the half-size reflection.
    if (matrices || key === 'Detail' || glass) {
      mesh.layers.disable(0)
      mesh.layers.enable(1)
    }
    group.add(mesh)
  }
  return group
}

// Unique world-space wetness, dirt and contact occlusion. Map axes follow X/Z.
export function decals(
  x: number,
  z: number,
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
  size = 1024,
) {
  const map = canvasTexture(size, size, (c) => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, size, size)
    c.scale(size / w, size / h)
    c.translate(-x, -z)
    paint(c)
  })
  map.flipY = false
  map.colorSpace = T.NoColorSpace
  map.anisotropy = 4
  return map
}

export function ceramicFloor(
  e: Engine,
  x: number,
  z: number,
  w: number,
  h: number,
  map: T.Texture,
  fittings: Fitting[],
) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.ShaderMaterial({
      defines: { COUNT: fittings.length },
      uniforms: { ...e.uniforms, marks: { value: map }, ...lighting(fittings) },
      vertexShader: `varying vec3 p; varying vec2 st;
    void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xyz;st=vec2(uv.x,1.-uv.y);
    gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader:
        common +
        localLighting +
        /*glsl*/ `
    varying vec3 p; varying vec2 st;
    uniform sampler2D mirror,marks;
    uniform vec2 resolution;
    void main(){
      vec3 ray=normalize(p-cameraPosition);
      vec4 dust=texture2D(grain,p.xz*.42);
      vec3 stain=texture2D(marks,st).rgb;
      vec2 grid=p.xz*1.52;
      vec2 q=abs(fract(grid)-.5);
      vec2 dd=max(fwidth(grid),vec2(.003));
      vec2 tile=smoothstep(vec2(.483)-dd,vec2(.49)+dd,q);
      float seam=max(tile.x,tile.y);
      float salt=dust.b-.5;
      float sheen=fb(p.xz*.096+dust.g*.031);
      float wet=smoothstep(.44,.58,sheen*.72+dust.r*.28+salt*.085+.29*(1.-stain.g));
      float age=texture2D(grain,floor(grid)*.084).r;
      vec3 base=mix(vec3(.26,.31,.31),vec3(.54,.53,.44),age);
      base*=stain.r*(.47+.69*dust.g+salt*.22)*(1.-seam*.6);
      vec2 ripple=(dust.ar-.5)*mix(.055,.009,wet)+salt*.007;
      vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
      vec3 rgb=illuminate(p,n,base,ray,.24+wet*.66)+localLights(p,n,ray,base,.42*wet);
      vec2 uv=gl_FragCoord.xy/resolution;
      vec2 sampleAt=vec2(1.-uv.x,uv.y)+ripple;
      vec3 ref=texture2D(mirror,sampleAt).rgb;
      float fres=pow(1.-abs(ray.y),2.);
      rgb+=ref*(.035+.26*wet+.18*fres)*(1.-.87*seam);
      rgb*=.41+.59*stain.b;
      gl_FragColor=vec4(film(atmosphere(rgb,p,ray,length(p-cameraPosition))),1.);
    }`,
    }),
  )
  mesh.position.set(x, 0.09, z)
  mesh.rotation.x = -Math.PI / 2
  mesh.layers.set(1)
  return mesh
}
