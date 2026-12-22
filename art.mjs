import { extra } from './extras.mjs'
export const art = {}
export const tau = Math.PI * 2
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n))
export const mix = (a, b, t) => a + (b - a) * t
export const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x))
export function ellipse(c, x, y, rx, ry, color, angle = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, tau)
  c.fill()
}
export function line(c, x, y, x2, y2, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}
import rects from './rects.mjs'
export function textureUrl(name) {
  return globalThis.racingBunnyAssets?.[name] || 'art/' + name + '.webp'
}
export async function loadTexture(name) {
  const im = new Image()
  im.src = textureUrl(name)
  await im.decode()
  if (name !== 'kit') art[name] = im
  else
    for (const [id, [x, y, w, h]] of Object.entries(rects)) {
      const layer = document.createElement('canvas')
      layer.width = w
      layer.height = h
      layer.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h)
      art[id] = layer
    }
}
export function brass(c, x, y, s) {
  c.drawImage(art.cap, x - s, y - s, 2 * s, 2 * s)
}
function rod(c, x, y, x2, y2, w) {
  line(c, x, y, x2, y2, '#43220f', w)
  line(c, x, y, x2, y2, '#ad5910', w * 0.63)
  line(c, x - w * 0.11, y, x2 - w * 0.11, y2, '#ffde72', w * 0.2)
}
export function nim(c, o) {
  const t = o.t,
    go = o.speed || 0,
    sway = Math.sin(t * 3),
    brace = o.brace || 0
  c.save()
  c.translate(0.018, -0.064)
  c.scale(0.00365, 0.00365)
  ellipse(c, -24, -27, 46, 43, '#181819', -0.4)
  c.drawImage(art.pilot, -99, -72, 152, 75)
  c.translate(5 + brace * 8, sway * 2 + brace * 6 - (o.hop || 0) * 22)
  c.save()
  c.translate(30, -58)
  c.rotate(-0.08 * go + 0.06 * sway + (o.look || 0) * 0.14)
  ellipse(c, -21, -78, 32, 20, '#16171a', 0.36)
  c.save()
  c.translate(-8, -81)
  c.rotate(-0.34 * go + 0.035 * Math.sin(t * 5) + 0.19 * brace)
  c.drawImage(art.ears, -143, -78)
  c.restore()
  c.drawImage(art.head, -63, -89 + (o.hop || 0) * 6)
  const blink = !o.wide && (t + 1.4) % 3.7 < 0.095
  ellipse(c, 30, -15, 17, 23, '#19191a', 0.43)
  ellipse(c, 30, -15, 14, blink ? 1 : o.wide ? 22 : 18, '#fff0cc', 0.43)
  if (!blink) {
    let x = 36 + (o.look || 0) * -7,
      y = -12 + 5 * (o.look || 0)
    ellipse(c, x, y, 7, 10, '#111722', 0.4)
    ellipse(c, x + 2, y - 4, 2.4, 2.4, '#fff')
  }
  c.restore()
  c.save()
  c.translate(6, -32)
  // Speed changes the amplitude only. Keeping phase time-based also
  // gives the same flutter when scrubbing a replay in either direction.
  c.rotate(0.036 * Math.sin(t * 6.4) + 0.1 * go)
  c.transform(1 + go * 0.1, Math.sin(t * 4.7) * 0.032 + go * Math.sin(t * 12.2) * 0.046, 0, 1, 0, 0)
  c.drawImage(art.scarf, -202, -85)
  c.restore()
  c.restore()
}
// A three-blade airscrew turning in an oblique plane. The engine is drawn
// behind the rotor, with the spinner and two retaining nuts in front.
const rotorPathDefs = {
  body: 'M-.1-.139 L.203-.122 Q.309-.102 .327 0 Q.313 .125 .198 .132 L-.1 .155Z',
  band: 'M.165-.136 Q.213-.018 .165 .14 L.223 .135 Q.27 0 .223-.134Z',
  cowl: 'M-.12-.166 L-.014-.165 Q.072 0-.014 .167 L-.12 .167Z',
  blade: 'M-.028-.035 C-.08-.14-.126-.296-.048-.357 Q-.004-.39 .055-.359 C.111-.307 .074-.206 .035-.041Z',
  tip: 'M-.08-.302 Q-.062-.378 .013-.365 Q.059-.361 .072-.32 L.08-.295 Q.015-.27-.08-.286Z',
}
let rotorPaths = null
function getRotorPaths() {
  if (!rotorPaths) {
    rotorPaths = {}
    for (const [k, d] of Object.entries(rotorPathDefs)) rotorPaths[k] = new Path2D(d)
  }
  return rotorPaths
}
function rotor(c, angle, fast) {
  getRotorPaths()
  c.lineCap = c.lineJoin = 'round'
  function metal(x, y, x2, y2, colors) {
    const g = c.createLinearGradient(x, y, x2, y2)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  function fill(p, color, edge = '#4a200b', width = 0.014) {
    c.fillStyle = color
    c.fill(p)
    if (edge) {
      c.lineWidth = width
      c.strokeStyle = edge
      c.stroke(p)
    }
  }
  const honey = ['#8c420b', '#fff7a4', '#ffb127', '#a3420e', '#ffbc28']
  const gold = metal(0, -0.17, 0, 0.17, honey)
  const red = metal(0, -0.158, 0, 0.16, ['#ff9b4c', '#f34517', '#b01b0d', '#611c0a', '#a92c09'])
  const bladeGrad = metal(-0.09, 0, 0.08, 0, ['#671d08', '#ca3811', '#ff8330', '#ea3512', '#711b0d'])
  fill(rotorPaths.body, red)
  fill(rotorPaths.band, gold)
  line(c, 0.018, -0.095, 0.138, -0.088, '#fff69b', 0.017)
  for (let j = 0; j < 3; j++) {
    const x = 0.033 + j * 0.043
    line(c, x, 0.041, x + 0.016, -0.035, '#ff9947', 0.033)
    line(c, x, 0.033, x + 0.016, -0.039, '#351e15', 0.026)
  }
  fill(rotorPaths.cowl, gold)
  ellipse(c, -0.122, 0, 0.098, 0.173, '#512611')
  ellipse(c, -0.124, -0.006, 0.086, 0.156, '#ffc347')
  ellipse(c, -0.122, 0, 0.073, 0.135, '#272c33')
  ellipse(c, -0.139, 0, 0.058, 0.094, '#955120')
  c.translate(-0.126, 0)
  if (fast) {
    ellipse(c, 0, 0, 0.191, 0.376, '#fff8dd48')
    c.strokeStyle = '#ffeda5ae'
    c.lineWidth = 0.024
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      c.ellipse(0, 0, 0.177, 0.36, 0, angle + (i * tau) / 5, angle + (i * tau) / 5 + 0.78)
      c.stroke()
    }
  }
  for (let j = 0; j < 3; j++) {
    const a = angle + (j * tau) / 3,
      cos = Math.cos(a),
      sin = Math.sin(a)
    c.save()
    c.transform(cos * 0.59, sin, -sin * 0.495, cos, 0, 0)
    fill(rotorPaths.blade, bladeGrad, '#4a1d0c', 0.02)
    fill(rotorPaths.tip, '#fff2c3', null)
    line(c, -0.07, -0.256, 0.07, -0.25, '#ffc656', 0.022)
    line(c, -0.034, -0.095, -0.057, -0.215, '#ffac4f', 0.015)
    c.restore()
  }
  ellipse(c, -0.017, 0, 0.093, 0.104, '#441d0d')
  ellipse(c, -0.021, -0.005, 0.083, 0.093, gold)
  const hub = c.createRadialGradient(-0.064, -0.048, 0.001, -0.034, 0, 0.078)
  hub.addColorStop(0, '#fffbd8')
  hub.addColorStop(0.28, '#ffd659')
  hub.addColorStop(0.66, '#da7414')
  hub.addColorStop(1, '#78330c')
  ellipse(c, -0.042, 0, 0.064, 0.078, hub)
  ellipse(c, -0.068, -0.024, 0.016, 0.018, '#fff7c0')
}
// Pack all idle (30) and fast (12) rotor frames into one shared sprite sheet
// so fan animation never creates or uploads canvases during gameplay.
let rotorSheet = null
const rotorCell = 184
function ensureRotorSheet() {
  if (rotorSheet) return rotorSheet
  const sheet = document.createElement('canvas')
  sheet.width = rotorCell * 7
  sheet.height = rotorCell * 6
  const a = sheet.getContext('2d')
  const scale = (336 * rotorCell) / 276
  for (let i = 0; i < 30; i++) {
    a.save()
    a.translate((i % 7) * rotorCell + rotorCell / 2, Math.floor(i / 7) * rotorCell + rotorCell / 2)
    a.scale(scale, scale)
    rotor(a, (i * tau) / 90, false)
    a.restore()
  }
  for (let i = 0; i < 12; i++) {
    const slot = 30 + i
    a.save()
    a.translate((slot % 7) * rotorCell + rotorCell / 2, Math.floor(slot / 7) * rotorCell + rotorCell / 2)
    a.scale(scale, scale)
    rotor(a, (i * tau) / 36, true)
    a.restore()
  }
  rotorSheet = sheet
  return sheet
}
export function warmFan() {
  ensureRotorSheet()
}
export function fan(c, t, charge, phase, railMount = false) {
  c.save()
  c.lineCap = 'round'
  if (railMount) rod(c, 0.22, 0, 0.69, 0.07, 0.092)
  else rod(c, 0.22, 0.025, 0.45, 0.19, 0.098)
  const slices = charge ? 12 : 30
  const i =
    ((Math.round(((phase ?? t * (charge ? 32 : 1.55)) * slices * 3) / tau) % slices) + slices) % slices
  const slot = charge ? 30 + i : i
  const sheet = ensureRotorSheet()
  c.drawImage(
    sheet,
    (slot % 7) * rotorCell,
    Math.floor(slot / 7) * rotorCell,
    rotorCell,
    rotorCell,
    -0.411,
    -0.411,
    0.822,
    0.822,
  )
  if (charge) ellipse(c, 0.242, -0.082, 0.031, 0.026, '#fffa8a')
  c.restore()
}
export function seam(c, side, half = 0) {
  c.save()
  if (side === 3) c.rotate(Math.PI / 2)
  if (side === 2) half = half ? 3 - half : 0
  if (half) {
    c.beginPath()
    c.rect(-0.34, half === 1 ? -0.13 : 0, 0.68, 0.13)
    c.clip()
  }
  c.drawImage(art.collar, -0.31, -0.13, 0.62, 0.264)
  line(c, -0.27, 0, 0.27, 0, '#722600', 0.012)
  for (let x of [-0.24, 0.24]) {
    rod(c, x, -0.06, x + (half ? 0.068 * Math.sign(x) : 0), 0.052, 0.032)
    brass(c, x, -0.04, 0.034)
  }
  c.restore()
}
// Keep the socket centre coincident with the Rust hub, including when
// the rail slides under the cab. The blue strip contains no tyre pixels.
export function driveRail(c, wheels = 0) {
  c.drawImage(art.rail, -1.22, -0.2, 2.44, 0.4)
  for (let j = 0; j < 5; j++) {
    if (wheels & (1 << j)) continue
    const x = (j - 2) * 0.5
    ellipse(c, x, 0.085, 0.082, 0.082, '#3a1d0e')
    ellipse(c, x, 0.085, 0.068, 0.068, '#d49a3f')
    ellipse(c, x - 0.012, 0.073, 0.052, 0.052, '#f5da89')
    ellipse(c, x, 0.087, 0.05, 0.05, '#6a3c16')
    ellipse(c, x, 0.089, 0.036, 0.036, '#122236')
    ellipse(c, x - 0.011, 0.106, 0.016, 0.006, '#759eb4', 0.3)
  }
}
export function piece(c, id, rig, o) {
  const p = rig.parts[id],
    t = o.t
  c.save()
  c.translate(p.x, -p.y)
  c.lineCap = 'round'
  if (id === 0) {
    if (rig.parts[1].on && rig.b[4] !== 1) {
      rod(c, -0.29, 0.306, 0.29, 0.306, 0.108)
      brass(c, 0, 0.303, 0.045)
    }
    nim(c, o)
    c.drawImage(art.shell, -0.945, -0.316, 1.89, 0.699)
  } else if (id === 1) {
    if (rig.b[4] === 1) rod(c, -0.29 - p.x, -0.11, 0.29 - p.x, -0.11, 0.069)
    driveRail(c, rig.b[1])
  } else if (id === 2) {
    fan(c, t, o.charge, o.phase, rig.b[2] === 2)
  } else if (id === 3) {
    const high = p.y
    for (let side of [-1, 1]) {
      const x = (side === 1 ? 0.56 : -0.584) - p.x,
        y = high - (rig.b[4] === 2 && side === 1 ? 0.46 : 0.057)
      const xx = side * 0.8,
        yy = side === 1 ? -0.083 : 0.065
      rod(c, x, y, xx, yy, 0.046)
      brass(c, x, y, 0.059)
      brass(c, xx, yy, 0.06)
    }
    c.scale(1, 1 - (o.speed || 0) * 0.09)
    c.drawImage(art.wing, -1.48, -0.243, 2.84, 0.49)
  } else if (id === 4) {
    if (rig.b[4] === 2) {
      // A narrow saddle on the cowling leaves Nim's goggles clear.
      if (o.half !== 2) rod(c, 0, 0.065, -0.045, 0.369, 0.095)
      c.scale(0.64, 1)
    }
    seam(c, rig.b[4], o.half)
  } else if (id >= 10) {
    extra(c, id, o, p.parent)
  } else {
    const loaded = o.ground & (1 << id),
      front = rig.b[1] & ((1 << (id - 5)) - 1)
    c.scale(1, loaded ? 0.985 : 1)
    c.save()
    c.rotate((front ? o.frontSpin : o.spin) || 0)
    c.drawImage(art.wheel, -0.408, -0.408, 0.816, 0.816)
    c.restore()
    brass(c, 0, 0, 0.121)
  }
  c.restore()
}
export function machine(c, rig, mask, o) {
  for (const i of [1, 10, 4, 3, 11, 2, 0, 12, 14, 13, 15, 5, 6, 7, 8, 9]) {
    if (!(mask & (1 << i)) && !(i === 4 && o.half === 2)) continue
    if (o.skip & (1 << i)) continue
    c.save()
    if (o.bounce?.id === i) {
      let p = rig.parts[i],
        s = 1 + 0.09 * Math.sin(o.bounce.f * tau) * (1 - o.bounce.f)
      c.translate(p.x, -p.y)
      c.scale(s, s)
      c.translate(-p.x, p.y)
    }
    piece(c, i, rig, o)
    c.restore()
  }
}

