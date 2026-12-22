import { art, ellipse, line, ease } from './art.mjs'

// Articulated parts in the local 256 px coordinates of each painted cel.
// Each path follows the seam of a shoulder, hip, wing, fin or antenna.
const joints = [
  [
    [79, 154, 'M20 111L52 114 64 133 78 146 91 161 82 177 80 205 72 217H20Z'],
    [181, 152, 'M190 117L236 120 236 225H186L174 204 173 177 172 157 183 144Z'],
    [109, 189, 'M62 226L81 198 101 177Q124 177 124 201L123 250H57Z'],
    [151, 192, 'M141 201Q137 177 164 180L172 195 179 214 202 225V251H134Z'],
  ],
  [
    [62, 158, 'M8 123L49 131 55 145 77 163 73 183 64 195 62 218H8Z'],
    [169, 161, 'M180 132L199 132 200 179 190 185Q195 218 163 213L160 185 163 160 161 156Z'],
    [94, 192, 'M55 217L67 193 87 177Q108 180 104 206L116 246H46Z'],
    [147, 193, 'M129 205Q127 184 154 178L161 195 168 213 189 234 189 250 117 248Z'],
    [218, 178, 'M206 180L197 124 207 79H254V177L225 189Z'],
  ],
  [
    [91, 145, 'M-2 30H62L67 109 75 119Q70 131 90 140L93 161 49 197H-2Z'],
    [153, 144, 'M147 128Q166 117 157 105L168 17H256V173L173 162 150 151 145 145 140 130Z'],
  ],
  [
    [45, 124, 'M-3 -2H66L48 106 48 123 41 125 28 114 -3 87Z'],
    [65, 124, 'M68 8H143V49L81 84 75 91 68 127 61 127 55 92Z'],
    [43, 168, 'M-2 147L31 157 44 173 54 175 45 191 33 214H-2Z'],
    [112, 168, 'M60 224L95 185 106 170Q115 148 129 172L134 191 118 230H62Z'],
    [165, 168, 'M142 220L151 177 160 167 171 163 185 188 208 217 162 234Z'],
    [205, 162, 'M199 162L225 138 254 145V210L217 199 202 176Z'],
  ],
  [
    [202, 134, 'M200 84H256V189L208 172 201 152Q210 136 200 118Z'],
    [128, 147, 'M128 140Q154 125 171 124Q175 151 154 168L128 157Z'],
  ],
  [
    [134, 85, 'M106 12H168L162 97 140 93Q137 68 115 73L108 65Z'],
    [155, 128, 'M156 114L164 55 249 4H256V138L198 137 173 147 147 139 149 122Z'],
  ],
]
const rigs = []
function prepare(n) {
  function surface() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    canvas.dataset.actor = String(n)
    return canvas.getContext('2d')
  }
  const body = surface()
  body.drawImage(art.rivals, (n % 3) * 256, Math.floor(n / 3) * 256, 256, 256, 0, 0, 256, 256)
  body.globalCompositeOperation = 'destination-out'
  const limbs = joints[n].map(([x, y, d]) => {
    const clip = new Path2D(d),
      layer = surface()
    layer.clip(clip)
    layer.drawImage(body.canvas, 0, 0)
    body.fill(clip)
    return { image: layer.canvas, x, y }
  })
  return { body: body.canvas, limbs }
}
function sparkles(c, n, phase, rush) {
  const count = n === 1 ? 7 : 4
  for (let i = 0; i < count; i++) {
    const u = (phase * 0.27 + i * 0.367) % 1
    const x = (n === 1 ? 96 : 126) + Math.sin(i * 28 + u * 1.7) * (n === 1 ? 39 : 101) + rush * u * 45
    const y = n === 4 ? 118 - u * 88 : 62 - u * 68
    const r = (2.3 + 2.2 * rush) * Math.sin(Math.PI * u)
    if (n === 4) {
      c.strokeStyle = '#e2ffffd6'
      c.lineWidth = 1.6
      c.beginPath()
      c.arc(x, y, r * 1.6, 0, Math.PI * 2)
      c.stroke()
    } else if (n === 1) ellipse(c, x, y, r * 0.84, r * 1.76, i % 2 ? '#ffcd38' : '#ff7935', 0.34)
    else {
      line(c, x - r, y, x + r, y, '#b4fcff', r * 0.68)
      line(c, x, y - 1.6 * r, x, y + 1.6 * r, '#fff', r * 0.61)
    }
  }
}
export function warmActor(n) {
  return (rigs[n] ??= prepare(n))
}
export function actor(c, n, size, t, origin, advance) {
  const { body, limbs } = (rigs[n] ??= prepare(n))
  // Phase follows distance as the runner accelerates and coasts to a
  // stop. A replay seek produces the same pose without any frame history.
  const rush = ease(advance * 2) * ease((5.5 - advance) * 2)
  const phase = t * 3.1 + origin * 0.88 + advance * 4.8
  const swing = Math.sin(phase),
    bounce = Math.abs(Math.cos(phase))
  const limb = (id, angle, dx = 0, dy = 0) => {
    const l = limbs[id]
    c.save()
    c.translate(l.x + dx, l.y + dy)
    c.rotate(angle)
    c.drawImage(l.image, -l.x, -l.y)
    c.restore()
  }
  c.save()
  c.scale(size / 256, size / 256)
  c.translate(-128, -128)
  if (n < 2) {
    const sway = 0.045 + 0.26 * rush
    const rock = -0.09 * rush + 0.023 * swing
    const lift = (1 - bounce) * rush * 8
    if (n === 1) {
      limb(4, 0.11 * swing, 0, 3)
      ellipse(c, 178, 201, 30, 12, '#46222a', 0.04)
      line(c, 158, 198, 181, 204, '#cf5618', 3)
    }
    const fur = n ? '#54263a' : '#5389a5'
    ellipse(c, 124, 184 - lift, 38, 17, fur)
    limb(2, -swing * sway, 2, -Math.max(0, swing) * 12 * rush)
    limb(3, swing * sway, -1, -Math.max(0, -swing) * 12 * rush)
    c.translate(123, 175 - lift)
    c.rotate(rock)
    c.translate(-123, -175)
    ellipse(c, n ? 64 : 82, 154, 12, 12, fur)
    ellipse(c, n ? 166 : 175, 150, 12, 12, fur)
    limb(0, sway * swing - 0.08 * rush, 3, -4)
    c.drawImage(body, 0, 0)
    limb(1, -sway * swing + 0.07 * rush, -2, n ? 0 : -4)
    sparkles(c, n, phase, rush)
  } else if (n === 2 || n === 5) {
    const flap = Math.sin(t * (n === 2 ? 14 : 10) + origin + advance * 1.9)
    c.translate(0, 5 * flap)
    limb(0, 0.34 * flap - 0.07, n === 2 ? 9 : -4, 7)
    limb(1, -0.36 * flap + 0.09, -11, 6)
    c.drawImage(body, 0, 0)
    if (n === 5) sparkles(c, n, phase, rush)
  } else if (n === 3) {
    for (let i = 2; i < 6; i++) {
      const gait = swing * (i % 2 ? 1 : -1)
      limb(i, gait * (0.055 + 0.29 * rush), 0, -5 - rush * Math.max(gait, 0) * 7)
    }
    c.translate(0, 2 * swing - 5 * rush * (1 - bounce))
    limb(0, 0.1 * Math.cos(phase), 2, 3)
    limb(1, 0.17 * swing, 0, 3)
    c.drawImage(body, 0, 0)
  } else {
    limb(0, 0.27 * swing, -5, 0)
    ellipse(c, 148, 147, 26, 18, '#3b9491')
    c.drawImage(body, 0, 0)
    limb(1, 0.33 * Math.cos(phase), -1, 0)
    sparkles(c, n, phase, rush)
  }
  c.restore()
}
