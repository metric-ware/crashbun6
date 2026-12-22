import { art, clamp, tau, mix, ease, ellipse, line, brass, nim, raceMachine } from './art.mjs'

import { framing, roadScale } from './camera.mjs'
import { landscape, weather } from './scenery.mjs'
import { flag, finish, drawCheckpoints } from './flags.mjs'
import { terrain } from './terrain.mjs'
import { waterline } from './routes.mjs'
import { fire } from './fire.mjs'
import { encounters, bubble, firstBombAfter } from './rivals.mjs'

// Lazily cache static buoy vector paths so Node imports stay safe and frames never re-parse SVG strings.
const buoyPathDefs = {
  chevron: 'M.13 .074L.332 .102 .58 .28 .323 .444 .125 .429 .372 .266Z',
  neck: 'M-.145-.36L-.115-.586H.115L.145-.36Z',
  drum: 'M-.366-.038L-.298-.336Q-.235-.45 0-.45Q.235-.45 .298-.336L.366-.038Q0 .088-.366-.038Z',
  stripe: 'M-.313-.272Q0-.207 .313-.272L.345-.131Q0-.067-.345-.131Z',
  rim: 'M-.39-.082Q0-.012 .39-.082V.048Q0 .131-.39 .048Z',
}
let buoyPaths = null
function getBuoyPaths() {
  if (!buoyPaths) {
    buoyPaths = {}
    for (const [k, d] of Object.entries(buoyPathDefs)) buoyPaths[k] = new Path2D(d)
  }
  return buoyPaths
}

// These gradients are only needed while making the buoy sprites.
function buoyGrads(c) {
  function mk(x0, y0, x1, y1, stops) {
    const gradient = c.createLinearGradient(x0, y0, x1, y1)
    for (const [t, color] of stops) gradient.addColorStop(t, color)
    return gradient
  }
  return {
    steel: mk(-0.36, 0, 0.36, 0, [
      [0, '#6f3712'],
      [0.25, '#ffd04c'],
      [0.5, '#fff0ad'],
      [0.75, '#b56718'],
      [1, '#6c3311'],
    ]),
    enamelTail: mk(-0.36, 0, 0.36, 0, [
      [0, '#095472'],
      [0.25, '#29edee'],
      [0.5, '#089cc1'],
      [0.75, '#089cc1'],
      [1, '#095472'],
    ]),
    enamelHead: mk(-0.36, 0, 0.36, 0, [
      [0, '#a02d11'],
      [0.25, '#ffc328'],
      [0.5, '#fb690d'],
      [0.75, '#fb690d'],
      [1, '#a02d11'],
    ]),
    silkTail: mk(0, 0.1, 0.9, 0.03, [
      [0, '#095472'],
      [0.2, '#089cc1'],
      [0.4, '#29edee'],
      [0.6, '#089cc1'],
      [0.8, '#095472'],
      [1, '#089cc1'],
    ]),
    silkHead: mk(0, 0.1, 0.9, 0.03, [
      [0, '#a02d11'],
      [0.2, '#fb690d'],
      [0.4, '#ffc328'],
      [0.6, '#fb690d'],
      [0.8, '#a02d11'],
      [1, '#fb690d'],
    ]),
  }
}

// Vertical colours are interpolated directly by the GPU.
const waterColors = ['#22cbd6c7', '#1398b260', '#00649334']
const lavaColors = ['#ffcd14', '#ff4a08c9', '#a21b3a38']

// Reusable options object avoids per-frame allocations in world().
const machineOpts = {
  t: 0,
  ground: 0,
  spin: 0,
  frontSpin: 0,
  speed: 0,
  impact: 0,
  brace: 0,
  wide: false,
  charge: false,
  phase: 0,
  half: 0,
  hop: 0,
}

