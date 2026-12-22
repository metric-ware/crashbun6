import { ellipse, line, tau } from './art.mjs'

const ink = '#15233e'
const ivory = '#fff9dc'
const gold = ['#af4c17', '#ffc646', '#fffab7', '#ffbc33', '#d56b17', '#8e3d1a']
const steel = ['#16203e', '#467399', '#b6f0ff', '#35719a', '#203e66', '#161f37']

function ramp(c, x0, y0, x1, y1, colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}

function box(c, x, y, w, h, radius, paint, outline = 0) {
  c.beginPath()
  c.roundRect(x, y, w, h, radius)
  c.fillStyle = paint
  c.fill()
  if (outline) {
    c.strokeStyle = ink
    c.lineWidth = outline
    c.stroke()
  }
}

function checks(c, x, y, w, h, cols, rows, ink) {
  c.fillStyle = ink
  for (let i = 0; i < cols; i++) {
    for (let j = i % 2; j < rows; j += 2) {
      c.fillRect(x + i * w / cols, y + j * h / rows, w / cols, h / rows)
    }
  }
}

function cap(c, x, y, radius) {
  const gleam = c.createRadialGradient(x - radius * 0.3, y - radius * 0.5, 0, x, y, radius)
  const colors = ['#fffdea', '#ffe582', '#ffb822', '#cd611e', '#6f2415', '#ffae28']
  colors.forEach((col, i) => gleam.addColorStop(i / 5, col))
  ellipse(c, x, y, radius, radius, gleam)
  c.lineWidth = radius * 0.15
  c.strokeStyle = ink
  c.stroke()
  ellipse(c, x - radius * 0.32, y - radius * 0.46, radius * 0.28, radius * 0.18, '#fffce4', -0.5)
}

// Paint at 200 units per metre. The two clasps line up with the hoist seam.
function mast(c) {
  c.scale(1 / 200, 1 / 200)
  const ferrule = (width, y, h, colors = gold) =>
    box(c, -width / 2, y, width, h, 5, ramp(c, -width / 2, 0, width / 2, 0, colors), 4)
  ferrule(18, -489, 468, steel)
  ferrule(26, -227, 7)
  ferrule(26, -210, 7)
  ferrule(34, -486, 13)
  cap(c, 0, -504, 24)
  ferrule(32, -98, 86, steel)
  ferrule(41, -108, 16)
  ferrule(39, -77, 9)
  ferrule(54, -46, 26)
  ferrule(82, -26, 28, steel)
  ferrule(92, -15, 15)
  cap(c, 0, -25, 8)
  for (const y of [-439, -277]) {
    box(c, -15, y - 10, 54, 20, 6, ramp(c, 0, y - 10, 0, y + 10, gold), 4)
    ferrule(31, y - 15, 30)
  }
}

const cloths = new Map()
// The transparent gutter on all sides lets the mip chain preserve the
// rounded silhouette all the way down to the smallest phone preview.
function cloth(style) {
  if (cloths.has(style)) return cloths.get(style)
  const im = document.createElement('canvas')
  im.width = 544
  im.height = 352
  const c = im.getContext('2d')
  c.translate(16, 16)
  c.lineCap = c.lineJoin = 'round'
  const finish = style === 'finish'
  // Numbered flags use a positive key ahead of the driver, negative once passed.
  const checkpoint = typeof style === 'number'
  const waiting = checkpoint && style > 0
  const colors = finish
    ? ['#fffefa', '#fff8d6', '#ece7d4']
    : waiting
      ? ['#40739b', '#164374', '#14234a']
      : ['#86fff0', '#0edba8', '#05a984', '#037471']
  box(c, 0, 0, 512, 320, 13, ramp(c, 0, 0, 78, 312, colors), 16)
  c.clip()
  if (finish) {
    checks(c, 45, 0, 467, 320, 6, 4, ink)
    c.fillStyle = '#ef4930'
    c.fillRect(0, 0, 39, 320)
    c.fillStyle = '#ffcb44'
    c.fillRect(39, 0, 6, 320)
  } else {
    checks(c, 281, 0, 231, 320, 3, 4, '#0828552e')
    // A broad graphic remains legible even when the flag is just 40 pixels wide.
    c.fillStyle = '#062f44a1'
    for (const y of [0, 286]) c.fillRect(0, y, 512, 34)
    c.fillStyle = '#ffe084'
    for (const y of [16, 294]) c.fillRect(0, y, 512, 10)
    if (checkpoint) {
      c.font = '146px Lilita, sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.lineWidth = 19
      c.strokeStyle = ink
      c.fillStyle = waiting ? '#ffe173' : ivory
      c.strokeText(Math.abs(style) + ' KM', 261, 174)
      c.fillText(Math.abs(style) + ' KM', 261, 167)
    } else {
      const chevron = style === 'start'
      c.lineCap = 'butt'
      c.lineJoin = 'miter'
      const path = new Path2D(
        chevron ? 'M132 78L216 160L132 242M287 78L371 160L287 242' : 'M134 150L217 223L375 81',
      )
      c.strokeStyle = '#07546a'
      c.lineWidth = 84
      c.translate(0, 10)
      c.stroke(path)
      c.translate(0, -10)
      c.strokeStyle = '#054d56'
      c.stroke(path)
      c.lineWidth = 59
      c.strokeStyle = ivory
      c.stroke(path)
    }
  }
  // Silk highlights, turned hem and a soft occlusion shadow beside the mast.
  c.fillStyle = ramp(c, 0, 0, 512, 310, ['#ffffff33', '#ffffff00', '#15367728'])
  c.fillRect(0, 0, 512, 320)
  c.fillStyle = ramp(c, 0, 0, 87, 0, ['#102028b0', '#10274544', '#1c244200'])
  c.fillRect(0, 0, 88, 320)
  line(c, 11, 6, 504, 6, '#ffffdbce', 9)
  line(c, 8, 314, 506, 314, '#16214a94', 9)
  line(c, 506, 12, 506, 308, '#fffed876', 8)
  for (const y of [30, 290]) cap(c, 19, y, 12)
  cloths.set(style, im)
  return im
}

