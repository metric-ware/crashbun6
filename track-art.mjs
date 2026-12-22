import { art, brass, clamp, ellipse, line } from './art.mjs'
import { waterline, density } from './routes.mjs'

// Everything here is painted into the pooled terrain canvases at bake time.
// Each layer is seeded by its world cell, including the neighbours just
// outside a tile. That keeps both sides of a filtered join identical.
function noise(n) {
  const x = Math.sin(n * 143.87 + 9.2) * 15763.5847
  return x - Math.floor(x)
}
function grad(c, x0, y0, x1, y1, ...colors) {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function poly(c, color, ...points) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let j = 2; j < points.length; j += 2) c.lineTo(points[j], points[j + 1])
  c.closePath()
  c.fill()
}
function box(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

// Braided ropes, alternating paint and chamfered timber make up the pier.
const steel = '#1c2842'
function brace(c, x, side) {
  c.save()
  c.translate(x, 1.65)
  c.scale(side, 1)
  c.rotate(0.82)
  box(c, steel, -0.13, -2, 0.26, 2)
  box(c, '#7b4037', -0.109, -2, 0.195, 1.95)
  c.drawImage(art.wood, -0.12, -1.94, 0.18, 1.9)
  box(c, '#48254064', -0.114, -2, 0.19, 1.99)
  box(c, '#713137', -0.115, -2, 0.035, 2)
  box(c, '#ffb358', -0.115, -2, 0.018, 2)
  box(c, '#4020399c', -0.13, -2, 0.26, 0.65)
  c.restore()
}

function post(c, x, seed) {
  const y = -waterline
  c.save()
  c.translate(x, 0)
  // Reflected shadow and broken pools of light around each piling.
  ellipse(c, -0.1, y + 0.04, 0.73, 0.1, '#153e606e')
  for (let j = 0; j < 8; j++) {
    const u = noise(j + 3 * seed)
    ellipse(c, u * 0.3 - 0.16, y + 0.07 + j * 0.085, 0.1 + u * 0.14, 0.042, '#172f5452')
  }
  box(c, steel, -0.2, 0.25, 0.4, y - 0.25)
  box(c, '#89453b', -0.175, 0.28, 0.34, y - 0.3)
  c.drawImage(art.wood, -0.172, 0.32, 0.32, y - 0.31)
  box(c, '#52264470', -0.175, 0.29, 0.35, y - 0.29)
  box(c, '#f18842', -0.175, 0.36, 0.061, y - 0.39)
  box(c, '#ffdb83', -0.175, 0.6, 0.019, y - 0.78)
  box(c, '#293252a1', 0.079, 0.35, 0.1, y - 0.35)
  box(c, grad(c, 0, 0.55, 0, 1.15, '#362039', '#41254000'), -0.19, 0.5, 0.38, 0.72)
  box(c, grad(c, 0, 1.87, 0, y, '#16557500', '#18647a'), -0.19, 1.87, 0.38, y - 1.87)
  const band = grad(c, -0.22, 0, 0.22, 0, '#f3bd76', '#5289a0', '#31546a', '#25294a')
  for (const h of [0.56, 1.39, 2.26]) {
    box(c, steel, -0.226, h, 0.452, 0.184)
    box(c, band, -0.204, h + 0.018, 0.408, 0.117)
    box(c, '#fac574', -0.183, h + 0.016, 0.035, 0.128)
    brass(c, -0.033, h + 0.076, 0.054)
  }
  for (let j = 0; j < 3; j++) {
    const h = 0.77 + j * 0.071
    line(c, -0.196, h, 0.196, h - 0.052, '#421930', 0.095)
    line(c, -0.188, h, 0.188, h - 0.052, '#d68036', 0.059)
    line(c, -0.187, h - 0.01, 0.068, h - 0.043, '#ffe296', 0.026)
  }
  ellipse(c, -0.04, y, 0.383, 0.044, '#72fbff')
  ellipse(c, -0.08, y - 0.025, 0.224, 0.03, '#ffffec')
  ellipse(c, 0.384, y + 0.047, 0.13, 0.015, '#ecffff')
  c.restore()
}

function pennants(c, x) {
  c.save()
  c.translate(x, 0.34)
  c.strokeStyle = steel
  c.lineWidth = 0.042
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(1.75, 1.36, 3.5, 0)
  c.stroke()
  const colors = ['#ec5043', '#ffe9a4', '#139596', '#ffc042', '#eb4644']
  for (let j = 0; j < 5; j++) {
    const u = 0.5 + (j - 2) * 0.092
    c.save()
    c.translate(3.5 * u, 2.72 * u * (1 - u))
    c.rotate(Math.atan((1 - 2 * u) * 2.72 / 3.5))
    poly(c, '#422038', -0.152, 0, 0.151, 0, 0.023, 0.39)
    poly(c, colors[j], -0.132, 0, 0.13, 0, 0.024, 0.353)
    poly(c, '#fff8c459', -0.126, 0, 0, 0, 0.023, 0.334)
    c.restore()
  }
  c.restore()
}

export function pier(c, run, start, end) {
  const from = Math.max(run.from, start - 0.25)
  const to = Math.min(run.to, end + 0.25)
  const anchor = Number.isFinite(run.from) ? run.from + 0.29 : run.to - 0.29
  const lo = Math.floor((from - anchor) / 3.5)
  const hi = Math.ceil((to - anchor) / 3.5)
  c.save()
  c.beginPath()
  c.rect(from, -0.12, to - from, 4)
  c.clip()
  for (let j = lo; j < hi; j++) {
    const x = anchor + 3.5 * j
    if (x < run.from || x + 3.5 > run.to) continue
    if (j % 2 === 0) pennants(c, x)
    brace(c, x, 1)
    brace(c, x + 3.5, -1)
  }
  for (let j = lo; j <= hi; j++) post(c, anchor + 3.5 * j, j)

  // A cool recessed beam, sunlit board ends and striped race curb.
  box(c, steel, from, -0.067, to - from, 0.609)
  box(c, '#472435', from, 0.17, to - from, 0.323)
  for (let j = Math.floor(from / 1.75); j * 1.75 < to; j++) {
    const x = j * 1.75
    c.drawImage(art.plank, 53, 0, 122, 36, x + 0.015, 0.176, 1.724, 0.269)
    box(c, '#462035a1', x, 0.17, 1.75, 0.118)
    box(c, '#ffb145', x + 0.021, 0.411, 1.708, 0.019)
  }
  for (let j = Math.floor((from - 0.2) / 0.5); j * 0.5 < to; j++) {
    const x = j * 0.5
    poly(c, j % 2 ? '#f54b31' : '#ffeaca', x - 0.01, 0, x + 0.51, 0, x + 0.638, 0.17, x + 0.125, 0.17)
    box(c, '#ffc375', x + 0.009, -0.05, 0.478, 0.057)
  }
  box(c, '#fff6b8', from, -0.018, to - from, 0.046)
  box(c, '#921a365a', from, 0.123, to - from, 0.05)
  for (let j = lo; j <= hi; j++) {
    const x = anchor + 3.5 * j
    box(c, steel, x - 0.44, 0.43, 0.88, 0.173)
    box(c, '#7a443b', x - 0.415, 0.48, 0.83, 0.088)
    for (const dir of [-1, 1]) {
      const px = x + dir * 0.336
      box(c, steel, px - 0.084, 0.19, 0.168, 0.407)
      box(c, '#376781', px - 0.057, 0.212, 0.114, 0.314)
      box(c, '#a7c7c9', px - 0.059, 0.217, 0.027, 0.305)
      brass(c, px, 0.332, 0.06)
    }
  }
  c.restore()
}

// Tones run from the distant shadow at the foot of the cliff through to
// direct sunlight on a top-facing facet. The second row colours the lip.
const coast = ['#191d42', '#422942', '#733c48', '#aa5c50', '#e08053', '#ffb269', '#ffdd91']
const palettes = {
  bay: [coast, ['#124646', '#137662', '#67b740', '#cced51', '#fff497']],
  lagoon: [coast, ['#114353', '#16816c', '#48c073', '#ace959', '#ffe48c']],
  maple: [
    ['#1e193c', '#382245', '#64334d', '#924255', '#c96458', '#e58156', '#f9ba6e'],
    ['#50214d', '#9d2844', '#ee5528', '#ffa426', '#ffef7a'],
  ],
  alpine: [
    ['#121d3c', '#20304e', '#344465', '#536587', '#7889a1', '#afb9b5', '#ffdea4'],
    ['#113d48', '#1d7258', '#68ad3a', '#b9eb51', '#fff185'],
  ],
  dunes: [
    ['#351931', '#63233c', '#963743', '#be4740', '#e26134', '#fe9142', '#ffd268'],
    ['#873437', '#bb4c30', '#ff852a', '#ffbf40', '#fff29f'],
  ],
  frost: [
    ['#172350', '#203673', '#254c9c', '#2669bb', '#47b0e1', '#74e7ff', '#e8ffff'],
    ['#23429c', '#267fd0', '#53dbf7', '#a5ffff', '#fff'],
  ],
  aurora: [
    ['#121e46', '#192c61', '#20417b', '#156099', '#1697b0', '#50e8ed', '#cdffff'],
    ['#154084', '#1889a6', '#1bd8d4', '#73fdeb', '#f1ffff'],
  ],
  cave: [
    ['#160f31', '#24164a', '#40246a', '#54388a', '#415ab4', '#348cd4', '#50e0ef'],
    ['#2a1652', '#493395', '#576cd3', '#3fdde9', '#baffff'],
  ],
  caldera: [
    ['#1c102c', '#302042', '#482643', '#632846', '#923447', '#e75439', '#ff9347'],
    ['#2d1835', '#61233d', '#d03d2d', '#ff8b21', '#fff591'],
  ],
}

export function bedrock(scene) {
  return palettes[scene][0][0]
}

// Overlap three strata. Rocks lean in a common direction, while their
// cap, fractures and exposed faces vary independently from cell to cell.
function block(c, x, y, w, h, rock, j, light) {
  const skew = 0.21 + 0.12 * noise(j)
  const tip = 0.45 + 0.46 * noise(j + 3)
  const knee = 0.18 + 0.38 * noise(j + 52)
  const split = 0.28 + 0.33 * noise(j + 40)
  const back = 0.7 + 0.28 * noise(j + 7)
  const p = light + (noise(j + 4) < 0.38 ? 0 : 1)
  const point = 0.45 - noise(j + 54) * 0.37
  c.save()
  c.transform(w, -0.07 * w, -skew * h, h, x, y)
  poly(c, rock[p - 1], -0.56, 0.2, -0.36, 0, 0.16, -0.08, 0.42, 0, 0.55, knee,
    0.35, back, -0.2, 1, -0.49, tip)
  poly(c, grad(c, -0.37, 0, 0, 1, rock[p], rock[p - 1]), -0.56, 0.2, -0.36, 0, 0.16, -0.08, 0.42, 0, 0.42 - split, knee,
    -0.3, tip * 0.97, -0.49, tip)
  poly(c, rock[p + 1], -0.56, 0.2, -0.36, 0, 0.16, -0.08, point, 0,
    -0.11, knee * 0.14, -0.35, 0.08)
  poly(c, '#f476422a', -0.56, 0.2, -0.35, 0.08, -0.38, knee, -0.49, tip)
  poly(c, '#18083652', 0.42 - split, knee, 0.43, 0, 0.21, knee * 0.98, 0.35, back, -0.23, 1)
  poly(c, '#160f3652', -0.3, tip * 0.97, 0.4 - split, knee * 0.96, 0.42 - split, knee,
    -0.12, knee + 0.04)
  if (light >= 3 && noise(j + 8) > 0.28) {
    poly(c, rock[p + 2], -0.54, 0.19, -0.36, 0, 0.12, -0.071, -0.31, 0.023)
    poly(c, rock[p + 1], -0.355, 0.093, -0.16, knee * 0.16, -0.33, 0.14, -0.41, knee)
  }
  // A shallow ledge crossing the strata.
  if (light > 1 && noise(j - 5) > 0.58) {
    const k = knee * 0.86
    poly(c, '#1a12374f', -0.58, k + 0.14, -0.36, k + 0.04, 0.22, k, -0.27, k + 0.08)
    poly(c, rock[p + 1], -0.58, k + 0.14, -0.32, k + 0.05, 0, k + 0.023, -0.29, k + 0.077)
  }
  if (light >= 2) {
    // Brush marks follow the split in each exposed ledge.
    const u = -0.47 + 0.27 * noise(j + 77)
    const v = 0.11 + 0.2 * noise(j + 54)
    for (let i = 0; i < 8; i++) {
      const px = u + noise(i * 5 + j) * 0.15
      const py = v + 0.16 * noise(i + j * 2)
      const r = 0.01 + 0.024 * noise(i - j * 9)
      poly(c, i % 4 === 0 ? '#190f362c' : '#fffad72b',
        px - r, py, px + r * 2.2, py - r * 0.8, px - r, py + r * 0.6)
    }
  }
  c.restore()
}

// Taper the line of the overhang in world space so the grass or snow
// continues seamlessly across a tile even on steep slopes.
function lip(c, from, to, top, color, depth, roughness, seed) {
  const edge = (i) => i / 8
  const bottom = (i) => top(edge(i)) + depth + roughness *
    (0.25 * noise(i + seed) + 0.27 * Math.sin(i * 0.8) + 0.48 * Math.sin(i * 0.21 + seed))
  const a = Math.floor(from * 8), b = Math.ceil(to * 8)
  c.fillStyle = color
  c.beginPath()
  for (let i = a; i <= b; i++) c.lineTo(edge(i), top(edge(i)) - 0.015)
  for (let i = b; i >= a; i--) c.lineTo(edge(i), bottom(i))
  c.closePath()
  c.fill()
}

function flower(c, x, y, scale, color) {
  const k = scale * 0.052
  line(c, x + k, y + 2.8 * k, x, y, '#1a6e53', k * 0.68)
  for (let j = 0; j < 5; j++) {
    const a = j * Math.PI * 0.4
    ellipse(c, x + k * Math.cos(a), y + k * Math.sin(a), k * 0.78, k * 0.62, color, a)
  }
  ellipse(c, x, y, k * 0.7, k * 0.7, '#ff9626')
}

function foliage(c, turf, j, autumn, clear) {
  const broad = 0.32 + noise(j + 7) * 0.4
  const depth = 0.4 + noise(j + 3) ** 2 * 1.3
  // Two streams of leaves spill over the undercut edge.
  for (let branch = 0; branch < 2; branch++) {
    const n = Math.round((branch ? depth * 0.5 : depth) * 6)
    for (let k = n; k >= 0; k--) {
      const px = Math.sin(k * 0.9 + j) * 0.068 - 0.12 + branch * broad * 0.77
      const py = 0.24 + k * 0.151
      const r = (0.12 + 0.09 * noise(k + j)) * (1 - 0.4 * k / n)
      for (const sign of [-1, 1]) {
        const d = sign * r
        poly(c, turf[0], px, py - 0.1, px + 0.86 * d, py, px + 1.1 * d, py + r * 1.2,
          px + 0.26 * d, py + r * 0.86)
        poly(c, turf[k > 1 ? 1 : 2], px, py - 0.1, px + 0.86 * d, py,
          px + 1.1 * d, py + r * 1.1)
        if (sign < 0) poly(c, turf[k > 1 ? 2 : 3], px, py - 0.1, px + d * 0.76, py, px + d, py + r * 0.66)
      }
    }
  }
  for (let k = 0; k < 10; k++) {
    const px = (noise(j + k + 2) - 0.5) * broad * 1.7
    const py = 0.1 + (0.5 - Math.abs(px)) * 0.13
    const vx = px * 0.4 + 0.06
    const vy = 0.21 + 0.16 * noise(j * 6 + k)
    poly(c, turf[1], px - 0.098, py, px + 0.114, py, px + vx, py + vy)
    poly(c, turf[k % 3 === 0 ? 3 : 2], px - 0.1, py, px + 0.068, py, px + vx, py + vy * 0.78)
  }
  // Keep the play surface clear and the flower heads below the axles.
  const blooms = autumn ? ['#fff8b6', '#ffc724'] : ['#fff9d6', '#ffdf37', '#ff557a']
  if (clear && noise(j + 12) > 0.33) {
    const color = blooms[Math.floor(noise(j + 10) * blooms.length)]
    flower(c, -0.11, -0.07, 0.69, color)
    flower(c, 0.15, -0.115, 0.98, color)
    flower(c, 0.29, -0.04, 0.57, color)
  }
}

function crystal(c, x, y, width, h, tilt, colors) {
  c.save()
  c.transform(width, 0, tilt * h, h, x, y)
  poly(c, colors[0], -0.72, 0, 0.55, 0, 0.39, 0.73, 0.04, 1, -0.45, 0.68)
  poly(c, colors[2], -0.56, 0, -0.12, 0.25, 0.04, 1, -0.45, 0.68)
  poly(c, colors[1], -0.12, 0.25, 0.55, 0, 0.39, 0.73, 0.04, 1)
  poly(c, colors[3], 0.04, 1, -0.45, 0.68, -0.12, 0.52, 0.39, 0.73)
  poly(c, colors[4], -0.45, 0.68, -0.12, 0.52, -0.09, 0.72, 0.04, 1)
  poly(c, colors[4], -0.72, 0, -0.45, 0.1, -0.45, 0.68)
  c.restore()
}

function crust(c, colors, j, scene, clear) {
  const v = noise(j)
  if (scene === 'caldera') {
    // Orange light from inside the basalt, strongest near the fissure.
    const glow = c.createRadialGradient(0, 0.4, 0, 0, 0.4, 0.84)
    glow.addColorStop(0, '#ff4a1f98')
    glow.addColorStop(1, '#eb244400')
    box(c, glow, -0.85, 0.03, 1.7, 1.27)
    c.transform(v > 0.47 ? -1 : 1, 0, (noise(j + 7) - 0.4) * 0.69, 1, 0, 0)
    c.scale(0.41 + 0.87 * noise(j + 8), 0.43 + v)
    poly(c, '#ff5726', -0.16, 0.24, 0.1, 0.19, -0.07, 0.6, 0.34, 0.72,
      0.05, 1.34, 0.23, 0.77, -0.16, 0.64)
    poly(c, '#ffc535', -0.14, 0.21, 0, 0.24, -0.13, 0.63)
    if (v > 0.23) poly(c, '#ff6821', 0.27, 0.76, 0.68, 0.67, 1, 0.79, 0.67, 0.71)
  } else if (scene === 'dunes') {
    poly(c, colors[1], -0.67, 0.18, 0.52, 0.12, 0.4, 0.29 + v * 0.12,
      -0.17, 0.58, -0.48, 0.48)
    poly(c, colors[2], -0.67, 0.18, 0.52, 0.12, -0.13, 0.41, -0.48, 0.48)
    poly(c, colors[3], -0.67, 0.18, 0.52, 0.12, -0.14, 0.23, -0.48, 0.34)
    if (clear && v > 0.56) {
      for (const dir of [-1, 1]) {
        const jump = dir < 0 ? 0.7 : 1
        ellipse(c, dir * 0.078, -0.05 * jump, 0.074, 0.15 * jump, '#216653', dir * 0.47)
        ellipse(c, dir * 0.078 - 0.022, -0.081 * jump, 0.046, 0.101 * jump, '#94be51', dir * 0.47)
      }
      ellipse(c, 0.124, -0.202, 0.055, 0.046, '#ff5063')
    }
  } else {
    const cave = scene === 'cave'
    const tint = cave && v > 0.48 ? violet : colors
    for (let k = 0; k < 4; k++) {
      const r = noise(j * 17 + k)
      crystal(c, -0.22 + 0.16 * k, 0.13, 0.08 + 0.2 * r, 0.23 + r * r * 1.06, cave ? 0.17 * (k - 2) : -0.053, tint)
    }
    if (clear && cave && v > 0.4) {
      crystal(c, -0.06, 0.05, 0.14, -0.215, 0.42, tint)
      crystal(c, 0.09, 0.05, 0.17, -0.317, -0.3, tint)
    }
  }
}

const violet = ['#382069', '#7640bb', '#974cf2', '#df94ff', '#ffe7fc']

export function cliff(c, map, run, start, end) {
  const { scene, ice, lava } = map.level
  const [rock, turf] = palettes[scene]
  const plants = !ice && !lava && scene !== 'cave' && scene !== 'dunes'
  const from = Math.max(run.from, start - 0.25)
  const to = Math.min(run.to, end + 0.25)
  const top = (x) => -map.height(clamp(x, run.from, run.to - 1 / density))
  c.save()
  c.beginPath()
  for (let x = from; x <= to; x += 1 / density) c.lineTo(x, top(x) - 0.01)
  c.lineTo(to, 20)
  c.lineTo(from, 20)
  c.closePath()
  c.clip()
  box(c, rock[0], from - 1, -8, to - from + 2, 28)
  const salt = 10 * scene.charCodeAt(0) + scene.charCodeAt(1)
  for (let layer = 1; layer <= 3; layer++) {
    const spacing = layer === 3 ? (scene === 'dunes' ? 1.93 : 1.34) : 1.96
    for (let i = Math.floor((from - 3) / spacing); i * spacing < to + 4; i++) {
      const j = i * 13 + layer * 1807 + salt
      const x = (i + noise(j + 1) * 0.41) * spacing
      const y = top(x) + [0, 2.8, 1.64, 0.31][layer] + noise(j + 6) * 0.85
      const w = spacing * (1.08 + 0.68 * noise(j - 3))
      const h = (scene === 'dunes' ? 1.31 : 1.72) + 1.37 * noise(j - 2)
      block(c, x, y, w, h, rock, j, layer)
    }
  }
  // Project one continuous depth gradient onto the road in thin strips.
  // Align strip boundaries with texels so translucent fills meet exactly.
  const fog = grad(c, 0, 0, 0, 5.95, rock[0] + 'a4', rock[0] + '00', rock[0] + '74', rock[0])
  const res = Math.abs(c.getTransform().a) || 1
  const step = Math.max(1, Math.ceil(res / 4))
  const left = Math.floor(from * res / step) * step
  const right = Math.ceil(to * res)
  for (let u = left; u < right; u += step) {
    const x = u / res
    const y = top(x)
    c.save()
    c.transform(1, (top(x + step / res) - y) * res / step, 0, 1, x, y)
    box(c, fog, 0, -0.3, step / res, 20)
    c.restore()
  }
  lip(c, from, to, top, '#120f3461', 0.91, 0.19, 3)
  lip(c, from, to, top, turf[0], 0.55, 0.19, 1)
  lip(c, from, to, top, turf[1], 0.419, 0.15, 2)
  lip(c, from, to, top, turf[2], 0.271, 0.129, 1)
  c.restore()

  c.save()
  c.beginPath()
  c.rect(from, -12, to - from, 34)
  c.clip()
  const spacing = ice ? 0.78 : plants ? 1.82 : 1.46
  for (let i = Math.floor((from - 2) / spacing); i * spacing < to + 2; i++) {
    const x = (i + 0.31 + noise(i) * 0.56) * spacing
    if (x < run.from || x >= run.to) continue
    c.save()
    c.translate(x, top(x))
    c.transform(1, top(x + 0.5) - top(x - 0.5), 0, 1, 0, 0)
    const clear = !map.items.some((a) => x > a.x - 0.3 && x < a.x + a.size + 0.3)
    if (plants) foliage(c, turf, i * 47 + salt, scene === 'maple', clear)
    else crust(c, turf, i * 47 + salt, scene, clear)
    c.restore()
  }
  lip(c, from, to, top, turf[3], 0.149, 0.051, 11)
  lip(c, from, to, top, turf[4], 0.054, 0.033, 8)
  for (let i = Math.floor(from * 5); i * 0.2 < to + 0.4; i++) {
    const x = i * 0.2 + noise(i + 8) * 0.16
    const y = top(x) + 0.062
    if (plants && !map.items.some((a) => x > a.x - 0.1 && x < a.x + a.size + 0.1)) {
      const k = noise(i + 22 + salt)
      if (k > 0.39) {
        poly(c, turf[3], x - 0.066, y, x + 0.061, y - k * 0.21, x + 0.032, y - 0.036,
          x + 0.117, y - k * 0.15, x + 0.065, y)
      }
    }
    const w = 0.016 + 0.047 * noise(i + 1)
    ellipse(c, x, y + noise(i) * 0.195, w, w * 0.32, turf[noise(i + 7) < 0.5 ? 2 : 4])
  }
  for (const [x, sign] of [[run.from, 1], [run.to, -1]]) {
    if (x < from - 0.65 || x > to + 0.65) continue
    c.save()
    c.translate(x, top(x))
    c.scale(sign, 1)
    // The bright edge ends exactly at the physical drop, with bevels below.
    const rim = grad(c, 0, 0, 0, 4, turf[4], rock[5] + 'b8', rock[3] + '00')
    const cast = grad(c, 0, 0.36, 0, 4, rock[0] + '9c', rock[0] + '00')
    poly(c, cast, 0, 0.23, 0.27, 0.38, 0.13, 1.06, 0.46, 1.91,
      0.3, 2.67, 0.55, 3.69, 0, 4)
    poly(c, rim, 0, 0, 0.083, 0.04, 0.067, 0.31, 0.19, 0.39, 0.054, 0.98,
      0.159, 1.78, 0.052, 2.14, 0.206, 2.74, 0.037, 3.25, 0.153, 4, 0, 4)
    c.restore()
  }
  c.restore()
}

export function ceiling(c, a) {
  c.save()
  c.translate(a.x, -a.y)
  const r = a.r
  box(c, '#181338', -r, -13, 2 * r, 12)
  const blue = palettes.cave[1]
  for (let j = 0; j < 11; j++) {
    const k = noise(a.x + j * 3)
    const x = -r + (j + 0.5) * (2 * r / 11)
    const d = j % 3 === 1 ? 0 : k * 0.5
    crystal(c, x, -4.5, (r / 5.5) * 1.18, 4.5 - d, 0.018 * (k - 0.5), j % 4 ? violet : blue)
  }
  for (let j = 0; j < 9; j++) {
    const k = noise(a.x + j)
    const x = -r + (j + 0.5) * (2 * r / 9)
    crystal(c, x, -5.15, (r / 4.5) * 1.1, 3.22 + k * 0.95, 0.03 * (k - 0.5), j % 4 ? blue : violet)
  }
  box(c, grad(c, 0, -5.4, 0, -0.5, '#181338', '#21133bd9', '#24124689', '#37216b00'), -r - 0.12, -5.4, 2 * r + 0.24, 4.9)
  for (let i = -1; i <= 1; i++) {
    const x = i * r * 0.59
    for (const side of [-1, 1]) {
      line(c, x + side * 0.18, -1.5, x, -1.28, '#271743', 0.168)
      line(c, x + side * 0.18, -1.5, x, -1.28, '#fff8c4', 0.091)
    }
  }
  c.restore()
}
