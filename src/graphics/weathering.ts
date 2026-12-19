import * as T from 'three'
import { environmentVertex, finishes } from './environment'
import { Batch } from './models'
import { common, type Engine } from './render'

// Ink and LInk retain the atlas path in environment(). Here finish.w selects
// a treatment within one batch, and st measures distance to the panel edges.
const kinds = ['Metal', 'Resin', 'Concrete', 'Wood', 'Plaster', 'Wall', 'L', 'Glass', 'Asphalt'] as const
type Kind = (typeof kinds)[number]
const masks = /*glsl*/ `
varying vec3 p,N;
varying vec4 paint,surface;
varying vec2 st;
uniform sampler2D marks,mirror;
uniform vec2 resolution;
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  vec3 ray=normalize(p-cameraPosition);
  float d=length(p-cameraPosition);
  float detail=quality*(1.-smoothstep(4.,16.,d));
  float fres=pow(sat(1.-abs(dot(ray,n))),3.);
  vec3 axis=abs(n);
  vec2 uv=axis.y>max(axis.x,axis.z)?p.xz:(axis.x>axis.z?p.zy:p.xy);
  vec4 grit=texture2D(grain,uv*.53);
  float sand=(grit.b-.5)*detail;
  float wet=fb(uv*vec2(1.35,.057));
  float stain=grit.g*.42+wet*.58;
  vec2 border=min(st,1.-st);
  float edge=min(border.x,border.y);
  float rough=surface.y, wear=surface.z;
  vec3 base=paint.rgb;
  float alpha=1.;
`
const opaque = /*glsl*/ `
  float kind=floor(surface.w+.5);
  float metal=surface.x;
  float scuff=texture2D(grain,vec2(uv.x*.045,(uv.y+uv.x*.087)*2.2)).a;
  float scratch=smoothstep(.75,.94,scuff+.13*sand)*detail;
  float chips=smoothstep(.46,.72,grit.g+.21*sand);
  float rim=1.-smoothstep(.002,.064,edge);
  float relief=.035;
  if(kind==FINISH_Metal){
    float runoff=smoothstep(.54,.76,stain+.22*(.48-st.y));
    float rust=sat(smoothstep(.42,.78,runoff*.52+rim*.65+chips*.51+sand*.16)*wear*1.6);
    float steel=sat((rim*.8+scratch)*(.24+.86*chips));
    base=mix(base,vec3(.77,.79,.74),steel);
    base=mix(base,mix(vec3(.27,.087,.036),vec3(.78,.32,.105),sat(grit.r+sand*.46)),rust);
    rough=clamp(rough+rust*.62-steel*.15,.12,.94);
    metal*=1.-rust;
    relief+=.14*rust;
  }else if(kind==FINISH_Resin){
    float polish=wear*(chips+scratch+rim);
    base+=vec3(.47,.44,.36)*polish;
    rough-=polish*.57;
  }else if(kind==FINISH_Wood){
    float rings=fb(vec2(uv.x*.05,uv.y*1.6+grit.r*.018));
    base*=.48+.94*rings+wear*scratch;
    rough+=.22*(rings-.5);
  }else{
    // The lower band follows gravity. Salt collects at the high-water mark.
    float level=p.y+grit.g*.16+wet*.08+sand*.034;
    float tide=1.-smoothstep(.73,.78,level);
    float salt=1.-smoothstep(.009,.061,abs(level-.77));
    // A horizontal pad drains toward its front (-V). Retain moisture at
    // the wall and along the middle, where equipment rests on the slab.
    float shelterBand=1.-smoothstep(.06,.32,abs(st.y-.5)+max(0.,abs(st.x-.5)-.22));
    float pooled=smoothstep(.36,.78,.48*fb(uv*.096)+.21*grit.g+.28*st.y+.27*shelterBand+sand*.05);
    base*=1.-.34*shelterBand*axis.y;
    float damp=mix(tide*.6+.4*smoothstep(.46,.73,stain),pooled,axis.y);
    base*=1.-wear*.58*damp;
    base+=vec3(.34,.31,.21)*salt*wear;
    if(kind==FINISH_Plaster)base=mix(base,vec3(.35,.29,.21),chips*wear);
    rough-=.37*damp;
    relief=kind==FINISH_Concrete?.17:.09;
  }
  base*=.76+grit.g*.43+sand*.21;
  base*=mix(.52,1.,smoothstep(.02,.56,p.y));
  n=normalize(n+vec3(grit.a-.5,sand,grit.r-.5)*relief*detail);
  float gloss=sat(1.-rough);
  vec3 rgb=illuminate(p,n,base,ray,gloss);
  vec3 R=reflect(ray,n);
  vec3 env=mix(vec3(.09,.15,.19),vec3(.72,.85,.91),smoothstep(.65,.97,abs(R.x)));
  rgb+=env*gloss*(.28*fres+metal*base);
  if(paint.w>.1)rgb=base*1.14+.095;
`
const glazing = /*glsl*/ `
  float fog=1.-smoothstep(.01,.26,edge+.18*(wet-.5));
  float trail=fb(uv*vec2(3.6,.045)+.005*grit.g);
  float streak=smoothstep(.55,.68,trail)*smoothstep(.29,.6,stain);
  float mist=sat(.12+fog*.57+.47*streak+.48*(grit.g-.5));
  // Jitter one bead in each cell. Fade the highlights before they become subpixel.
  vec2 cell=uv*vec2(59.,43.);
  vec4 seed=textureLod(grain,(floor(cell)+.5)/512.,0.);
  vec2 offset=fract(cell)-.5-(fract(seed.bb*vec2(13.,83.))-.5)*.55;
  float radius=.055+.15*seed.a;
  float bead=(1.-smoothstep(radius*.5,radius,length(offset)))*smoothstep(.28,.86,seed.b)*detail;
  bead*=1.-smoothstep(.12,.47,length(fwidth(cell)));
  n=normalize(n+vec3(grit.r-.5,grit.a-.5,0.)*(.033*streak+.32*bead));
  vec3 reflected=sky(reflect(ray,n));
  vec3 rgb=reflected*.63+base*(mist*.41+bead*.72);
  rgb+=illuminate(p,n,base*(.06+.23*mist),ray,1.-rough-mist*.36);
  alpha=clamp(wear+fres*.52+mist*.46+bead*.42,.1,.78)*(1.-smoothstep(30.,40.,d));
`
const asphalt = /*glsl*/ `
  vec3 mark=texture2D(marks,vec2(st.x,1.-st.y)).rgb;
  float pool=smoothstep(.45,.58,.61*fb(uv*.123)+grit.g*.39+sand*.09+.38*(1.-mark.g));
  vec2 ripple=texture2D(grain,uv*vec2(.28,.73)+time*.026).ra-.5;
  vec2 bump=mix(vec2(sand,grit.a-.5)*.31,ripple*.024,pool)*detail;
  n=normalize(vec3(bump.x,1.,bump.y));
  base*=mark.r*(.51+grit.g*.74+sand*.68)*(1.-pool*.42);
  vec3 lit=illuminate(p,n,base,ray,1.-rough+pool*.8);
  vec2 screen=gl_FragCoord.xy/resolution;
  vec3 reflected=texture2D(mirror,vec2(1.-screen.x,screen.y)+bump*.23).rgb;
  vec3 rgb=mix(lit,reflected,.055+fres*.29+pool*wear*.48)*mark.b;
  alpha=smoothstep(.01,.21,edge)*(1.-smoothstep(13.,26.,d));
`