// Dark and light stops are blended across the cloth by the GPU.
const silk = Array.from({ length: 193 }, (_, i) =>
  (i < 96 ? '#161941' : '#fff3ce') + Math.abs(i - 96).toString(16).padStart(2, '0'),
)

// Bend one static texture along a travelling wave. Sample the shared edge of
// each pair of quads once, including its light level. The hoist never moves.
function fly(c, style, t, w, h) {
  const im = cloth(style)
  const phase = t * 4.65 + 0.26 * Math.sin(t * 3)
  const ripple = t * 7.7
  // The 512 px face spans 64 quads, plus a two-quad gutter at each end.
  let x, y, tone
  for (let i = -2; i <= 66; i++) {
    const u = i / 64
    const a = u * 6.55 - phase
    const b = u * 12.7 - ripple
    const v = Math.max(0, u)
    const bend = v * (1.55 - 0.55 * v)
    const nextX = w * (u + 0.018 * v * Math.cos(a))
    const nextY = h * bend * (-0.065 + 0.14 * Math.sin(a) + 0.028 * Math.sin(b))
    const nextTone = silk[Math.round(81 + Math.cos(a) * 55 + Math.cos(b) * 13)]
    if (i > -2) {
      c.save()
      c.transform(nextX - x, nextY - y, 0, h, x, y)
      c.drawImage(im, (i + 1) * 8, 0, 8, 352, 0, -0.05, 1, 1.1)
      if (i > 0 && i <= 64) {
        c.transform(0, 1, 1, 0, 0, 0)
        c.fillRect(0.026, 0, 0.948, 1, tone, nextTone)
      }
      c.restore()
    }
    x = nextX
    y = nextY
    tone = nextTone
  }
}

function sparkleAt(c) {
  ellipse(c, 0, 0, 0.12, 0.12, '#ffef7438')
  ellipse(c, 0, 0, 0.19, 0.012, '#fffce1')
  ellipse(c, 0, 0, 0.012, 0.19, '#fffce1')
  ellipse(c, 0, 0, 0.039, 0.039, '#ffffff')
}

function banner(c, x, y, size, style, t) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  ellipse(c, 0, 0.02, 0.32, 0.036, '#13234963')
  c.stamp('raceMast', -0.28, -2.69, 0.56, 2.74, mast, 280)
  const sparkle = Math.max(0, Math.cos(t * 3.1)) ** 14
  if (sparkle > 0.01) {
    c.save()
    c.translate(-0.04, -2.57)
    c.rotate(t * 0.76)
    c.scale(sparkle, sparkle)
    sparkleAt(c)
    c.restore()
  }
  c.translate(0.067, -2.26)
  fly(c, style, t, 1.63, 1)
  c.restore()
}

export function flag(c, x, y, size, finish, t = 0, start = false) {
  banner(c, x, y, size, finish ? 'finish' : start ? 'start' : 'pit', t)
}