function poly(c, points, color, stroke = '', w = 0.02) {
  c.beginPath()
  for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1])
  c.closePath()
  c.fillStyle = color
  c.fill()
  if (stroke) {
    c.lineWidth = w
    c.strokeStyle = stroke
    c.stroke()
  }
}
function foam(c, x, y, u) {
  for (let j = 0; j < 20; j++) {
    let a = 4 * u * (1 - u),
      b = Math.sin(j * 981.14)
    ellipse(
      c,
      x + b * u * 1.74,
      y - a * (1 + 0.66 * Math.cos(j * 46.81)),
      0.063,
      0.09,
      j % 2 ? '#fffbed' : '#63e1fc',
      b,
    )
  }
}
function bomb(c, x, y, t) {
  ellipse(c, x, y + 0.52, 0.54, 0.074, '#3214337a')
  c.drawImage(art.bomb, x - 0.625, y - 1.056, 1.25, 1.639)
  const fx = x + 0.375,
    fy = y - 0.987
  c.strokeStyle = '#ffb40b'
  c.lineWidth = 0.049
  c.beginPath()
  for (let j = 0; j < 6; j++) {
    const a = (j * tau) / 6 + t * 3,
      d = 0.1 + 0.09 * Math.sin(j + t * 16) ** 2
    c.moveTo(fx, fy)
    c.lineTo(fx + d * Math.cos(a), fy + d * Math.sin(a))
  }
  c.stroke()
  ellipse(c, fx, fy, 0.088, 0.088, '#ffffb3')
}
// The rear half is painted before the aircraft, the near half after it.
// The clear opening still matches the radius checked by the flight physics.
function ringArt(c, r, front, passed) {
  const rim = r + 0.13
  const side = front ? 1 : -1
  const ink = '#13213e'
  const edge = passed ? '#07483f' : '#102b58'
  const core = passed ? '#6dffb7' : '#58f7ff'
  const mid = passed ? '#0fc47c' : '#1b89e6'
  const deep = passed ? '#0a6c54' : '#1b4799'
  const brassGrad = c.createLinearGradient(-0.7, -rim, 0.7, rim)
  brassGrad.addColorStop(0, '#fff5b8')
  brassGrad.addColorStop(0.28, '#f5b838')
  brassGrad.addColorStop(0.65, '#c76c1b')
  brassGrad.addColorStop(1, '#ffdc74')
  const metal = c.createLinearGradient(0, -rim, 0, rim)
  metal.addColorStop(0, core)
  metal.addColorStop(0.24, mid)
  metal.addColorStop(0.52, deep)
  metal.addColorStop(0.78, mid)
  metal.addColorStop(1, core)
  c.save()
  c.scale(side, 1)
  c.lineCap = c.lineJoin = 'round'
  const arc = (rx, ry, width, color) => {
    c.beginPath()
    c.ellipse(0, 0, rx, ry, 0, -Math.PI / 2, Math.PI / 2)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  // Soft inner energy aura along the inside of the hoop
  arc(0.62, rim - 0.08, 0.24, passed ? '#44ffaa2a' : '#40eeff2e')
  // Cast-brass outer rim with dark enamel ink outline
  arc(0.72, rim + 0.02, 0.34, ink)
  arc(0.72, rim + 0.02, 0.255, brassGrad)
  // Recessed luminous enamel race track inside the brass hoop
  arc(0.69, rim - 0.005, 0.185, edge)
  arc(0.68, rim - 0.015, 0.132, metal)
  arc(0.665, rim - 0.032, 0.068, core)
  arc(0.652, rim - 0.044, 0.026, '#f4ffff')
  c.restore()
  if (!front) return

  // Ornate swept aviation wings & cast-brass beacon sockets at top and bottom.
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(1, sign)
    c.translate(0, -rim - 0.02)
    for (const dir of [-1, 1]) {
      c.save()
      c.scale(dir, 1)
      c.beginPath()
      c.moveTo(0.08, 0.09)
      c.lineTo(0.36, 0.04)
      c.lineTo(0.78, -0.25)
      c.lineTo(0.66, -0.31)
      c.lineTo(0.1, -0.16)
      c.closePath()
      c.lineJoin = 'round'
      c.lineWidth = 0.068
      c.strokeStyle = ink
      c.stroke()
      const wg = c.createLinearGradient(0.1, -0.26, 0.72, 0.06)
      wg.addColorStop(0, passed ? '#76ffc1' : '#74f5ff')
      wg.addColorStop(0.45, passed ? '#11b578' : '#257de0')
      wg.addColorStop(1, passed ? '#095f4a' : '#163d87')
      c.fillStyle = wg
      c.fill()
      line(c, 0.16, -0.13, 0.67, -0.26, '#e8ffff', 0.038)
      // Golden trim rib along lower winglet edge
      line(c, 0.14, 0.03, 0.54, -0.11, '#ffcf54', 0.036)
      c.restore()
    }
    // Cast-brass diamond bezel cradling a faceted beacon gem
    c.rotate(Math.PI / 4)
    c.fillStyle = ink
    c.beginPath()
    c.roundRect(-0.24, -0.24, 0.48, 0.48, 0.05)
    c.fill()
    c.fillStyle = brassGrad
    c.beginPath()
    c.roundRect(-0.195, -0.195, 0.39, 0.39, 0.035)
    c.fill()
    c.fillStyle = edge
    c.fillRect(-0.145, -0.145, 0.29, 0.29)
    c.fillStyle = mid
    c.fillRect(-0.12, -0.12, 0.24, 0.24)
    c.fillStyle = core
    c.beginPath()
    c.moveTo(-0.11, -0.11)
    c.lineTo(0.11, -0.11)
    c.lineTo(-0.11, 0.11)
    c.closePath()
    c.fill()
    c.fillStyle = '#ffffff'
    c.fillRect(-0.08, -0.08, 0.1, 0.1)
    c.restore()
  }
}
function ring(c, a, t, f, front) {
  const { x, y, r } = a
  const passed = !f.preview && a.id <= f.retired
  if (passed && f.x - x > 3) return
  c.save()
  if (passed) c.globalAlpha *= ease((3 - (f.x - x)) / 2)
  c.translate(x, -y)
  const h = r + 0.56
  c.stamp('ring' + [r, front, passed], -0.98, -h, 1.96, 2 * h, (layer) => ringArt(layer, r, front, passed), 160)
  if (!passed) {
    // Travelling rim glint
    const u = (t * 0.72 + x * 0.13) % 1
    const ang = Math.PI * u
    const side = front ? 1 : -1
    const sx = side * 0.67 * Math.sin(ang)
    const sy = side * (r + 0.1) * Math.cos(ang)
    const size = 0.072 * Math.sin(ang)
    ellipse(c, sx, sy, size * 1.4, size * 2.8, '#94ffff55', Math.atan2(0.67 * Math.cos(ang), (r + 0.1) * Math.sin(ang)))
    ellipse(c, sx, sy, size * 0.75, size * 2.1, '#ffffff', Math.atan2(0.67 * Math.cos(ang), (r + 0.1) * Math.sin(ang)))
    // Periodic beacon twinkle on the upper jewel
    if (front) {
      const tw = Math.max(0, Math.cos(t * 3.4 + x * 0.37)) ** 10
      if (tw > 0.02) {
        const by = -r - 0.15
        ellipse(c, 0, by, 0.24 * tw, 0.24 * tw, '#80ffff40')
        ellipse(c, 0, by, 0.36 * tw, 0.026 * tw, '#ffffff')
        ellipse(c, 0, by, 0.026 * tw, 0.36 * tw, '#ffffff')
      }
    }
  }
  c.restore()
}
function burst(c, x, y, t) {
  if (t <= 0 || t >= 1) return
  c.save()
  c.translate(x, y)
  c.globalAlpha = clamp(2 - t * 2)
  const palette = ['#331d39', '#ff7928', '#ffe657', '#fff3c9']
  const scale = 1 - Math.pow(1 - t, 3)
  for (let col = 0; col < 4; col++) {
    c.fillStyle = palette[col]
    c.beginPath()
    for (let j = col; j < 21; j += 4) {
      const a = j * 7.58,
        r = scale * (1.1 + (1.6 * (j % 5)) / 5),
        size = (1 - t) * (0.26 + 0.36 * Math.sin(j * 73) ** 2),
        ex = r * Math.cos(a),
        ey = r * Math.sin(a) - t * 0.76
      c.moveTo(ex + size, ey)
      c.arc(ex, ey, size, 0, tau)
    }
    c.fill()
  }
  c.restore()
}

