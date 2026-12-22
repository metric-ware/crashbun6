import { fire } from './fire.mjs'
import { art, ellipse, line, tau, clamp } from './art.mjs'

import { actor, warmActor } from './actors.mjs'
const elements = {
  frost: 0,
  aurora: 0,
  caldera: 1,
  cave: 2,
  dunes: 3,
  alpine: 3,
  maple: 3,
  bay: 4,
  lagoon: 4,
  sky: 5,
}
const colors = ['#27e1ff', '#ff5410', '#df66ff', '#ffb524', '#24f9c4', '#ffde3d']

// Pre-rendered front hex-energy prow shield sprites avoid per-frame gradient allocation & rasterization.
const barrierSprites = [null, null]
const barrierBounds = { x0: 0.54, y0: -0.78, w: 1.24, h: 1.80, ppm: 192 }

function barrierSprite(amber) {
  const idx = amber ? 1 : 0
  if (barrierSprites[idx]) return barrierSprites[idx]
  const { x0, y0, w, h, ppm } = barrierBounds
  const pw = Math.ceil(w * ppm)
  const ph = Math.ceil(h * ppm)
  const cv = document.createElement('canvas')
  cv.width = pw
  cv.height = ph
  const c = cv.getContext('2d')
  c.scale(ppm, ppm)
  c.translate(-x0, -y0)
  c.lineCap = 'round'
  c.lineJoin = 'round'

  const deep = amber ? '#752904' : '#065478'
  const mid = amber ? '#ff9910' : '#14d4ff'
  const bright = amber ? '#ffe26a' : '#8ef9ff'
  const hot = amber ? '#fffce4' : '#f2ffff'

  // Forward-curved aerodynamic energy prow that hugs the nose/weapon and clears the front tire cleanly
  const traceOuter = (ctx) => {
    ctx.beginPath()
    ctx.moveTo(0.72, -0.58)
    ctx.bezierCurveTo(1.22, -0.50, 1.56, -0.22, 1.58, 0.16)
    ctx.bezierCurveTo(1.60, 0.44, 1.54, 0.68, 1.44, 0.84)
  }
  const traceShell = (ctx) => {
    ctx.beginPath()
    ctx.moveTo(0.72, -0.58)
    ctx.bezierCurveTo(1.22, -0.50, 1.56, -0.22, 1.58, 0.16)
    ctx.bezierCurveTo(1.60, 0.44, 1.54, 0.68, 1.44, 0.84)
    // Inner contour stays strictly outside the front tire arc (center ~1.0, 0.54..0.74, r=0.41)
    ctx.bezierCurveTo(1.42, 0.62, 1.38, 0.36, 1.30, 0.14)
    ctx.bezierCurveTo(1.18, -0.18, 0.96, -0.44, 0.72, -0.58)
    ctx.closePath()
  }

  // 1. Soft outer ambient glow hugging the curved leading face
  const bloomGrad = c.createLinearGradient(0, -0.62, 0, 0.88)
  bloomGrad.addColorStop(0, amber ? 'rgba(255, 160, 20, 0)' : 'rgba(20, 212, 255, 0)')
  bloomGrad.addColorStop(0.2, amber ? 'rgba(255, 160, 20, 0.24)' : 'rgba(20, 212, 255, 0.24)')
  bloomGrad.addColorStop(0.55, amber ? 'rgba(255, 194, 48, 0.32)' : 'rgba(64, 232, 255, 0.32)')
  bloomGrad.addColorStop(0.84, amber ? 'rgba(255, 160, 20, 0.20)' : 'rgba(20, 212, 255, 0.20)')
  bloomGrad.addColorStop(1, amber ? 'rgba(255, 160, 20, 0)' : 'rgba(20, 212, 255, 0)')
  traceOuter(c)
  c.strokeStyle = bloomGrad
  c.lineWidth = 0.22
  c.stroke()

  // 2. Translucent 3D Fresnel energy armor body (feathered cleanly behind the prow, never touching tire)
  const shellLayer = document.createElement('canvas')
  shellLayer.width = pw
  shellLayer.height = ph
  const sc = shellLayer.getContext('2d')
  sc.scale(ppm, ppm)
  sc.translate(-x0, -y0)
  sc.lineJoin = 'round'
  sc.lineCap = 'round'

  const fresnel = sc.createLinearGradient(0.92, 0.12, 1.60, 0.12)
  fresnel.addColorStop(0, amber ? 'rgba(255, 152, 18, 0.00)' : 'rgba(20, 210, 255, 0.00)')
  fresnel.addColorStop(0.45, amber ? 'rgba(255, 168, 28, 0.22)' : 'rgba(28, 218, 255, 0.22)')
  fresnel.addColorStop(0.82, amber ? 'rgba(255, 208, 72, 0.56)' : 'rgba(110, 245, 255, 0.54)')
  fresnel.addColorStop(1, amber ? 'rgba(255, 246, 174, 0.84)' : 'rgba(225, 255, 255, 0.82)')
  traceShell(sc)
  sc.fillStyle = fresnel
  sc.fill()

  // 3. Interlocking hexagonal forcefield honeycomb clipped to the prow & softly feathered
  const hexLayer = document.createElement('canvas')
  hexLayer.width = pw
  hexLayer.height = ph
  const hc = hexLayer.getContext('2d')
  hc.scale(ppm, ppm)
  hc.translate(-x0, -y0)
  traceShell(hc)
  hc.clip()

  hc.save()
  hc.translate(1.24, 0.14)
  hc.rotate(-0.1)
  const hr = 0.118
  const dx = hr * 1.5
  const dy = hr * Math.sqrt(3)
  for (let col = -4; col <= 4; col++) {
    for (let row = -5; row <= 5; row++) {
      const cx = col * dx
      const cy = row * dy + (col & 1 ? dy * 0.5 : 0)
      hc.beginPath()
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3
        const vx = cx + Math.cos(a) * hr
        const vy = cy + Math.sin(a) * hr
        if (k === 0) hc.moveTo(vx, vy)
        else hc.lineTo(vx, vy)
      }
      hc.closePath()
      if (((col * 5 + row * 11) & 3) === 0) {
        hc.fillStyle = amber ? 'rgba(255, 232, 118, 0.30)' : 'rgba(182, 252, 255, 0.28)'
        hc.fill()
      }
      hc.strokeStyle = amber ? 'rgba(255, 242, 154, 0.82)' : 'rgba(200, 253, 255, 0.80)'
      hc.lineWidth = 0.018
      hc.stroke()
    }
  }
  hc.restore()

  // Feather hex grid softly toward the rear edge & tips
  hc.globalCompositeOperation = 'destination-in'
  const hexMask = hc.createLinearGradient(0.90, 0.14, 1.58, 0.14)
  hexMask.addColorStop(0, 'rgba(0,0,0,0)')
  hexMask.addColorStop(0.35, 'rgba(0,0,0,0.35)')
  hexMask.addColorStop(0.75, 'rgba(0,0,0,0.92)')
  hexMask.addColorStop(1, 'rgba(0,0,0,1)')
  hc.fillStyle = hexMask
  hc.fillRect(x0, y0, w, h)

  sc.drawImage(hexLayer, x0, y0, w, h)

  // Softly fade the top & bottom tips so the shield dissolves cleanly without hard cuts
  sc.globalCompositeOperation = 'destination-in'
  const tipMask = sc.createLinearGradient(0, -0.60, 0, 0.86)
  tipMask.addColorStop(0, 'rgba(0,0,0,0)')
  tipMask.addColorStop(0.14, 'rgba(0,0,0,0.85)')
  tipMask.addColorStop(0.84, 'rgba(0,0,0,0.92)')
  tipMask.addColorStop(1, 'rgba(0,0,0,0)')
  sc.fillStyle = tipMask
  sc.fillRect(x0, y0, w, h)

  c.drawImage(shellLayer, x0, y0, w, h)

  // 4. Tapered high-contrast rim & luminous energy spine (dissolves cleanly at tips, no round caps)
  const makeTipFade = (colMid, aMid, aPeak) => {
    const g = c.createLinearGradient(0, -0.60, 0, 0.86)
    g.addColorStop(0, colMid + '00')
    g.addColorStop(0.15, colMid + aMid)
    g.addColorStop(0.52, colMid + aPeak)
    g.addColorStop(0.86, colMid + aMid)
    g.addColorStop(1, colMid + '00')
    return g
  }

  traceOuter(c)
  c.strokeStyle = makeTipFade(deep, '52', '82')
  c.lineWidth = 0.082
  c.stroke()

  traceOuter(c)
  c.strokeStyle = makeTipFade(mid, 'bc', 'ff')
  c.lineWidth = 0.052
  c.stroke()

  traceOuter(c)
  c.strokeStyle = makeTipFade(bright, 'c8', 'ff')
  c.lineWidth = 0.030
  c.stroke()

  // 5. Crisp glossy glass/energy specular arcs along upper brow & forward prow apex
  c.beginPath()
  c.moveTo(0.96, -0.50)
  c.bezierCurveTo(1.28, -0.40, 1.52, -0.16, 1.56, 0.14)
  c.strokeStyle = hot
  c.lineWidth = 0.018
  c.stroke()

  c.beginPath()
  c.moveTo(1.57, 0.26)
  c.bezierCurveTo(1.56, 0.46, 1.52, 0.62, 1.46, 0.75)
  c.strokeStyle = amber ? 'rgba(255, 250, 210, 0.75)' : 'rgba(235, 255, 255, 0.75)'
  c.lineWidth = 0.014
  c.stroke()

  // Battle Shield signature prow ramming chevron glow right at the forward apex
  if (amber) {
    c.beginPath()
    c.moveTo(1.36, -0.12)
    c.quadraticCurveTo(1.53, 0.02, 1.58, 0.16)
    c.quadraticCurveTo(1.54, 0.30, 1.38, 0.44)
    c.strokeStyle = 'rgba(255, 248, 190, 0.60)'
    c.lineWidth = 0.024
    c.stroke()
  }

  barrierSprites[idx] = cv
  return cv
}

