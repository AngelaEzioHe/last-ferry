import { blocked, clear, distance, zone, type Pos } from '../world/layout'
import type { Worker } from './infected'

export type NoiseSource = 'footstep' | 'equipment' | 'pump' | 'pulse'
export type TrackingCue = 'pump' | 'listen' | 'search'

const priority: Record<NoiseSource, number> = { footstep: 0, equipment: 1, pump: 2, pulse: 3 }
const profiles = {
  0: { hearing: 1, search: 3.5, investigate: 4.5 },
  3: { hearing: 1.85, search: 2.5, investigate: 4 },
  4: { hearing: 0.72, search: 11, investigate: 3.5 },
} as const

type TrackedType = keyof typeof profiles

export class Tracking {
  private lastSeen?: Pos
  private lastNoise?: { origin: Pos; source: NoiseSource; time: number }
  private sweep = 0
  private sweepAt = 0
  private cueAt = 0
  private pendingCue?: TrackingCue

  constructor(private type: TrackedType) {}

  get hearingReach() {
    return this.lastNoise?.source === 'pump' || this.lastNoise?.source === 'equipment' ? 2.1 : 0.95
  }

  reset() {
    this.lastSeen = this.lastNoise = this.pendingCue = undefined
    this.sweep = this.sweepAt = this.cueAt = 0
  }

  hear(worker: Worker, origin: Pos, range: number, source: NoiseSource, time: number) {
    if (worker.stun || worker.state === 'pursue' || zone(origin) !== zone(worker.pos)) return
    if (worker.state === 'search' && source !== 'pulse') return
    const last = this.lastNoise
    if (
      last?.source === source &&
      distance(last.origin, origin) < 0.85 &&
      time - last.time < (source === 'footstep' ? 0.5 : 2.4)
    )
      return

    const d = distance(worker.pos, origin)
    let reach = range * (source === 'footstep' ? profiles[this.type].hearing : this.type === 4 ? 0.76 : 1)
    if (source === 'pump' && this.type === 0) reach *= 1.12
    if (d > reach) return
    if (!clear(worker.pos.x, worker.pos.z, origin.x, origin.z, 0.08)) reach *= source === 'pump' ? 0.7 : 0.53
    if (d > reach) return

    if (last && worker.state === 'investigate' && worker.memory > 0) {
      if (priority[source] < priority[last.source]) return
      if (
        priority[source] === priority[last.source] &&
        source !== 'footstep' &&
        d >= distance(worker.pos, last.origin)
      )
        return
    }
    worker.goal = { x: origin.x, z: origin.z }
    worker.state = 'investigate'
    worker.memory = source === 'pump' && this.type === 0 ? 5.2 : profiles[this.type].investigate
    worker.delay = 0
    this.lastNoise = { origin: worker.goal, source, time }
    if (this.type === 0 && source === 'pump') this.signal('pump', time)
    if (this.type === 3 && source === 'footstep') this.signal('listen', time)
  }

  observe(worker: Worker, sighted: Pos | undefined, time: number) {
    if (worker.stun && worker.state !== 'pursue') return
    if (sighted) {
      worker.state = 'pursue'
      this.lastSeen = worker.goal = { x: sighted.x, z: sighted.z }
      worker.memory = profiles[this.type].search
      return
    }
    if (worker.state === 'pursue') {
      const anchor = this.lastSeen
      if (!anchor) {
        this.returnHome(worker)
        return
      }
      worker.state = 'search'
      worker.goal = anchor
      worker.memory = profiles[this.type].search
      this.sweep = 0
      this.sweepAt = time + 0.8
      if (this.type === 4) this.signal('search', time)
      return
    }
    if (worker.state === 'search') {
      if (worker.memory <= 0) this.returnHome(worker)
      else if (
        this.type === 4 &&
        this.lastSeen &&
        time >= this.sweepAt &&
        (distance(worker.pos, worker.goal) < 0.65 || worker.target === worker.home)
      ) {
        this.searchNearby(worker, this.lastSeen)
        this.sweepAt = time + 0.85
      }
    } else if (worker.state === 'investigate' && worker.memory <= 0) {
      this.returnHome(worker)
    } else if (worker.state === 'return' && distance(worker.pos, worker.home) < 0.65) {
      worker.state = 'patrol'
      worker.memory = 0
    }
  }

  returnHome(worker: Worker) {
    this.lastSeen = undefined
    worker.state = 'return'
    worker.goal = worker.home
    worker.memory = 0
  }

  takeCue() {
    const cue = this.pendingCue
    this.pendingCue = undefined
    return cue
  }

  private signal(cue: TrackingCue, time: number) {
    if (time < this.cueAt) return
    this.pendingCue = cue
    this.cueAt = time + 2.8
  }

  private searchNearby(worker: Worker, anchor: Pos) {
    for (let i = 0; i < 6; i++) {
      const step = this.sweep++
      const angle = step * 2.4
      const reach = step % 2 ? 2.65 : 1.55
      const x = anchor.x + Math.cos(angle) * reach
      const z = anchor.z + Math.sin(angle) * reach
      if (!blocked(x, z, worker.radius) && clear(anchor.x, anchor.z, x, z, worker.radius)) {
        worker.goal = { x, z }
        return
      }
    }
  }
}