const chassis = new WeakMap()
const fixedMask = (1 << 1) | (1 << 10) | (1 << 11) | (1 << 4) | (1 << 3)
function chassisCanvas(rig, fixed, half) {
  const key = fixed * 3 + half
  let cache = chassis.get(rig)
  if (!cache) {
    cache = new Map()
    chassis.set(rig, cache)
  }
  let cv = cache.get(key)
  if (!cv) {
    cv = document.createElement('canvas')
    cv.width = 690
    cv.height = 432
    const layer = cv.getContext('2d')
    layer.translate(390, 270)
    layer.scale(144, 144)
    layer.imageSmoothingQuality = 'high'
    machine(layer, rig, fixed, { t: 0, half })
    cache.set(key, cv)
  }
  return cv
}
export function warmMachine(rig) {
  const full = rig.mask & fixedMask
  if (full) chassisCanvas(rig, full, 0)
  if (rig.drop) {
    const afterCut = rig.mask & ~rig.drop & fixedMask
    if (afterCut) chassisCanvas(rig, afterCut, 1)
  }
}
export function raceMachine(c, rig, mask, o) {
  const fixed = mask & fixedMask
  if (fixed) {
    c.drawImage(chassisCanvas(rig, fixed, o.half), -390 / 144, -270 / 144, 690 / 144, 432 / 144)
  }
  if (o.half === 2 && fixed) {
    // The broken collar was painted into the detached chassis already.
    machine(c, rig, mask & ~fixed, { ...o, skip: 1 << 4 })
  } else machine(c, rig, mask & ~fixed, o)
}