function paintPath(c, p, fill, edge = '#352019', width = 0.029) {
  c.fillStyle = fill
  c.fill(p)
  if (edge) {
    c.lineWidth = width
    c.strokeStyle = edge
    c.stroke(p)
  }
}

function buoy(c, dir, wave) {
  const grads = buoyGrads(c)
  getBuoyPaths()
  const bright = dir > 0 ? '#29edee' : '#ffc328'
  const enamel = dir > 0 ? grads.enamelTail : grads.enamelHead
  const silk = dir > 0 ? grads.silkTail : grads.silkHead
  line(c, 0, -0.38, 0, -1.62, '#462817', 0.088)
  line(c, -0.011, -0.38, -0.011, -1.62, '#ffcc6d', 0.033)
  c.save()
  c.translate(0, -1.533)
  c.scale(dir, 1)
  c.beginPath()
  c.moveTo(0.026, 0)
  c.bezierCurveTo(0.36, -0.087, 0.54, 0.11 + wave, 0.96, 0.04 + wave)
  c.lineTo(0.747, 0.295 + wave)
  c.lineTo(0.96, 0.543 + wave)
  c.bezierCurveTo(0.54, 0.622 + wave, 0.32, 0.443, 0.026, 0.513)
  c.closePath()
  c.fillStyle = silk
  c.fill()
  c.strokeStyle = '#4b2612'
  c.lineWidth = 0.052
  c.stroke()
  c.strokeStyle = bright
  c.lineWidth = 0.023
  c.stroke()
  c.strokeStyle = '#552b10'
  c.lineWidth = 0.043
  c.beginPath()
  c.moveTo(-0.028, 0.05)
  c.lineTo(0.086, 0.05)
  c.moveTo(-0.028, 0.46)
  c.lineTo(0.086, 0.46)
  c.stroke()
  c.strokeStyle = '#ffec90'
  c.lineWidth = 0.023
  c.beginPath()
  c.moveTo(-0.028, 0.044)
  c.lineTo(0.08, 0.044)
  c.moveTo(-0.028, 0.454)
  c.lineTo(0.08, 0.454)
  c.stroke()
  c.translate(0, wave * 0.42)
  paintPath(c, buoyPaths.chevron, '#fffbe1', '#ffc85d', 0.012)
  line(c, 0.077, 0.08, 0.077, 0.425, '#fff3ba', 0.017)
  line(c, 0.3, 0.022, 0.49, 0.063, '#fffbe794', 0.017)
  line(c, 0.38, 0.483, 0.54, 0.508, '#16395587', 0.018)
  c.restore()
  brass(c, 0, -1.62, 0.084)
  paintPath(c, buoyPaths.neck, grads.steel)
  paintPath(c, buoyPaths.drum, enamel)
  paintPath(c, buoyPaths.stripe, '#fff5d9', '#693b2166', 0.011)
  paintPath(c, buoyPaths.rim, grads.steel)
  ellipse(c, -0.142, -0.359, 0.08, 0.026, '#ffffc8ae', -0.18)
  c.fillStyle = '#512919'
  c.beginPath()
  for (const u of [-0.265, 0, 0.265]) {
    c.moveTo(u + 0.018, 0.005)
    c.arc(u, 0.005, 0.018, 0, tau)
  }
  c.fill()
}
// The striped drums float behind the vehicle, with only the wash in
// front. Their pennants and reflections move with the local waterline.
function channelMarkers(c, map, left, right, t) {
  for (const a of map.waters) {
    if (!a.current || a.end < left || a.x > right) continue
    const dir = a.current === 7 ? 1 : -1
    for (let m = 0; m < 2; m++) {
      const x = m === 0 ? a.x + 1.55 : a.end - 1.55
      if (x < left - 1 || x > right + 1) continue
      const phase = t * 3.1 + x,
        bob = Math.sin(phase) * 0.048
      c.save()
      c.translate(x, -waterline + bob)
      ellipse(c, 0, 0.055, 0.68, 0.095, '#07437178')
      ellipse(c, 0, 0.032, 0.56, 0.042, '#dcffff8c')
      c.rotate(0.056 * Math.sin(phase - 0.9))
      const wave = Math.sin(t * 5 + x) * 0.068
      const frame = Math.round(wave * 100)
      c.stamp('buoy' + [dir, frame], -1.05, -1.78, 2.1, 1.95, (layer) => buoy(layer, dir, frame / 100), 160)
      c.restore()
    }
  }
}
// Biome-tuned translucent foreground water & incandescent molten lava palettes.
const waterTones = {
  frost: ['#4ceaffc4', '#169cd67a', '#0a4a824a'],
  aurora: ['#3bf2d8bd', '#127ea878', '#0931684c'],
  cave: ['#45fff0c4', '#1988b878', '#15255e50'],
  lagoon: ['#3de2dcb8', '#188ba870', '#123e7246'],
  maple: ['#2ed2ccb8', '#14849e6c', '#0b426646'],
}