export function warmAllEffects() {
  barrierSprite(false)
  barrierSprite(true)
  for (let n = 0; n < 6; n++) warmActor(n)
}

function sparks(c, x, y, age, color) {
  c.save()
  c.globalAlpha = clamp(1 - age)
  c.lineWidth = 0.08
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = pass ? color : '#fff8b6'
    c.beginPath()
    for (let n = pass; n < 11; n += 2) {
      const a = 2.4 * n,
        dx = Math.cos(a),
        dy = Math.sin(a)
      const r = 0.42 + age * (1.15 + (n % 3) * 0.38)
      c.moveTo(x + dx * r, y + dy * r)
      c.lineTo(x + dx * (r + 0.18), y + dy * (r + 0.18))
    }
    c.stroke()
  }
  c.restore()
}

export function portrait(c, element, x, y, size) {
  const n = elements[element]
  c.drawImage(
    art.rivals,
    (n % 3) * 256,
    Math.floor(n / 3) * 256,
    256,
    256,
    x - size / 2,
    y - size / 2,
    size,
    size,
  )
}
// Match the simulation's linear ground sample, including sloping ice.
function rivalHeight(map, x, air) {
  const pos = x * 8,
    i = Math.floor(pos),
    h = map.road[i]
  return h < -50 ? air : h + (map.road[i + 1] - h) * (pos - i) + 0.9
}

