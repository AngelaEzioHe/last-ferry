import { sites, spawn, zone, type Pos, type Site } from '../world/layout'
import { rng } from '../graphics/render'
import { items, capacity, type Item } from './inventory'
export const levels = ['故事|Story', '生存|Survival', '噩梦|Nightmare']
export const times = [1080, 900, 720]
export function createRun(seed: number, difficulty: number) {
  const rand = rng(seed)
  const caches: Record<string, Item> = {}
  for (const site of Object.values(sites))
    if (site.kind === 'cache') caches[site.id] = items[Math.floor(rand() * items.length)]
  const need: Item = rand() < 0.5 ? 'water' : 'ration'
  Object.assign(caches, {
    staff: 'cell',
    bandage: 'kit',
    keeper: 'kit',
    supply: 'kit',
    coast: 'kit',
    food: need,
    desk: 'kit',
    cargo: 'chip',
    pier: 'chip',
    ice46: 'cell',
  })
  return {
    version: 2,
    seed,
    difficulty,
    hp: 100,
    battery: 100,
    stamina: 100,
    fed: 0,
    torch: 1,
    crouch: false,
    hide: '',
    pos: { ...spawn },
    yaw: 0,
    pitch: 0,
    elapsed: 0,
    cooldown: 0,
    immune: 0,
    track: '',
    pin: null as Pos | null,
    flags: rand() > 0.5 ? ['cut'] : ([] as string[]),
    bag: ['water', 'kit', 'cell'] as Item[],
    caches,
    need,
    codes: {
      office: String(100 + Math.floor(rand() * 890)),
      grid: String(100 + Math.floor(rand() * 890)),
      radio: String(100 + Math.floor(rand() * 890)),
    } as Record<string, string>,
    stats: { metres: 0, looted: 0, used: 0, pulses: 0, hits: 0, alarms: 0 },
    radio: [] as string[],
    events: [] as number[],
    weather: Math.floor(rand() * 4),
    gust: 60 + Math.floor(rand() * 58),
    blackout: 0,
  }
}
export type Run = ReturnType<typeof createRun> & { barricade?: number }
export const left = (s: Run) => times[s.difficulty] - s.elapsed
export const has = (s: Run, k: string) => s.flags.includes(k)
export const messages: Record<string, string> = {
  log: '01:48   调度室\n\n第四泊位只留一艘船。退回来的登船证锁在东面的值班室，门锁改为 {office}。\n\n把卡给还在走路的人。别等广播里叫到自己的名字。|01:48   Dispatch\n\nOne boat remains at Pier 04. Returned passes are in the east office. The new door code is {office}.\n\nGive them to anyone still walking. Do not wait to hear your name over the speakers.',
  card: '背面画了两处泵站。西站缺陶瓷熔断器，去西仓库找。东站缺传动带，滨海街的便利店有备用件。|Two pump stations are circled on the back. Find a fuse in West Warehouse and a belt at Tide Mart. The pass opens either terminal exit.',
  orders:
    '01:15   夜班 / 九号仓库\n\n两台泵都转起来，再去北码头的总闸。按 {grid} 的顺序合闸。\n\n冷库的门还在里面响。今天根本没有排夜班。|01:15   Maintenance / 09\n\nStart both pumps. At the north dock, enter {grid} on the main switch.\n\nSomeone is still knocking from inside cold storage. Nobody was on the roster tonight.',
  tape: '01:37   分诊台，通话残片\n\n“他们在重复广播里的名字。我们切掉电源，码头才安静下来。灯塔发报前，去海关屋顶校准接收器。把这盘带子带上船。”|01:37   Triage recording\n\n“They repeat the names from the loudspeakers. Cutting the power finally quieted the docks. Trim the rooftop aerial at Customs before calling the lighthouse. Take this tape aboard.”',
  array:
    '天线已锁定。白礁灯塔的紧急频道为 {radio}。带上分诊录音，避免重复旧的疏散广播。|Aerial locked. Set the White Reef emergency band to {radio}. Bring the triage tape so the old evacuation loop stays off the air.',
  receipt:
    '牛奶 × 2，绷带 × 1。\n\n林叔的药放在药房后面的收音机上。要是看见穿红衣服的他，告诉他小茉已经上船了。|Milk × 2, bandages × 1.\n\nLin’s medicine is on the radio at the back of the pharmacy. Look for his red coat. Tell him Mara made it aboard.',
  memo: '00:14   海关扣留物品\n\n收音机十二部，录音带六盒。封箱前每台收音机都在叫同一个人的名字。那些机器里连电池都没有。|00:14   Customs seizure\n\nTwelve radios, six tapes. Before we sealed the case, all twelve were calling the same name. None had batteries.',
  chart:
    '妈妈，我把撤离名单抄了两份。一份交船长，一份缝进了雨衣。今晚所有车都去了码头，可担架都留在这里。\n\n阿梅|Mum, I copied the list twice. One for the captain, one sewn into my coat. Every ambulance went to the docks tonight. Every stretcher is still here.\n\nMei',
  tunnelDoc:
    '退潮后从仓库入口到一号帐篷只要半分钟。涨潮时听铁管，一响就别出声。\n\n阿青留|At low tide, the west hatch is a short walk from Tent 01. At high tide, keep quiet when the pipes start tapping.\n\nQing',
  manifest:
    '港务处密令 04\n\n撤离改为静默执行。由旧频段发出的登船通知一律无效。不要再把乘客姓名交给电台。|Port order 04\n\nSilent evacuation begins now. Disregard all boarding instructions on the old band. Stop sending names to the station.',
  watch:
    '我在浪声里听见十年前淹死的弟弟。他叫我去第四泊位。等雾散了，我看见几百个人站在海里。|In the surf I heard my brother, ten years drowned. He called me to Pier 04. When the fog lifted hundreds of people stood in the sea.',
  ledger:
    '第 42 页被海水泡皱了。\n\n小茉，已登船。林师傅，未核验。最后一行是你的名字，墨水早就干了。|Page 42 is swollen with salt.\n\nMara, aboard. Lin, unconfirmed. Your own name is on the last line. The ink has been dry for days.',
  lin: '女儿等我上船。我走不到码头了……能去滨海街东边的药房取回冷藏药包吗？我会在这里等你。|My daughter is on the boat. I can’t make the walk without my medicine. Can you bring the sealed parcel from the eastern pharmacy? I’ll wait here.',
  mei: '最后几个病人困在三号帐篷。给我一份{need}，我就能带他们走消防通道。餐桌边的箱子也许还有。|The last patients are trapped in Tent 03. Bring me {need} and I can take them out through the fire lane. Try the crate by the picnic table.',
  grid: '泵站水位回落。第四泊位恢复照明。白礁灯塔，请切换到备用频段。|Pumps clear. Pier 04 lights restored. White Reef, switch to the reserve band.',
  radio:
    '这里是子午线号。已收到分诊录音。第四泊位开放登船。不要回答叫你名字的人。|Meridian here. Triage tape received. Pier 04 is open. Do not answer anyone calling your name.',
  west: '西站运转。电池已充电，留意水声。|West pump turning. Battery topped up. The noise attracts infected.',
  east: '东站传动恢复，电池已充电。留心总闸旁的维修标记。|East pump turning. Battery topped up. Check the service markings at the main switch.',
  front:
    '港务台呼叫。恢复两台泵，检查医疗营录音，校准海关屋顶天线。地图与日志已更新。|Port Control. Start both pumps, recover the triage recording and trim the customs aerial. Check your map and journal.',
  outage: '电网跳闸。备用电源将在 18 秒内接管。|Grid interruption. Standby power in 18 seconds.',
  fog: '海雾正沿堤岸移动。保持安静，留意脚步。|Fog moving inland. Keep quiet and listen for footsteps.',
  alarm: '子午线号最后呼叫。离港还有三分钟。|Final call from Meridian. Three minutes to departure.',
  cut: '市政便门已松脱，东路捷径可用。|The service gate came loose. East shortcut open.',
}
export const documents = [
  'log',
  'orders',
  'tape',
  'receipt',
  'memo',
  'chart',
  'tunnelDoc',
  'manifest',
  'watch',
  'ledger',
]
export const pieces = ['card', 'belt', 'fuse', 'key', 'parcel', 'upgrade', 'array']
export const required = [
  'log',
  'office',
  'card',
  'orders',
  'belt',
  'east',
  'fuse',
  'west',
  'tape',
  'array',
  'grid',
  'radio',
  'board',
  'bridge',
  'leave',
]
export const outcomes = [
  [
    '独自离岸|Adrift',
    '船驶出港口。广播里传来一个孩子的声音，她还在找穿红衣的父亲。|The harbor falls away. A child on the intercom is still asking for her father in the red coat.',
  ],
  [
    '余灯|A light remains',
    '有人握着你的手踏上甲板。岸上最后一盏求救灯，在浓雾中慢慢远去。|Someone takes your hand on deck. A single distress light recedes into the fog.',
  ],
  [
    '同舟|All hands',
    '林师傅抱住了小茉。阿梅把最后一副担架推进船舱。清点人数时，再没有人应答海里的声音。|Lin finds Mara. Mei rolls the last stretcher inside. At roll call, nobody answers the voices in the water.',
  ],
  [
    '静默航线|Silent passage',
    '你将证据和幸存者一同带离港口。邻港听完录音，关闭了所有广播。黎明时，海面第一次恢复安静。|The survivors deliver your evidence. The next port hears the tape and cuts its transmitters. At dawn, for the first time, the sea is silent.',
  ],
]
export function ending(s: Run) {
  const n = Number(has(s, 'lin')) + Number(has(s, 'mei'))
  return n === 2 && documents.filter((k) => has(s, k)).length >= 7 && has(s, 'ledger') ? 3 : n
}
export const tasks: Record<string, string> = {
  log: '查看大厅西北侧的调度单|Read dispatch in the NW hall',
  office: '输入值班室密码|Unlock the staff office',
  card: '取回疏散通行证|Recover the evacuation pass',
  front: '刷卡离开候船厅|Exit the terminal',
  belt: '在潮汐便利店寻找传动带|Find the belt at Tide Mart',
  east: '修复东泵站|Repair the east pump',
  fuse: '去九号仓库取熔断器|Collect the warehouse fuse',
  orders: '查看九号仓库交接簿|Read the shift book in Warehouse 09',
  west: '修复西泵站|Repair the west pump',
  grid: '接通码头总闸|Energize the docks',
  tape: '取回一号帐篷的分诊录音|Recover the tape in Tent 01',
  array: '从南侧楼梯登上海关屋顶|Climb the south customs stairs',
  climb: '进入白礁灯塔|Enter White Reef lighthouse',
  radio: '调谐海事频道|Retune the emergency band',
  down: '返回岸边|Return to shore',
  board: '在四号泊位登船|Board at Pier 04',
  bridge: '进入驾驶室|Enter the bridge',
  leave: '操作驾驶台，确认离港|Cast off from the bridge',
  parcel: '到东边药房取药|Retrieve Lin’s medicine',
  lin: '帮助候船厅的林师傅|Help Lin in the terminal',
  mei: '帮助二号帐篷的阿梅|Help Mei in Tent 02',
  key: '在公交站北侧寻找铜钥匙|Find the key north of the bus stop',
  vault: '打开海关库|Open the customs annex',
  upgrade: '取走海关库的电容|Recover the customs capacitor',
}
export function objectives(s: Run) {
  const got = (k: string) => has(s, k)
  if (!got('card')) return [['log', 'office', 'card'].find((id) => !got(id))!]
  if (!got('front') && !got('rear')) return ['front']
  const jobs: string[] = []
  if (!got('west')) jobs.push(got('fuse') ? 'west' : 'fuse')
  if (!got('orders')) jobs.push('orders')
  if (!got('east')) jobs.push(got('belt') ? 'east' : 'belt')
  if (got('west') && got('east') && got('orders') && !got('grid')) jobs.push('grid')
  if (!got('tape')) jobs.push('tape')
  if (!got('array')) jobs.push('array')
  if (jobs.length) return jobs
  if (zone(s.pos) === 2) return [got('radio') ? 'down' : 'radio']
  if (!got('radio')) return ['climb']
  return [zone(s.pos) === 3 ? (got('bridge') ? 'leave' : 'bridge') : 'board']
}
export function optional(s: Run) {
  return [
    has(s, 'lin') ? '' : has(s, 'metlin') && !has(s, 'parcel') ? 'parcel' : 'lin',
    has(s, 'mei') ? '' : 'mei',
    has(s, 'upgrade') ? '' : has(s, 'vault') ? 'upgrade' : has(s, 'key') ? 'vault' : 'key',
  ].filter(Boolean)
}
export function route(s: Run): Site {
  const tasks = objectives(s),
    goal = sites[s.track] && !has(s, s.track) ? sites[s.track] : sites[tasks[0]]
  if (zone(goal) === zone(s.pos)) return goal
  if (zone(s.pos) === 1) return sites[goal.x < -31 ? 'backWest' : 'backEast']
  if (zone(s.pos) === 2) return sites.down
  if (zone(s.pos) === 3) return sites.ashore
  return sites[zone(goal) === 2 ? 'climb' : 'board']
}
const needs: Record<string, string[]> = {
  office: ['log'],
  card: ['office'],
  front: ['card'],
  rear: ['card'],
  west: ['card', 'fuse'],
  east: ['card', 'belt'],
  grid: ['west', 'east', 'orders'],
  radio: ['tape', 'array', 'grid'],
  climb: ['grid', 'tape', 'array'],
  board: ['radio'],
  vault: ['key'],
  upgrade: ['vault'],
  leave: ['bridge', 'radio'],
}
export function locked(s: Run, id: string) {
  if (id === 'cut' && !has(s, 'grid'))
    return '等待电力恢复或风暴冲开门闩|Requires grid power or a storm surge'
  return (needs[id] ?? [])
    .filter((k) => !has(s, k))
    .map((k) => tasks[k])
    .join('~')
}
export function mark(s: Run, id: string) {
  if (!has(s, id)) s.flags.push(id)
  if (s.track === id) s.track = ''
}
export function possible(s: Run, site: Site) {
  if (site.kind === 'passage' || site.kind === 'hide') return true
  return !has(s, site.id)
}
export function duration(site: Site) {
  return {
    doc: 0.25,
    door: 0.42,
    pad: 0.38,
    part: 0.82,
    machine: 3.1,
    cache: 1.24,
    hide: 0.37,
    passage: 0.85,
    person: 0.21,
    exit: 0.68,
  }[site.kind]
}
export function take(s: Run, id: string) {
  if (s.bag.length >= capacity) return false
  s.bag.push(s.caches[id])
  mark(s, id)
  s.stats.looted++
  return true
}