function liquid(c, map, left, right, t, f) {
  const scene = map.level.scene
  for (const a of map.waters) {
    if (a.end < left || a.x > right) continue
    const x = a.x,
      w = a.end - x
    const vis0 = Math.max(0, left - x - 0.8)
    const vis1 = Math.min(w, right - x + 0.8)
    const width = Math.max(0, vis1 - vis0)
    if (width <= 0) continue
    c.save()
    c.translate(x, -waterline)
    c.beginPath()
    c.rect(vis0, -2.6, width, 14)
    c.clip()
    const [surface, middle, deep] = a.lava ? lavaColors : waterTones[scene] || waterColors
    c.fillRect(vis0, 0, width, 0.88, surface, middle)
    c.fillRect(vis0, 0.88, width, 2.6, middle, deep)
    c.fillRect(vis0, 3.48, width, 7, deep)

    const speed = a.current === 7 ? -1 : 1
    if (!a.lava) {
      // Soft painterly sunlit caustic shafts shifting gently beneath the surface.
      const rayPitch = 2.4
      const r0 = Math.floor((vis0 - 1.6) / rayPitch)
      const r1 = Math.ceil((vis1 + 1.6) / rayPitch)
      for (let i = r0; i <= r1; i++) {
        const sway = Math.sin(t * 1.15 + i * 1.7 + x * 0.2) * 0.26
        const rx = i * rayPitch + sway
        const rw = 0.34 + 0.16 * Math.sin(i * 3.1 + t * 0.8) ** 2
        ellipse(c, rx, 1.18, rw * 1.25, 1.38, '#a8ffff16', 0.34)
        ellipse(c, rx - 0.08, 0.88, rw * 0.56, 0.96, '#ebffff18', 0.34)
      }

      // Subsurface drifting shimmer bands and current streaks.
      const bandPitch = 2.1
      const drift = (speed * t * (a.current ? 1.35 : 0.45)) % bandPitch
      const b0 = Math.floor((vis0 - bandPitch) / bandPitch)
      const b1 = Math.ceil((vis1 + bandPitch) / bandPitch)
      for (let i = b0; i <= b1; i++) {
        const bx = i * bandPitch - drift + Math.sin(i * 5.3) * 0.4
        const by = 0.24 + ((i * 37) & 7) * 0.15
        const bw = 0.42 + ((i * 19) & 3) * 0.16
        ellipse(c, bx, by, bw, 0.026, '#e8ffff4c')
        if (i % 2 === 0) ellipse(c, bx + 0.65, by + 0.22, bw * 0.72, 0.019, '#88f4ff3b')
      }

      // Shoreline foam lapping against left and right cliff walls.
      if (vis0 <= 0.65) {
        const swell = 0.04 * Math.sin(t * 3.1 + x)
        ellipse(c, 0.14, 0.03 + swell, 0.36, 0.052, '#f2ffffcc')
        ellipse(c, 0.24, 0.14, 0.22, 0.028, '#9efbff66')
      }
      if (vis1 >= w - 0.65) {
        const swell = 0.04 * Math.cos(t * 3.1 + a.end)
        ellipse(c, w - 0.14, 0.03 + swell, 0.36, 0.052, '#f2ffffcc')
        ellipse(c, w - 0.24, 0.14, 0.22, 0.028, '#9efbff66')
      }
    } else {
      // Radiant heat haze rising above the molten pool and climbing the cliff walls.
      c.fillRect(vis0, -1.35, width, 1.35, '#ff480000', '#ff6f1434')
      if (vis0 <= 0.35) c.fillRect(-0.22, -2.55, 0.46, 2.78, '#ff440000', '#ff7c14cc')
      if (vis1 >= w - 0.35) c.fillRect(w - 0.24, -2.55, 0.46, 2.78, '#ff440000', '#ff7c14cc')
      // Drifting dark basalt crust plates with glowing molten undersides.
      const platePitch = 2.6
      const p0 = Math.floor(vis0 / platePitch)
      const p1 = Math.ceil(vis1 / platePitch)
      for (let i = p0; i <= p1; i++) {
        const px = i * platePitch + 0.9 + Math.sin(t * 0.45 + i * 2.1) * 0.28
        if (px < 0.5 || px > w - 0.5) continue
        const py = 0.16 + ((i * 29) & 3) * 0.16 + Math.sin(t * 1.8 + i) * 0.022
        const pw = 0.34 + ((i * 17) & 3) * 0.13
        ellipse(c, px, py + 0.032, pw * 1.12, 0.068, '#ff982499')
        ellipse(c, px, py, pw, 0.052, '#331532d6')
        ellipse(c, px - pw * 0.15, py - 0.014, pw * 0.52, 0.02, '#5a274888')
      }
      // Subtle molten gas bubbles popping along the surface.
      for (let i = p0; i <= p1; i++) {
        const phase = (t * 0.58 + i * 0.37) % 1
        if (phase > 0.55) continue
        const u = phase / 0.55
        const bx = i * platePitch + 1.9
        if (bx < 0.4 || bx > w - 0.4) continue
        const rad = (0.045 + 0.085 * Math.sin(u * Math.PI))
        ellipse(c, bx, -rad * 0.35, rad * 1.35, rad * 0.65, '#ffaa28cc')
        ellipse(c, bx - rad * 0.2, -rad * 0.52, rad * 0.55, rad * 0.26, '#fff9bd')
      }
    }

    const j0 = Math.max(0, Math.floor(vis0 * 4))
    const j1 = Math.min(Math.ceil(w * 4), Math.ceil(vis1 * 4))
    c.beginPath()
    for (let j = j0; j <= j1; j++) {
      const v = 0.031 * Math.sin(j * 0.62 + speed * t * 1.9) + 0.015 * Math.cos(j * 0.4 + speed * t)
      if (j === j0) c.moveTo(j / 4, v)
      else c.lineTo(j / 4, v)
    }
    if (!a.lava) {
      // Only opaque strokes on multi-segment polylines so round segment caps
      // never double-blend into visible dots along the waterline.
      c.lineWidth = 0.088
      c.strokeStyle = '#6feef8'
      c.stroke()
      c.lineWidth = 0.044
      c.strokeStyle = '#f4ffff'
      c.stroke()
      if (f.wet && f.x >= a.x && f.x <= a.end) {
        const tail = f.x - x - 0.95
        ellipse(c, f.x - x + 0.92, -0.02, 0.44, 0.075, '#f2ffffcc')
        line(c, tail - 1.56, 0.095, tail + 0.08, 0.012, '#ebffffd6', 0.082)
        line(c, tail - 2.18, 0.22, tail - 0.62, 0.145, '#b8ffff8a', 0.048)
        line(c, tail - 2.65, 0.34, tail - 1.25, 0.26, '#8cf8ff52', 0.032)
      }
    } else {
      c.lineWidth = 0.135
      c.strokeStyle = '#ff6a14'
      c.stroke()
      c.lineWidth = 0.082
      c.strokeStyle = '#ffbe30'
      c.stroke()
      c.lineWidth = 0.04
      c.strokeStyle = '#fff9bd'
      c.stroke()
    }
    c.restore()
  }
}
function airfield(c, map, left, right, t, f) {
  if (!map.gates.length || right < map.level.launch) return
  const x = Math.max(left, map.level.launch)
  const w = Math.max(0, right - x)
  c.save()
  // Soft warm coral warning haze below the flight floor and a gentle upper fringe at ceiling.
  c.fillRect(x, 0.45, w, 1.2, '#ff593000', '#e63c2444')
  c.fillRect(x, 1.65, w, 0.72, '#d82d2058', '#8a142622')
  c.fillRect(x, -8.55, w, 0.4, '#8a14261c', '#e63c2432')
  c.fillRect(x, -8.15, w, 0.55, '#e63c2426', '#ff593000')
  // Keep alternating aviation corridor markers anchored to the course.
  const pitch = 0.92
  const first = Math.floor((x - map.level.launch) / pitch)
  for (let i = first; map.level.launch + i * pitch < right; i++) {
    const u = map.level.launch + i * pitch
    const len = 0.5
    const alt = (i & 1) === 0
    for (const y of [1.65, -8.15]) {
      line(c, u, y, u + len, y, '#14223ea6', 0.082)
      line(c, u + 0.015, y, u + len - 0.015, y, alt ? '#ff6438ee' : '#fff5d6dd', 0.044)
    }
    if (i % 6 === 0) {
      const pulse = 0.72 + 0.28 * Math.sin(t * 4.2 + i)
      for (const y of [1.65, -8.15]) {
        ellipse(c, u + 0.25, y, 0.14 * pulse, 0.14 * pulse, '#ffae4248')
        ellipse(c, u + 0.25, y, 0.068, 0.068, '#14223e')
        ellipse(c, u + 0.25, y, 0.044, 0.044, '#ffdf6b')
      }
    }
  }
  for (const a of map.gates) {
    if (a.x > right + 1) break
    if (a.x > left - 1) ring(c, a, t, f, false)
  }
  c.restore()
}
function jumpCallout(c) {
  c.lineCap = c.lineJoin = 'round'
  c.font = '1.08px Lilita'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  // Warm espresso outline + bright sunlit cream-gold letters
  c.lineWidth = 0.24
  c.strokeStyle = '#3b1c0a'
  c.strokeText('JUMP', 0, 0.04)
  const g = c.createLinearGradient(0, -0.5, 0, 0.5)
  g.addColorStop(0, '#fffbe0')
  g.addColorStop(0.55, '#ffd748')
  g.addColorStop(1, '#f59c1a')
  c.fillStyle = g
  c.fillText('JUMP', 0, 0)
}

