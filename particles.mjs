import { clamp, ellipse, tau } from './art.mjs'
import { EVT } from './model.mjs'
import { waterline } from './routes.mjs'

const MAX_P = 220
const MAX_RINGS = 14
const SPARK = 0, GLINT = 1, PAPER = 2, DUST = 3, SPRAY = 4, CHIP = 5

// Backlit mist, debris and the reflected colour of the track.
const surfacePalette = {
  bay: ['#ffefbf', '#ffc473', '#bd7240'],
  lagoon: ['#ffdebb', '#ffc86a', '#ec8855'],
  alpine: ['#fff0c8', '#cdf16f', '#aba061'],
  maple: ['#ffd282', '#ff8844', '#da4d24'],
  dunes: ['#ffda88', '#ffb55c', '#d97540'],
  frost: ['#f0ffff', '#ffffff', '#76dfff'],
  aurora: ['#c5fcff', '#ffffff', '#95d8ff'],
  cave: ['#a1ebff', '#78ffea', '#998cff'],
  caldera: ['#ffbc7c', '#ffda54', '#ff531a'],
}
const water = ['#d2ffff', '#ffffff', '#5edfff']
const air = ['#ffffff', '#fff6db', '#b6eeff']

// Each fleck follows its own ballistic arc. The horizontal motion accounts
// for drag analytically so dropped frames don't change the path it takes.
function advance(p, dt) {
  const scale = Math.exp(-p.drag * dt)
  p.x += p.vx * (p.drag ? (1 - scale) / p.drag : dt)
  p.vx *= scale
  p.y += (p.vy - 0.5 * p.g * dt) * dt
  p.vy -= p.g * dt
  p.age += dt
  if (p.age >= p.life) p.on = false
}

export class ParticleSystem {
  constructor() {
    this.pool = Array.from({ length: MAX_P }, () => ({
      on: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 0,
      age: 0,
      life: 0,
      g: 0,
      drag: 0,
      color: '#fff',
      shape: SPARK,
    }))
    this.rings = []
    this.callouts = []
    this.reset()
  }

  reset() {
    for (const p of this.pool) p.on = false
    this.rings.length = 0
    this.callouts.length = 0
    this.cursor = 0
    this.wheelEmit = 0
    this.step = 0
    this.frame = null
    this.rig = null
  }

  spawn(x, y, vx, vy, r, life, color, g = 0, drag = 3, shape = SPARK) {
    const p = this.pool[this.cursor]
    this.cursor = (this.cursor + 1) % MAX_P
    p.on = true
    p.x = x
    p.y = y
    p.vx = vx
    p.vy = vy
    p.r = r
    p.age = 0
    p.life = life
    p.g = g
    p.drag = drag
    p.color = color
    p.shape = shape
    return p
  }

  ring(x, y, r0, r1, life, color, width = 0.09) {
    if (this.rings.length >= MAX_RINGS) this.rings.shift()
    this.rings.push({ x, y, r0, r1, age: 0, life, color, width })
  }

  popup(text, tone = 'gold') {
    this.callouts.push({ text, tone, age: 0, life: 1.15 })
    if (this.callouts.length > 4) this.callouts.shift()
  }

