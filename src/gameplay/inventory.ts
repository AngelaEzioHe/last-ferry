export type Item = 'kit' | 'cell' | 'ration' | 'water' | 'chip'
export const stock: Record<Item, [string, string]> = {
  kit: ['急救包|First aid', '恢复 45 点生命。|Recover 45 health.'],
  cell: ['电池|Battery', '手电和脉冲共用电池。充电 55%。|Restore 55% shared flashlight and pulse charge.'],
  ration: [
    '罐头|Rations',
    '恢复 12 点生命，90 秒内冲刺消耗减半。|Heal 12 and halve sprint fatigue for 90 seconds.',
  ],
  water: ['饮用水|Water', '恢复全部耐力和 6 点生命。|Refill stamina and recover 6 health.'],
  chip: [
    '电子元件|Circuit board',
    '消耗两块电路板，永久缩短本局脉冲冷却。|Fit two boards to shorten pulse recovery for this crossing.',
  ],
}
export const items = Object.keys(stock) as Item[]
export const capacity = 8
export function consume(
  s: { bag: Item[]; hp: number; battery: number; stamina: number; fed: number; flags: string[] },
  item: Item,
) {
  const n = item === 'chip' ? 2 : 1
  if (s.bag.filter((v) => v === item).length < n) return '需要两块电路板|Two boards required'
  if (item === 'chip' && s.flags.includes('mod')) return '已升级|Already installed'
  if ((item === 'kit' && s.hp >= 100) || (item === 'cell' && s.battery >= 100)) return '已满|Already full'
  for (let i = 0; i < n; i++) s.bag.splice(s.bag.indexOf(item), 1)
  if (item === 'kit') s.hp = Math.min(100, s.hp + 45)
  if (item === 'cell') s.battery = Math.min(100, s.battery + 55)
  if (item === 'water') {
    s.stamina = 100
    s.hp = Math.min(100, s.hp + 6)
  }
  if (item === 'ration') {
    s.fed = 90
    s.hp = Math.min(100, s.hp + 12)
  }
  if (item === 'chip') s.flags.push('mod')
  return ''
}