// The flame and its streaks share one local axis, even as the vehicle pitches.
// Use the last 0.2 s of existing 30 Hz race samples so sparks coast out on
// release, and scrubbing a replay gives the same trail at any display rate.
function boostStreaks(c, t, frames, nitro) {
  const now = t * 30
  const alpha = c.globalAlpha
  for (let i = Math.floor(now); i >= 0 && now - i < 6; i--) {
    const sample = frames[i]
    if (!sample || !(nitro ? sample.thrust : sample.last > sample.tick)) continue
    const u = (now - i) / 6
    const spread = Math.sin(i * 2.4) * (nitro ? 0.13 : 0.25)
    const x = -u * (4 + 0.16 * Math.cos(i * 1.7))
    const y = spread * (0.25 + u)
    const length = 0.48 - 0.25 * u
    c.globalAlpha = alpha * clamp((1 - u) * 3)
    line(c, x, y, x + Math.min(-x, length), y, i % 2 ? '#ff731e' : '#ffda48', 0.095 - 0.04 * u)
  }
  c.globalAlpha = alpha
}

function boostWakeArt(c, phase) {
  // Hand-painted tapered golden slipstream plume (no rigid straight sticks!)
  const wisp = (y0, len, amp, width, col0, col1) => {
    const g = c.createLinearGradient(0, y0, -len, y0)
    g.addColorStop(0, col0)
    g.addColorStop(0.55, col1)
    g.addColorStop(1, 'rgba(255,165,24,0)')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(0.08, y0 - width * 0.5)
    c.quadraticCurveTo(-len * 0.45, y0 - width * 0.42 + amp, -len, y0 + amp * 0.7)
    c.quadraticCurveTo(-len * 0.45, y0 + width * 0.42 + amp, 0.08, y0 + width * 0.5)
    c.closePath()
    c.fill()
  }
  const s1 = Math.sin(phase) * 0.075
  const s2 = Math.cos(phase * 1.5) * 0.06
  // Soft warm golden glow envelope hugging the rear tires
  const halo = c.createRadialGradient(0.12, 0.02, 0.05, -0.55, 0.02, 1.35)
  halo.addColorStop(0, 'rgba(255,242,150,0.48)')
  halo.addColorStop(0.45, 'rgba(255,152,24,0.22)')
  halo.addColorStop(1, 'rgba(255,120,16,0)')
  c.fillStyle = halo
  c.beginPath()
  c.ellipse(-0.52, 0.02, 1.32, 0.46, 0, 0, tau)
  c.fill()
  // Layered tapered aerodynamic wisps
  wisp(-0.2, 2.05 + s1 * 2.2, s1, 0.16, 'rgba(255,214,64,0.72)', 'rgba(255,134,20,0.42)')
  wisp(0.04, 2.45 - s2 * 2.0, -s2, 0.2, 'rgba(255,245,165,0.82)', 'rgba(255,154,28,0.46)')
  wisp(0.24, 1.85 + s2 * 1.8, s1 * 0.8, 0.14, 'rgba(255,196,48,0.68)', 'rgba(255,116,18,0.36)')
  // White-hot inner core ribbon
  wisp(0.02, 1.55 + s1 * 1.5, -s2 * 0.6, 0.075, 'rgba(255,254,230,0.9)', 'rgba(255,226,112,0.35)')
}
function drawThermals(c, map, left, right, t) {
  if (!map.thermals?.length) return
  for (const th of map.thermals) {
    if (th.x + th.r < left || th.x - th.r > right) continue
    const h = 7.8
    c.save()
    c.translate(th.x, -th.y)
    // Layered luminous updraft air column with bright inner core
    c.fillRect(-th.r * 0.82, -h, th.r * 1.64, h, '#8cfaff00', '#60eeff26')
    c.fillRect(-th.r * 0.4, -h, th.r * 0.8, h, '#e8ffff00', '#b8ffff3a')
    // Rising wind chevrons & sparkling air motes
    for (let j = 0; j < 5; j++) {
      const u = (t * 0.62 + j * 0.2) % 1
      const y = -u * h
      const a = Math.sin(u * Math.PI)
      c.globalAlpha = a * 0.82
      const sway = Math.sin(u * 5.6 + j * 2.1) * th.r * 0.26
      line(c, sway - 0.36, y + 0.26, sway, y - 0.16, '#4aefff66', 0.13)
      line(c, sway, y - 0.16, sway + 0.36, y + 0.26, '#4aefff66', 0.13)
      line(c, sway - 0.34, y + 0.24, sway, y - 0.16, '#f2ffff', 0.056)
      line(c, sway, y - 0.16, sway + 0.34, y + 0.24, '#f2ffff', 0.056)
      ellipse(c, sway + (j % 2 ? 0.52 : -0.52), y - 0.35, 0.045, 0.14, '#ffffffaa')
    }
    c.restore()
  }
}