  burst(x, y, count, colors, speed = 5.5, life = 0.45, g = 9, size = 0.11, shape = SPARK) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * tau + Math.sin(i * 19.3 + x) * 0.33
      const sp = speed * (0.5 + 0.85 * ((i * 37) % 10) / 10)
      const spread = shape === PAPER ? 0.14 + 0.48 * ((i * 13) % 9) / 9 : 0
      this.spawn(
        x + Math.cos(a) * spread,
        y + Math.sin(a) * spread,
        Math.cos(a) * sp,
        Math.sin(a) * sp + 1.2,
        size * (0.7 + 0.6 * ((i * 13) % 7) / 7),
        life * (0.75 + 0.4 * ((i * 29) % 5) / 5),
        colors[i % colors.length],
        g,
        2.4,
        shape === SPARK && i % 4 === 1 ? GLINT : shape,
      )
    }
  }

  // Fan a short impulse out from each wheel. A water landing emits its own spray at the waterline.
  kick(x, y, scene, power, wet = false) {
    const pal = wet ? water : surfacePalette[scene] || air
    const wheels = this.rig?.parts
    const angle = wet || !this.frame?.ground ? 0 : this.frame.angle
    const sn = Math.sin(angle), cs = Math.cos(angle)
    for (let side = -1; side <= 1; side += 2) {
      let id = side < 0 ? 5 : 9
      while (wheels && id >= 5 && id <= 9 && !wheels[id].on) id -= side
      const hub = wheels?.[id]
      const lx = wet ? side * 0.98 : hub?.x ?? side * 0.84
      const ly = wet ? 0 : (hub?.y ?? -0.54) - 0.29
      const px = x + lx * cs - ly * sn
      const py = y + lx * sn + ly * cs
      for (let i = 0; i < 7; i++) {
        const outward = side * power * (1 + i * 0.95)
        const lift = (wet ? 5.2 : 3.8) * power * (1 - i * 0.105)
        const mist = i % 3 === 0
        this.spawn(
          px, py,
          outward * cs - lift * sn, lift * cs + outward * sn,
          (mist ? 0.15 : 0.06) * power,
          (wet ? 0.7 : 0.42) - i * 0.034,
          pal[mist ? 0 : 1 + (i % 2)],
          wet ? 13 : 10, 2.2,
          mist ? DUST : wet ? SPRAY : CHIP,
        )
      }
    }
  }

  // Consume discrete WASM physics events from the event ring buffer.
  ingest(events, scene, onSfx) {
    if (!events?.length) return
    for (const ev of events) {
      const { kind, x, y, mag } = ev
      switch (kind) {
        case EVT.JUMP:
          if (mag === 3) this.kick(x, waterline, scene, 0.94, true)
          else if (this.frame?.flight) this.burst(x - 0.4, y - 0.36, 6, air, 3.2, 0.33, 6, 0.06)
          else this.kick(x, y, scene, 0.79)
          onSfx?.(mag === 3 ? 'wake' : 'jump')
          break
        case EVT.LAND:
          if (!events.some((a) => a.tick === ev.tick && a.kind === EVT.WATER))
            this.kick(x, y, scene, 0.63 + 0.68 * mag)
          onSfx?.('board')
          break
        case EVT.CUT:
          this.ring(x, y, 0.45, 2.5, 0.36, mag > 1.5 ? '#ffe659' : '#fff3d1', 0.11)
          this.burst(x, y, 16, ['#fff6b0', '#ff9b2e', '#ffffff'], 6.5, 0.45, 5, 0.1)
          if (mag > 1.5) this.popup('PERFECT CUT!', 'gold')
          onSfx?.(mag > 1.5 ? 'perfect' : 'cut')
          break
        case EVT.WATER:
          this.kick(x, y, scene, 1 + clamp(mag / 16) * 0.23, true)
          onSfx?.('wake')
          break
        case EVT.RING:
          this.ring(x, y, 0.7, 2.3, 0.3, '#5effb0', 0.09)
          this.burst(x, y, 12, ['#78ffc0', '#ffea70', '#ffffff'], 5.2, 0.4, 2, 0.09)
          if (mag >= 3) this.popup(`STREAK ×${Math.round(mag)}`, 'mint')
          onSfx?.('ring', 1 + Math.min(8, mag - 1) * 0.045)
          break
        case EVT.LASER:
          if (mag > 0.5) {
            this.ring(x, y, 0.3, 1.5, 0.25, '#ff7790', 0.09)
            this.burst(x, y, 14, ['#fff7b8', '#ff3b5e', '#ff9d2e'], 6.2, 0.38, 4, 0.1)
          }
          onSfx?.('laser')
          break
        case EVT.SHIELD_READY:
          this.ring(x, y, 0.8, 2.1, 0.32, '#7efaff', 0.09)
          onSfx?.('shield')
          break
        case EVT.DEFLECT: {
          const col = mag > 1.5 ? '#ffca3a' : '#70ffff'
          this.ring(x, y, 0.45, 2.4, 0.34, col, 0.12)
          this.burst(x, y, 18, [col, '#fff8c4', '#ffffff'], 6.8, 0.42, 6, 0.11)
          if (mag > 1.5) this.popup('RAM BASH!', 'gold')
          onSfx?.('deflect')
          break
        }
        case EVT.BOOST_STRIP:
          this.ring(x - 0.5, y - 0.45, 0.28, 1.4, 0.24, '#ffe45e', 0.08)
          this.burst(x - 0.8, y - 0.55, 16, ['#fff9c2', '#ffc629', '#ff7b18'], 6.2, 0.42, 6, 0.085)
          onSfx?.('boost')
          break
        case EVT.BURN:
          this.ring(x, y, 0.35, 1.65, 0.3, '#ff8b24', 0.1)
          this.burst(x, y, 16, ['#fff6b0', '#ff941d', '#ff4917', '#ffb81b'], 6.4, 0.44, 5, 0.12)
          if (mag > 1.5) this.popup('HEAT SURGE!', 'fire')
          onSfx?.('pop')
          break
        case EVT.CHECKPOINT:
          this.ring(x, y + 1.0, 0.6, 3.2, 0.48, '#4effb4', 0.12)
          this.burst(x, y + 1.2, 26, ['#4effb4', '#ffdc40', '#ffffff', '#36e3ff'], 7.8, 0.72, 6, 0.12, PAPER)
          this.popup(`${Math.round(mag)} KM CHECKPOINT`, 'mint')
          onSfx?.('checkpoint')
          break
        case EVT.CRASH:
          if (mag === 2) {
            this.kick(x, waterline, scene, 1.28, true)
            break
          }
          this.ring(x, y, 0.5, 3.0, 0.45, '#ff7426', 0.14)
          this.burst(x, y, 28, ['#e83615', '#ff6420', '#ffe259', '#fff4c4'], 8.5, 0.68, 8, 0.15)
          break
        case EVT.WIN:
          this.burst(x, y + 1.2, 32, ['#ffae00', '#ef4622', '#fff7cc', '#11cbad'], 8.5, 0.9, 5, 0.13, PAPER)
          break
      }
    }
  }

  // Emit along the distance travelled by the axle, with each new spray
  // advanced by the fraction of this frame already spent in the air.
  trail(dt, f, scene, rig) {
    const wet = f.wet
    const boost = !wet && f.last > f.tick
    const pal = wet ? water : surfacePalette[scene] || air
    const cs = Math.cos(f.angle), sn = Math.sin(f.angle)
    let rear = 5
    while (rear < 9 && !(f.mask & (1 << rear))) rear++
    const part = rig.parts[wet ? 10 : rear]
    const lx = wet ? part.x - 1.04 : part.x - 0.16
    const ly = wet ? part.y : part.y - 0.32
    const x = f.x + lx * cs - ly * sn
    const y = wet ? waterline + 0.015 : f.y + lx * sn + ly * cs - 0.056 * f.impact
    const rate = clamp((wet ? 5 : 3.55) * f.vx, 7, 68)
    this.wheelEmit += dt * rate
    while (this.wheelEmit >= 1) {
      this.wheelEmit--
      const age = this.wheelEmit / rate
      const offset = dt - age
      const i = this.step++
      const k = 0.5 + 0.5 * Math.sin(i * 7.72 + Math.sin(i * 4.7))
      const back = f.vx * (0.16 + 0.14 * k) + (wet ? 1.65 : 0.5)
      const mist = wet ? i % 3 === 0 : i % 3 !== 2
      const sparks = boost || scene === 'caldera'
      const shape = mist ? DUST : wet ? SPRAY : sparks ? SPARK : CHIP
      const lift = wet ? 1.45 + k * 2.25 : mist ? 0.65 + k * 0.68 : 1.2 + 1.7 * k
      const color = shape === SPARK
        ? (i % 2 ? '#ff9625' : '#fff697')
        : pal[mist ? 0 : 1 + (i % 2)]
      const p = this.spawn(
        x + offset * f.vx, y + offset * f.vy,
        -back * cs - lift * sn, -back * sn + lift * cs,
        (mist ? 0.125 : 0.047) * (0.82 + 0.69 * k),
        (wet ? 0.35 : 0.21) + 0.12 * k,
        color, wet ? 14 : mist ? 3.3 : 10, 3.1, shape,
      )
      advance(p, age)
      if (wet && i % 3 === 0) {
        const bow = this.spawn(
          f.x + offset * f.vx + part.x + 1.44, waterline,
          f.vx * 0.81, 1.42 + k * 1.45, 0.046, 0.25, '#eaffff', 19, 1.6, SPRAY,
        )
        advance(bow, age)
      }
    }
  }

  update(dt, f, scene, rig) {
    this.frame = f
    this.rig = rig
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].age += dt
      if (this.callouts[i].age >= this.callouts[i].life) this.callouts.splice(i, 1)
    }
    for (let i = 0; i < MAX_P; i++) {
      const p = this.pool[i]
      if (p.on) advance(p, dt)
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].age += dt
      if (this.rings[i].age >= this.rings[i].life) this.rings.splice(i, 1)
    }
    if (f?.ground && !f.end && (f.wet || f.vx > 5)) this.trail(dt, f, scene, rig)
  }

  drawWorld(c) {
    c.save()
    const opacity = c.globalAlpha
    for (const ring of this.rings) ripple(c, ring, opacity)
    for (let i = 0; i < MAX_P; i++) {
      const p = this.pool[i]
      if (!p.on) continue
      const u = p.age / p.life
      const a = opacity * (1 - u * u)
      const x = p.x, y = -p.y
      const r = p.r * (1 - u * 0.55)
      c.globalAlpha = a
      if (p.shape === DUST) {
        // A trailing swirl, lit over the top, stretches as it dissipates.
        const s = p.r * (0.5 + 1.4 * u)
        const dir = p.vx > 0 ? 1 : -1
        const slant = -dir * clamp((p.vy - 0.24) * 0.14, -0.5, 0.5)
        c.globalAlpha = opacity * 0.55 * (1 - u)
        ellipse(c, x, y, 2.5 * s, s * 0.46, p.color, slant)
        ellipse(c, x + dir * 0.24 * s, y - s * 0.26, 1.67 * s, s * 0.6, p.color, slant)
        ellipse(c, x - dir * s, y, 2.5 * s, 0.11 * s, '#fffce1', slant)
      } else if (p.shape === CHIP) {
        ellipse(c, x, y, r * 1.54, r * 0.79, p.color, i + u * 4.2)
      } else if (p.shape === SPRAY) {
        const angle = Math.atan2(-p.vy, p.vx)
        ellipse(c, x, y, 2.35 * r, r, p.color, angle)
        ellipse(c, x, y - r * 0.26, 1.64 * r, r * 0.52, '#faffff', angle)
      } else if (p.shape === PAPER) {
        c.save()
        c.translate(x, y)
        c.rotate(p.age * 8 + i)
        const width = r * (0.11 + 0.63 * Math.abs(Math.cos(i + p.age * 15)))
        c.fillRect(-width, -1.26 * r, 2 * width, 2.52 * r, p.color)
        c.fillRect(-width, -1.26 * r, 2 * width, r, '#fffbe397', '#fffbe300')
        c.restore()
      } else if (p.shape === GLINT) {
        const s = r * (0.6 + Math.sin(Math.PI * u))
        ellipse(c, x, y, s * 0.6, s * 0.6, '#fff7be55')
        ellipse(c, x, y, s * 1.65, s * 0.28, p.color, 0.18)
        ellipse(c, x, y, s * 0.24, s * 1.4, '#ffffff', 0.18)
      } else {
        const angle = Math.atan2(-p.vy, p.vx)
        const speed = Math.hypot(p.vx, p.vy) || 1
        const length = r + speed * 0.034 * (1 - u)
        c.globalAlpha = a * 0.34
        ellipse(c, x, y, 1.2 * length, r, p.color, angle)
        c.globalAlpha = a
        const dx = p.vx / speed, dy = -p.vy / speed
        const half = 0.5 * r
        c.beginPath()
        c.moveTo(x - length * dx, y - length * dy)
        c.lineTo(x - half * dy, y + half * dx)
        c.lineTo(x + length * dx, y + length * dy)
        c.lineTo(x + half * dy, y - half * dx)
        c.fillStyle = p.color
        c.fill()
        ellipse(c, x, y, 0.68 * length, 0.15 * r, '#ffffec', angle)
      }
    }
    c.restore()
  }

  // Tracers are phase-locked to travelled distance, so they slow down,
  // freeze and scrub in sync with the vehicle. Keep hazards unobscured.
  drawScreen(c, w, h, scene, t, f = this.frame) {
    if (!f || f.end) return
    const strength = clamp((f.vx - 11.6) / 7.6)
    if (strength <= 0) return
    const ink = f.last > f.tick || (f.thrust && (f.mask & 2048)) ? '#ffeb9b' : '#e5faff'
    c.save()
    for (let i = 0; i < 18; i++) {
      const d = 0.5 + 0.5 * Math.sin(i * 7.398 + 0.91)
      const u = (f.x * (0.068 + 0.026 * d) + i * 0.618) % 1
      const x = w * (1.19 - u * 1.38)
      const y = (i % 2 ? 0.07 + 0.19 * d : 0.76 + 0.2 * d) * h
      const r = w * (0.015 + strength * 0.043) * (1.6 - d)
      c.globalAlpha = strength * (0.21 + 0.32 * d)
      ellipse(c, x, y, r, h * 0.0014, i % 3 ? '#ffffff' : ink)
      if (!(i % 4)) ellipse(c, x - 0.7 * r, y + h * 0.005, r * 0.53, h * 0.00072, ink)
    }
    c.restore()
  }
}

