import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

// In/out frames, Chinese, English. Only story lines are burned in. Separate
// closed captions include sound cues, the archive title and the end slate.
export const captions = [
  [2, 110, '[暴雨中，远处传来一声汽笛]', '[Heavy rain. A distant ferry horn.]'],
  [122, 176, '[雨声隔在门外]', '[The rain grows muffled.]'],
  [181, 238, '[脚步声在大厅里回荡]', '[Footsteps echo in the terminal.]'],
  [239, 269, '末班调度单', 'Last dispatch'],
  [271, 338, '港口已经停电。', 'The port has lost power.', 'outage'],
  [343, 406, '[沉重的脚步声逼近]', '[Heavy footsteps draw closer.]'],
  [408, 448, '[低吼声]', '[A low growl.]'],
  [452, 562, '谁还在念乘客的名字？', 'Who’s still calling out the passengers’ names?', 'names'],
  [565, 625, '[低音渐强]', '[A low drone swells.]'],
  [634, 703, '[奔跑声，身后传来嘶吼]', '[Running footsteps. A snarl from behind.]'],
  [712, 749, '[光脉冲的尖啸]', '[A light pulse whines.]'],
  [750, 808, '[急促的脚步声]', '[Rapid footsteps.]'],
  [815, 852, '[广播提示音]', '[A chime over the PA.]'],
  [853, 951, '如果听见自己的名字，别回答。', 'If you hear your name, don’t answer.', 'warning'],
  [
    962,
    1077,
    '[汽笛声] 末班渡轮\nangelaeziohe.github.io/last-ferry/',
    '[Ferry horn] LAST FERRY\nangelaeziohe.github.io/last-ferry/',
  ],
]

// Chrome supplies system CJK shaping even on FFmpeg builds without libass.
// These are transparent typography plates. All backgrounds remain live 3D.
export function graphics(cues) {
  const plates = {}
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')
  const warm = '#ffbb56',
    paper = '#f8f5e8'
  const zh = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
  const latin = '"Helvetica Neue", Arial, sans-serif'
  function start(h) {
    canvas.width = 1920
    canvas.height = h
    c.textBaseline = 'middle'
  }
  function save(id) {
    plates[id] = canvas.toDataURL().split(',')[1]
  }
  function label(copy, x, y, font, color, spacing = 0, align = 'left') {
    c.textAlign = align
    c.font = font
    c.fillStyle = color
    c.letterSpacing = spacing + 'px'
    const width = c.measureText(copy).width
    if (align === 'center' ? width > 1620 : x + width > 1750) throw Error('Type overflow: ' + copy)
    c.fillText(copy, x, y)
    return width
  }
  for (const [, , cn, en, key] of cues) {
    if (!key) continue
    start(470)
    const grad = c.createLinearGradient(0, 0, 0, 470)
    grad.addColorStop(0, 'rgba(1,7,11,0)')
    grad.addColorStop(0.6, 'rgba(1,7,11,.68)')
    grad.addColorStop(1, 'rgba(1,7,11,.87)')
    c.fillStyle = grad
    c.fillRect(0, 0, 1920, 470)
    c.shadowBlur = 10
    c.shadowOffsetY = 2
    c.shadowColor = 'black'
    label(cn, 960, 246, '600 51px ' + zh, paper, 4, 'center')
    label(en, 960, 312, '500 35px ' + latin, '#f7ddb1', 0.85, 'center')
    save(key)
  }
  for (const cover of [false, true]) {
    start(1080)
    const shade = c.createLinearGradient(0, 0, 1410, 0)
    shade.addColorStop(0, 'rgba(3,10,15,.95)')
    shade.addColorStop(0.33, 'rgba(3,10,15,.84)')
    shade.addColorStop(0.54, 'rgba(3,10,15,.63)')
    shade.addColorStop(0.85, 'rgba(3,10,15,.09)')
    shade.addColorStop(1, 'rgba(3,10,15,0)')
    c.fillStyle = shade
    c.fillRect(0, 0, 1920, 1080)
    const x = 128,
      y = cover ? 345 : 325
    c.fillStyle = warm
    c.fillRect(x, y - 61, 44, 4)
    label('PORT MERIDIAN   /   02:00 AM', x + 64, y - 58, '600 24px ' + latin, warm, 4)
    c.shadowColor = '#0009'
    c.shadowOffsetY = 4
    c.shadowBlur = 28
    c.drawImage(window.logo, x - 2, y, 777, 173)
    c.shadowColor = 'transparent'
    label('末班渡轮', x, y + 244, '700 68px ' + zh, paper, 23)
    c.fillStyle = '#e9d3a681'
    c.fillRect(x + 385, y + 241, 388, 2)
    if (cover) {
      c.fillStyle = warm
      c.beginPath()
      c.moveTo(x + 3, y + 368)
      c.lineTo(x + 3, y + 430)
      c.lineTo(x + 54, y + 399)
      c.fill()
      label('播放预告片', x + 85, y + 398, '600 44px ' + zh, warm, 5)
      label(' /   00:36', x + 347, y + 399, '500 39px ' + latin, paper, 2)
    } else {
      label('在线试玩    /    PLAY NOW', x, y + 412, '600 28px ' + zh, warm, 3.1)
      label('angelaeziohe.github.io/last-ferry/', x, y + 475, '600 43px ' + latin, paper, 0.6)
    }
    save(cover ? 'cover' : 'title')
  }
  return plates
}

