// Browser-side, 48 kHz. Schedule each logged Game sound at the same sample
// as its source frame. Nothing is routed to a microphone or system capture.
export async function mix({ duration, events }) {
  const { Sound } = await import('/src/audio/audio.ts')
  const rate = 48000
  let seed = 650
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const render = async (session) => {
    const ctx = new OfflineAudioContext(2, duration * rate, rate)
    let time = 0
    // Sound schedules relative to AudioContext.currentTime. Use the edit clock
    // while building its graph, then let Web Audio render the real node chain.
    const Runtime = window.AudioContext
    window.AudioContext = class {
      constructor() {
        return ctx
      }
    }
    Object.defineProperty(ctx, 'currentTime', { configurable: true, get: () => time })
    ctx.resume = async () => {}
    const sound = new Sound()
    sound.volume = 0.72
    try {
      sound.init()
      session(sound, (t) => (time = t), ctx)
    } finally {
      delete ctx.currentTime
      window.AudioContext = Runtime
    }
    const buffer = await ctx.startRendering()
    const output = new Float32Array(buffer.length * 2)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      data.forEach((x, i) => (output[i * 2 + ch] = x))
    }
    const bytes = new Uint8Array(output.buffer)
    let binary = ''
    for (let k = 0; k < bytes.length; k += 16384)
      binary += String.fromCharCode(...bytes.subarray(k, k + 16384))
    return btoa(binary)
  }
  window.stems = {}
  window.stems.game = await render((s, at, c) => {
    // Duck the weather bed under small indoor sounds and the final PA cue.
    // Use a bus so ambient() can still set the game's own shelter envelopes.
    const weather = c.createGain()
    for (const node of [s.rain, s.roof]) {
      node.disconnect(s.master)
      node.connect(weather)
    }
    weather.connect(s.master)
    for (const [t, level] of [
      [0, 0.92],
      [0.72, 0.84],
      [1.4, 0.7],
      [3.68, 0.85],
      [4.29, 0.61],
      [8.31, 0.58],
      [9.26, 0.91],
      [11.28, 0.84],
      [11.68, 0.44],
      [14.74, 0.42],
      [15.5, 0.91],
      [20.94, 0.78],
      [22.98, 0.69],
      [23.73, 0.48],
      [24.7, 0.84],
      [26.89, 0.96],
      [27.61, 0.48],
      [29.4, 0.37],
      [31.84, 0.51],
      [32.2, 0.76],
      [35.2, 0.48],
    ]) {
      weather.gain.linearRampToValueAtTime(level, t)
    }
    // Split the procedural underscoring from the ambience. Keep rain, roof,
    // reverb, dynamic filters, breath and action cues on the production track.
    s.beat = Infinity
    for (const [frame, method, ...args] of events) {
      at(frame / 30)
      if (method === 'radio') continue // omit gate notifications at new shot starts
      if (method === 'call' && (frame < 339 || frame >= 810)) continue
      if (method === 'thunder' && (frame < 450 || frame >= 810)) continue
      s[method](...args)
    }
    at(0.06)
    s.noise(298, 0.24, 4.9, 'lowpass')
    at(0.59)
    // Distant first blast, with a pair of quieter reflections off the quay.
    const tone = s.tone.bind(s)
    s.tone = (f, end, len, amp, type, delay, attack) => {
      tone(f, end, len, amp * 0.55, type, delay, attack, -0.23)
      tone(f, end, len, amp * 0.18, 'sine', delay + 0.37, attack + 0.12, 0.66)
      tone(f, end, len, amp * 0.09, 'sine', delay + 0.69, attack + 0.17, -0.72)
    }
    s.horn()
    s.tone = tone
    if (duration < 9) return
    at(8.73)
    s.noise(2450, 0.115, 0.81)
    s.tone(672, 672, 0.31, 0.041, 'sine', 0.09)
    s.tone(502, 502, 0.49, 0.035, 'sine', 0.32)
    // Foley for the boots crossing the warehouse, followed by dockside swell.
    for (const t of [11.37, 12.12, 12.87, 13.62, 14.36]) {
      at(t)
      s.step(true, 1)
    }
    at(20.38)
    s.noise(243, 0.42, 6.5, 'lowpass')
    at(27)
    s.noise(328, 0.36, 5.8, 'lowpass')
    at(27.58)
    s.noise(2010, 0.09, 0.55)
    s.tone(672, 672, 0.32, 0.056, 'sine', 0.07)
    s.tone(502, 501, 0.85, 0.049, 'sine', 0.31)
    at(32.03)
    s.horn()
  })
  window.stems.score = await render((s, at, c) => {
    s.rain.gain.value = s.roof.gain.value = 0
    s.verb.gain.value = 0.11
    // A detuned fifth, a falling two-note PA motif and an accelerating low ostinato.
    const chord = (t, f, length, level) => {
      at(t)
      for (const [r, v, pan] of [
        [1, 1, 0],
        [1.006, 0.5, -0.41],
        [1.5, 0.48, 0.34],
        [3.01, 0.17, -0.48],
        [4.01, 0.09, 0.6],
      ])
        s.tone(f * r, f * r * 0.988, length, level * v, r === 1 ? 'triangle' : 'sine', 0, length * 0.36, pan)
    }
    const hit = (t, f, level) => {
      at(t)
      s.tone(f * 2.3, f * 0.68, 0.78, 0.21 * level, 'sine', 0, 0.009)
      s.tone(f, f * 0.97, 1.21, 0.111 * level, 'triangle', 0.024, 0.04)
      s.noise(154, 0.71 * level, 0.7, 'lowpass')
      s.noise(768, 0.128 * level, 0.38, 'bandpass', 0.039)
    }
    const swell = (t, d, f, gain, pan) => {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        g = c.createGain(),
        p = c.createStereoPanner()
      source.buffer = s.buffer
      filter.type = 'bandpass'
      filter.Q.value = 2.7
      filter.frequency.setValueAtTime(f / 4, t)
      filter.frequency.exponentialRampToValueAtTime(f, t + d)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(gain, t + d * 0.95)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.32)
      p.pan.setValueAtTime(-pan, t)
      p.pan.linearRampToValueAtTime(pan, t + d)
      source.connect(filter).connect(g).connect(p).connect(s.master)
      source.start(t, 0, d + 0.35)
    }
    chord(0.52, 49, 4.5, 0.078)
    swell(2.65, 1.34, 560, 0.18, 0.5)
    hit(4, 49, 0.68)
    chord(4, 46.25, 4.5, 0.102)
    at(4.29)
    s.tone(391.99, 390.9, 3.49, 0.029, 'sine', 0, 0.11, -0.45)
    s.tone(293.66, 292.1, 3.43, 0.027, 'sine', 0.78, 0.07, 0.45)
    if (duration < 9) return
    swell(7.49, 0.79, 1160, 0.14, 0.56)
    hit(8.99, 41.2, 0.75)
    chord(8.61, 41.2, 2.92, 0.11)
    // Leave the first warehouse footsteps exposed.
    swell(13.62, 1.37, 925, 0.34, -0.66)
    for (const [t, f] of [
      [15, 49],
      [17, 46.25],
      [18.8, 41.2],
      [21, 49],
      [712 / 30, 46.25],
      [25.4, 41.2],
    ]) {
      hit(t, f, 1)
      chord(t, f, 2.45, 0.108)
    }
    for (const t of [
      15.95, 16.47, 17.91, 18.36, 19.54, 20.28, 20.65, 21.6, 22.2, 22.8, 23.1, 24, 24.48, 24.96, 25.75, 26.09,
      26.4, 26.69,
    ]) {
      at(t)
      s.tone(123.47, 49, 0.35, 0.099, 'triangle', 0, 0.022)
      s.tone(196, 196, 0.39, 0.031, 'sine', 0.02, 0.031, (t % 1) - 0.5)
    }
    // Let the two pitches of the public-address chime drift together as
    // the beacon passes. Carry the upper partials across the cut to the run.
    at(17.29)
    s.tone(195.5, 197.4, 5.9, 0.052, 'triangle', 0, 2.63, -0.69)
    s.tone(196.8, 195.1, 6.68, 0.042, 'sine', 0.09, 2.51, 0.67)
    s.tone(292.9, 295.6, 4.38, 0.026, 'sine', 1.6, 1.19, 0.39)
    swell(18.71, 1.37, 2104, 0.146, 0.86)
    swell(24.33, 2.62, 1630, 0.29, -0.84)
    // No music under the final warning. Let rain fill the last second.
    hit(32, 49, 1.23)
    chord(32.05, 49, 3.91, 0.098)
    at(32.18)
    s.tone(392, 390, 2.76, 0.032, 'sine', 0, 0.14, 0.41)
    s.tone(293.66, 292, 2.92, 0.024, 'sine', 0.59, 0.16, -0.5)
  })
}
