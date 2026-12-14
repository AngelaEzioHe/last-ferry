import type { Run } from './quest'
const prefix = 'last-ferry.v2.'
export const defaults = {
  en: false,
  volume: 55,
  sensitivity: 95,
  preset: 2,
  calm: false,
  arms: true,
  reduce: false,
  assist: true,
  large: false,
  adaptive: true,
}
export type Settings = typeof defaults
const memory = new Map<string, string>()
export function read<T>(key: string): T | null {
  if (memory.has(key)) return JSON.parse(memory.get(key)!)
  try {
    return JSON.parse(localStorage.getItem(prefix + key) ?? 'null')
  } catch {
    return null
  }
}
export function store(key: string, data: unknown) {
  const json = JSON.stringify(data)
  try {
    localStorage.setItem(prefix + key, json)
    memory.delete(key)
    return true
  } catch {
    memory.set(key, json)
    return false
  }
}
export function saved(key = 'auto') {
  const s = read<Run>(key)
  return s?.version === 2 && Array.isArray(s.flags) && s.pos ? s : null
}
