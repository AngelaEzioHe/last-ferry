import * as T from 'three'

export function rng(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
// Tileable independent noise bands, smooth red, rough green and granular blue.
function noiseMap() {
  const n = 512,
    r = rng(99),
    data = new Uint8Array(n * n * 4)
  const hash = Float32Array.from({ length: n * n }, r)
  function noise(x: number, y: number, s: number) {
    const i = Math.floor(x / s),
      j = Math.floor(y / s)
    const u = x / s - i,
      v = y / s - j,
      a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v),
      mask = n / s - 1
    function val(dx: number, dy: number) {
      return hash[((i + dx) & mask) + n * ((j + dy) & mask)]
    }
    return ((1 - a) * val(0, 0) + a * val(1, 0)) * (1 - b) + ((1 - a) * val(0, 1) + a * val(1, 1)) * b
  }
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = i >> 9
    const m = (s: number) => noise(x, y, s)
    data[i * 4] = 255 * m(16)
    data[i * 4 + 1] =
      255 * (0.28 * m(32) + 0.24 * m(16) + 0.18 * m(8) + 0.14 * m(4) + 0.1 * m(2) + 0.06 * m(1))
    data[i * 4 + 2] = 255 * r()
    data[i * 4 + 3] = 255 * m(4)
  }
  const tex = new T.DataTexture(data, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
export const common = /*glsl*/ `
uniform sampler2D grain,ao;
uniform float time, flash, pulse, torch, quality;
uniform vec3 eye, look;
uniform float haze,shelter,town;
uniform mat4 lampVP;
uniform sampler2D lampDepth;
float shadowAt(vec3 p){
 if(quality<.5||torch<.01)return 1.;
 vec4 projected=lampVP*vec4(p,1.);
 vec3 v=projected.xyz/projected.w*.5+.5;
 if(projected.w<=0.||v.z>1.||min(v.x,v.y)<.005||max(v.x,v.y)>.995)return 1.;
 float coverage=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   float z=texture2D(lampDepth,v.xy+vec2(float(i),float(j))*.00142).x;
   coverage+=step(z+.00079,v.z);
 }
 return 1.-coverage*.103;
}
vec3 film(vec3 c){
  return mix(c,1.0-.29*exp(-(c-.71)*3.44),smoothstep(.71,.95,c));
}
uniform vec4 lights[14];
uniform vec3 colors[14];
float sat(float x){return clamp(x,0.,1.);}
float lum(vec3 c){return dot(c, vec3(.23,.67,.1));}
float fb(vec2 uv){return texture2D(grain,uv).g;}
vec3 sky(vec3 d){
  float horizon=exp(-max(d.y,0.)*4.3);
  vec2 uv=d.xz/(.32+abs(d.y))*.22+time*vec2(.0014,.0003);
  float cloud=fb(uv+fb(uv*1.7)*.065)*1.25+fb(uv*3.9+time*.001)*.37+fb(uv*9.)*.16;
  float glow=pow(sat(dot(normalize(vec3(.05,.28,-1.)),d)),10.);
  vec3 base=mix(vec3(.027,.059,.091),vec3(.32,.46,.55),horizon*.87);
  base+=glow*vec3(.24,.29,.32)+vec3(.045,.044,.041)*pow(max(0.,-d.x),5.);
  base*=mix(.24,1.37,smoothstep(.4,1.31,cloud+glow*.12));
  base+=vec3(.44,.65,.9)*flash*(.23+glow)*(.24+cloud);
  return base;
}
// Integrate scattering in local fog volumes under the quay lamps. Sample only
// the interval inside the bounding sphere, truncated at the visible surface.
vec3 shafts(vec3 ray,float depth){
  vec3 total=vec3(0.);
  if(quality<.5||cameraPosition.y<0.)return total;
  for(int i=3;i<=7;i++){
    vec3 lamp=lights[i].xyz+vec3(0.,.72,0.);
    vec3 offset=lamp-vec3(0.,3.86,0.)-cameraPosition;
    float proj=dot(offset,ray);
    float det=proj*proj-dot(offset,offset)+24.;
    if(det<=0.)continue;
    float start=max(0.,proj-sqrt(det)),end=min(depth,proj+sqrt(det));
    if(end<=start)continue;
    float stepSize=(end-start)/9.;
    float scatter=0.;
    for(int j=0;j<9;j++){
      vec3 world=cameraPosition+ray*(start+(float(j)+.5)*stepSize);
      vec3 v=world-lamp;
      float w=.56-v.y*.37;
      float density=sat(1.-length(v.xz)/max(.01,w))*smoothstep(0.,.22,-v.y)*sat(1.+v.y*.119);
      float sampleNoise=textureLod(grain,world.xz*.04+world.y*.025+vec2(time*.013,0.),0.).g;
      scatter+=density*density*sampleNoise;
    }
    total+=colors[i]*scatter*stepSize*.067;
  }
  return total;
}
vec3 atmosphere(vec3 rgb,vec3 p,vec3 ray,float distanceToEye){
  float layer=exp(-max(0.,p.y)*.055);
  float mist=fb(p.xz*.012+vec2(time*.002,.0));
  float depth=haze*max(distanceToEye-2.,0.)*(.008+.014*layer)*(.69+mist*.62);
  vec3 fog=mix(vec3(.155,.275,.344),vec3(.247,.375,.435),sat(-ray.z));
  fog*=.8+.28*mist;
  fog+=vec3(.31,.48,.73)*flash;
  return mix(rgb,fog,1.-exp(-depth))+shafts(ray,distanceToEye);
}
vec3 illuminate(vec3 p,vec3 n,vec3 diffuse,vec3 ray,float gloss){
  vec3 key=normalize(vec3(.28,.82,-.48));
  float up=n.y*.5+.5;
  float rim=pow(1.-abs(dot(n,ray)),4.);
  vec3 L=vec3(.28,.395,.51)*(.4+up*.82)+max(0.,dot(n,key))*vec3(.34,.45,.54);
  L*=1.-shelter*.38;L+=vec3(.71,.87,1.)*(1.-shelter*.91)*flash*(.5+up);
  vec3 S=vec3(.13,.19,.25)*rim*gloss;
  for(int i=0;i<14;i++){
    vec3 delta=lights[i].xyz-p;
    float a=sat(1.-length(delta)/lights[i].w);
    if(a>0.){
      vec3 d=normalize(delta);
      float spec=pow(sat(dot(n,normalize(d-ray))),10.+gloss*38.);
      L+=colors[i]*a*a*(.13+max(0.,dot(d,n)));
      S+=colors[i]*spec*gloss*a*a*.46;
    }
  }
  vec3 v=eye-p;
  float len=length(v);
  float f=sat(dot(-normalize(v),look));
  float spot=(.77*smoothstep(.895,.988,f)+.46*pow(f,70.))*torch+pulse*2.9;
  vec3 lamp=mix(vec3(.84,.92,.92),vec3(.39,.86,1.),sat(pulse));
  L+=shadowAt(p+n*.019)*spot*lamp*(.18+max(0.,dot(normalize(v),n)))*sat(1.-len/19.);
  return diffuse*L*.65+S*.68;
}
`
const vertexShader = /*glsl*/ `
#include <skinning_pars_vertex>
varying vec3 p,N;
varying vec4 paint;
attribute vec4 tint;
void main(){
  paint=tint;
  vec3 transformed=position,objectNormal=normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  mat4 world=modelMatrix;
  #ifdef USE_INSTANCING
  world=world*instanceMatrix;
  #endif
  N=normalize(mat3(world)*objectNormal);
  vec4 v=world*vec4(transformed,1.);
  p=v.xyz; gl_Position=projectionMatrix*viewMatrix*v;
}`
const surface = /*glsl*/ `
varying vec3 p,N;
varying vec4 paint;
void main(){
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  vec3 w=abs(n);
  vec2 uv=(w.y>max(w.x,w.z)?p.xz:(w.x>w.z?p.zy:p.xy));
  vec4 grainy=texture2D(grain,uv*.212);
  float grit=grainy.b-.5;
  float weather=fb(uv*.053)*.54+grainy.g*.46;
  float stain=fb(uv*vec2(.44,.045))*.54+weather*.46;
  vec3 col=paint.rgb;
  float rust=smoothstep(.55,.74,stain+grit*.09);
  col=mix(col,vec3(.35,.15,.066),rust*.55);
  float chip=smoothstep(.64,.8,grainy.g+.16*grit+abs(grainy.a-.5)*.11);
  float scratch=smoothstep(.75,.96,texture2D(grain,uv*vec2(.036,1.8)).a)*chip;
  col=mix(col,vec3(.21,.281,.257),chip*.37+scratch*.55);
  col*=clamp(.14+weather*.98+stain*.53+grit*.21,.3,1.38);
  col*=mix(.44,1.,smoothstep(-.18,1.43,p.y+weather*.32));
  n=normalize(n+vec3(grainy.a-.5,grit,grainy.r-.5)*.087);
  vec3 viewRay=normalize(p-cameraPosition);
  vec3 rgb=illuminate(p,n,col,viewRay,.61);
  if(town>.5 && p.y<.17&&n.y>.85){
    vec2 uvFloor=vec2(.5+(p.x-35.)/260.,.5-p.z/180.);
    float edge=min(abs(fract(p.x*.69)-.5),abs(fract(p.z*.69)-.5));
    rgb*=mix(.62,1.,smoothstep(.0,.016,edge))*(.38+.62*texture2D(ao,uvFloor).r);
  }
  if(paint.w>.1)rgb=paint.rgb*(1.07+.27*grainy.r)+.13;
  rgb=atmosphere(rgb,p,viewRay,length(cameraPosition-p)*(paint.w>.1?.46:1.));
  gl_FragColor=vec4(film(rgb),1.);
}`
const ground = /*glsl*/ `
varying vec3 p;
uniform sampler2D mirror;
uniform vec2 resolution;
uniform float sea;
void main(){
  vec2 uv=p.xz;
  vec3 ray=normalize(p-cameraPosition);
  float d=length(p-cameraPosition);
  vec4 aggregate=texture2D(grain,uv*.291);
  float grit=aggregate.b-.5;
  float cracks=abs(fb(uv*.075+aggregate.g*.014)-.47);
  float oil=fb(uv*.039)*.55+aggregate.g*.45;
  float pools=fb(uv*.024+aggregate.g*.013)*.66+fb(uv*.112)*.34+grit*.061;
  float water=sea>.5?1.:smoothstep(.464,.55,pools);
  vec2 seam=abs(fract(uv/5.+.5+grit*.0015)-.5);
  float joint=smoothstep(.0005,.004,min(seam.x,seam.y));
  vec3 dirt=vec3(.17,.19,.21)*(.58+oil*.82+grit*.49)*(.74+.26*joint);
  dirt*=.79+.21*smoothstep(.001,.009,cracks);
  float x=abs(p.x);
  float stripe=step(abs(x-3.73),.082)+step(abs(x-4.01),.044);
  stripe+=step(abs(p.x-.25),.069)*step(2.6,mod(p.z,5.));
  stripe+=step(abs(p.z+21.5),.09);
  if(abs(p.x)>4.02 && abs(p.x)<6.5 && abs(p.z)<18.)stripe+=step(.13,mod(p.z-.4*x,4.8))<.5?1.:0.;
  if(town>.5) {
    stripe=step(abs(abs(mod(p.x+12.,24.)-12.)-6.),.075)*step(abs(mod(p.z+18.,36.)-18.),9.)+
      step(abs(p.z-60.),.091)*step(2.,mod(p.x,5.))+step(abs(p.z+71.),.12);
  }
  if(sea<.5)dirt=mix(dirt,vec3(.8,.567,.215),sat(stripe)*smoothstep(.29,.54,oil+grit*.54));
  float shadow=texture2D(ao,vec2(.5+(p.x-town*35.)/mix(60.,260.,town),.5-p.z/mix(60.,180.,town))).r;
  vec2 flow=uv*vec2(.24,.82)+vec2(time*.043,time*.022);
  vec2 ripple=texture2D(grain,flow).ra-.5;
  ripple+=texture2D(grain,flow*1.8-time*.014).ar-.5;
  vec2 distortion=vec2(grit,aggregate.a-.5)*mix(.92,.15,water)+ripple*mix(.075,.45,sea);
  vec3 norm=normalize(vec3(distortion.x*.35,1.,distortion.y*.35));
  vec3 col=illuminate(p,norm,dirt,ray,.68)*shadow;
  col=atmosphere(col,p,ray,d);
  vec2 suv=gl_FragCoord.xy/resolution;
  vec2 ref=vec2(1.-suv.x,suv.y)+distortion*vec2(.042,.112);
  float blur=.0015+(1.-water)*.009;
  vec3 reflected=texture2D(mirror,ref).rgb*.4;
  reflected+=texture2D(mirror,ref+vec2(blur*.42,blur)).rgb*.3;
  reflected+=texture2D(mirror,ref-vec2(blur*.42,blur)).rgb*.3;
  float fres=pow(1.-abs(ray.y),3.);
  float reflectance=.085+.24*fres+(.26+.24*fres)*water;
  vec3 finalColor=mix(col,reflected*(.71+.28*shadow),reflectance);
  finalColor+=reflected*pow(lum(reflected),3.)*(.35+.46*water);
  if(sea>.5)finalColor=reflected*vec3(.53,.64,.71)+.026;
  gl_FragColor=vec4(film(finalColor),1.);
}`
export class Engine {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(68, 1, 0.045, 320)
  reflected = this.camera.clone()
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  target = new T.WebGLRenderTarget(2, 2)
  ao = canvasTexture(1024, 1024, (c) => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, 1024, 1024)
  })
  titleAO = this.ao
  townAO = canvasTexture(1024, 1024, (c) => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, 1024, 1024)
  })
  shadowCam = new T.PerspectiveCamera(64, 1, 0.12, 23)
  shadowRT = new T.WebGLRenderTarget(768, 768, { depthTexture: new T.DepthTexture(768, 768) })
  depth = new T.MeshDepthMaterial()
  terrain!: T.Mesh
  preset = 2
  adaptive = 1
  set town(on: boolean) {
    this.terrain.scale.set(on ? 174 / 53 : 1, on ? 155 / 52 : 1, 1)
    this.terrain.position.z = on ? 1.5 : 0
    this.uniforms.ao.value = on ? this.townAO : this.titleAO
    this.uniforms.town.value = Number(on)
    this.frame = 0
  }
  uniforms = {
    haze: { value: 1 },
    shelter: { value: 0 },
    town: { value: 0 },
    lampVP: { value: new T.Matrix4() },
    lampDepth: { value: this.shadowRT.depthTexture },
    grain: { value: noiseMap() },
    quality: { value: 1 },
    time: { value: 0 },
    flash: { value: 0 },
    pulse: { value: 0 },
    torch: { value: 0 },
    lights: { value: Array.from({ length: 14 }, () => new T.Vector4(0, 0, 0, 0.01)) },
    colors: { value: Array.from({ length: 14 }, () => new T.Vector3()) },
    eye: { value: this.camera.position },
    look: { value: new T.Vector3() },
    mirror: { value: this.target.texture },
    ao: { value: this.ao },
    resolution: { value: new T.Vector2() },
  }
  metal = new T.ShaderMaterial({
    uniforms: this.uniforms,
    vertexShader,
    fragmentShader: common + surface,
    side: T.DoubleSide,
  })
  low = false
  frame = 0
  constructor() {
    const { scene, renderer, uniforms } = this
    document.body.prepend(renderer.domElement)
    renderer.outputColorSpace = T.SRGBColorSpace
    const sky = new T.Mesh(
      new T.SphereGeometry(207, 32, 24),
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader:
          common +
          `varying vec3 p;void main(){vec3 d=normalize(p-cameraPosition);gl_FragColor=vec4(sky(d)+shafts(d,160.),1.);}`,
        side: T.BackSide,
        depthWrite: false,
      }),
    )
    sky.renderOrder = -2
    scene.add(sky)
    for (const sea of [0, 1]) {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(sea ? 240 : 53, sea ? 240 : 52),
        new T.ShaderMaterial({
          uniforms: { ...uniforms, sea: { value: sea } },
          vertexShader,
          fragmentShader: common + ground,
        }),
      )
      if (!sea) this.terrain = mesh
      mesh.rotateX(-Math.PI / 2)
      mesh.position.y = sea ? -0.64 : 0
      mesh.layers.set(1)
      scene.add(mesh)
    }
    this.shadowCam.layers.set(2)
    this.camera.layers.enable(1)
    window.addEventListener('resize', () => this.resize())
    this.resize()
  }
  light(i: number, x: number, y: number, z: number, range: number, r: number, g: number, b: number) {
    this.uniforms.lights.value[i].set(x, y, z, range)
    this.uniforms.colors.value[i].set(r, g, b)
  }
  resize() {
    this.low = this.preset === 0
    const scale =
      Math.min(
        devicePixelRatio,
        [0.72, 0.92, 1.21, 1.66][this.preset],
        [1040, 1430, 1900, 2520][this.preset] / innerWidth,
      ) * this.adaptive
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(scale)
    this.renderer.setSize(innerWidth, innerHeight)
    this.renderer.getDrawingBufferSize(this.uniforms.resolution.value)
    this.target.setSize(
      Math.floor(innerWidth * [0.31, 0.45, 0.62, 0.86][this.preset] * this.adaptive),
      Math.floor(innerHeight * [0.31, 0.45, 0.62, 0.86][this.preset] * this.adaptive),
    )
    this.frame = 0
  }
  render(time: number) {
    const { camera: c, reflected: r, renderer, scene, uniforms: u } = this
    u.time.value = time
    u.quality.value = this.low ? 0 : 1
    c.getWorldDirection(u.look.value)
    if (!this.low && u.torch.value > 0 && u.town.value) {
      const sc = this.shadowCam
      sc.position.copy(c.position).add(new T.Vector3(0.34, -0.24, 0.06).applyQuaternion(c.quaternion))
      sc.quaternion.copy(c.quaternion)
      sc.updateMatrixWorld()
      u.lampVP.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse)
      scene.overrideMaterial = this.depth
      renderer.setRenderTarget(this.shadowRT)
      renderer.render(scene, sc)
      scene.overrideMaterial = null
    }
    if (this.frame++ % [3, 2, 1, 1][this.preset] === 0) {
      r.position.copy(c.position)
      r.position.y *= -1
      r.projectionMatrix.copy(c.projectionMatrix)
      r.up.set(0, -1, 0)
      r.lookAt(r.position.clone().add(u.look.value.clone().multiply(new T.Vector3(1, -1, 1))))
      renderer.setRenderTarget(this.target)
      renderer.render(scene, r)
    }
    renderer.setRenderTarget(null)
    renderer.render(scene, c)
  }
}
