import * as T from 'three'
import { rng, canvasTexture, Engine } from './render'

const rand = rng(547)
export function storm(e: Engine) {
  const { scene, uniforms } = e
  const drops = 6800,
    positions = new Float32Array(drops * 6)
  for (let i = 0; i < drops; i++) {
    const x = rand() * 40,
      y = rand() * 18,
      z = rand() * 40
    positions.set([x, y, z, x, y, z], i * 6)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  const rain = new T.LineSegments(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
    uniform vec3 eye;
    uniform float time,town;
    varying float opacity;
    void main(){
      float seed=fract(position.x*23.1);
      float end=mod(float(gl_VertexID),2.);
      vec3 velocity=vec3(-5.,-18.,.9)*(.81+seed*.35);
      vec3 p=mod(position+velocity*time-eye+vec3(20.,10.,20.),vec3(40.,18.,40.))-vec3(20.,10.,20.)+eye;
      p+=velocity*.029*end;
      opacity=(.078+seed*.117)*(.22+end*.78)*smoothstep(.15,2.,length(p-eye))*step(0.,p.y);
      if(town<.5 && p.x< -12.6 && abs(p.z)<8.6 && p.y<5.)opacity=0.;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
      fragmentShader: `varying float opacity;void main(){gl_FragColor=vec4(.61,.78,.94,opacity);}`,
    }),
  )
  rain.frustumCulled = false
  rain.layers.set(1)
  scene.add(rain)
  const specks = new T.BufferGeometry()
  specks.setAttribute('position', new T.BufferAttribute(positions.slice(0, 4800), 3))
  const splash = new T.Points(
    specks,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform vec3 eye;
    uniform float time;
    varying float a;
    void main(){
      float t=fract(time*2.6+position.y);
      vec3 p=vec3(position.x-20.,.035+t*.064,position.z-20.);
      a=.29*(1.-t);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=clamp(165.*t/gl_Position.w,1.,25.);
    }`,
      fragmentShader: `varying float a;void main(){vec2 st=(gl_PointCoord-.5)*vec2(1.,3.2);
    gl_FragColor=vec4(.55,.74,.93,a*(1.-smoothstep(.01,.117,abs(length(st)-.41))));}`,
    }),
  )
  splash.layers.set(1)
  splash.frustumCulled = false
  scene.add(splash)
  // Animated clusters of suspended spray, smoke and light shafts in the mist
  const fogMap = canvasTexture(256, 256, (c) => {
    const im = c.createImageData(256, 256),
      field = new Float32Array(65536)
    for (let n = 4; n <= 128; n *= 2) {
      const arr = Float32Array.from({ length: (n + 1) ** 2 }, rand)
      for (let i = 0; i < 65536; i++) {
        let x = ((i % 256) * n) / 256,
          y = ((i >> 8) * n) / 256
        const j = Math.floor(x) + Math.floor(y) * (n + 1)
        x %= 1
        y %= 1
        x *= x * (3 - 2 * x)
        y *= y * (3 - 2 * y)
        field[i] +=
          ((arr[j] * (1 - x) + arr[j + 1] * x) * (1 - y) +
            (arr[j + n + 1] * (1 - x) + arr[j + n + 2] * x) * y) *
          Math.pow(4 / n, 0.62)
      }
    }
    for (let i = 0; i < 65536; i++) {
      const t = Math.max(0, 1 - Math.hypot((i % 256) - 128, (i >> 8) - 128) / 128)
      im.data.set([255, 255, 255, Math.max(0, field[i] - 0.69) * t * t * 270], i * 4)
    }
    c.putImageData(im, 0, 0)
  })
  const smoke = Array.from({ length: 56 }, (_, i) => {
    const plume = i < 24
    const mat = new T.SpriteMaterial({
      map: fogMap,
      color: plume ? 0x14202a : 0x97bbcf,
      depthWrite: false,
      transparent: true,
    })
    const sprite = new T.Sprite(mat)
    scene.add(sprite)
    const x = rand() * 52 - 26,
      z = rand() * 49 - 29,
      offset = rand()
    return (t: number) => {
      const u = (offset + t * (plume ? 0.088 : 0.032)) % 1
      if (plume) {
        sprite.position.set((i < 12 ? -5 : 15) - u * 6, 2 + u * 9, i < 12 ? 9.4 : -13)
        sprite.scale.setScalar(3 + u * 13)
      } else {
        sprite.position.set(x - 11 * u, offset * 1.9, z)
        sprite.scale.set(17, 5, 1)
      }
      if (uniforms.town.value) {
        if (plume) sprite.position.set((i < 12 ? -6 : 25) - u * 7, 1 + u * 10, i < 12 ? 16 : 28)
        else sprite.position.set(e.camera.position.x + x - 11 * u, offset * 1.9, e.camera.position.z + z)
      }
      sprite.visible = uniforms.shelter.value < 0.35
      mat.rotation = 0.34 * u + i * 0.9
      mat.opacity = Math.sin(Math.PI * u) * (plume ? 0.39 : 0.265)
    }
  })
  const scraps = new T.InstancedMesh(
    new T.PlaneGeometry(0.12, 0.21),
    new T.MeshBasicMaterial({ color: 0x626562, side: T.DoubleSide }),
    53,
  )
  scraps.frustumCulled = false
  scene.add(scraps)
  const temp = new T.Object3D()
  const lightning = canvasTexture(1024, 1024, (c) => {
    c.lineCap = 'round'
    function bolt(x: number, y: number, len: number, width: number, dir: number) {
      const steps = Math.ceil(len / 9)
      for (let j = 0; j < steps; j++) {
        const X = x + dir + rand() * 24 - 12,
          Y = y + rand() * 14
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(X, Y)
        c.lineWidth = width * (1 - (j / steps) * 0.7)
        c.strokeStyle = '#eafdff'
        c.shadowColor = '#85c6ff'
        c.shadowBlur = 13
        c.stroke()
        if (width > 1.1 && rand() < 0.097) bolt(X, Y, len * 0.29, width * 0.41, (rand() - 0.5) * 16)
        x = X
        y = Y
      }
    }
    bolt(542, -25, 1260, 4, -1.5)
  })
  const bolt = new T.Mesh(
    new T.PlaneGeometry(85, 89),
    new T.MeshBasicMaterial({
      transparent: true,
      map: lightning,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  bolt.position.set(1, 42, -86)
  scene.add(bolt)
  let next = 4,
    at = -5
  return (t: number, reduce: boolean, thunder: () => void, rainfall = 1, inside = false) => {
    const pos = e.camera.position,
      town = uniforms.town.value
    rain.visible = splash.visible = scraps.visible = !inside
    bolt.position.z = town ? -128 : -86
    splash.position.set(pos.x, 0, pos.z)
    scraps.position.set(pos.x, 0, pos.z)
    bolt.visible = !inside && rainfall > 0.55
    geo.setDrawRange(0, 2 * Math.floor(drops * rainfall * (e.low ? 0.45 : 1)))
    smoke.forEach((fn) => fn(t))
    splash.geometry.setDrawRange(0, Math.floor(1600 * rainfall))
    for (let i = 0; i < scraps.count; i++) {
      temp.position.set(
        20 - ((t * 3 + i * 6.752) % 40),
        0.17 + Math.pow(Math.max(0, Math.sin(t * 1.51 + i * 3)), 3) * 2.6,
        ((i * 7.59) % 44) - 22,
      )
      temp.rotation.set(i + t * 2, t * 4 - i, Math.cos(t * 4 + i) * 2)
      temp.updateMatrix()
      scraps.setMatrixAt(i, temp.matrix)
    }
    scraps.instanceMatrix.needsUpdate = true
    if (t > next) {
      at = t
      next = t + 7 + rand() * 9
      if (rainfall > 0.55) thunder()
      bolt.position.x = rand() * 40 - 27
      bolt.scale.x *= -1
    }
    const dt = t - at
    uniforms.flash.value =
      (rainfall < 0.55 ? 0 : reduce ? 0.076 : 0.76) *
      (Math.exp(-dt * 6) + 0.46 * Math.exp(-Math.abs(dt - 0.275) * 18))
    bolt.material.opacity = reduce ? 0 : Math.max(0, 1 - dt * 1.65)
  }
}