const run = (...args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
const grade =
  'sidedata=mode=delete:type=ICC_PROFILE,scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,eq=contrast=1.045:brightness=0.013:saturation=1.074'
function subtitles(output, name) {
  mkdirSync(output, { recursive: true })
  const stamp = (n) => new Date(Math.round((n * 1000) / 30)).toISOString().slice(11, 23).replace('.', ',')
  for (const [language, col] of [
    ['zh-CN', 2],
    ['en', 3],
  ]) {
    const lines = captions.map((cue, i) =>
      [i + 1, stamp(cue[0]) + ' --> ' + stamp(cue[1]), cue[col], ''].join('\n'),
    )
    writeFileSync(output + '/' + name + '.' + language + '.srt', lines.join('\n'))
  }
}
function preview(dest, output) {
  // Four short excerpts at their original speed, without spoilers or the flash.
  const ranges = [
    [0.27, 1.77],
    [12.12, 13.37],
    [19.24, 20.49],
    [24.55, 26.3],
  ]
  const file = output + '/Last-Ferry-preview.gif'
  for (const width of [512, 448, 384, 320]) {
    const select = ranges.map(([a, b]) => 'gte(t,' + a + ')*lt(t,' + b + ')').join('+')
    const graph =
      "select='" +
      select +
      "',setpts=N/(30*TB),fps=12,scale=" +
      width +
      ':-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3'
    run('-i', dest, '-filter_complex', graph, '-loop', '0', file)
    if (statSync(file).size <= 4_000_000) return
  }
  throw Error('Use the cover. GIF over 4 MB.')
}
export function finish({ work, output, name, duration, sample }) {
  const stems = ['game', 'score'].flatMap((k) => [
    '-f',
    'f32le',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-i',
    work + '/' + k + '.f32',
  ])
  const audio =
    '[1:a][2:a]amix=inputs=2:normalize=0,highpass=f=29,acompressor=threshold=0.128:ratio=2.4:attack=14:release=220,volume=1.51,alimiter=limit=0.88:latency=1,afade=t=in:d=0.085,afade=t=out:st=' +
    (duration - 0.65) +
    ':d=0.65[a]'
  const inputs = []
  const filters = ['[0:v]' + grade + '[base]']
  let nextInput = 3
  let prev = 'base'
  function superimpose(id, start, end, y, fade) {
    const source = nextInput++
    inputs.push('-loop', '1', '-framerate', '30', '-i', work + '/' + id + '.png')
    const count = end - start
    const chain = ['trim=end_frame=' + count, 'format=yuva420p', 'fade=in:s=0:n=' + fade + ':alpha=1']
    if (id !== 'title') chain.push('fade=out:s=' + (count - fade) + ':n=' + fade + ':alpha=1')
    chain.push('setpts=PTS-STARTPTS+' + start + '/30/TB')
    filters.push('[' + source + ':v]' + chain.join(',') + '[' + id + ']')
    filters.push(
      '[' + prev + '][' + id + ']overlay=0:' + y + ':eof_action=pass:repeatlast=0[m' + source + ']',
    )
    prev = 'm' + source
  }
  if (!sample) {
    for (const [start, end, , , id] of captions) if (id) superimpose(id, start, end, 610, 7)
    superimpose('title', 960, 1080, 0, 7)
  }
  // Match cuts on action. A brief dip separates the warning and the title.
  filters.push(
    '[' +
      prev +
      ']' +
      (sample
        ? 'fade=t=out:st=5.73:d=0.27'
        : "fade=out:s=950:n=11:enable='lt(n,960)',fade=in:s=959:n=9:enable='gte(n,960)',fade=out:s=1070:n=10") +
      '[v]',
    audio,
  )
  const dest = output + '/' + name + '.mp4'
  run(
    '-framerate',
    '30',
    '-i',
    work + '/f%04d.jpg',
    ...stems,
    ...inputs,
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[v]',
    '-map',
    '[a]',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    sample ? '16' : '17',
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:a',
    'aac',
    '-b:a',
    '224k',
    '-ar',
    '48000',
    '-metadata',
    'title=Last Ferry | 末班渡轮',
    '-movflags',
    '+faststart',
    '-t',
    String(duration),
    dest,
  )
  const {
    streams: [v, a],
  } = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_name,width,height,pix_fmt,avg_frame_rate,duration,nb_frames,channels,sample_rate,start_time',
      '-of',
      'json',
      dest,
    ]),
  )
  console.log(dest, v, a)
  assert.deepEqual(
    [v.codec_name, v.width, v.height, v.pix_fmt, v.avg_frame_rate, +v.nb_frames],
    ['h264', 1920, 1080, 'yuv420p', '30/1', duration * 30],
  )
  assert.deepEqual([a.codec_name, a.channels, +a.sample_rate], ['aac', 2, 48000])
  for (const stream of [v, a])
    assert(+stream.start_time === 0 && Math.abs(+stream.duration - duration) < 0.001)
  if (sample) return
  subtitles(output + '/subtitles', name)
  run(
    '-i',
    work + '/f0993.jpg',
    '-i',
    work + '/cover.png',
    '-filter_complex',
    '[0:v]' + grade + '[base];[base][1:v]overlay=0:0,format=rgb24',
    '-frames:v',
    '1',
    output + '/Last-Ferry-cover.png',
  )
  preview(dest, output)
}
