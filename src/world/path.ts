import { blocked, clear, distance, type Pos } from './layout'
// Lazy flood shared by pursuit, patrol returns and navigation tests.
// Search cells are one metre wide. Endpoints can be against a solid prop.
const stride = 256,
  idx = (x: number, z: number) => Math.round(x) + 96 + (Math.round(z) + 96) * stride
const at = (i: number) => ({ x: (i & 255) - 96, z: (i >> 8) - 96 })
const visited = new Int32Array(65536),
  parents = new Int32Array(65536),
  queue = new Int32Array(65536)
let stamp = 0
export function path(a: Pos, b: Pos, r = 0.365, reach = 0.85, limit = 38000) {
  const start = idx(a.x, a.z)
  let end = -1,
    hi = 1
  queue[0] = start
  visited[start] = ++stamp
  parents[start] = -1
  for (let lo = 0; lo < hi && lo < limit; lo++) {
    const i = queue[lo],
      p = lo === 0 ? a : at(i)
    if (distance(p, b) <= reach) {
      end = i
      break
    }
    for (const step of [1, -1, stride, -stride]) {
      const j = i + step
      if (visited[j] === stamp) continue
      const q = at(j)
      if (blocked(q.x, q.z, r)) {
        visited[j] = stamp
        continue
      }
      if (!clear(p.x, p.z, q.x, q.z, r)) continue
      visited[j] = stamp
      parents[j] = i
      queue[hi++] = j
    }
  }
  if (end === -1) return []
  const chain: Pos[] = []
  while (end !== start) {
    chain.push(at(end))
    end = parents[end]
  }
  const result: Pos[] = []
  let prev = a
  for (let i = chain.length - 1; i >= 0; ) {
    let t = i
    while (t > 0 && clear(prev.x, prev.z, chain[t - 1].x, chain[t - 1].z, r)) t--
    prev = chain[t]
    result.push(prev)
    i = t - 1
  }
  return result
}
