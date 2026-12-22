// Draw each animation once. Both effects use the simulation clock, including
// replay and pause.
const frames = 24
const sheets = []

function paint(c, phase, exhaust) {
  const sway = Math.sin(phase),
    roll = Math.cos(phase)
  const tip = 304 + 10 * Math.sin(phase * 2)
  const grad = c.createLinearGradient(0, 0, 296, 0)
  grad.addColorStop(0, '#ffd445')
  grad.addColorStop(0.28, '#ff9818')
  grad.addColorStop(0.65, '#ff5310')
  grad.addColorStop(1, '#d6220c')

  // Tapered nozzle jet: starts with a smooth rounded tip tucked inside the
  // dragon's throat (or nitro bell), stays compact through the jaws/nozzle,
  // then billows into curling animated tongues with no blunt left edge.
  function tongue(length, neck, belly, bend, offset, color, edge, rootX = 0) {
    const span = length - rootX
    const wave = exhaust ? 0 : 5.5 * Math.sin(phase * 2 + offset * 0.14)
    const billow = exhaust ? 0.14 : 0.18
    c.beginPath()
    c.moveTo(rootX, 0)
    // Smooth rounded root tucked inside the nozzle.
    c.quadraticCurveTo(rootX, -neck, rootX + span * 0.055, -neck)
    // Expand cleanly once clear of the teeth / nozzle lip.
    c.bezierCurveTo(
      rootX + span * billow,
      -neck * 1.15 + offset * 0.18,
      rootX + span * 0.28,
      -belly + offset - wave,
      rootX + span * 0.46,
      -belly * 0.74 + offset - wave,
    )
    c.bezierCurveTo(
      rootX + span * 0.62,
      -belly * 0.36 + offset + wave,
      rootX + span * 0.67,
      -belly * 0.96 + offset + bend,
      rootX + span * 0.82,
      -belly * 0.58 + offset + bend,
    )
    c.quadraticCurveTo(rootX + span * 0.76, -belly * 0.22 + bend + offset, length, offset * 0.82 - bend)
    c.bezierCurveTo(
      rootX + span * 0.77,
      belly * 0.92 + bend + offset,
      rootX + span * 0.62,
      belly * 0.78 + offset - wave,
      rootX + span * 0.49,
      belly * 0.44 + offset - wave,
    )
    c.bezierCurveTo(
      rootX + span * 0.32,
      belly * 0.94 + offset + wave,
      rootX + span * billow,
      neck * 1.15 + offset * 0.18,
      rootX + span * 0.055,
      neck,
    )
    c.quadraticCurveTo(rootX, neck, rootX, 0)
    c.closePath()
    if (edge) {
      c.lineWidth = exhaust ? 3.4 : 3.6
      c.lineJoin = 'round'
      c.strokeStyle = edge
      c.stroke()
    }
    c.fillStyle = color
    c.fill()
  }

  if (exhaust) {
    tongue(tip, 6.2, 22, 4 * sway, 0, grad, '#b52e12')
    tongue(234 + 18 * roll, 4.8, 16, -3 * sway, 0, '#ffdf39')
    tongue(148 + 16 * sway, 3.4, 10, 2 * roll, 0, '#ffffdc')
    return
  }

  // Outer billowing tongues emerge smoothly from the compact throat jet.
  tongue(246 + 32 * roll, 3.0, 22, 7 * sway, -15, grad, '#bd3414', 6)
  tongue(242 - 28 * roll, 3.0, 21, -7 * sway, 14, grad, '#bd3414', 6)
  tongue(tip, 3.4, 27, 13 * sway, 0, grad, '#bd3414', 1)

  // Hot orange-gold mid-flames bridge right back into the dragon's throat.
  tongue(204 + 26 * roll, 2.7, 17, 6 * sway, -11, '#ffb418', null, 3)
  tongue(198 - 24 * roll, 2.7, 17, -6 * sway, 10, '#ffb418', null, 3)
  tongue(262 + 14 * sway, 3.1, 19, 9 * sway, 0, '#ffdc2f', null, 0)

  // Blazing white-hot nozzle core pours directly out of the dragon's jaws.
  tongue(168 + 20 * roll, 2.5, 12, 5 * roll, -2.5, '#ffffcc', null, 0)
  tongue(110 - 16 * roll, 2.1, 7.5, -3 * roll, 2.5, '#fffdf0', null, 0)

  // Small lively embers dancing off the flame plume.
  for (let k = 0; k < 5; k++) {
    const u = (phase / (Math.PI * 2) + k * 0.21) % 1
    const ex = 64 + u * 238
    const side = k % 2 ? 1 : -1
    const ey = side * (16 + 22 * Math.sin(u * Math.PI)) + Math.sin(phase * 2 + k * 2.1) * 5
    const er = (2.8 - u * 1.9) * Math.sin(u * Math.PI)
    if (er > 0.35) {
      c.fillStyle = k % 3 === 0 ? '#fff7b5' : '#ff941d'
      c.beginPath()
      c.ellipse(ex, ey, er * 1.9, er, side * 0.18, 0, Math.PI * 2)
      c.fill()
    }
  }
}

function sheet(exhaust) {
  const cv = document.createElement('canvas')
  const w = exhaust ? 160 : 320,
    h = exhaust ? 64 : 112
  cv.width = w * 4
  cv.height = (h * frames) / 4
  const c = cv.getContext('2d')
  for (let i = 0; i < frames; i++) {
    c.setTransform(w / 320, 0, 0, h / (exhaust ? 68 : 112), (i % 4) * w, (Math.floor(i / 4) + 0.5) * h)
    paint(c, (i * 2 * Math.PI) / frames, exhaust)
  }
  return { cv, w, h }
}

export function fire(c, t, length, height, exhaust = false) {
  const { cv, w, h } = (sheets[+exhaust] ??= sheet(exhaust))
  const i = Math.floor(Math.max(0, t) * (exhaust ? 48 : 36)) % frames
  c.drawImage(cv, (i % 4) * w, Math.floor(i / 4) * h, w, h, 0, -height / 2, length, height)
}
