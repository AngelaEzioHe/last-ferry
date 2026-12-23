import { Vector3 } from 'three'
import { inspectItem } from '../graphics/models'
import type { Game } from '../gameplay/game'
import { icon, el, createTitle, formatTime } from './lettering'
import { chart } from './map'
import { area, distance, elevation, sites, zone, type Pos, type Site } from '../world/layout'
import {
  levels,
  times,
  tasks,
  objectives,
  optional,
  documents,
  pieces,
  has,
  route,
  ending,
  outcomes,
  messages,
  left,
} from '../gameplay/quest'
import { capacity, stock, items, type Item } from '../gameplay/inventory'
import { saved, type Settings } from '../gameplay/save'
import type { TrackingCue } from '../gameplay/tracking'

const trackingCaptions: Record<TrackingCue, string> = {
  pump: '甲板工低吼，转向泵机声|Deckhand grunts and turns toward the pump',
  listen: '听者短鸣，正在查找脚步声|Listener chirps and checks the footsteps',
  search: '变异体拖长吼声，搜查最后目击点|Bloom growls and searches where it last saw you',
}
const controls = [
  ['移动 / 冲刺|Move / Sprint', 'W A S D  ·  Shift'],
  ['视角|Look', '鼠标或拖动 / 方向键|Mouse or drag / Arrows'],
  ['下蹲 / 静步|Crouch / Sneak', 'C'],
  ['互动 / 藏身|Interact / Hide', '长按 E|Hold E'],
  ['光脉冲|Pulse', '左键 / 空格|Click / Space'],
  ['手电亮度|Cycle flashlight', 'F'],
  ['急救 / 换电池|Heal / Battery', '1 / 2'],
  ['背包 / 地图 / 日志|Pack / Chart / Journal', 'I / M / J'],
  ['暂停|Pause', 'Esc / P'],
]
const tabs: Record<string, string> = {
  bag: '背包|Pack',
  map: '港区地图|Harbor map',
  journal: '任务|Objectives',
  archive: '档案|Archive',
}
const names: Record<string, string> = {
  ...tabs,
  pause: '暂停|Paused',
  settings: '设置|Settings',
  controls: '操作说明|Controls',
  start: '选择难度|Choose difficulty',
  full: '背包已满|Pack full',
  confirm: '确认离港|Leave port?',
  pad: '控制面板|Control panel',
}
const verbs: Record<string, string> = {
  cache: '搜寻|Search',
  doc: '阅读|Read',
  person: '交谈|Talk',
  part: '取走|Take',
  door: '开门|Open',
  pad: '操作|Operate',
  machine: '启动|Activate',
  passage: '通行|Enter',
  hide: '藏身|Hide',
  exit: '离开|Leave',
}
const weather = ['暴雨|Downpour', '阵雨|Showers', '海雾|Sea fog', '云隙|Clearing']
export function loading(n: number) {
  el('app').innerHTML =
    '<div class="loading"><b>LAST FERRY</b><span>子午港 &nbsp; / &nbsp; PORT MERIDIAN</span><progress max="1" value="' +
    n +
    '"></progress><small>' +
    Math.round(n * 100) +
    '%</small></div>'
}
export class UI {
  private waypointPoint = new Vector3()
  panel = ''
  id = ''
  selection = ''
  level = 1
  seed = ''
  digits = ''
  tr = (v: string = '') => {
    const parts = v.split('|')
    return parts[this.game.settings.en ? 1 : 0] ?? parts[0]
  }
  loot(id: string) {
    return this.tr('获得  ·  |Found  ·  ') + this.tr(stock[this.game.s.caches[id]][0])
  }
  constructor(public game: Game) {
    el('app').innerHTML = `<div id="shade"></div><div id="grain"></div><div id="damage"></div>
  <div id="home"></div>
  <div id="hud" hidden><div id="slats" hidden></div>
  <div id="objective"><small id="phase"></small><div id="goal"></div><span id="guide"></span></div>
  <div id="timer">${icon('time')}<span id="clock"></span><button id="pause">${icon('pause')}</button></div>
  <div id="vitals"><div>${icon('cross')}<strong id="hp"></strong><span id="stance"></span></div><div class="bar"><i id="health"></i></div><div class="bar thin"><i id="energy"></i></div></div>
  <div id="ability"><div id="battery"></div><div>${icon('pulse')}<span id="charge"></span></div><div class="bar"><i id="power"></i></div></div>
  <div id="reticle"></div><div id="use" hidden><div id="prompt"></div><div class="bar"><i id="progress"></i></div></div>
  <div id="captions"><div id="pursuit-cue" role="status"></div><div id="tracking-cue" role="status"></div><div id="hint"></div></div>
  <div class="marker" id="pin" aria-hidden="true" hidden><i></i>${icon('bearing')}<small></small></div>
  </div><div id="veil" hidden><section id="sheet"></section></div>`
    el('pause').onclick = () => game.pause()
  }
  landing() {
    const g = this.game,
      s = g.s,
      t = this.tr,
      menu = g.state === 'menu',
      won = g.state === 'won',
      savedRun = saved()
    this.close()
    el('hud').hidden = true
    el('shade').hidden = false
    el('home').hidden = false
    el('damage').style.opacity = '0'
    const result = won
      ? outcomes[ending(s)]
      : g.state === 'late'
        ? ['错过末班船|Left behind', '最后一声汽笛消失在海雾里。|The final horn disappears into the fog.']
        : [
            '失联|Signal lost',
            '脚步声引来了感染者。蹲下静步，或躲进储物柜。|Try crouching to move quietly. Lockers break the trail.',
          ]
    el('home').innerHTML =
      `<main id="landing"><div class="meta"><i></i>${t('子午港|Port Meridian')} <b>/</b> 02:00 AM</div>
   ${
     menu
       ? `<h1 aria-label="Last Ferry"><canvas id="title" width="2160" height="480"></canvas></h1>
   <div class="subtitle">${t('末 班 渡 轮|PORT MERIDIAN')}<em></em></div>`
       : `<div id="message">${t(result[0])}</div>`
   }
   <p id="sub">${menu ? t('港口的广播还在呼叫失踪的人。恢复供电，向灯塔发出信号，在末班渡轮离岸前逃出去。|The speakers are still calling the missing. Restore power, signal the lighthouse and catch the last ferry.') : t(result[1])}</p>
   ${menu ? '' : `<p class="stats">${formatTime(s.elapsed)}　/　${Math.round(s.stats.metres)} m　/　${t('档案|Files')} ${documents.filter((i) => has(s, i)).length}/10<br>${t('救助|Helped')} ${Number(has(s, 'lin')) + Number(has(s, 'mei'))}/2　·　${t('搜寻|Searched')} ${s.stats.looted}　·　${t('脉冲|Pulses')} ${s.stats.pulses}</p>`}
   <div class="row"><button class="primary" id="start">${icon('play')}${menu ? t('新游戏|New game') : won ? t('再次出发|Play again') : t('继续检查点|Checkpoint')}</button>
   ${menu ? `<button id="continue" ${savedRun ? '' : 'disabled'}>${t('继续游戏|Continue')}<small>${savedRun ? formatTime(left(savedRun)) : t('暂无存档|No save')}</small></button>` : `<button id="continue">${t('返回主菜单|Main menu')}</button>`}</div>
   <nav><button id="controls">${icon('controls')}${t('操作说明|Controls')}</button><b></b><button id="settings">${icon('settings')}${t('设置|Settings')}</button></nav></main>
   <div id="advice">${icon('phones')}${t('建议佩戴耳机|Headphones recommended')}</div>
   <button id="lang">${t('ENGLISH|简体中文')}</button><button id="audio" aria-label="${t('静音|Sound')}">${icon(g.sound.muted ? 'muted' : 'sound')}</button>
   <div id="build">PORT MERIDIAN　 /　 2.0</div>`
    if (menu) createTitle()
    el('lang').textContent = t('ENGLISH|简体中文')
    el('lang').onclick = () => {
      g.settings.en = !g.settings.en
      g.apply()
      this.landing()
    }
    el('audio').onclick = () => {
      g.sound.muted = !g.sound.muted
      g.sound.init()
      g.sound.setVolume()
      el('audio').innerHTML = icon(g.sound.muted ? 'muted' : 'sound')
    }
    el('start').onclick = () => {
      if (!menu && !won) g.load(true)
      else this.open('start')
    }
    el('continue').onclick = () => (menu ? g.load() : g.menu())
    for (const id of ['controls', 'settings']) el(id).onclick = () => this.open(id)
  }
  close() {
    this.panel = ''
    el('veil').hidden = true
    el('home').hidden = true
    el('shade').hidden = true
    el('hud').hidden = false
  }
  back() {
    if (this.game.state === 'paused') {
      if (['settings', 'controls', 'start'].includes(this.panel)) this.open('pause')
      else this.game.resume()
    } else this.landing()
  }
  key(k: string) {
    if (k === 'Escape' || k === 'KeyP') {
      if (this.panel) this.back()
      return
    }
    if (this.game.state !== 'paused') return
    if (this.panel === 'pad') {
      if (/^Digit\d$/.test(k)) this.number(k.slice(-1))
      if (k === 'Backspace') this.number('del')
      if (k === 'Enter') this.number('go')
    }
    const to = ({ KeyI: 'bag', Tab: 'bag', KeyM: 'map', KeyJ: 'journal' } as Record<string, string>)[k]
    if (to) this.panel === to ? this.game.resume() : this.open(to)
  }
  number(n: string) {
    if (n === 'go') {
      if (this.digits === this.game.s.codes[this.id]) {
        this.game.complete(this.id)
        this.game.resume()
        return
      }
      el('status').textContent = this.tr('校验失败|Wrong sequence')
      this.digits = ''
    } else if (n === 'del') this.digits = this.digits.slice(0, -1)
    else if (this.digits.length < 3) this.digits += n
    this.game.sound.tone(620, 590, 0.116, 0.056)
    el('digits').textContent = this.digits.padEnd(3, '–')
  }
  copy(id: string) {
    const s = this.game.s
    return this.tr(messages[id] ?? sites[id]?.name).replace(/\{(.*?)\}/g, (_, k) =>
      k === 'need' ? this.tr(stock[s.need][0]) : s.codes[k],
    )
  }
  open(view: string, id = '', choice = '') {
    const g = this.game,
      s = g.s,
      t = this.tr,
      c = g.settings
    this.panel = view
    this.id = id
    this.digits = ''
    el('veil').hidden = false
    el('hud').hidden = true
    const buttons: Record<string, () => void> = {}
    const button = (key: string, text: string, action: () => void, cls = '') => {
      buttons[key] = action
      return `<button id="${key}" class="${cls}">${t(text)}</button>`
    }
    let preview = ''
    let body = '',
      title = t(names[view] ?? sites[id]?.name)
    if (view === 'start') {
      body =
        '<div class="modes">' +
        levels
          .map((l, i) =>
            button(
              'diff' + i,
              t(l) + '<small>' + times[i] / 60 + ' MIN</small>',
              () => {
                this.level = i
                this.open('start')
              },
              this.level === i ? 'selected' : '',
            ),
          )
          .join('') +
        '</div>'
      body += `<p>${t(['威胁较低，适合阅读档案。|Gentler pursuit and more time for evidence.', '标准强度。每次出发都会改变部分补给和巡逻路线。|Standard threat. Supplies and patrols vary with each crossing.', '追击更快，受到的伤害更高。|Faster pursuit and harder hits.'][this.level])}</p><label>${t('航次编号|Run seed')}<input id="seed" value="${this.seed}" maxlength="10" inputmode="numeric" placeholder="${t('随机|Random')}"></label>
     <p>${t('暴风雨中有闪电。可在设置中减弱闪光。|Lightning occurs during storms. Reduce flashes in Settings.')}</p>${saved() ? '<p>' + t('新游戏将替换当前存档。|Starting replaces your current save.') + '</p>' : ''}`
      body += button(
        'begin',
        '开始疏散|Begin crossing',
        () => {
          const v = (el('seed') as HTMLInputElement).value.trim()
          this.seed = ''
          g.start(this.level, /^\d+$/.test(v) ? Number(v) : crypto.getRandomValues(new Uint32Array(1))[0])
        },
        'primary',
      )
    }
    if (view === 'pause') {
      body =
        `<p>${t(area(s.pos))}　·　${formatTime(left(s))}　 ·　 #${s.seed}</p><div class="actions">` +
        button('resume', '返回游戏|Resume', () => g.resume(), 'selected') +
        button('manual', '保存并继续|Save and resume', () => {
          g.save()
          g.resume()
        }) +
        button('retry', '读取检查点|Load checkpoint', () => g.load(true)) +
        button('restart', '重新开始|Restart', () => g.start(s.difficulty, s.seed)) +
        button('keys', '操作说明|Controls', () => this.open('controls')) +
        button('tune', '设置|Settings', () => this.open('settings')) +
        button('homeBtn', '主菜单|Main menu', () => g.menu()) +
        '</div>'
    }
    if (view === 'controls')
      body =
        controls.map(([a, b]) => `<label>${t(a)}<kbd>${t(b)}</kbd></label>`).join('') +
        '<p>' +
        t(
          '脉冲消耗电量并引来附近的感染者。关闭手电、下蹲、切断视线可以摆脱追踪。|Pulse drains the shared battery and attracts nearby infected. Switch off the light, crouch and break sight to lose pursuit.',
        ) +
        '</p>'
    if (view === 'settings') {
      const option = (k: keyof Settings, name: string, values?: string[]) =>
        `<label>${t(name)}${values ? `<select id="${k}">${values.map((v, i) => `<option ${Number(c[k]) === i ? 'selected' : ''} value="${i}">${t(v)}</option>`).join('')}</select>` : typeof c[k] === 'boolean' ? `<input type="checkbox" id="${k}" ${c[k] ? 'checked' : ''}>` : `<input type="range" id="${k}" min="${k === 'volume' ? 0 : 20}" max="${k === 'volume' ? 100 : 190}" value="${c[k]}">`}</label>`
      body =
        option('en', '语言|Language', ['简体中文', 'English']) +
        option('preset', '画质|Graphics', ['低|Low', '中|Medium', '高|High', '极高|Ultra']) +
        option('adaptive', '自适应分辨率|Adaptive resolution') +
        option('volume', '音量|Volume') +
        option('sensitivity', '视角灵敏度|Look sensitivity') +
        option('calm', '减少镜头晃动|Reduce motion') +
        option('arms', '显示第一人称手臂|Show first-person arms') +
        option('reduce', '减弱闪电|Reduce flashes') +
        option('assist', '目标指引|Wayfinding') +
        option('large', '大号字幕|Large captions')
    }
    if (view === 'pad') {
      const clue = { office: 'log', grid: 'orders', radio: 'array' }[id]!
      title = t(sites[id].name)
      body =
        `<p>${t('来自|From')}　${t(sites[clue].name)}　/　${s.codes[id]}</p><div id="digits">–––</div><div class="keys">` +
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go']
          .map((v) =>
            button('key' + v, v === 'del' ? '⌫' : v === 'go' ? '确认|Enter' : v, () => this.number(v)),
          )
          .join('') +
        '</div>'
    }
    if (view === 'confirm')
      body =
        '<p>' +
        t('离港后无法再返回。你救助了|No return after departure. Survivors helped') +
        ' ' +
        (Number(has(s, 'lin')) + Number(has(s, 'mei'))) +
        '/2　·　' +
        t('档案|Files') +
        ' ' +
        documents.filter((k) => has(s, k)).length +
        '/10</p>' +
        button('depart', '离开子午港|Cast off', () => g.finish('won'), 'primary')
    if (view === 'talk') {
      const ok = has(s, id)
      const cost = id === 'lin' ? has(s, 'parcel') : s.bag.includes(s.need)
      body =
        '<p class="story">' +
        (ok
          ? t(
              id === 'lin'
                ? '我会从南门离开。上船后，我们在甲板见。|I’ll slip out the south door. See you on deck.'
                : '我带病人去码头。把名册也带上，别让他们再抹去谁的名字。|I’ll bring the patients. Find the ship’s ledger so nobody else is erased.',
            )
          : this.copy(id)) +
        '</p>'
      if (!ok && cost)
        body += button(
          'give',
          id === 'lin' ? '交付药包|Give medicine' : '交付补给|Give supplies',
          () => g.aid(id),
          'primary',
        )
      body += button('walk', ok ? '告别|Farewell' : '暂时离开|Leave for now', () => g.resume())
    }
    if (view === 'read')
      body =
        `<article>${this.copy(id)}</article>` +
        button('readDone', '收起|Put away', () => g.resume(), 'selected')
    if (view === 'journal' || view === 'map') {
      const jobs = objectives(s),
        side = optional(s)
      const list = (ids: string[], offset: number) =>
        ids
          .map((k, i) =>
            button(
              'track' + k,
              '<b>' + String(i + offset + 1).padStart(2, '0') + '</b>' + t(tasks[k] ?? sites[k].name),
              () => {
                s.track = k
                s.pin = null
                g.resume()
              },
              route(s).id === k ? 'selected' : '',
            ),
          )
          .join('')
      const content = `<aside><h3>${t('撤离任务|Evacuation')}</h3>${list(jobs, 0)}<h3>${t('可选线索|Optional leads')}</h3>${list(side, jobs.length)}
     <p>${t('选择条目进行追踪。|Select a lead to track it.')}</p></aside>`
      body =
        view === 'map'
          ? `<div class="chart"><canvas id="map" width="960" height="880"></canvas>${content}</div><p>${t('点击地图标记位置，选择目标可清除标记。 ⇅ 为通道。|Click to place a waypoint. Track a lead to clear it. ⇅ marks passages.')}</p>`
          : `<div class="journal">${content}<aside><h3>${t('无线电记录|Radio log')}</h3>${
              s.radio
                .slice()
                .reverse()
                .map((k) => '<p>' + this.copy(k) + '</p>')
                .join('') || t('暂无信号|No signal')
            }<h3>${t('已完成|Completed')}</h3>${Object.keys(tasks)
              .filter((k) => has(s, k))
              .map((k) => '<p>✓ ' + t(tasks[k]) + '</p>')
              .join('')}</aside></div>`
    }
    if (view === 'archive') {
      const docs = documents.filter((k) => has(s, k)),
        selected = choice || docs[0]
      body =
        '<div class="journal"><aside><h3>' +
        docs.length +
        ' / ' +
        documents.length +
        '</h3>' +
        docs
          .map((k) =>
            button('doc' + k, sites[k].name, () => this.open(view, '', k), k === selected ? 'selected' : ''),
          )
          .join('') +
        '</aside><article>' +
        (selected ? this.copy(selected) : t('尚未找到档案。|No documents collected.')) +
        '</article></div>'
    }
    if (view === 'full')
      body =
        '<p>' +
        t(stock[s.caches[id]][0]) +
        '　·　' +
        t('物品仍留在原处。|Item left in place.') +
        '</p>' +
        button('repack', '整理背包|Manage items', () => this.open('bag'), 'primary')
    if (view === 'bag') {
      const carry = pieces.filter(
        (k) =>
          has(s, k) &&
          !(k === 'parcel' && has(s, 'lin')) &&
          !(k === 'belt' && has(s, 'east')) &&
          !(k === 'fuse' && has(s, 'west')),
      )
      const selected = choice || s.bag[0] || carry[0]
      const item = selected as Item,
        info = stock[item]
      const amt = s.bag.filter((q) => q === item).length
      body =
        `<div class="journal"><aside><h3>${t('补给|Supplies')}　${s.bag.length} / ${capacity}</h3>` +
        items
          .filter((q) => s.bag.includes(q))
          .map((q) =>
            button(
              'item' + q,
              t(stock[q][0]) + ' × ' + s.bag.filter((v) => v === q).length,
              () => this.open(view, '', q),
              selected === q ? 'selected' : '',
            ),
          )
          .join('') +
        '<h3>' +
        t('随身证物|Key items') +
        '</h3>' +
        carry
          .map((k) =>
            button('item' + k, sites[k].name, () => this.open(view, '', k), selected === k ? 'selected' : ''),
          )
          .join('') +
        '</aside><aside>'
      const details: Record<string, string> = {
        key: '磨损的黄铜钥匙，钥匙牌上写着 07。去海关屋顶西南边的保税库。|A brass key, worn at the teeth. Tag 07 matches the annex southwest of the customs roof.',
        upgrade:
          '已连接。脉冲耗电从 9 降至 5，范围从 8 米增至 12 米。|Connected. Pulse cost drops from 9 to 5. Range increases from 8 to 12 metres.',
        fuse: '外壳完好，适配码头西泵站。|Ceramic body intact. Matches the west pump housing on the docks.',
        belt: '冷柜里的备用带。可修复东泵站。|A spare belt from the store cooler. Fits the east pump.',
        parcel: '封条未破。药房标签上写着林师傅的名字。|Still sealed. The pharmacy label bears Lin’s name.',
      }
      if (selected) {
        preview = selected
        body +=
          '<h3>' +
          t(info?.[0] ?? sites[selected].name) +
          '</h3><div id="inspect"><small>↔　' +
          t('拖动旋转|DRAG TO ROTATE') +
          '</small></div><p>' +
          (info ? t(info[1]) : details[selected] ? t(details[selected]) : this.copy(selected)) +
          '</p>'
      }
      if (info)
        body +=
          button(
            'useItem',
            '使用|Use',
            () => {
              if (g.consume(item)) this.open(view)
              else el('status').textContent = t(g.notice)
            },
            'selected',
          ) +
          button('discard', '放下一个|Discard one', () => {
            if (amt === 1 && item === s.need && !has(s, 'mei')) {
              el('status').textContent = t('这是护士需要的补给|Reserved for the nurse')
              return
            }
            s.bag.splice(s.bag.indexOf(item), 1)
            g.save()
            this.open(view)
          })
      body += '</aside></div>'
    }
    el('sheet').className = tabs[view] ? 'wide' : ''
    el('sheet').innerHTML =
      `<div class="meta"><i></i>PORT MERIDIAN　/　04</div><h2>${title}</h2>${button('close', icon('close'), () => this.back())}${
        tabs[view]
          ? '<div class="tabrow">' +
            Object.keys(tabs)
              .map((k) => button('tab' + k, tabs[k], () => this.open(k), k === view ? 'active' : ''))
              .join('') +
            '</div>'
          : ''
      }${body}<div id="status"></div>`
    if (view === 'start') {
      const seed = el('seed') as HTMLInputElement
      seed.oninput = () => {
        this.seed = seed.value.replace(/[^0-9]/g, '')
        seed.value = this.seed
      }
    }
    if (preview) inspectItem(preview, el('inspect'))
    el('sheet').scrollTop = 0
    for (const [key, action] of Object.entries(buttons)) el(key).onclick = action
    if (view === 'map')
      chart(el('map') as HTMLCanvasElement, s, t, (id, p) => {
        s.pin = id ? null : p
        s.track = id
        g.resume()
      })
    if (view === 'settings')
      for (const key of Object.keys(c) as (keyof Settings)[]) {
        const input = el(key) as HTMLInputElement
        if (!input) continue
        input.oninput = () => {
          Object.assign(c, {
            [key]:
              key === 'en'
                ? input.value === '1'
                : input.type === 'checkbox'
                  ? input.checked
                  : Number(input.value),
          })
          g.apply()
          if (key === 'en') this.open(view)
        }
      }
  }
  private waypoint(target: Site, custom: Pos | null) {
    const g = this.game,
      s = g.s,
      p = custom ?? target,
      d = distance(p, s.pos),
      pin = el('pin')
    pin.hidden = !g.settings.assist || !!s.hide || d < 1.06 || (!custom && g.current === target)
    if (pin.hidden) return

    const camera = g.e.camera,
      height = custom ? elevation(p.x, p.z) + 0.1 : target.y
    const point = this.waypointPoint.set(p.x, height, p.z).applyMatrix4(camera.matrixWorldInverse)
    const angle = Math.atan2(p.x - s.pos.x, s.pos.z - p.z) + s.yaw
    if (point.z >= -camera.near && Math.cos(angle) < 0) {
      // Use the shorter horizontal turn for a target behind the player.
      point.set(Math.sin(angle) < 0 ? -1 : 1, 0, 0)
    } else {
      // Keep vertical directions stable when looking steeply away from a nearby target.
      point.z = Math.min(point.z, -camera.near)
      point.applyMatrix4(camera.projectionMatrix)
    }
    const { x, y } = point
    const edge = Math.max(1, Math.abs(x) / 0.88, Math.abs(y) / 0.68)
    pin.classList.toggle('marker-edge', edge > 1)
    pin.style.left = (1 + x / edge) * 50 + '%'
    pin.style.top = (1 - y / edge) * 50 + '%'
    if (edge > 1) pin.style.setProperty('--bearing', Math.atan2(-y, x * camera.aspect) + 'rad')
    const label = pin.querySelector('small')!
    const metres = Math.ceil(d) + ' m'
    if (label.textContent !== metres) label.textContent = metres
  }
  hud() {
    const g = this.game,
      s = g.s,
      t = this.tr
    const put = (id: string, v: string) => {
      if (el(id).textContent !== v) el(id).textContent = v
    }
    const target = route(s),
      custom = s.pin && zone(s.pin) === zone(s.pos) ? s.pin : null
    el('slats').hidden = !s.hide
    put('phase', t(area(s.pos)) + '  /  ' + t(weather[g.weather]))
    put('goal', custom ? t('自定标记|Custom waypoint') : t(tasks[target.id] ?? target.name))
    put('guide', t('M 地图　 J 任务　 I 背包|M Map    J Journal    I Pack'))
    put('clock', formatTime(left(s)))
    el('timer').style.color = left(s) < 121 ? '#ff7754' : ''
    put('hp', String(s.hp))
    put(
      'stance',
      s.hide ? t('已藏身|Hidden') : s.crouch ? t('静步|Quiet') : g.pressure > 0.28 ? t('被发现|Spotted') : '',
    )
    put('battery', t(['手电关|Off', '微光|Low', '强光|High'][s.torch]) + '   ' + Math.floor(s.battery) + '%')
    put(
      'charge',
      s.cooldown > 0
        ? s.cooldown.toFixed(1) + ' s'
        : t(has(s, 'upgrade') ? '强脉冲|Pulse +' : '光脉冲|Pulse'),
    )
    const bar = (id: string, v: number) => (el(id).style.width = Math.max(0, v) + '%')
    bar('health', s.hp)
    bar('energy', s.stamina)
    bar('power', 100 - (s.cooldown * 100) / (has(s, 'mod') ? 6 : 10))
    el('damage').style.opacity = String(g.kick + (s.hp < 30 ? 0.23 : 0))
    this.waypoint(target, custom)
    const site = g.current
    el('use').hidden = !site
    if (site) {
      put('prompt', 'E   /   ' + t(s.hide ? '离开|Leave' : verbs[site.kind]) + '  ·  ' + t(site.name))
      bar('progress', 100 * g.progress)
    }
    put('hint', g.noticeTime > 0 ? t(g.notice) : '')
    const charge = g.workers.some((w) => w.type === 1 && w.phase === 'windup')
    const shove = g.workers.some((w) => w.type === 2 && w.phase === 'windup')
    put(
      'pursuit-cue',
      t(
        charge && shove
          ? '突袭者蓄势，重装工准备推障|Sprinter and Rigger winding up'
          : charge
            ? '突袭者压低身体 · 向侧面闪开|Sprinter coils · Dodge sideways'
            : shove
              ? '重装工抬臂低吼 · 离开路障黄线|Rigger braces · Clear the marked lane'
              : '',
      ),
    )
    const cue = g.trackingCue
    put('tracking-cue', cue && cue.until > s.elapsed ? t(trackingCaptions[cue.cue]) : '')
  }
}