// A pair of spinning crescents and a short central flash. Their arcs are
// streamed directly from the batch to avoid texture uploads during hits.
function ripple(c, ring, opacity) {
  const { x, y, color } = ring
  const u = ring.age / ring.life
  const rad = ring.r0 + (ring.r1 - ring.r0) * (1 - (1 - u) ** 2)
  const width = ring.width * (1 - u * 0.75)
  const a = opacity * (1 - u)
  c.globalAlpha = a * 0.16
  ellipse(c, x, -y, rad, rad, color)
  if (u < 0.45) {
    c.globalAlpha = opacity * (1 - u / 0.45)
    ellipse(c, x, -y, rad * 1.5, rad * 0.24, color)
    ellipse(c, x, -y, rad * 1.18, rad * 0.085, '#ffffee')
  }
  c.globalAlpha = a
  const phase = 0.52 + u * 1.16
  for (let side = 0; side < 2; side++) {
    const start = phase + side * Math.PI
    c.beginPath()
    c.arc(x, -y, rad, start, start + 2.38)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
    c.beginPath()
    c.arc(x, -y, rad + width * 0.23, start + 0.04, start + 1.18)
    c.strokeStyle = '#ffffe5'
    c.lineWidth = width * 0.48
    c.stroke()
    const head = start + 2.4
    ellipse(c, x + rad * Math.cos(head), -y + rad * Math.sin(head), width * 0.69, width * 1.73, '#fff7b2', head)
  }
}