export function world(c, w, h, g, f, after = 0) {
  const { map, rig } = g,
    q = map.level
  const preview = !!f.preview
  const t = (f.tick - (f.fraction || 0)) / 120 + after
  const lost = f.end === 2,
    win = f.end === 1,
    crash = f.end > 2
  const camera = framing(w, h, g, f, after)
  const { s, center, oy, focus } = camera
  const ratio = g.dpr
  const ox = center - f.x * s
  const left = -ox / s - 1,
    right = left + w / s + 2
  landscape(c, w, h, q.scene, { ...camera, x: f.x, t })
  c.save()
  c.translate(ox, oy)
  c.scale(s, s)
  if (!lost || focus < 0.99) {
    c.save()
    if (lost) c.globalAlpha = 1 - focus
    terrain(c, map, left, right, (preview ? s : roadScale(w, h)) * ratio, oy / s, (h - oy) / s)
    if ((preview || q.assisted) && map.marks?.length) {
      for (const m of map.marks) {
        if (m.x >= left - 1 && m.x <= right + 1) {
          c.drawImage(art.sign, m.x - 0.635, -map.height(m.x) - 1.66, 1.27, 1.72)
        }
      }
    }
    if (!g.i && map.holes.length) {
      const hx = map.marks[0].x
      const space = (right - 1 - hx)
      const visibility = ease((space - 1.18) / 1.3) * ease((hx - f.x) / 1.8)
      if (visibility > 0) {
        const bob = Math.sin(t * 4.2) * 0.06
        c.save()
        c.globalAlpha *= visibility
        c.translate(hx, -2.75 + bob)
        c.stamp('pracJump', -1.8, -0.78, 3.6, 1.56, jumpCallout, 192)
        c.restore()
      }
    }
    drawThermals(c, map, left, right, t)
    drawCheckpoints(c, map, left, right, f, t)
    channelMarkers(c, map, left, right, t)
    const bombs = map.bombs
    for (let bi = firstBombAfter(bombs, left); bi < bombs.length; bi++) {
      const b = bombs[bi]
      if (b.x > right) break
      if (!preview) {
        if (b.id < f.retired || f.cleared[(b.id - 1) >> 5] & (1 << ((b.id - 1) & 31))) continue
        if (b.id === f.retired) {
          const alpha = ease(1 - (t - f.retiredAt / 120) / 0.14)
          if (alpha > 0) {
            c.save()
            c.globalAlpha *= alpha
            bomb(c, b.x, -b.y, t)
            c.restore()
          }
          continue
        }
      }
      bomb(c, b.x, -b.y, t)
    }
    airfield(c, map, left, right, t, f)
    encounters(c, map, left, right, f, t, g.flameRange)
    if (preview && left < 0 && !q.flight) flag(c, 0, 0, 1.55, false, t, true)
    if (right > map.length - 2) finish(c, map, t)
    const fx = g.mode === 'replay' ? g.replayFx : g.particles
    if (!preview) fx?.drawWorld(c)
    c.restore()
  }
  if (!preview && !lost) {
    let delta = (f.tick - f.cut) / 120
    if (f.cut >= 0 && delta < 1.46) {
      c.save()
      c.translate(f.cx + delta * f.cv * 0.84, -f.cy - delta * f.dy + delta * delta * 9.3)
      c.rotate(2.28 * delta)
      raceMachine(c, rig, rig.drop, { half: 2, t, spin: f.spin, frontSpin: f.spin })
      c.restore()
    }
    if (!f.wet && !f.flight) {
      const x = Math.floor(f.x * 2) / 2
      const a = map.height(x),
        b = map.height(x + 0.5)
      const floor = a < -50 || b < -50 ? map.height(f.x) : mix(a, b, (f.x - x) * 2)
      if (floor > -4) {
        const strength = clamp(1 - (f.y - floor - .94) / 4.5)
        c.save()
        c.translate(f.x, -floor)
        if (a > -4 && b > -4) c.transform(1, (a-b)*2, 0, 1, 0, 0)
        c.globalAlpha = strength
        ellipse(c, 0, .018, 1.58, .12, '#25122633')
        ellipse(c, 0, .018, 1.42, .069, '#25122a70')
        c.restore()
      }
    }
  }
  c.restore()
  c.save()
  // Render from a local origin. World displacement never enters the
  // machine transform, even kilometres into a replay.
  c.translate(center, oy)
  c.scale(s, s)
  if (!preview && !lost) {
    c.save()
    if (f.wet) {
      c.beginPath()
      c.rect(-4, -15, 8, 15 - waterline)
      c.clip()
    }
    c.translate(0, -f.y + 0.056 * f.impact)
    if (crash) {
      c.translate(after * 0.84, after * after * 4 - after * 1.6)
      c.rotate(-after * 3.1)
    }
    c.rotate(-f.angle)
    // Soft tapered golden slipstream wake when riding a speed strip
    if (!crash && f.last > f.tick && f.mask & 2) {
      const wFrame = ((Math.round(t * 22) % 12) + 12) % 12
      c.save()
      c.translate(rig.parts[1].x - 0.92, -rig.parts[1].y + 0.08)
      c.globalAlpha = clamp((f.last - f.tick) / 48)
      boostStreaks(c, t, g.run.frames, false)
      c.stamp('bwake' + wFrame, -2.85, -0.62, 3.15, 1.24, (layer) => boostWakeArt(layer, (wFrame / 12) * tau), 112)
      c.restore()
    }
    if (!crash && f.mask & (1 << 11)) {
      const mount = rig.parts[11]
      c.save()
      c.translate(mount.x - 0.36, -mount.y)
      boostStreaks(c, t, g.run.frames, true)
      if (f.thrust && !f.end) {
        c.scale(-1, 1)
        fire(c, t, 2.1, 0.64, true)
      }
      c.restore()
    }
    machineOpts.t = t
    machineOpts.ground = f.ground ? f.mask : 0
    machineOpts.spin = f.spin
    machineOpts.frontSpin = f.spin
    machineOpts.speed = clamp(f.vx / 12)
    machineOpts.impact = f.impact
    machineOpts.brace = f.ground * 0.55
    machineOpts.wide = !!f.glide
    machineOpts.charge = f.thrust
    machineOpts.phase = f.shaft + after * 2.65
    machineOpts.half = f.cut < 0 ? 0 : 1
    machineOpts.hop = win ? Math.sin(clamp(after * 1.6) * Math.PI) : 0
    raceMachine(c, rig, f.mask, machineOpts)
    if (f.flameOn && !f.end && !crash) {
      const pulse = 0.92 + 0.08 * Math.sin(t * 42)
      ellipse(c, 1.03, -0.135, 0.13 * pulse, 0.085 * pulse, '#ff921c44')
      ellipse(c, 1.055, -0.135, 0.085 * pulse, 0.048 * pulse, '#fff7b875')
    }
    c.restore()
    // Bullet-time Breakaway Cut shrinking golden target ring!
    if (g.bulletCut > 0 && !crash && !win) {
      const u = clamp(g.bulletCut / 1.8)
      c.save()
      c.translate(0, -f.y + 0.32)
      c.beginPath()
      c.arc(0, 0, 0.9 + u * 1.7, 0, tau)
      c.strokeStyle = '#ffdf40'
      c.lineWidth = 0.1
      c.stroke()
      c.beginPath()
      c.arc(0, 0, 1.15, 0, tau)
      c.strokeStyle = '#ffffff88'
      c.lineWidth = 0.045
      c.stroke()
      c.restore()
    }
    if (!crash && f.mask & (4096 | 16384)) bubble(c, f, t, rig)
    if (crash) burst(c, 0.68, -f.y, after * 1.6)
  } else if (lost) {
    c.save()
    c.translate(0, -waterline + 0.15 + 0.04 * Math.cos(t * 5))
    c.scale(1.65, 1.65)
    nim(c, { t, wide: true })
    c.restore()
    if (after < 0.63) foam(c, 0, -waterline, after / 0.63)
  }
  c.translate(-f.x, 0)
  if (!lost) {
    liquid(c, map, left, right, t, f)
    for (const a of map.gates) {
      if (a.x > right + 1) break
      if (a.x > left - 1) ring(c, a, t, f, true)
    }
  }
  c.restore()
  // Screen-space ambient biome weather & speed tracers
  if (!preview) {
    weather(c, w, h, q.scene, f.x, t)
    const fx = g.mode === 'replay' ? g.replayFx : g.particles
    fx?.drawScreen(c, w, h, q.scene, t, f)
  }
  if (flightCue(f, map, w, s, center) && !f.end) {
    const next = map.gates.find((a) => a.x > f.x)
    const y = clamp(oy - next.y * s, 44, h - 44)
    const x = w - 22
    const pulse = 1 + 0.08 * Math.sin(t * 7)
    ellipse(c, x - 3, y, 16 * pulse, 16 * pulse, '#102941cc')
    ellipse(c, x - 3, y, 14 * pulse, 14 * pulse, '#ffc93866')
    ellipse(c, x - 3, y, 11.5 * pulse, 11.5 * pulse, '#112a46')
    poly(c, [x - 7, y - 7, x + 5, y, x - 7, y + 7], '#ffd53e', '#112139', 1.8)
  }
  if (win) {
    for (let j = 0; j < 68; j++) {
      const y = after * (0.68 + (j % 6) * 0.09) - 0.8 + 0.75 * Math.sin(j * 8.83)
      c.fillStyle = ['#ffae00', '#ef4622', '#fff7cc', '#11cbad'][j % 4]
      c.fillRect(w * (0.48 + 0.38 * Math.cos(j * 49.7)), y * h, 5 + Math.cos(j + t * 7) * 4, 9)
    }
  }
}

function flightCue(f, map, w, s, center) {
  if (!f.flight) return false
  const next = map.gates.find((a) => a.x > f.x)
  return next && (next.x - f.x) * s + center > w + 1
}
