// Runs exclusively in the isolated ?test tab. Frame numbers are on a 30 fps timeline.
export function direct() {
  const g = window.game,
    { camera: cam, uniforms: u } = e
  const originalCamera = g.camera.bind(g)
  const render = e.render.bind(e)
  const events = (window.events = []),
    trace = (window.trace = [])
  let n = 0,
    lens = null,
    take
  // Log at the simulation boundary. Replay the actual Sound methods offline, in sync
  // with frames even when readback and encoding take longer than real time.
  g.sound = Object.fromEntries(
    [
      'ambient',
      'horn',
      'tone',
      'noise',
      'step',
      'call',
      'radio',
      'power',
      'pulse',
      'thunder',
      'hurt',
      'groan',
    ].map((key) => [key, (...args) => events.push([n, key, ...args])]),
  )
  g.sound.init = () => {}
  g.camera = () => {
    originalCamera()
    if (!lens) return
    const [x, y, z, yaw, pitch] = lens
    if (layout.blocked(x, z, 0.1)) throw Error('Blocked camera at ' + [n, x, z])
    cam.position.set(x, y, z)
    cam.rotation.set(pitch, yaw, 0, 'YXZ')
    cam.updateMatrixWorld()
  }
  const smooth = (a, b, t) => {
    const v = Math.max(0, Math.min(1, (t - a) / (b - a)))
    return v * v * (3 - 2 * v)
  }
  const glide = (a, b, v) => a.map((x, i) => x + (b[i] - x) * v)
  const begin = (label, x, z, fov, torch = 0, late = false) => {
    take = label
    g.start(0, 650)
    const s = g.s
    s.pos = { x, z }
    if (layout.blocked(x, z)) throw Error('Blocked start ' + [label, x, z])
    s.torch = torch
    // Choose a rainy interval in the existing four-phase cycle.
    s.elapsed = (late ? 3 : 1) * 348 - s.weather * 19 + 7
    if (n < 270) s.elapsed = 0
    if (late) {
      s.flags.push(
        'log',
        'office',
        'card',
        'front',
        'belt',
        'array',
        'orders',
        'fuse',
        'west',
        'tape',
        'east',
        'grid',
        'climb',
        'radio',
        'down',
      )
      s.events.push(0, 1, 2, 3)
      g.world.sync(s.flags)
    }
    g.lastSave = s.elapsed
    g.noticeTime = 0
    g.eye = 1.64
    g.time = n / 30 + (n >= 564 ? 6.96 : 0)
    g.rainfall = 1
    u.shelter.value = +layout.indoors(s.pos)
    u.haze.value = u.shelter.value ? 0.56 : 1
    cam.fov = fov
    cam.updateProjectionMatrix()
    lens = null
    document.querySelector('#hud').hidden = !['desk', 'escape'].includes(label)
  }
  window.advance = (frame, save, hud) => {
    n = frame
    const t = n / 30
    if (n === 0) begin('quay', 1, -49, 51)
    if (n === 120) begin('terminal', 0, 69, 49, 1)
    if (n === 168) begin('desk', -11.23, 62.37, 68, 1)
    if (n === 270) begin('street', 43, 64, 56)
    if (n === 339) begin('warehouse', -53, 15, 52, 2)
    if (n === 450) begin('triage', 1, 22, 48)
    if (n === 510) begin('roof', -42, 42, 51)
    if (n === 564) begin('beacon', 71, 6, 56, 0, true)
    if (n === 630) begin('escape', 6, -41, 68, 2, true)
    if (n === 810) {
      take = 'gate'
      document.querySelector('#hud').hidden = true
      g.keys.delete('ShiftLeft')
    }
    if (n === 960) begin('titles', -1.4, -59.4, 68, 0, true)
    const s = g.s
    switch (take) {
      case 'quay': {
        const v = t / 4
        lens = glide(
          [1.1, 0.34, -49, -0.041, -0.084],
          [0.23, 1.78, -56.2, -0.092, 0.174],
          0.45 * v + 0.55 * smooth(0, 1, v),
        )
        break
      }
      case 'terminal':
        lens = glide([0.38, 1.32, 69, 0.03, 0.086], [-0.47, 1.61, 64.3, 0.074, 0.139], (n - 120) / 48)
        break
      case 'desk': {
        const v = t - 5.6
        s.yaw = 0.19 - 0.295 * smooth(0, 1.9, v)
        s.pitch = -0.018 - 0.32 * smooth(0.6, 2.4, v)
        if (v < 2.2) g.keys.add('KeyW')
        else g.keys.delete('KeyW')
        if (n >= 242 && g.state === 'running') g.keys.add('KeyE')
        break
      }
      case 'street':
        lens = glide([43, 1.04, 64, -0.46, 0.115], [48, 1.49, 62, 0.08, 0.16], (n - 270) / 69)
        break
      case 'warehouse': {
        const v = (n - 339) / 111
        lens = glide(
          [-53.2, 1.35, 15.5, 0.505, 0.035],
          [-51.25, 1.55, 13.81, -0.93, -0.15],
          smooth(0, 1, v) * 0.69 + 0.31 * v,
        )
        break
      }
      case 'triage':
        lens = glide([0.1, 1.38, 22, 0.19, 0.068], [4.47, 1.55, 20.2, 0.08, 0.078], (n - 450) / 60)
        break
      case 'roof':
        lens = glide([-40.1, 5.22, 38.45, -0.41, 0.14], [-36.37, 5.66, 36.15, 0.131, 0.061], (n - 510) / 54)
        break
      case 'beacon':
        lens = glide([71, 8.6, 6, -0.175, 0.481], [75.85, 10.3, 4, 0.077, 0.54], (n - 564) / 66)
        break
      case 'escape': {
        const v = t - 21
        s.yaw =
          -0.44 +
          0.17 * smooth(0.58, 1.47, v) -
          0.23 * smooth(1.8, 2.52, v) +
          1.01 * smooth(2.7, 3.94, v) -
          0.69 * smooth(4.15, 5.37, v)
        s.pitch = -0.05 - 0.056 * smooth(1.4, 2.7, v) + 0.225 * smooth(2.94, 5.56, v)
        g.keys.add('KeyW')
        if (v > 1) g.keys.add('ShiftLeft')
        if (v >= 1.49 && v < 3.48) g.keys.add('KeyA')
        else g.keys.delete('KeyA')
        if (n === 712) g.pulse()
        break
      }
      case 'gate': {
        const v = t - 27
        s.yaw = -0.18 + 0.179 * smooth(0, 1.33, v)
        s.pitch = 0.119 - 0.105 * smooth(0.1, 2.63, v)
        if (v >= 2.24) g.keys.delete('KeyW')
        cam.fov = 68 - 18 * smooth(0, 3.04, v)
        cam.updateProjectionMatrix()
        break
      }
      case 'titles':
        lens = glide([-1.4, 0.81, -59.4, 0.4, 0.07], [1.35, 0.75, -61.3, 0.465, 0.067], (n - 960) / 120)
        break
    }
    if (lens) s.yaw = lens[3]
    // Normal in-game pulse (one burst), reduced lightning elsewhere.
    g.settings.reduce = !(n >= 712 && n < 734)
    e.render = save ? render : () => {}
    g.frame(1 / 30)
    if (g.shot || (g.state !== 'running' && !(take === 'desk' && g.ui.panel === 'read')))
      throw Error('Unexpected state ' + n + ' ' + g.state)
    if (g.ui.panel === 'read') {
      document.querySelector('article')?.remove()
      if (document.querySelector('#sheet h2').textContent !== '末班调度单') throw Error('Unexpected document')
    }
    if (take === 'desk' && n === 245 && !(g.current?.id === 'log' && g.progress > 0))
      throw Error('Missed the dispatch')
    if (n === 249 && g.ui.panel !== 'read') throw Error('E did not open the dispatch')
    if (n === 712 && !g.workers.some((w) => w.stun > 0)) throw Error('Pulse missed')
    if (n === 809 && (s.stats.pulses !== 1 || s.stats.metres < 25 || s.pos.z > -64))
      throw Error('Incomplete run')
    if (n === 930 && (g.velocity.length() > 0.01 || layout.distance(s.pos, layout.sites.board) > 1.5))
      throw Error('Missed gate')
    if (n % 15 === 0 || [245, 249, 269, 712, 809].includes(n)) {
      const actors = g.workers
        .filter((w) => layout.distance(w.pos, cam.position) < 15)
        .map((w) => [w.id, w.pos.x, w.pos.z, w.state, w.stun])
      trace.push({
        n,
        take,
        cam: cam.position.toArray(),
        actors,
        goal: document.querySelector('#goal').textContent,
        progress: g.progress,
        state: g.state,
        weather: g.weather,
        metres: s.stats.metres,
        pulses: s.stats.pulses,
      })
    }
    if (save && !hud) return e.renderer.domElement.toDataURL('image/jpeg', 0.975).split(',')[1]
  }
}
