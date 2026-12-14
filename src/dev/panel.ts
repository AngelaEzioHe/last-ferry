import type { Game } from '../gameplay/game'
import { Metrics, pose } from './metrics'
import { bookmarks, observe, type View } from './observe'
import './panel.css'

type Mode = 'live' | 'frozen'

function panel(game: Game, metrics: Metrics, change: (mode?: Mode) => void, view?: View) {
  const { tr } = game.ui
  const root = document.createElement('aside')
  root.id = 'lf-debug'
  root.dataset.mode = view ? 'frozen' : 'live'
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const title = view ? tr('冻结观察|Frozen view') : tr('实时监测|Live monitor')
  const slider = (id: string, label: string, max: number) => `
    <div class="adjust"><label for="lf-${id}">${tr(label)}</label>
      <input type="range" min="0" max="${max}" step="0.01" id="lf-${id}">
      <output for="lf-${id}"></output><button data-reset="${id}">${tr('重置|Reset')}</button></div>`
  root.innerHTML = `
    <header><strong>${title}</strong><kbd>F3 / &#96;</kbd>
      <button data-fold title="Alt + H" aria-expanded="true" aria-label="${tr('折叠或展开|Toggle panel')}">−</button>
      <button data-close aria-label="${tr('关闭|Close')}">×</button></header>
    <div class="body">
      <div class="numbers">
        <div><small>FPS</small><b data-fps>–</b></div>
        <div><small>P95 · ms</small><b data-p95>–</b></div>
        <div><small>${tr('帧间隔|Frame time')} · 5 s</small>
          <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 16H100" stroke-dasharray="3 3" stroke="#54727c" />
            <polyline fill="none" stroke="currentColor" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          </svg></div>
      </div>
      <details ${view ? '' : 'open'}><summary>${tr('性能与位置|Performance & position')}</summary><dl></dl></details>
      ${
        view
          ? `
      <details open><summary>${tr('观察相机|Camera')}<span data-speed></span></summary>
        <div class="places">${bookmarks.map(([label], i) => '<button data-place="' + i + '">' + tr(label) + '</button>').join('')}</div>
        <div class="row"><button data-player>${tr('回到玩家视角|Player view')}</button>
          <button data-pose>${tr('复制机位|Copy pose')}</button></div>
        <div class="row"><label><input type="checkbox" data-bounds>${tr('碰撞边界|Collision')}</label>
          <label><input type="checkbox" data-hud checked>${tr('隐藏 HUD|Hide HUD')}</label></div>
        <p>${tr('拖动环顾 · WASD 移动 · Q/E 降升 · 滚轮调速|Drag to look · WASD move · Q/E ↓↑ · Scroll speed')}</p>
      </details>
      <details open><summary>${tr('环境预览|Environment')}<span data-shelter></span></summary>
        ${slider('rain', '雨量|Rain', 1)}${slider('haze', '雾气|Haze', 3)}
      </details>`
          : ''
      }
      <footer>
        <div class="row"><button data-copy title="Alt + C">${tr('复制诊断摘要|Copy report')}</button>
          ${view ? '<button data-reset-all>' + tr('重置环境|Reset both') + '</button>' : ''}</div>
        <textarea readonly hidden aria-label="${tr('请手动复制|Copy manually')}"></textarea>
        <button data-mode>${view ? tr('恢复实时监测|Return to live') : tr('冻结观察|Freeze view')}<kbd>Shift + F3 / Shift + &#96;</kbd></button>
      </footer>
    </div>`
  document.body.append(root)
  const dl = find('dl')
  for (const [label] of metrics.read(view).rows) {
    const dt = document.createElement('dt')
    dt.textContent = label
    dl.append(dt, document.createElement('dd'))
  }
  const values = dl.querySelectorAll('dd')
  const fold = find('button[data-fold]')
  fold.onclick = () => {
    const content = find('.body')
    content.hidden = !content.hidden
    fold.textContent = content.hidden ? '+' : '−'
    fold.setAttribute('aria-expanded', String(!content.hidden))
  }
  find('[data-close]').onclick = () => change()
  find('[data-mode]').onclick = () => change(view ? 'live' : 'frozen')
  const fallback = find<HTMLTextAreaElement>('textarea')
  async function copy(text: string, button: HTMLElement) {
    fallback.hidden = true
    try {
      await navigator.clipboard.writeText(text)
      const label = (button.dataset.label ??= button.textContent!)
      button.textContent = tr('已复制|Copied')
      setTimeout(() => {
        button.textContent = label
      }, 1400)
    } catch {
      if (!root.isConnected) return
      fallback.value = text
      if (find('.body').hidden) fold.click()
      fallback.hidden = false
      fallback.focus()
      fallback.select()
    }
  }
  const report = find('[data-copy]')
  report.onclick = () => copy(metrics.read(view).summary, report)
  if (view) {
    const camera = find('[data-pose]')
    camera.onclick = () => copy('XYZ, yaw, pitch, roll (YXZ, rad)  ' + pose(game), camera)
    const places = root.querySelectorAll<HTMLButtonElement>('[data-place]')
    const mark = () => places.forEach((b, i) => b.setAttribute('aria-pressed', String(view.bookmark === i)))
    places.forEach(
      (b, i) =>
        (b.onclick = () => {
          view.jump(i)
          mark()
        }),
    )
    find('[data-player]').onclick = () => {
      view.jump(-1)
      mark()
    }
    const bounds = find<HTMLInputElement>('[data-bounds]')
    bounds.onchange = () => view.bounds(bounds.checked)
    const hud = find<HTMLInputElement>('[data-hud]')
    hud.onchange = () => {
      view.hud.hidden = hud.checked
    }
    const reset = (key: 'rain' | 'haze') => {
      const input = find<HTMLInputElement>('#lf-' + key)
      const output = find('output[for="lf-' + key + '"]')
      const sync = (value: number) => {
        view[key] = value
        input.value = String(value)
        output.textContent = value.toFixed(2)
      }
      input.oninput = () => sync(input.valueAsNumber)
      const restore = () => sync(view.original[key])
      find('[data-reset="' + key + '"]').onclick = restore
      restore()
      return restore
    }
    const rain = reset('rain'),
      haze = reset('haze')
    find('[data-reset-all]').onclick = () => {
      rain()
      haze()
    }
  }
  root.addEventListener('focusin', () => {
    view?.keys.clear()
    if (!view) {
      game.keys.clear()
      game.held = false
    }
  })
  root.addEventListener('click', (ev) => {
    if (ev.target instanceof HTMLElement && ev.target.matches('button,summary,input[type=checkbox]')) {
      if (!ev.target.matches('[data-copy],[data-pose]')) fallback.hidden = true
      ev.target.blur()
    }
  })
  return {
    root,
    report,
    fold,
    update() {
      if (find('.body').hidden) return
      const { fps, p95, rows, shelter } = metrics.read(view)
      find('[data-fps]').textContent = fps
      find('[data-p95]').textContent = p95
      root.querySelector('polyline')!.setAttribute('points', metrics.graph())
      rows.forEach(([, v], i) => {
        if (values[i].textContent !== v) values[i].textContent = v
      })
      if (view) {
        find('[data-speed]').textContent = view.speed + ' m/s'
        find('[data-shelter]').textContent = shelter
        if (view.bookmark === -1)
          root.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false')
      }
    },
  }
}

