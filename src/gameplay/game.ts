import * as T from 'three'
import { FirstPerson } from '../graphics/firstPerson'
import { Engine } from '../graphics/render'
import { World } from '../world/world'
import { harbor } from '../world/harbor'
import { storm } from '../graphics/storm'
import { Worker, population } from './infected'
import {
  area,
  blocked,
  clear,
  distance,
  elevation,
  indoors,
  sites,
  zone,
  type Pos,
  type Site,
} from '../world/layout'
import type { NoiseSource, TrackingCue } from './tracking'
import { Sound } from '../audio/audio'
import { createRun, duration, has, left, locked, mark, messages, possible, take, type Run } from './quest'
import { consume, type Item } from './inventory'
import { read, store, defaults, saved, type Settings } from './save'
import { UI } from '../ui/ui'

export type State = 'menu' | 'running' | 'paused' | 'won' | 'late' | 'caught'
export class Game {
  state: State = 'menu'
  s: Run
  settings: Settings = { ...defaults, ...read<Settings>('prefs') }
  sound = new Sound()
  keys = new Set<string>()
  arms: FirstPerson
  world: World
  ui: UI
  workers: Worker[]
  titleScene = new T.Group()
  titleLights: () => void
  titleWorker: Worker
  titleFX: ReturnType<typeof harbor>
  weatherFX: ReturnType<typeof storm>
  time = 0
  current?: Site
  progress = 0
  held = false
  locked = false
  dragging = false
  dragPixels = 0
  velocity = new T.Vector2()
  tired = false
  stride = 0
  foot = 0
  lastSave = 0
  kick = 0
  flash = 0
  eye = 1.63
  notice = ''
  noticeTime = 0
  pressure = 0
  weather = 0
  rainfall = 1
  noise = 0
  trackingCue?: { cue: TrackingCue; until: number }
  private trackingCueAt = 0
  departure = 0
  shot = false
  frames = 0
  sample = 0
  constructor(public e: Engine) {
    const n = e.scene.children.length
    this.titleFX = harbor(e)
    const { lights, colors } = e.uniforms
    const points = lights.value.map((l) => l.clone()),
      palette = colors.value.map((l) => l.clone())
    this.titleLights = () =>
      points.forEach((v, i) => {
        lights.value[i].copy(v)
        colors.value[i].copy(palette[i])
      })
    this.titleWorker = new Worker(e, -1)
    this.titleWorker.pos.set(1.22, 0, 12.22)
    this.titleWorker.yaw = -0.67
    this.titleScene.add(...e.scene.children.slice(n))
    e.scene.add(this.titleScene)
    e.ao = e.townAO
    this.world = new World(e)
    this.workers = population(e)
    this.weatherFX = storm(e)
    this.arms = new FirstPerson(e)
    this.s = createRun(1, 1)
    this.ui = new UI(this)
    this.inputs()
    this.apply()
    this.menu()
  }
  apply() {
    this.sound.volume = this.settings.volume / 100
    this.sound.setVolume()
    this.e.preset = this.settings.preset
    this.e.adaptive = 1
    this.e.resize()
    document.documentElement.lang = this.settings.en ? 'en' : 'zh-CN'
    document.body.classList.toggle('large', this.settings.large)
    store('prefs', this.settings)
  }
  release() {
    this.arms.reset()
    this.keys.clear()
    this.dragging = false
    this.held = false
    this.progress = 0
    this.locked = false
    if (document.pointerLockElement) document.exitPointerLock()
  }
  menu() {
    if (this.state === 'paused' || this.state === 'running') this.save()
    this.state = 'menu'
    this.release()
    this.e.town = false
    this.titleLights()
    this.titleScene.visible = true
    this.world.group.visible = false
    this.workers.forEach((w) => (w.body.visible = w.shadow.visible = false))
    this.ui.landing()
  }
  start(difficulty: number, seed: number, restore?: Run) {
    this.s = restore ?? createRun(seed, difficulty)
    this.frames = this.sample = 0
    this.s.hide = ''
    this.s.immune = restore ? 4 : 0
    this.velocity.set(0, 0)
    this.stride = this.foot = this.pressure = this.flash = this.kick = this.departure = 0
    this.trackingCue = undefined
    this.trackingCueAt = 0
    this.lastSave = this.s.elapsed
    this.tired = false
    this.current = undefined
    this.release()
    this.titleScene.visible = false
    this.world.group.visible = true
    this.e.town = true
    this.world.sync(this.s.flags)
    this.world.barricade.restore(this.s.barricade)
    this.s.barricade = this.world.barricade.progress
    for (const w of this.workers) w.reset(this.s.seed)
    this.resume()
    this.notify(
      restore
        ? '已恢复进度|Progress restored'
        : '按 M 查看地图  ·  J 查看任务  ·  长按 E 互动|M Map   ·   J Journal   ·   Hold E to interact',
      6,
    )
    this.save(!restore)
  }
  load(checkpoint = false) {
    const s = saved(checkpoint ? 'checkpoint' : 'auto')
    if (!s) {
      if (checkpoint) this.start(this.s.difficulty, this.s.seed)
      return
    }
    if (checkpoint) {
      s.hp = Math.max(s.hp, 65)
      s.battery = Math.max(s.battery, 40)
      s.elapsed = Math.max(0, s.elapsed - Math.max(30, 180 - left(s)))
    }
    this.start(s.difficulty, s.seed, s)
  }
  save(checkpoint = false) {
    if (!['running', 'paused'].includes(this.state) || this.s.hp <= 0 || left(this.s) <= 0) return
    const ok = store('auto', this.s)
    if (checkpoint) store('checkpoint', this.s)
    if (!ok) this.notify('无法写入本地存档|Local save unavailable')
    this.lastSave = this.s.elapsed
  }
  pause(view = 'pause', id = '') {
    this.state = 'paused'
    this.release()
    this.ui.open(view, id)
  }
  resume() {
    this.state = 'running'
    this.ui.close()
    this.sound.init()
    this.release()
    this.camera()
    try {
      this.e.renderer.domElement.requestPointerLock()?.catch(() => {})
    } catch {}
  }
  finish(state: 'won' | 'late' | 'caught') {
    this.state = state
    this.release()
    this.ui.landing()
    if (state === 'won') {
      this.sound.horn()
      store('auto', null)
    } else this.sound.tone(96, 31, 3, 0.32, 'triangle')
  }
  notify(msg: string, t = 3) {
    this.notice = msg
    this.noticeTime = t
  }
  radio(id: string) {
    if (!this.s.radio.includes(id)) this.s.radio.push(id)
    this.notify(messages[id], 6)
    this.sound.radio()
  }
  inputs() {
    document.addEventListener('pointerlockchange', () => {
      if (this.locked && !document.pointerLockElement && this.state === 'running') this.pause()
      this.locked = !!document.pointerLockElement && this.state === 'running'
      if (!this.locked && document.pointerLockElement) document.exitPointerLock()
    })
    const canvas = this.e.renderer.domElement
    canvas.addEventListener('mousedown', (ev) => {
      if (this.state !== 'running') return
      if (this.locked && ev.button === 0) this.pulse()
      this.dragging = true
      this.dragPixels = 0
    })
    window.addEventListener('mouseup', (ev) => {
      if (this.dragging && !this.locked && this.dragPixels < 5 && ev.button === 0 && this.state === 'running')
        this.pulse()
      this.dragging = false
    })
    window.addEventListener('mousemove', (ev) => {
      if (this.state !== 'running' || (!this.dragging && !this.locked)) return
      this.dragPixels += Math.abs(ev.movementX) + Math.abs(ev.movementY)
      const k = this.settings.sensitivity * 0.000022
      this.s.yaw -= ev.movementX * k
      this.s.pitch = T.MathUtils.clamp(this.s.pitch - ev.movementY * k, -1.3, 1.3)
    })
    window.addEventListener('keydown', (ev) => {
      if (ev.target instanceof HTMLInputElement && ev.code !== 'Escape') return
      const c = ev.code
      if (this.state !== 'running') {
        if (this.state === 'paused' && c === 'Tab') ev.preventDefault()
        if (!ev.repeat) this.ui.key(c)
        return
      }
      if (c === 'Space' || c.startsWith('Arrow') || c === 'Tab') ev.preventDefault()
      if (ev.repeat) return
      this.keys.add(c)
      const view = (
        { Escape: 'pause', KeyP: 'pause', Tab: 'bag', KeyI: 'bag', KeyM: 'map', KeyJ: 'journal' } as Record<
          string,
          string
        >
      )[c]
      if (view) {
        this.pause(view)
        return
      }
      if (c === 'Space') this.pulse()
      if (c === 'KeyC') this.s.crouch = !this.s.crouch
      if (c === 'KeyF' && !this.s.hide) this.s.torch = this.s.battery > 0 ? (this.s.torch + 1) % 3 : 0
      if (c === 'Digit1') this.consume('kit')
      if (c === 'Digit2') this.consume('cell')
    })
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      if (e.code === 'KeyE') this.held = false
    })
    window.addEventListener('blur', () => {
      if (this.state === 'running') this.pause()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'running') this.pause()
    })
    window.addEventListener('pagehide', () => this.save())
  }
  consume(item: Item) {
    if (!this.s.bag.includes(item)) {
      this.notify('背包中没有该物品|None in pack')
      return false
    }
    const error = consume(this.s, item)
    if (error) {
      this.notify(error)
      return false
    }
    this.s.stats.used++
    this.tired = false
    this.sound.tone(485, 834, 0.28, 0.058)
    this.save()
    return true
  }
  pulse() {
    const s = this.s
    if (s.cooldown > 0 || s.hide) return
    const upgraded = has(s, 'upgrade'),
      cost = upgraded ? 5 : 9
    if (s.battery < cost) {
      this.notify('电量不足，按 2 更换电池|Low charge · 2 to replace cell')
      return
    }
    s.battery -= cost
    s.cooldown = has(s, 'mod') ? 6 : 10
    s.stats.pulses++
    this.flash = 1
    this.sound.pulse()
    this.emitSound('pulse', 19)
    for (const w of this.workers) {
      if (distance(s.pos, w.pos) < (upgraded ? 12 : 8) && clear(s.pos.x, s.pos.z, w.pos.x, w.pos.z, 0.08)) {
        w.interrupt((upgraded ? 5.8 : 3.8) * (w.type === 2 || w.type === 4 ? 0.56 : 1))
      }
    }
  }
  private emitSound(source: NoiseSource, range: number, origin: Pos = this.s.pos) {
    for (const worker of this.workers) worker.hear(this.s.pos, range, source, this.s.elapsed, origin)
  }
  hurt(n: number) {
    if (this.s.immune > 0 || this.state !== 'running') return
    this.s.hp = Math.max(0, this.s.hp - Math.round(n * [0.39, 0.86, 1.26][this.s.difficulty]))
    this.s.immune = 1.49
    this.kick = 1
    this.s.stats.hits++
    this.sound.hurt()
    if (!this.s.hp) this.finish('caught')
  }
  nearby() {
    const s = this.s
    if (s.hide) return sites[s.hide]
    let best: Site | undefined,
      score = Infinity
    for (const site of Object.values(sites)) {
      if (!possible(s, site)) continue
      const d = distance(site, s.pos)
      if (d > site.radius || Math.abs(site.y - elevation(s.pos.x, s.pos.z) - 1.49) > 2.3) continue
      const facing = Math.cos(Math.atan2(s.pos.x - site.x, s.pos.z - site.z) - s.yaw)
      if (facing < 0.08 && d > 1.16) continue
      if (!clear(s.pos.x, s.pos.z, site.x, site.z, 0.021, site.id)) continue
      if (d - facing < score) {
        score = d - facing
        best = site
      }
    }
    return best
  }
  complete(id: string) {
    const s = this.s
    const first = !has(s, id)
    if (id === 'rear' && s.track === 'front') s.track = ''
    mark(s, id)
    this.world.sync(s.flags)
    if (['grid', 'array', 'west', 'east', 'radio', 'tape'].includes(id)) {
      if (first) {
        this.sound.power()
        if (['west', 'east', 'grid', 'array'].includes(id)) {
          s.battery = Math.min(100, s.battery + 28)
          s.cooldown = 0
        }
        this.emitSound(id === 'west' || id === 'east' ? 'pump' : 'equipment', 23, sites[id])
      }
    } else {
      this.sound.tone(166, 83, 0.24, 0.12)
      this.sound.noise(586, 0.22, 0.32)
    }
    if (['grid', 'radio', 'front', 'west', 'east'].includes(id)) this.radio(id)
    else if (id === 'rear') this.radio('front')
    else this.notify(sites[id].name)
    if (['radio', 'board'].includes(id)) this.sound.horn()
    this.save(true)
  }
  interact(site: Site) {
    const { id, kind } = site,
      s = this.s
    const message = locked(s, id)
    if (message) {
      this.notify(
        this.ui.tr('尚需   |Required   ') +
          message
            .split('~')
            .map((v) => this.ui.tr(v))
            .join(' · '),
        4,
      )
      return
    }
    if (kind === 'pad') {
      this.pause('pad', id)
      return
    }
    if (kind === 'exit') {
      this.pause('confirm', id)
      return
    }
    if (kind === 'cache') {
      if (take(s, id)) {
        this.sound.noise(735, 0.19, 0.32)
        this.notify(this.ui.loot(id))
        this.save()
      } else this.pause('full', id)
      return
    }
    if (kind === 'hide') {
      s.hide = s.hide ? '' : id
      s.torch = 0
      this.velocity.set(0, 0)
      s.crouch = !!s.hide
      this.notify(s.hide ? '藏身中 · 长按 E 离开|Hidden · Hold E to leave' : '已离开藏身处|Out of cover')
      return
    }
    if (kind === 'person') {
      mark(s, 'met' + id)
      this.pause('talk', id)
      this.save()
      return
    }
    if (kind === 'passage') {
      if (!site.to || blocked(site.to.x, site.to.z)) {
        this.notify('出口被挡住|Exit blocked')
        return
      }
      s.pos = { ...site.to }
      s.yaw = id === 'tunnel2' || id === 'down' ? Math.PI : 0
      s.pitch = 0
      s.immune = 3
      this.velocity.set(0, 0)
      this.current = undefined
      this.complete(id)
      this.notify(area(s.pos))
      return
    }
    this.complete(id)
    if (kind === 'doc' || ['array', 'card', 'tape'].includes(id)) this.pause('read', id)
    else if (kind === 'part') this.notify(site.name)
  }
  aid(id: string) {
    const s = this.s
    if (has(s, id)) return
    if (id === 'lin' && !has(s, 'parcel')) return
    if (id === 'mei') {
      if (!s.bag.includes(s.need)) return
      s.bag.splice(s.bag.indexOf(s.need), 1)
    }
    this.complete(id)
    s.hp = Math.min(s.hp + 18, 100)
    this.save(true)
    this.ui.open('talk', id)
  }
  move(dt: number) {
    const key = (k: string) => Number(this.keys.has(k)),
      s = this.s,
      p = s.pos
    s.yaw += dt * 2.24 * (key('ArrowLeft') - key('ArrowRight'))
    s.pitch = T.MathUtils.clamp(s.pitch + dt * 1.4 * (key('ArrowUp') - key('ArrowDown')), -1.32, 1.32)
    const input = new T.Vector2(key('KeyD') - key('KeyA'), key('KeyS') - key('KeyW'))
      .normalize()
      .rotateAround(new T.Vector2(), -s.yaw)
    if (s.stamina > 28) this.tired = false
    const run = (key('ShiftLeft') || key('ShiftRight')) && !this.tired && !s.crouch && input.length() > 0
    s.stamina = T.MathUtils.clamp(s.stamina + (run ? (s.fed > 0 ? -6 : -12) : 8.7) * dt, 0, 100)
    if (s.stamina === 0) this.tired = true
    this.velocity.lerp(
      input.multiplyScalar(s.hide ? 0 : s.crouch ? 1.29 : run ? 4.91 : 2.51),
      1 - Math.exp(-15 * dt),
    )
    const x = p.x,
      z = p.z,
      X = x + this.velocity.x * dt,
      Z = z + this.velocity.y * dt
    if (!blocked(X, z)) p.x = X
    if (!blocked(p.x, Z)) p.z = Z
    const dist = Math.hypot(p.x - x, p.z - z)
    s.stats.metres += dist
    this.foot += dist
    this.stride += dist * 2.28
    if (this.foot > (run ? 1.55 : 1.24)) {
      this.foot = 0
      if (!s.hide) this.emitSound('footstep', run ? 14 : s.crouch ? 1.16 : 5)
      if (!s.crouch) this.sound.step(!!run, zone(p) || elevation(p.x, p.z) > 0 ? 2 : indoors(p) ? 1 : 0)
    }
    const pick = this.nearby()
    if (this.current !== pick) {
      this.progress = 0
      this.current = pick
    }
    this.noise = s.hide ? 0 : this.progress > 0 ? 6 : dist > 0.001 ? (run ? 14 : s.crouch ? 1.16 : 5) : 0
    if (key('KeyE') && pick && !this.held) {
      this.progress += dt / duration(pick)
      if (this.progress >= 1) {
        this.held = true
        this.progress = 0
        this.interact(pick)
      }
    } else this.progress = 0
  }
  tick(dt: number) {
    const s = this.s
    if (this.state !== 'running') return
    s.elapsed += dt
    if (left(s) <= 0) {
      this.finish('late')
      return
    }
    this.noticeTime -= dt
    s.fed -= dt
    s.immune -= dt
    s.cooldown = Math.max(0, s.cooldown - dt)
    this.kick = Math.max(0, this.kick - 2 * dt)
    this.flash = Math.max(0, this.flash - dt * 1.65)
    s.battery = Math.max(0, s.battery - dt * [0, 0.118, 0.308][s.torch])
    if (s.battery <= 0) s.torch = 0
    this.move(dt)
    if (this.state !== 'running') return
    const barricade = this.world.barricade
    barricade.advance(dt, s.pos, this.workers)
    this.weather = Math.floor((s.elapsed + s.weather * 19) / 87) % 4
    let tension = 0
    let signal: { cue: TrackingCue; worker: Worker } | undefined
    let signalDistance = 16
    for (const w of this.workers) {
      w.update(
        dt,
        s,
        this.noise,
        this.workers,
        (n) => this.hurt(n),
        this.sound,
        this.weather === 2 ? 0.63 : 1,
        barricade,
      )
      if (w.state === 'pursue') tension = Math.max(tension, 1 - distance(s.pos, w.pos) / 19)
      const cue = w.tracking?.takeCue()
      if (cue && w.body.visible && !w.stun && s.elapsed >= this.trackingCueAt) {
        const d = distance(s.pos, w.pos)
        if (d < signalDistance && (d < 10 || clear(s.pos.x, s.pos.z, w.pos.x, w.pos.z, 0.08))) {
          signal = { cue, worker: w }
          signalDistance = d
        }
      }
    }
    const parked = barricade.progress === 1 && s.barricade !== 1
    s.barricade = barricade.progress
    if (parked) this.save()
    if (signal) {
      const { cue, worker } = signal
      const angle = Math.atan2(s.pos.x - worker.pos.x, s.pos.z - worker.pos.z)
      this.sound.tracking(cue, signalDistance, -Math.sin(angle + s.yaw))
      this.trackingCue = { cue, until: s.elapsed + 2.6 }
      this.trackingCueAt = s.elapsed + 1.2
    }
    this.pressure = tension
    if (s.elapsed - this.lastSave > 26 && tension < 0.47 && !s.hide && s.hp > 20 && left(s) > 45) this.save()
    s.blackout = Math.max(0, s.blackout - dt)
    const event = (key: number, when: boolean, fn: () => void) => {
      if (when && !s.events.includes(key)) {
        s.events.push(key)
        fn()
      }
    }
    event(0, s.elapsed > s.gust && !has(s, 'cut'), () => {
      mark(s, 'cut')
      this.world.sync(s.flags)
      this.radio('cut')
    })
    event(1, this.weather === 2, () => this.radio('fog'))
    event(2, left(s) < 180, () => this.radio('alarm'))
    event(3, has(s, 'grid') && s.elapsed > s.gust + 112 && this.progress <= 0, () => {
      s.blackout = 18
      this.radio('outage')
    })
  }
  camera() {
    const s = this.s,
      c = this.e.camera,
      u = this.e.uniforms
    if (this.state === 'menu') {
      c.position.set(0, 1.28, 17)
      c.rotation.set(0.045, c.aspect < 1.3 ? 0.125 : 0.266, 0, 'YXZ')
    } else if (this.state === 'won' || this.state === 'late') {
      c.position.set(1, 2.8 + Math.min(6, this.departure * 0.42), -53)
      c.rotation.set(0.164, 0.21 + Math.min(0.85, this.departure * 0.085), 0, 'YXZ')
    } else {
      const amp = this.settings.calm ? 0 : Math.min(1, this.velocity.length() / 4)
      const bob = Math.sin(this.stride * 2) * amp
      c.position.set(s.pos.x, elevation(s.pos.x, s.pos.z) + this.eye + 0.031 * bob, s.pos.z)
      c.rotation.set(
        s.pitch + 0.006 * bob + (this.settings.calm ? 0 : this.kick * 0.039),
        s.yaw,
        0.01 * amp * Math.sin(this.stride),
        'YXZ',
      )
    }
    c.updateMatrixWorld()
    u.torch.value = ['menu', 'won', 'late'].includes(this.state) ? 0 : [0, 0.84, 1.55][s.torch]
    u.pulse.value = this.flash * this.flash * (this.settings.reduce ? 0.27 : 1)
  }
  frame(dt: number) {
    const s = this.s
    if (this.state !== 'paused') {
      this.time += dt
      if (!this.shot) for (let left = dt; left > 0; left -= 1 / 60) this.tick(Math.min(left, 1 / 60))
      const menu = this.state === 'menu'
      if (this.state === 'won' || this.state === 'late') this.departure += dt
      this.eye = T.MathUtils.damp(this.eye, s.crouch ? 1.04 : 1.64, 11, dt)
      if (!this.shot) this.camera()
      const p = this.e.camera.position
      const inside = !menu && indoors(p)
      const rainfall = (this.rainfall = T.MathUtils.damp(
        this.rainfall,
        menu ? 1 : [1, 0.44, 0.28, 0.08][this.weather],
        0.61,
        dt,
      ))
      const u = this.e.uniforms
      u.shelter.value = T.MathUtils.damp(u.shelter.value, +inside, 6, dt)
      u.haze.value = T.MathUtils.damp(
        u.haze.value,
        inside ? 0.56 : menu ? 1 : [1, 0.78, 1.84, 0.56][this.weather],
        0.54,
        dt,
      )
      this.weatherFX(this.time, this.settings.reduce, () => this.sound.thunder(), rainfall, inside)
      if (menu) {
        this.titleWorker.animate(this.time, 0, dt)
        this.titleFX(this.time, [false, false], 0)
      } else {
        this.world.departure = this.departure
        this.world.update(this.time, p, s.flags, s.blackout > 0)
      }
      let motor = 0,
        pan = 0
      if (!menu && !zone(p))
        for (const id of ['west', 'east', 'grid']) {
          const source = sites[id],
            gain = 1 - distance(p, source) / 16
          if (gain > motor && has(s, id) && !(s.blackout > 0 && id === 'grid')) {
            motor = gain
            pan = Math.sin(Math.atan2(source.x - p.x, p.z - source.z) + s.yaw)
          }
        }
      this.sound.ambient(
        this.time,
        inside,
        motor,
        rainfall,
        this.pressure,
        1 - s.stamina / 100,
        Math.max(0, (-p.z - 44) / 32),
        pan,
      )
      if (this.state === 'running' && !this.shot) this.ui.hud()
    }
    if (this.state === 'running' && !this.shot && this.settings.adaptive && dt > 0) {
      this.sample += dt
      this.frames++
      if (this.sample > 2.5) {
        const fps = this.frames / this.sample
        const scale = T.MathUtils.clamp(this.e.adaptive + (fps < 46 ? -0.09 : fps > 57 ? 0.025 : 0), 0.68, 1)
        if (scale !== this.e.adaptive) {
          this.e.adaptive = scale
          this.e.resize()
        }
        this.frames = this.sample = 0
      }
    }
    this.arms.update(this, dt)
    this.e.render(this.time)
    this.arms.hide()
  }
}
