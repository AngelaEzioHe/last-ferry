/// <reference types="vite/client" />
import './ui/style.css'
import { Engine } from './graphics/render'
import { loadModels } from './graphics/models'
import { Game } from './gameplay/game'
import { loading } from './ui/ui'
import * as layout from './world/layout'
import { path } from './world/path'
async function main() {
  loading(0)
  const e = new Engine()
  await loadModels(loading)
  const game = new Game(e)
  const debug = import.meta.env.DEV ? (await import('./dev/panel')).install(game) : null
  if (import.meta.env.DEV && location.search === '?test')
    Object.assign(window, { game, e, w: game.world, layout, path })
  let previous = performance.now()
  function draw(now: number) {
    ;(debug ?? game).frame(Math.min(0.25, Math.max(0, (now - previous) / 1000)))
    previous = now
    requestAnimationFrame(draw)
  }
  draw(previous)
}
main().catch((error) => {
  document.getElementById('app')!.innerHTML =
    '<div class="loading">无法载入港口，请启用 WebGL 2。<br>Check WebGL 2 and reload.</div>'
  console.error(error)
})
