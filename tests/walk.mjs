// Walk using the actual collision, perception, interaction and damage ticks.
// Only time and control inputs are driven from the test. No position jumps.
export function crossing({ seed, ending, difficulty = 0, walking = false, alternate = false }) {
  const g = window.game
  const { sites, distance, zone, blocked, clear } = layout
  g.start(difficulty, seed)
  const s = g.s,
    trace = []
  const tick = () => {
    if (g.state !== 'running') throw Error(g.state + ' at ' + JSON.stringify(s.pos))
    if (s.hp <= 62 && s.bag.includes('kit')) g.consume('kit')
    if (s.battery < 20 && s.bag.includes('cell')) g.consume('cell')
    if (
      !s.cooldown &&
      s.battery >= 9 &&
      g.workers.some(
        (w) =>
          w.stun <= 0.1 && distance(w.pos, s.pos) < 4.3 && clear(s.pos.x, s.pos.z, w.pos.x, w.pos.z, 0.08),
      )
    )
      g.pulse()
    g.tick(1 / 24)
  }
  const aim = (p) => (s.yaw = Math.atan2(s.pos.x - p.x, s.pos.z - p.z))
  function walk(id) {
    const site = sites[id]
    if (zone(s.pos) !== zone(site)) throw Error('different layer')
    const ok = (p) => distance(site, p) < site.radius - 0.11 && clear(p.x, p.z, site.x, site.z, 0.03, id)
    let line = path(s.pos, site, 0.41, site.radius - 0.24)
    if (!ok(line.at(-1) ?? s.pos)) {
      for (let i = 0; i < 12; i++) {
        const x = site.x + Math.sin((i * Math.PI) / 6) * 1.85,
          z = site.z + Math.cos((i * Math.PI) / 6) * 1.85
        if (blocked(x, z, 0.42)) continue
        const alt = path(s.pos, { x, z }, 0.41, 0.92)
        if (alt.length && ok(alt.at(-1))) {
          line = alt
          break
        }
      }
    }
    if (!line.length && !ok(s.pos)) throw Error('no path to ' + id)
    let steps = 0
    for (const node of line) {
      g.keys.add('KeyW')
      if (!walking) g.keys.add('ShiftLeft')
      while (distance(s.pos, node) > 0.13) {
        if (steps++ > 2600)
          throw Error('stuck ' + JSON.stringify(s.pos) + ' moving to ' + JSON.stringify(node))
        aim(node)
        if (distance(s.pos, node) < 0.75) g.keys.delete('ShiftLeft')
        tick()
      }
      g.keys.clear()
      for (let j = 0; j < 6; j++) tick()
    }
    aim(site)
    if (g.nearby()?.id !== id) throw Error('prompt ' + g.nearby()?.id + ' at ' + JSON.stringify(s.pos))
    g.keys.add('KeyE')
    for (let j = 0; j < 95 && !g.held && g.state === 'running'; j++) tick()
    g.keys.clear()
    g.held = false
    if (g.ui.panel === 'pad') {
      for (const n of s.codes[id]) g.ui.number(n)
      g.ui.number('go')
    }
    if (g.ui.panel === 'talk') g.aid(id)
    if (g.ui.panel === 'confirm') document.getElementById('depart').click()
    if (g.state === 'paused') g.resume()
    if (!s.flags.includes(id) && id !== 'leave') throw Error('inactive ' + id + ' ' + g.notice)
    trace.push([id, Math.round(s.hp), Math.floor(s.elapsed)])
  }
  const route = alternate
    ? [
        'log',
        'office',
        'card',
        'staff',
        'rear',
        'belt',
        'receipt',
        'parcel',
        'east',
        'chart',
        'food',
        'mei',
        'bandage',
        'tape',
        'tunnel2',
        'tunnelDoc',
        'backWest',
        'orders',
        'fuse',
        'supply',
        'west',
        'manifest',
        'grid',
        'key',
        'lin',
        'vault',
        'memo',
        'upgrade',
        'array',
        'watch',
        'climb',
        'radio',
        'keeper',
        'down',
        'board',
        'ledger',
        'ashore',
        'board',
        'bridge',
        'leave',
      ]
    : [
        'log',
        'office',
        'card',
        'staff',
        'front',
        'belt',
        ...(ending >= 1 ? ['parcel', 'lin'] : []),
        'array',
        ...(ending === 3 ? ['key', 'vault', 'memo', 'upgrade'] : []),
        'orders',
        'supply',
        'fuse',
        'west',
        ...(ending === 3 ? ['manifest'] : []),
        'tunnel',
        ...(ending === 3 ? ['tunnelDoc'] : []),
        'backEast',
        'tape',
        'bandage',
        ...(ending >= 2 ? ['food', 'mei'] : []),
        'east',
        'grid',
        'climb',
        'radio',
        'keeper',
        'down',
        'board',
        ...(ending === 3 ? ['ledger'] : []),
        'bridge',
        'leave',
      ]
  for (const id of route) {
    try {
      walk(id)
    } catch (e) {
      return { seed, id, error: String(e), trace }
    }
  }
  return {
    seed,
    difficulty,
    walking,
    alternate,
    trace,
    hp: s.hp,
    state: g.state,
    title: document.getElementById('message')?.textContent,
    seconds: s.elapsed,
    metres: s.stats.metres,
  }
}
