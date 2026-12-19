export const waterfrontViews = {
  exit: [1, 1.64, 46, -1.56, 0.085],
  crossing: [21, 1.64, 53, -1.61, 0.075],
  junction: [33, 1.64, 60, -1.16, 0.08],
  mart: [45, 1.64, 63, -0.12, 0.12],
  corner: [53, 1.64, 60, -0.83, 0.09],
  street: [75, 1.64, 51, 2.01, 0.13],
  gutter: [42.6, 1.29, 60.3, -0.21, -0.51],
  facade: [70, 1.64, 55, 0, 0.17],
  window: [68, 1.64, 46.3, 0.55, 0.02],
  entrance: [70, 1.64, 45.8, 0.16, 0.01],
  aisle: [69.6, 1.64, 41, 0.27, -0.04],
  receipt: [64.36, 1.5, 41.27, 0.18, -0.4],
  turn: [64.7, 1.64, 38.86, -0.72, 0.01],
  cold: [69.41, 1.64, 34.2, 0.2, 0.02],
  skyline: [61, 1.64, 49, 3.04, 0.19],
}

// Keep one continuous Story 650 run. Drive movement through collision and AI
// ticks, pausing at each prompt to hold the browser's E key and render the HUD.
export async function checkWaterfront(page, out) {
  await page.evaluate(() => {
    game.shot = false
    game.start(0, 650)
    game.settings.preset = 2
    game.apply()
    document.querySelector('#hud').hidden = false
    const { blocked, clear, obstacles, sites } = layout
    for (const [x, z] of [
      [46, 55],
      [70, 44],
    ]) {
      if (blocked(x, z) || !clear(x, z + 2, x, z - 2)) throw Error('blocked door ' + x)
      for (const side of [-1, 1]) {
        const X = x + 3 * side
        if (!blocked(X, z) || clear(X, z + 2, X, z - 2)) throw Error('missing glass collider ' + X)
      }
    }
    for (const id of ['belt', 'receipt', 'parcel', 'ice46', 'drugs46', 'ice70', 'drugs70']) {
      const { x, z } = sites[id]
      if (!obstacles.some((o) => o.id === id && o.x === x && o.z === z))
        throw Error('footprint mismatch ' + id)
    }
  })
  const log = []
  const corner = [21, 53],
    approach = [35, 59]
  for (const target of [
    'log',
    'office',
    'card',
    'front',
    corner,
    approach,
    [70, 48],
    'receipt',
    'parcel',
    'ice70',
    'drugs70',
    approach,
    corner,
    approach,
    [46, 58],
    'belt',
    'ice46',
    'drugs46',
    'east',
  ]) {
    const step = await page.evaluate((target) => {
      const { distance, sites, clear } = layout,
        s = game.s
      const id = typeof target === 'string' ? target : ''
      const destination = id ? sites[id] : { x: target[0], z: target[1] }
      const line = path(s.pos, destination, 0.41, id ? destination.radius - 0.24 : 0.4)
      const aim = (p) => (s.yaw = Math.atan2(s.pos.x - p.x, s.pos.z - p.z))
      const tick = () => {
        if (game.state !== 'running') throw Error(game.state + ' on approach to ' + target)
        if (
          !s.cooldown &&
          s.battery > 9 &&
          game.workers.some(
            (o) => distance(o.pos, s.pos) < 4 && clear(o.pos.x, o.pos.z, s.pos.x, s.pos.z, 0.08),
          )
        )
          game.pulse()
        game.tick(1 / 60)
      }
      if (!line.length && distance(s.pos, destination) > (id ? destination.radius : 0.4))
        throw Error('path ' + target)
      let ticks = 0
      for (const p of line) {
        game.keys.add('KeyW')
        game.keys.add('ShiftLeft')
        while (distance(s.pos, p) > 0.13) {
          if (++ticks > 6000) throw Error('stuck ' + target)
          if (distance(s.pos, p) < 0.8) game.keys.delete('ShiftLeft')
          aim(p)
          tick()
        }
        game.keys.clear()
        for (let i = 0; i < 16; i++) tick()
      }
      aim(destination)
      s.pitch = id === 'receipt' ? -0.26 : -0.08
      game.frame(1 / 60)
      if (id && game.nearby()?.id !== id) throw Error('prompt ' + id + ' at ' + JSON.stringify(s.pos))
      return { id: id || target, pos: s.pos, metres: s.stats.metres, hp: s.hp }
    }, target)
    log.push(step)
    if (typeof target !== 'string') continue
    await page.keyboard.down('e')
    await page.evaluate(() => {
      for (let i = 0; i < 240 && game.progress < 0.6; i++) game.frame(1 / 60)
      if (game.progress < 0.6 || game.progress >= 1) throw Error('interaction progress ' + game.progress)
    })
    await page.screenshot({ path: out + target + '-hold.png' })
    await page.evaluate(() => {
      for (let i = 0; i < 240 && game.state === 'running' && !game.held; i++) game.frame(1 / 60)
    })
    await page.keyboard.up('e')
    if (target === 'receipt') await page.screenshot({ path: out + 'read.png' })
    await page.evaluate((id) => {
      const s = game.s
      if (game.ui.panel === 'pad') {
        for (const digit of s.codes[id]) game.ui.number(digit)
        game.ui.number('go')
      }
      if (id === 'receipt' && game.ui.panel !== 'read') throw Error('receipt did not open')
      if (game.state === 'paused') game.resume()
      game.frame(0)
      if (!s.flags.includes(id)) throw Error('not completed ' + id)
      if (
        (id === 'parcel' || id === 'belt') &&
        w.group.getObjectByName(id === 'belt' ? 'FanBelt' : 'ColdParcel').visible
      )
        throw Error('item still visible: ' + id)
    }, target)
  }
  return log
}
