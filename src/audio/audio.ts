// Web Audio only. All transients and ambient sounds share a generated noise source.
import type { TrackingCue } from '../gameplay/tracking'

export class Sound {
  rain?: GainNode
  verb?: GainNode
  roof?: GainNode
  beat = 0
  breath = 0
  ctx?: AudioContext
  master?: GainNode
  wind?: BiquadFilterNode
  buffer?: AudioBuffer
  machinery?: StereoPannerNode
  hum?: GainNode
  volume = 0.6
  muted = false
  init() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    this.master = c.createGain()
    this.setVolume()
    const compressor = c.createDynamicsCompressor()
    this.master.connect(compressor).connect(c.destination)
    const ir = c.createBuffer(2, c.sampleRate * 1.25, c.sampleRate)
    for (let i = 0; i < 2; i++) {
      const f = ir.getChannelData(i)
      for (let n = 0; n < f.length; n++) f[n] = (Math.random() * 2 - 1) * Math.pow(1 - n / f.length, 4)
    }
    this.verb = c.createGain()
    this.verb.gain.value = 0
    const reverb = c.createConvolver()
    reverb.buffer = ir
    this.verb.connect(reverb).connect(this.master)
    this.rain = c.createGain()
    this.rain.connect(this.master)
    this.roof = c.createGain()
    this.roof.gain.value = 0.001
    this.roof.connect(this.master)
    this.buffer = c.createBuffer(2, c.sampleRate * 6, c.sampleRate)
    for (let j = 0; j < 2; j++) {
      const signal = this.buffer.getChannelData(j)
      for (let i = 0; i < signal.length; i++) signal[i] = Math.random() * 2 - 1
      for (let k = 0; k < 1600; k++) {
        const i = Math.floor(Math.random() * (signal.length - 950))
        const freq = 0.21 + Math.random() * 0.54
        for (let n = 0; n < 940; n++) signal[i + n] += Math.sin(freq * n) * Math.exp(-n / 166) * 0.49
      }
    }
    this.wind = this.noise(1450, 0.21, 0, 'lowpass')
    this.noise(5550, 0.059, 0, 'highpass')
    this.noise(209, 0.32, 0, 'lowpass')
    this.noise(2430, 0.091, 0, 'bandpass', 0, this.roof)
    this.hum = c.createGain()
    this.hum.gain.value = 0
    this.machinery = c.createStereoPanner()
    this.hum.connect(this.machinery).connect(this.master)
    for (const f of [51, 101.5, 150.7]) {
      const oscillator = c.createOscillator()
      oscillator.frequency.value = f
      oscillator.connect(this.hum)
      oscillator.start()
    }
    void c.resume()
  }
  setVolume() {
    if (this.ctx) this.master!.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.035)
  }
  ambient(
    t: number,
    inside: boolean,
    motor: number,
    rainfall = 1,
    threat = 0,
    fatigue = 0,
    shore = 0,
    motorPan = 0,
  ) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.verb!.gain.setTargetAtTime(inside ? 0.226 : 0.018, now, 0.23)
    this.rain!.gain.setTargetAtTime((inside ? 0.34 : 1) * (0.19 + 0.8 * rainfall), now, 0.74)
    this.roof!.gain.setTargetAtTime(inside ? rainfall : 0.001, now, 0.23)
    if (now > this.breath && fatigue > 0.38) {
      this.noise(720, 0.036 + fatigue * 0.076, 0.88)
      this.breath = now + 2.18 - fatigue * 1.22
    }
    if (now > this.beat) {
      this.beat = now + (threat > 0.48 ? 1.64 : 4.72)
      if (shore > 0.1) this.noise(354, shore * 0.31, 4.91, 'lowpass')
      if (Math.sin(t * 0.091) > -0.42 || threat > 0.3) {
        const base = [55, 49, 41.2, 46.25][Math.floor(t / 13) % 4]
        this.tone(base, base * 0.997, 7, 0.058, 'triangle', 0, 1.2)
        this.tone(base * 1.493, base * 1.511, 6, 0.027, 'sine', 0.62, 1.52)
        if (threat > 0.3) this.tone(85, 33, 0.64, threat * 0.149, 'sine', 0.17)
      }
      if (Math.sin(t * 0.84) > 0.81)
        this.tone(inside ? 309 : 203, inside ? 86 : 286, 2.35, 0.021, 'triangle', 0.08, 0.49)
    }
    this.wind!.frequency.setTargetAtTime(
      inside ? 530 : 1550 + 390 * Math.sin(t * 0.61) + 248 * Math.sin(t * 0.94),
      now,
      0.16,
    )
    this.machinery!.pan.setTargetAtTime(motorPan, now, 0.12)
    this.hum!.gain.setTargetAtTime(motor * 0.051, now, 0.12)
  }
  noise(
    freq: number,
    amp: number,
    duration: number,
    type: BiquadFilterType = 'bandpass',
    delay = 0,
    bus?: AudioNode,
  ) {
    const c = this.ctx!,
      start = c.currentTime + delay
    const src = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      gain = c.createGain()
    src.buffer = this.buffer!
    src.loop = true
    filter.type = type
    filter.frequency.value = freq
    src
      .connect(filter)
      .connect(gain)
      .connect(bus ?? (duration ? this.master! : this.rain!))
    if (duration && !bus) gain.connect(this.verb!)
    if (duration) {
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(amp, start + 0.013)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    } else gain.gain.value = amp
    src.start(start, Math.random() * 4)
    if (duration) src.stop(start + duration + 0.1)
    return filter
  }
  tone(
    f: number,
    end: number,
    length: number,
    amp: number,
    type: OscillatorType = 'sine',
    delay = 0,
    attack = 0.012,
    pan = 0,
  ) {
    if (!this.ctx) return
    const c = this.ctx,
      start = c.currentTime + delay
    const o = c.createOscillator(),
      g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, start)
    o.frequency.exponentialRampToValueAtTime(end, start + length)
    g.gain.setValueAtTime(0.00001, start)
    g.gain.linearRampToValueAtTime(amp, start + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, start + length)
    const p = c.createStereoPanner()
    p.pan.value = pan
    o.connect(g).connect(p).connect(this.master!)
    p.connect(this.verb!)
    o.start(start)
    o.stop(start + length + 0.01)
  }
  call(k: number, d: number, pan: number) {
    const f = [87, 176, 54, 302, 66][k]
    const a = Math.min(1, 4 / d)
    this.tone(f, f * 0.45, 1.76, 0.057 * a, 'sawtooth', 0, 0.17, pan)
    this.tone(f * 1.13, f * 0.83, 1.41, 0.14 * a, 'triangle', 0.16, 0.14, pan)
    this.noise(f * 3, 0.16 * a, 1.17)
  }
  tracking(cue: TrackingCue, distance: number, pan: number) {
    const volume = Math.min(1, 5 / Math.max(1, distance))
    if (cue === 'pump') {
      this.tone(106, 72, 0.31, volume * 0.089, 'triangle', 0, 0.045, pan)
      this.tone(83, 52, 0.42, volume * 0.08, 'triangle', 0.22, 0.05, pan)
    } else if (cue === 'listen') {
      this.tone(318, 425, 0.11, volume * 0.08, 'triangle', 0, 0.016, pan)
      this.tone(424, 305, 0.17, volume * 0.07, 'triangle', 0.14, 0.025, pan)
    } else {
      this.tone(76, 51, 0.62, volume * 0.095, 'sawtooth', 0, 0.15, pan)
      this.tone(118, 77, 0.54, volume * 0.076, 'triangle', 0.24, 0.15, pan)
    }
  }
  pursuit(cue: 'charge' | 'brace' | 'shove', pan: number) {
    if (cue === 'charge') {
      this.tone(240, 550, 0.27, 0.13, 'triangle', 0, 0.04, pan)
      this.tone(420, 670, 0.23, 0.12, 'sawtooth', 0.33, 0.036, pan)
    } else if (cue === 'brace') {
      this.tone(112, 53, 0.54, 0.18, 'sawtooth', 0, 0.085, pan)
      this.tone(90, 53, 0.39, 0.16, 'triangle', 0.56, 0.055, pan)
    } else if (this.ctx) {
      this.noise(370, 0.16, 0.42)
      this.tone(168, 63, 0.35, 0.13, 'triangle', 0, 0.02, pan)
    }
  }
  radio() {
    this.noise(2345, 0.114, 1.84)
    for (let i = 0; i < 6; i++)
      this.tone(i % 2 ? 880 : 622, i % 2 ? 880 : 622, 0.16, 0.078, 'sine', i * 0.132)
  }
  step(fast: boolean, surface = 0) {
    if (surface) {
      this.noise(surface === 2 ? 792 : 215, fast ? 0.18 : 0.107, 0.33)
      this.tone(surface === 2 ? 311 : 154, 69, 0.233, 0.073, 'triangle')
      return
    }
    this.noise(327, 0.28, 0.31)
    this.noise(1650 + Math.random() * 1300, fast ? 0.19 : 0.12, 0.266, 'bandpass', 0.04)
    this.tone(126, 46, 0.135, 0.1)
  }
  groan(d: number) {
    const a = Math.min(1, 4 / d)
    this.tone(88, 41, 1.55, 0.054 * a, 'sawtooth', 0, 0.22)
    this.tone(101, 55, 1.41, 0.082 * a, 'triangle', 0.04, 0.21)
    this.noise(345, 0.22 * a, 0.98)
  }
  hurt() {
    this.noise(355, 0.64, 0.36)
    this.tone(185, 30, 0.46, 0.47, 'triangle')
    this.tone(73, 49, 0.51, 0.27, 'sine', 0.21)
  }
  pulse() {
    this.noise(2100, 0.3, 1.11)
    this.tone(78, 1290, 0.43, 0.42)
    this.tone(910, 101, 1.32, 0.16, 'triangle', 0.04)
  }
  power() {
    this.noise(540, 0.6, 0.41)
    this.tone(31, 129, 1.63, 0.28, 'triangle', 0.07, 0.29)
    this.tone(493, 493, 0.61, 0.124, 'sine', 0.31)
    this.tone(740, 740, 1.24, 0.115, 'sine', 0.47)
  }
  horn() {
    for (const f of [98, 98.63, 146.8, 196.1, 244.7, 294.3])
      this.tone(f, f * 0.984, 5.2, 0.11, 'triangle', 0.12, 0.45)
  }
  thunder() {
    if (!this.ctx) return
    this.noise(505, 0.42, 1.1, 'lowpass', 0.49)
    for (let i = 0; i < 6; i++)
      this.noise(76 + Math.random() * 101, 1.47 - i * 0.143, 4.2, 'lowpass', 0.51 + i * 0.346)
    this.tone(55, 25, 4, 0.16, 'sine', 0.53, 0.2)
  }
}