export function weatheredMaterials(e: Engine, marks: T.Texture) {
  const defines = Object.fromEntries(kinds.map((k, i) => ['FINISH_' + k, i + '.0']))
  function shader(name: string, body: string, transparent: boolean) {
    return new T.ShaderMaterial({
      name,
      defines,
      uniforms: { ...e.uniforms, marks: { value: marks } },
      vertexShader: environmentVertex,
      fragmentShader: common + masks + body + 'gl_FragColor=vec4(film(atmosphere(rgb,p,ray,d)),alpha);}',
      transparent,
      depthWrite: !transparent,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
  }
  function pavement(mask: T.Texture) {
    const road = shader('WetAsphalt', asphalt, true)
    road.uniforms.marks.value = mask
    road.polygonOffset = true
    road.polygonOffsetFactor = -1
    road.polygonOffsetUnits = -2
    return road
  }
  return {
    solid: shader('WeatheredSolid', opaque, false),
    pane: shader('Condensation', glazing, true),
    road: pavement(marks),
    asphalt: pavement,
  }
}

export class SurfaceBatch extends Batch {
  surface(geometry: T.BufferGeometry, matrix: T.Matrix4, color: string, kind: Kind) {
    this.add(geometry, matrix, color)
    const g = this.pieces.at(-1)!
    const { position, normal } = g.attributes
    const props = new T.BufferAttribute(new Float32Array(position.count * 4), 4)
    const uv = new T.BufferAttribute(new Float32Array(position.count * 2), 2)
    const box = new T.Box3().setFromBufferAttribute(position as T.BufferAttribute)
    const v = new T.Vector3(),
      n = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      props.setXYZW(i, ...finishes[kind], kinds.indexOf(kind))
      if (geometry.attributes.uv) {
        uv.setXY(i, geometry.attributes.uv.getX(i), geometry.attributes.uv.getY(i))
      } else {
        v.fromBufferAttribute(position, i)
        box.getParameter(v, v)
        n.fromBufferAttribute(normal, i)
        if (Math.abs(n.y) > 0.7) uv.setXY(i, v.x, v.z)
        else uv.setXY(i, Math.abs(n.x) > 0.7 ? v.z : v.x, v.y)
      }
    }
    g.setAttribute('finish', props)
    g.setAttribute('uv', uv)
  }
}
