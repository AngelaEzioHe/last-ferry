import { rng } from '../graphics/render'

const icons: Record<string, string> = {
  sound: '<path d="M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 5q7 7 0 14"/>',
  muted: '<path d="M11 4 5 9H2v6h3l6 5z M16 9l6 6m-6 0 6-6"/>',
  phones:
    '<path d="M3 16v-4a9 9 0 1 1 18 0v4"/><rect x="3" y="12" width="4.5" height="8" rx="1.5"/><rect x="16.5" y="12" width="4.5" height="8" rx="1.5"/>',
  controls:
    '<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h1m3 0h1m4 0h1m3 0h1M5 12h1m3 0h1m4 0h1m3 0h1M8 15h8"/>',
  settings:
    '<path d="M2 6h4m4 0h12M2 12h11m4 0h5M2 18h5m4 0h11"/><circle cx="8" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  play: '<path d="M6 3v18l14-9z" fill="currentColor" stroke="none"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  pulse: '<path d="M1 12h5l3-9 5 18 3-9h6"/>',
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor"/>',
  pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>',
  bearing: '<path d="m9 6 6 6-6 6"/>',
}
export const icon = (id: string) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[id]}</svg>`
export const el = (id: string) => document.getElementById(id)!
export function createTitle() {
  // Original condensed dock lettering, with paint lost along the edges and pits.
  const paths: Record<string, string> = {
    L: 'M0 0H16V84H39V100H0Z',
    A: 'M0 100L11 0H36L47 100H30L28 80H18L16 100ZM19 65H27L23 20Z',
    S: 'M43 33H27V18Q27 13 22 13T17 18V31Q17 34 21 37L36 50Q43 56 43 65V83Q43 101 22 101T0 83V66H17V82Q17 87 22 87T27 82V69Q27 65 23 62L8 49Q0 42 0 33V17Q0 -1 22 -1T43 17Z',
    T: 'M0 0H44V16H30V100H14V16H0Z',
    F: 'M0 0H39V16H16V41H35V57H16V100H0Z',
    E: 'M0 0H39V16H16V40H35V56H16V84H39V100H0Z',
    R: 'M0 0H23Q43 0 43 18V40Q43 52 34 54Q42 57 42 67V88L44 100H27L26 90V66Q26 61 21 61H16V100H0ZM16 15V46H21Q27 46 27 40V21Q27 15 21 15Z',
    Y: 'M0 0H17L24 39L31 0H48L32 62V100H16V62Z',
  }
  const widths: Record<string, number> = { L: 39, A: 47, S: 43, T: 44, ' ': 16, F: 39, E: 39, R: 44, Y: 48 }
  const c = (el('title') as HTMLCanvasElement).getContext('2d')!
  const gradient = c.createLinearGradient(0, 0, 0, 480)
  gradient.addColorStop(0, '#fbf8ed')
  gradient.addColorStop(1, '#c6c7bb')
  c.fillStyle = gradient
  c.save()
  c.translate(6, 15)
  c.scale(4.72, 4.5)
  for (const l of 'LAST FERRY') {
    if (paths[l]) c.fill(new Path2D(paths[l]), 'evenodd')
    c.translate(widths[l] + 4.5, 0)
  }
  c.restore()
  const random = rng(123)
  const data = c.getImageData(0, 0, 2160, 480)
  const noise = Float32Array.from({ length: 2160 * 480 }, random)
  for (let i = 0; i < noise.length; i++) {
    if (!data.data[4 * i + 3]) continue
    const x = i % 2160,
      y = Math.floor(i / 2160)
    const f = (k: number) => noise[Math.floor(x / k) + Math.floor(y / k) * 2160]
    const stain = f(9) * 0.24 + f(4) * 0.33 + random() * 0.43
    data.data[4 * i + 3] = stain > 0.833 ? 0 : 255 - 30 * stain - std(stain)
  }
  function std(v: number) {
    return Math.pow(v, 8) * 520
  }
  c.putImageData(data, 0, 0)
  c.globalCompositeOperation = 'destination-out'
  for (let j = 0; j < 1700; j++) {
    const x = random() * 2160,
      y = random() * 480,
      s = random() ** 3 * 6
    c.globalAlpha = random()
    for (let i = 0; i < 9; i++) c.fillRect(x + random() * s * 2, y + random() * s, s * random(), s * random())
  }
}
export const formatTime = (t: number) =>
  String(Math.floor(Math.ceil(t) / 60)).padStart(2, '0') + ':' + String(Math.ceil(t) % 60).padStart(2, '0')