function alert(c, x, y) {
  ellipse(c, x, y, 0.36, 0.36, '#572416')
  ellipse(c, x, y, 0.316, 0.316, '#f03716')
  line(c, x, y - 0.172, x, y + 0.015, '#fff7b2', 0.1)
  ellipse(c, x, y + 0.16, 0.057, 0.057, '#fff7b2')
}

export function firstBombAfter(bombs, minX) {
  let lo = 0,
    hi = bombs.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (bombs[mid].x <= minX) lo = mid + 1
    else hi = mid
  }
  return lo
}

function dragonFire(c, map, f, t, range) {
  const cs = Math.cos(f.angle),
    sn = Math.sin(f.angle)
  // Anchor inside the dragon's open fiery throat (behind the fangs) and track
  // chassis landing compression so the flame stays fused to the nozzle.
  const x = f.x + 0.945 * cs - 0.135 * sn,
    y = -f.y + 0.056 * f.impact - 0.945 * sn - 0.135 * cs
  const rival = map.rivals[f.enemy],
    rivalDist = rival && f.blasted !== f.enemy + 1 ? rival[0] - f.rivalAdvance - f.x : Infinity
  let bomb = null
  const bombs = map.bombs
  for (let i = firstBombAfter(bombs, f.x + 0.5); i < bombs.length; i++) {
    const b = bombs[i]
    if (b.x - f.x > range + 3) break
    if (!(f.cleared?.[(b.id - 1) >> 5] & (1 << ((b.id - 1) & 31)))) {
      bomb = b
      break
    }
  }
  const bombDist = bomb ? bomb.x - f.x : Infinity
  const length = Math.max(0.5, range - (x - f.x))
  let rise = -sn * 2.7
  if (rivalDist < range + 3 && rivalDist > 2 && rivalDist <= bombDist) {
    const target = -rivalHeight(map, rival[0] - f.rivalAdvance, rival[1]) - y
    rise += (target - rise) * clamp((range + 3 - rivalDist) / 3)
  } else if (bomb) {
    rise += (-bomb.y - y - rise) * clamp((range + 3 - bombDist) / 3) * 0.72
  }
  const aim = Math.atan2(rise, length)
  const reach = Math.hypot(length, rise)
  c.save()
  c.translate(x, y)
  c.rotate(aim)
  fire(c, t, reach, 1.54)
  c.restore()
}
export function encounters(c, map, left, right, f, t, range) {
  if (f.flameOn && !f.end) dragonFire(c, map, f, t, range)
  for (let index = f.preview ? 0 : f.enemy; index < map.rivals.length; index++) {
    const [origin, base] = map.rivals[index]
    const current = !f.preview && index === f.enemy
    const x = origin - (current ? f.rivalAdvance : 0)
    if (x > right + 1) break
    if (x < left - 1 || f.blasted === index + 1) continue
    const rkind = map.rivals[index][2]
    const element =
      rkind !== undefined
        ? ['frost', 'caldera', 'cave', 'dunes', 'bay', 'sky'][rkind] || map.level.scene
        : map.level.split && origin > map.release
          ? 'sky'
          : map.level.scene
    const yOff = current ? f.rivalYOff || 0 : rkind === 2 ? 2.15 : 0
    const rScale = current ? f.rivalScale || 1 : 1
    const altitude = rivalHeight(map, x, base) + yOff
    const gap = x - f.x
    if (current && gap < -1.85) continue
    const moving = current && f.rivalDelta > 0
    const bob = Math.cos(t * 4 + origin + (current ? f.rivalAdvance * 2.1 : 0)) * 0.06
    const size = (f.preview ? 2.36 : 2.08) * rScale
    c.save()
    c.translate(x, -altitude + bob)
    if (current && gap < 0) c.globalAlpha *= clamp(1 + gap / 1.85)
    if (map.height(x) > -50 && yOff < 1.2) ellipse(c, 0, 0.87 - bob + yOff * 0.15, 0.69 * rScale, 0.095, '#31183b52')
    // Pufferfish danger glow when inflated
    if (rkind === 4 && rScale > 1.08) {
      ellipse(c, 0, 0, 0.82 * rScale, 0.82 * rScale, '#24f9c430')
    }
    if (moving) {
      // A few strokes trail the runner, leaving the space ahead clear.
      c.strokeStyle = colors[elements[element]] + 'ab'
      c.lineWidth = 0.08
      c.beginPath()
      for (let j = 0; j < 3; j++) {
        const u = (t * 2.7 + j * 0.39) % 1,
          y = j * 0.28 - 0.22,
          start = 0.64 + u * 0.44
        c.moveTo(start, y)
        c.lineTo(start + 0.64 * (1 - u), y)
      }
      c.stroke()
      c.strokeStyle = '#fff6d8'
      c.lineWidth = 0.029
      c.beginPath()
      for (let j = 0; j < 3; j++) {
        const u = (t * 2.7 + j * 0.39) % 1,
          y = j * 0.28 - 0.22,
          start = 0.64 + u * 0.44
        c.moveTo(start, y)
        c.lineTo(start + 0.44 * (1 - u), y)
      }
      c.stroke()
    }
    actor(c, elements[element], size, t, origin, current ? f.rivalAdvance : 0)
    if (current && gap >= 0 && gap <= 19) alert(c, 0, -1.41 * rScale)
    c.restore()
  }
  // Lava Golem's airborne molten ember projectile!
  if (!f.preview && f.projActive) {
    const px = f.projX,
      py = -f.projY
    if (px >= left - 1 && px <= right + 1) {
      const pulse = 0.9 + 0.14 * Math.sin(t * 28)
      ellipse(c, px + 0.28, py - 0.12, 0.36 * pulse, 0.22 * pulse, '#ff531055', -0.4)
      ellipse(c, px, py, 0.44 * pulse, 0.44 * pulse, '#ff6a1499')
      ellipse(c, px, py, 0.30 * pulse, 0.30 * pulse, '#ffcb2b')
      ellipse(c, px - 0.05, py - 0.05, 0.14 * pulse, 0.14 * pulse, '#fffbe0')
    }
  }
  if (f.burnAt) {
    const age = t - f.burnAt / 120
    if (age >= 0 && age < 0.36) {
      const u = age / 0.36
      c.save()
      c.globalAlpha = clamp(1 - u)
      ellipse(c, f.burnX, -f.burnY, 0.32 + u * 0.78, 0.32 + u * 0.78, '#ff7d1c66')
      ellipse(c, f.burnX, -f.burnY, 0.22 * (1 - u), 0.22 * (1 - u), '#fff9ba')
      c.restore()
      sparks(c, f.burnX, -f.burnY, u, '#ff7032')
    }
  }
  const hit = f.laserTime || f.flameHitAt
  if (!hit) return
  const age = t - hit / 120
  if (age < 0 || age > 0.38) return
  const x = f.hitX,
    y = f.hitY
  const didHit = !f.laserTime || !!f.laserHit
  if (f.laserTime && age < 0.17) {
    const cs = Math.cos(f.angle),
      sn = Math.sin(f.angle)
    const from = f.x + 1.125 * cs - 0.17 * sn,
      top = -f.y + 0.056 * f.impact - 1.125 * sn - 0.17 * cs
    c.save()
    c.globalAlpha = clamp((0.17 - age) * 11)
    line(c, from, top, x, -y, '#f7346b55', 0.3)
    line(c, from, top, x, -y, '#ff2644', 0.16)
    line(c, from, top, x, -y, '#fff5b4', 0.066)
    ellipse(c, from, top, 0.12, 0.12, '#fff6c7')
    if (didHit) ellipse(c, x, -y, 0.4, 0.4, '#ffffcf')
    c.restore()
  }
  if (didHit) sparks(c, x, -y, age / 0.38, '#ff7032')
}
export function bubble(c, f, t, rig) {
  const amber = !!(f.mask & 16384)
  if (f.blockedAt) {
    const age = t - f.blockedAt / 120
    if (age < 0.36) {
      const x = f.blockX - f.x,
        y = -f.blockY
      c.save()
      c.globalAlpha = clamp(1 - age / 0.36)
      c.beginPath()
      c.arc(x, y, 0.35 + age * 3.1, 0, tau)
      c.strokeStyle = amber ? '#fff494' : '#84faff'
      c.lineWidth = 0.09
      c.stroke()
      sparks(c, x, y, age / 0.36, amber ? '#ffb334' : '#70ffff')
      c.restore()
    }
  }
  if (amber ? !f.battleHits : f.tick < f.shieldReadyAt) return
  // Measure active front wheel/float reach so the barrier always clears the front tire cleanly
  let frontX = 1.14
  if (rig) {
    for (let id = 5; id < 10; id++) {
      if (f.mask & (1 << id)) frontX = Math.max(frontX, rig.parts[id].x + 0.41)
    }
    if (f.mask & (1 << 10)) frontX = Math.max(frontX, rig.parts[10].x + 1.43)
  }
  const shiftX = frontX > 1.42 ? frontX - 1.42 : frontX < 1.2 ? -0.22 : 0
  c.save()
  c.translate(0, -f.y + 0.056 * f.impact)
  c.rotate(-f.angle)
  const recharge = f.shieldReadyAt ? clamp((t - f.shieldReadyAt / 120) * 4.5) : 1
  const pulse = 1 + 0.012 * Math.sin(t * 6.5) + 0.04 * Math.sin(recharge * Math.PI)
  const scale = (0.45 + 0.55 * recharge) * pulse
  c.translate(0.95 + shiftX, 0.12)
  c.scale(scale, scale)
  c.translate(-0.95, -0.12)
  c.globalAlpha = 0.62 + 0.38 * recharge
  const { x0, y0, w, h } = barrierBounds
  c.drawImage(barrierSprite(amber), x0, y0, w, h)
  // Subtle animated crystal glint gliding cleanly along the front prow curve
  const glintU = (t * 0.6) % 1
  const ga = Math.sin(glintU * Math.PI)
  if (ga > 0.06) {
    const gy = -0.34 + glintU * 0.94
    const gx = 1.58 - 0.24 * Math.pow((gy - 0.16) / 0.65, 2)
    c.globalAlpha *= ga * 0.52
    ellipse(c, gx, gy, 0.02, 0.13, amber ? '#fffbe0' : '#f0ffff', (gy - 0.16) * -0.45)
  }
  c.restore()
}