// Only the shortcut listener survives closing the panel. No state is exposed on window.
export function install(game: Game) {
  let active: ReturnType<typeof open> | undefined
  let skipTime = false
  let hint: HTMLButtonElement | undefined
  function relock() {
    if (game.state !== 'running' || active?.view || document.pointerLockElement) return
    try {
      game.e.renderer.domElement.requestPointerLock()?.catch(prompt)
    } catch {
      prompt()
    }
    function prompt() {
      if (game.state !== 'running' || active?.view || document.pointerLockElement || hint) return
      hint = document.createElement('button')
      hint.id = 'lf-relock'
      hint.textContent = game.ui.tr('点击锁定鼠标 · 也可拖动环顾|Click to lock mouse · or drag to look')
      hint.onclick = relock
      document.body.append(hint)
    }
  }
  function change(mode?: Mode, user = true) {
    const locked = active?.view?.original.locked
    if (active) {
      active.abort.abort()
      if (active.view) {
        active.view.restore()
        skipTime = true
      }
      active.ui.root.remove()
      active = undefined
    }
    if (mode) active = open(mode)
    if (locked && user) relock()
  }
  function open(mode: Mode) {
    const run = game.s
    const abort = new AbortController()
    const capture = { capture: true, signal: abort.signal }
    const view = mode === 'frozen' ? observe(game, abort.signal) : undefined
    const metrics = new Metrics(game)
    const ui = panel(game, metrics, change, view)
    const close = () => change(undefined, false)
    window.addEventListener('blur', close, { signal: abort.signal })
    window.addEventListener('pagehide', close, capture)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) close()
      },
      capture,
    )
    window.addEventListener(
      'keyup',
      (event) => {
        view?.keys.delete(event.code)
      },
      capture,
    )
    return { run, abort, view, metrics, ui }
  }

  window.addEventListener(
    'keydown',
    (event) => {
      if (game.state !== 'running' || game.shot) return
      const code = event.code
      if (code === 'F3' || code === 'Backquote') {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (event.repeat) return
        if (event.shiftKey) change(active?.view ? 'live' : 'frozen')
        else change(active ? undefined : 'live')
        return
      }
      if (!active) return
      const { view, ui } = active
      if (event.altKey && (code === 'KeyC' || code === 'KeyH')) {
        event.stopImmediatePropagation()
        event.preventDefault()
        if (!event.repeat) {
          const button = code === 'KeyC' ? ui.report : ui.fold
          button.click()
        }
        return
      }
      if (view && code === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!event.repeat) change()
        return
      }
      if (event.target instanceof Node && ui.root.contains(event.target) && code !== 'Escape') {
        event.stopImmediatePropagation()
        return
      }
      if (!view) return
      if (['KeyP', 'KeyI', 'KeyJ', 'KeyM', 'Tab'].includes(code) && !event.repeat) {
        change(undefined, false)
        return
      }
      event.stopImmediatePropagation()
      event.preventDefault()
      if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE'].includes(code) && !event.repeat)
        view.keys.add(code)
    },
    true,
  )

  const valid = () => game.state === 'running' && !game.shot && game.s === active?.run
  function frame(dt: number) {
    if (hint && (document.pointerLockElement || game.state !== 'running' || active?.view)) {
      hint.remove()
      hint = undefined
    }
    if (active && !valid()) change(undefined, false)
    if (skipTime) {
      dt = 0
      skipTime = false
    }
    if (!active) return game.frame(dt)
    const refresh = active.metrics.measure(performance.now(), dt, active.view)
    if (!valid()) change(undefined, false)
    else if (refresh) active.ui.update()
  }
  return { frame }
}