export function drawCheckpoints(c, map, left, right, f, t) {
  for (const cp of map.checkpoints || []) {
    if (cp.x < left - 2.4 || cp.x > right + 1) continue
    const passed = !f.preview && (f.checkpointX || 0) >= cp.x - 1
    const style = passed ? -cp.index : cp.index
    if (map.level.path && cp.x >= map.level.launch) {
      // Anchor flying markers to the corridor ceiling, clear of the gate path.
      c.save()
      c.translate(cp.x, -8.15)
      c.stamp('skyClasp', -0.22, -0.2, 0.44, 1.74, (ctx) => {
        box(ctx, -0.078, 0, 0.156, 1.36, 0.08, ramp(ctx, -0.08, 0, 0.08, 0, steel), 0.04)
        for (const y of [0, 1.36]) cap(ctx, 0, y, 0.145)
      }, 200)
      c.translate(0.06, 0.13)
      fly(c, style, t, 1.8, 1.1)
      c.restore()
    } else banner(c, cp.x, -cp.y, 1.21, style, t)
  }
}

function plaque(c, stage) {
  c.scale(0.01, 0.01)
  box(c, -11, -197, 257, 84, 16, ramp(c, 0, -197, 0, -113, gold), 7)
  box(c, 1, -185, 233, 60, 9, ink)
  c.font = '52px Lilita, sans-serif'
  c.fillStyle = ivory
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillText(stage + 1 + ' km', 118, -152, 194)
}

function deck(c) {
  c.scale(0.01, 0.01)
  box(c, -121, -5, 242, 40, 4, ramp(c, 0, -5, 0, 35, gold), 4)
  box(c, -105, -2, 210, 33, 2, ivory)
  checks(c, -105, -2, 210, 33, 12, 2, ink)
  for (const x of [-113, 113]) cap(c, x, 14, 6)
}

function gateCap(c) {
  c.scale(0.01, 0.01)
  box(c, -88, 8, 176, 89, 15, ramp(c, 0, 8, 0, 97, gold), 5)
  box(c, -76, 19, 152, 64, 10, ramp(c, 0, 19, 0, 83, ['#f56c23', '#cf2334', '#931938']), 4)
  for (const x of [-63, 63]) cap(c, x, 51, 7)
  box(c, -52, 29, 104, 45, 0, ivory, 4)
  checks(c, -52, 29, 104, 45, 5, 2, ink)
  box(c, -52, 88, 104, 19, 7, ramp(c, -52, 0, 52, 0, steel), 4)
  box(c, -35, 101, 70, 13, 6, '#fff5a9', 3)
}

function skyFinish(c, x, t) {
  const top = -8.15
  const bot = 1.65
  c.save()
  c.transform(0, 1, 1, 0, x, top + 1.1)
  c.fillRect(0, -0.49, bot - top - 2.2, 0.49, '#ffc83d00', '#ffdf526d')
  c.fillRect(0, 0, bot - top - 2.2, 0.49, '#ffdf526d', '#ffc83d00')
  c.restore()
  c.fillRect(x - 0.07, top + 1.1, 0.14, bot - top - 2.2, '#fff5ca88')
  for (let i = 0; i < 13; i++) {
    const y = top + 1.46 + i * 0.57
    const r = 0.065 + 0.03 * Math.cos(0.7 * i - t * tau)
    line(c, x, y - r, x, y + r, '#fffed3', r)
  }
  for (const dir of [-1, 1]) {
    c.save()
    c.translate(x, dir > 0 ? top : bot)
    c.scale(1, dir)
    c.stamp('skyCap', -1, 0, 2, 1.2, gateCap, 196)
    c.save()
    c.translate(0, 1.07)
    c.scale(1.7 + 0.22 * Math.sin(t * 5), 1)
    sparkleAt(c)
    c.restore()
    c.translate(0.86, 0.2)
    fly(c, 'finish', t + dir * 0.14, 1.21, 0.68)
    c.restore()
  }
}

export function finish(c, map, t) {
  const x = map.length
  if (map.level.path) return skyFinish(c, x, t)
  c.save()
  c.translate(x, 0)
  c.stamp('checkLine', -1.28, -0.09, 2.56, 0.5, deck, 168)
  flag(c, 0, 0.01, 1.82, !map.level.endless, t)
  if (map.level.endless) {
    const stage = map.level.stage
    c.stamp('pitKm' + stage, -0.2, -2.07, 2.8, 1.06, (layer) => plaque(layer, stage), 168)
  }
  c.restore()
}
