import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Engine } from './render'

// Bake the Blender material slots into vertex data so all finishes share one draw per arm.
const finishes = ['Rubber', 'Weave', 'Fabric', 'Tape', 'Metal', 'Enamel', 'Lamp']
export function batchGlove(group: T.Object3D, material: T.ShaderMaterial) {
  const parts = group.children as T.SkinnedMesh[]
  const pieces = parts.map(({ geometry, material }) => {
    const name = (material as T.Material).name
    const kind = finishes.indexOf(name.slice(0, -6))
    const c = new T.Color(parseInt(name.slice(-6), 16)).convertLinearToSRGB()
    const ao = geometry.getAttribute('color')
    const paint = new T.BufferAttribute(new Float32Array(ao.count * 4), 4)
    for (let i = 0; i < ao.count; i++) {
      const shade = ao.getX(i)
      paint.setXYZW(i, c.r * shade, c.g * shade, c.b * shade, kind)
    }
    return geometry.deleteAttribute('color').setAttribute('finish', paint)
  })
  const mesh = new T.SkinnedMesh(mergeGeometries(pieces)!, material)
  mesh.bind(parts[0].skeleton, parts[0].bindMatrix)
  mesh.frustumCulled = false
  mesh.layers.set(1) // Main camera only. Reflections use 0 and shadow maps use 2.
  mesh.renderOrder = 200
  group.clear().add(mesh)
  return mesh
}

export function gloveMaterial(e: Engine) {
  const { grain, lights, colors, shelter, torch, pulse, flash, eye } = e.uniforms
  return new T.ShaderMaterial({
    uniforms: { grain, lights, colors, shelter, torch, pulse, flash, eye, wet: { value: 1 } },
    transparent: true,
    blending: T.NoBlending,
    vertexShader: /*glsl*/ `
      #include <skinning_pars_vertex>
      attribute vec4 finish;
      varying vec4 paint;
      varying vec3 P, N, uvw, axis;
      void main(){
        vec3 transformed = position;
        vec3 objectNormal = normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        // Bones are posed in camera space. Reserve a slice of near depth for self-occlusion.
        P = transformed;
        N = objectNormal;
        axis = abs(normal);
        uvw = position;
        paint = finish;
        gl_Position = projectionMatrix * vec4(P, 1.);
        gl_Position.z = -.998 * gl_Position.w - .00006;
      }
    `,
    fragmentShader: /*glsl*/ `
      uniform sampler2D grain;
      uniform float wet, shelter, torch, pulse, flash;
      uniform vec4 lights[14];
      uniform vec3 colors[14], eye;
      varying vec4 paint;
      varying vec3 P, N, uvw, axis;
      float sat(float x){return clamp(x, 0., 1.);}
      void main(){
        vec3 v=normalize(-P), n=normalize(N);
        vec2 uv=axis.y>max(axis.x,axis.z)?uvw.xz:(axis.x>axis.z?uvw.zy:uvw.xy);
        // Rest-space grain and stretched scuffs stay on the skin through flexion.
        vec4 tex=texture2D(grain,uv*3.6);
        float grit=tex.b-.5;
        float scratches=texture2D(grain,uv*vec2(1.4,12.)).a;
        float metal=step(3.5,paint.a), enamel=step(4.5,paint.a);
        float fabric=step(.5,paint.a)-step(2.5,paint.a);
        float silver=step(2.5,paint.a)-metal;
        vec3 base=paint.rgb;
        float wear=smoothstep(.6,.84,tex.g+grit*.34+.24*(scratches-.5));
        base=mix(base,vec3(.53,.59,.59),wear*metal*(.46+.54*enamel));
        base*=.83+.28*tex.g+grit*(.19+.1*fabric);
        float thread=sin((uv.x+uv.y)*3850.)*sin((uv.x-uv.y)*3850.);
        base*=1.+.097*fabric*thread;
        // A droplet has a darker meniscus and a small, off-centre reflection.
        vec2 cell=uv*112.;
        vec3 seed=texture2D(grain,(floor(cell)+.5)/512.).rba;
        vec2 q=(fract(cell)-.5+(seed.xy-.5)*.6)*vec2(1.,.85);
        float radius=.095+.105*seed.z;
        float edge=length(q)/radius;
        float bead=wet*smoothstep(.36,.68,seed.y)*(1.-smoothstep(.64,1.,edge));
        float glint=1.-smoothstep(.05,.61,length(q/radius-vec2(-.27,.27)));
        base*=1.-.31*bead-.08*wet;
        vec3 detail=vec3(tex.a-.5,grit,tex.r-.5);
        n=normalize(n+detail*(.1+.094*fabric+.49*bead));
        vec3 worldN=n*mat3(viewMatrix);
        vec3 worldP=eye+P*mat3(viewMatrix);
        vec3 env=vec3(.45,.56,.68)*(.64+.44*worldN.y)*(1.-shelter*.32);
        env+=vec3(.73,.88,1.)*flash*(1.-shelter*.9);
        float gloss=.24+metal*.52+wet*.15+bead*.35-fabric*.13;
        float power=18.+gloss*76.;
        vec3 spec=vec3(0.);
        for(int i=0;i<14;i++){
          vec3 delta=(lights[i].xyz-worldP)*transpose(mat3(viewMatrix));
          float f=sat(1.-length(delta)/lights[i].w);
          if(f>0.){
            vec3 l=normalize(delta);
            vec3 flux=colors[i]*f*f;
            env+=flux*(.06+.42*sat(dot(n,l)));
            spec+=flux*.35*pow(sat(dot(n,normalize(l+v))),power);
          }
        }
        // Cold sky fill, warm reflected light and a narrow wet edge on the leading surfaces.
        vec3 key=normalize(vec3(-.55,.87,-.46));
        float rim=pow(1.-sat(dot(n,v)),3.);
        vec3 blue=vec3(.59,.81,1.);
        env+=blue*(.13+.36*sat(dot(n,key)))+vec3(.25,.18,.11)*sat(-n.x);
        env+=blue*(torch*.067+pulse*.6)*sat(.49-n.z);
        spec+=blue*(pow(sat(dot(n,normalize(key+v))),power)*.87+rim*(.49+wet*.19));
        spec+=vec3(.8,.88,1.)*pow(sat(dot(n,normalize(vec3(-.4,.75,.55)+v))),power)*.28;
        vec3 color=base*env+gloss*spec+silver*.13;
        color+=bead*blue*(.13+1.08*glint+.23*rim);
        color+=blue*wet*gloss*.22*pow(sat(dot(reflect(-v,n),normalize(vec3(-.66,.71,-.22)))),12.);
        if(paint.a>5.5) color=mix(vec3(.08,.13,.15),vec3(.38,.91,1.),sat(torch*.68+pulse));
        gl_FragColor=vec4(mix(color,1.-.24*exp(-(color-.76)*3.9),smoothstep(.76,1.,color)),1.);
      }
    `,
  })
}
