import { art, clamp, ease, tau, ellipse, line, machine, piece } from './art.mjs'
import { kind, part, options, remove, names, count, slot } from './model.mjs'
import { btn, row, tray, tiles, partGuide, muteBtn, fullscreenBtn } from './ui.mjs'
import { fx } from './audio.mjs'

function wheelbase(b) {
  const wheels = b[1]
  if (!wheels || !(wheels & (wheels - 1))) return ''
  const first = Math.log2(wheels & -wheels),
    last = 31 - Math.clz32(wheels)
  return ((last - first) * 0.5).toFixed(1)
}
const same = (a, b) => a.join() === b.join()
function board(c, w, h, top, seat) {
  const im = art.shop
  const sw = Math.max(w, Math.min(h * 1.41, w * 1.67))
  const x = (w - sw) / 2
  c.drawImage(im, 0, 0, im.width, 693, x, top, sw, seat - top + 1)
  c.drawImage(im, 0, 693, im.width, im.height - 693, x, seat, sw, h - seat)
}
function jack(c, rig, s, x, y, seat) {
  const p = rig.parts[1],
    py = y + (p.on ? -p.y + 0.12 : 0.27) * s
  if (p.on) x += p.x * s
  ellipse(c, x, seat + 3, s * 0.95, s * 0.042, '#57240f69')
  c.drawImage(art.jack, x - s * 0.549, py, s * 1.098, seat - py + 5)
}
function axleLabel(c, value, x, y, size, color) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.stamp(
    'axle' + value + color,
    -0.5,
    -0.65,
    1,
    1.3,
    (layer) => {
      layer.scale(1 / 96, 1 / 96)
      layer.font = '96px Lilita'
      layer.fillStyle = color
      layer.textAlign = 'center'
      layer.textBaseline = 'middle'
      layer.fillText(value, 0, 0)
    },
    96,
  )
  c.restore()
}
export class Bench {
  constructor(g) {
    this.g = g
    this.clear()
  }
  clear() {
    this.drag = null
    this.pick = null
    this.tool = -1
    this.wheelMenu = false
    this.blocked = null
    this.preview = 0
    this.targets = []
    this.snapped = null
    this.flash = null
    this.floatRig = null
  }
  get b() {
    return this.g.b
  }
  get guided() {
    return this.g.i === 0
  }
  get ready() {
    let { b, rig } = this.g
    const q = this.g.course
    if (q.flight) return !!((b[2] || b[6]) === 1 && b[3])
    return (
      count(b[1]) === 2 &&
      !(b[4] && !rig.drop) &&
      (!q.split || (b[4] === 1 && (b[2] || b[6]) === 1 && b[3]))
    )
  }
  get suggestion() {
    const { course, b } = this.g
    if (course.flight) return !b[3] ? 3 : b[2] || b[6] ? -1 : 2
    if (!b[0]) return 0
    if (count(b[1]) < 2) return 1
    if (course.channels && !b[5]) return 5
    if (course.split) {
      if (b[4] !== 1) return 4
      if ((b[2] || b[6]) !== 1) return 2
      if (!b[3]) return 3
    }
    return -1
  }
  get hint() {
    const { b, course, rig } = this.g
    if (this.guided) {
      if (this.drag?.moved && !this.snapped && this.drag.id > 0) return 'Release to return to stock'
      if (!b[0]) return '1 of 3 · Drag the rail under the cab'
      if (!b[1]) return '2 of 3 · Drag a wheel to the rear axle'
      if (!this.ready)
        return b[1] === 1 ? '3 of 3 · Fit the other wheel at the front' : '3 of 3 · Refit the rear wheel'
      return 'Press ▶ to race. Jump at the gold arrow!'
    }
    if (b[4] && !rig.drop)
      return ['', 'Fit a rail below the collar', 'Fit a wing above the collar', 'Fit an engine behind the collar'][b[4]]
    if (course.flight) return b[3] ? 'Fit cab boost' : 'Fit a wing'
    if (!b[0]) return 'Fit the drive rail'
    if (count(b[1]) !== 2) return b[1] ? 'Add second wheel' : 'Fit two wheels'
    if (course.split && b[4] !== 1) return 'Fit belly collar'
    if (course.split && (b[2] || b[6]) !== 1) return 'Mount boost on cab'
    return 'Fit a wing'
  }
  fittedDetail(k) {
    const b = this.b
    if (k === 1) {
      const span = wheelbase(b)
      return 'Axle ' + (this.tool - 4) + (span ? ' · ' + span + ' m apart' : '')
    }
    if (k === 0 || k === 3) return ['', 'Aft', 'Center', 'Fore'][b[k]]
    if (k === 4) return ['', 'Belly', 'Roof', 'Rear'][b[4]]
    if (k === 2 || k === 6) return b[k] === 2 ? 'Rail' : 'Cab'
    return ''
  }
  render() {
    const { g, b, tool } = this,
      { i, ui, undo, redo } = g
    let actions = []
    if (this.preview) actions = this.preview === Infinity ? [btn('done', 'Done', 'check', 'gold')] : []
    else if (this.blocked != null) {
      actions = [btn('needRail', 'Choose drive rail', '', 'gold'), btn('done', '', 'close')]
    } else if (this.wheelMenu) {
      for (const wheel of g.rig.parts.slice(5, 10))
        if (wheel.on) actions.push(btn('wheel' + wheel.id, 'Axle ' + (wheel.id - 4)))
      actions.push(btn('done', '', 'close'))
    } else if (tool > 0) {
      if (tool === 4) {
        if (g.rig.drop) actions.push(btn('peek', 'Preview cut', 'cut', 'gold'), btn('rejoin', 'Rejoin'))
      }
      if (!this.guided && (tool === 1 || tool === 3)) {
        const v = b[kind(tool)]
        actions.push(btn('aft', 'Aft', 'back', '', v === 1), btn('fore', 'Fore', 'redo', '', v === 3))
      }
      if (!this.guided && tool !== 10 && tool < 12) actions.push(btn('move', 'Move'))
      actions.push(btn('remove', 'Remove'))
      actions.push(btn('done', '', 'close'))
    } else if (this.pick && this.targets.length) {
      if (!this.drag?.moved)
        actions = [
          ...this.targets.map((t, i) =>
            btn(
              'socket' + i,
              this.targets.length === 1
                ? (this.pick.k >= 7 && b[slot(this.pick.k)] ? 'Swap to ' : 'Fit ') + names[this.pick.k]
                : t.label,
            ),
          ),
          btn('done', '', 'close'),
        ]
    }
    const suggest = this.suggestion
    this.lessonTargets =
      this.guided && !this.ready && !this.pick ? options(i, b, suggest, -1, true, g.engine) : null
    const selected = this.blocked ?? this.pick?.k ?? (tool > 0 ? kind(tool) : this.wheelMenu ? 1 : null)
    const showGuide = selected != null && !this.preview && !this.drag?.moved
    let detail = ''
    if (this.blocked != null) detail = 'Fit rail first'
    else if (this.wheelMenu) detail = 'Select an axle'
    else if (tool > 0) detail = this.fittedDetail(selected)
    else if (g.course.split && !b[4] && selected === 4) detail = 'Choose Belly'
    else if (this.guided && selected === 1) detail = b[1] ? 'Front axle' : 'Rear axle'
    this.trayTop = 0
    ui.innerHTML =
      (showGuide ? '<div class="guide-row">' : '') +
      row(
        'tl',
        ...(i ? [btn('back', '', 'back', '', '', 'All races')] : []),
        btn('undo', '', 'undo', '', !undo.length),
        btn('redo', '', 'redo', '', !redo.length),
      ) +
      row(
        'tr',
        i ? btn('overview', 'Map', 'map', 'mapbtn') : btn('skip', 'Skip tutorial', '', 'skip'),
        muteBtn(g.muted),
        fullscreenBtn('', { show: g.showFullscreen() }),
      ) +
      (showGuide
        ? partGuide(selected, detail) + '</div>'
        : !i && this.hint
          ? '<div class="tc hint">' + this.hint + '</div>'
          : '') +
      tray(i, b, this.ready, selected, this.pick ? -1 : suggest, g.stage) +
      (actions.length ? row('bc tools' + (this.pick ? ' sockets' : ''), ...actions) : '')
    this.g.canvas.style.cursor = this.drag?.moved ? 'grabbing' : this.pick ? 'crosshair' : 'default'
    tiles()
    if (showGuide) {
      const icon = ui.querySelector('.part-guide canvas')
      icon.getContext('2d').drawImage(ui.querySelector('[data-kind="' + selected + '"] canvas'), 0, 0)
    }
  }
  cancel() {
    this.clear()
    if (this.g.mode === 'bench') this.render()
  }
  change(a, id = -1) {
    if (!same(a, this.b)) {
      const g = this.g
      g.undo.push(this.b)
      if (g.undo.length > 30) g.undo.shift()
      g.redo.length = 0
      g.set(a)
      fx('snap')
    }
    this.clear()
    if (id >= 0) this.flash = { id, when: performance.now() }
    this.render()
  }
  inspect(id) {
    this.clear()
    this.tool = id
    this.render()
  }
  act(action) {
    const { g, tool, b } = this
    if (action.startsWith('fitted')) {
      const k = +action.slice(6)
      const fitted = g.rig.parts.filter((p) => p.on && kind(p.id) === k)
      if (!fitted.length) {
        g.toast('Choose a fitted part')
        return
      }
      if (fitted.length === 1) {
        this.inspect(fitted[0].id)
        return
      }
      this.clear()
      this.wheelMenu = true
      this.render()
      return
    }
    if (action.startsWith('wheel')) {
      this.inspect(+action.slice(5))
      return
    }
    if (action === 'undo' || action === 'redo') {
      let [from, to] = action === 'undo' ? [g.undo, g.redo] : [g.redo, g.undo]
      if (from.length) {
        to.push(b)
        g.set(from.pop())
        fx('snap')
      }
      this.cancel()
    }
    if (action === 'remove' || action === 'rejoin') this.change(remove(b, tool, action === 'rejoin'))
    if (action === 'needRail') {
      this.clear()
      this.choose(0)
      this.render()
    }
    if (action === 'done') this.cancel()
    if (action === 'move') {
      this.choose(kind(tool), tool)
      this.render()
    }
    if (action === 'peek') {
      this.previewStart = performance.now()
      this.preview = Infinity
      this.tool = -1
      this.render()
    }
    if (action === 'aft' || action === 'fore') {
      let a = b.slice()
      a[kind(tool)] += action === 'aft' ? -1 : 1
      this.change(a, tool)
      this.tool = tool
      this.render()
    }
    if (action.startsWith('socket')) this.fit(this.targets[+action.slice(6)])
  }
  choose(k, id = -1) {
    this.tool = -1
    this.wheelMenu = false
    this.blocked = null
    this.preview = 0
    this.pick = { k, id }
    this.snapped = null
    this.targets = options(this.g.i, this.b, k, id, this.guided, this.g.engine)

    if (!this.targets.length) {
      this.clear()
      if ([1, 5].includes(k) && !this.b[0]) this.blocked = k
      else this.g.toast('No free socket')
      this.render()
    }
  }
  fit(target) {
    if (!target || !this.pick) return
    const k = this.pick.k
    this.change(target.a, part(k, target.v))
    if (k === 4 && this.g.rig.drop) {
      this.previewStart = performance.now()
      this.preview = this.previewStart + 1450
      this.render()
    }
  }
  hit(x, y) {
    const { s, cx, cy } = this.pos
    // Hit the silhouettes in foreground order. Only use enlarged finger
    // targets if no painted part is under the pointer.
    let nearest = -1,
      distance = Infinity
    for (const id of [15, 13, 14, 12, 5, 6, 7, 8, 9, 11, 4, 2, 3, 10, 1]) {
      const p = this.g.rig.parts[id]
      if (!p.on) continue
      const dx = Math.abs(x - cx - p.x * s),
        dy = Math.abs(y - cy + p.y * s)
      const w = id === 3 ? 1.42 : p.w,
        h = id === 3 ? 0.21 : p.h
      const radius = Math.hypot(dx, dy)
      if (kind(id) === 1 ? radius <= 0.407 * s : dx <= w * s && dy <= h * s) return id
      if (dx <= Math.max(24, w * s) && dy <= Math.max(24, h * s)) {
        const d = Math.hypot(Math.max(0, dx - w * s), Math.max(0, dy - h * s))
        if (d < distance) {
          nearest = id
          distance = d
        }
      }
    }
    return nearest
  }
  snap(x, y, tap = false, alternate = null) {
    const { s, cx, cy } = this.pos
    const radius = tap ? clamp(s * 0.39, 32, 104) : clamp(s * 0.53, 46, 158)
    let best = null,
      near = Infinity,
      held = Infinity
    for (const t of this.targets) {
      const tx = cx + t.x * s,
        ty = cy - t.y * s
      let d = Math.hypot(x - tx, y - ty)
      if (alternate) d = Math.min(d, Math.hypot(alternate.x - tx, alternate.y - ty))
      // A wing grabbed from stock also accepts a drop at its final canopy,
      // anywhere down to the mounting bracket on the cab.
      if (this.pick.k === 3 && this.pick.id < 0) {
        const wing = t.rig.parts[3],
          top = cy - s * wing.y
        d = Math.min(d, Math.hypot(x - cx - s * wing.x, y - clamp(y, top, ty)))
      }
      if (t === this.snapped) held = d
      if (d < near) {
        best = t
        near = d
      }
    }
    if (!tap && held < radius + 12 && held < near + 9) return this.snapped
    return near <= radius ? best : null
  }
  down(e) {
    if (!this.pos) return
    const { g } = this
    const tile = e.target.closest('.tile')
    if ((e.target !== g.canvas && !tile) || tile?.disabled || tile?.classList.contains('installed')) return
    if (this.preview) {
      this.cancel()
      if (!tile) return
    }
    let x = e.clientX,
      y = e.clientY
    if (!tile && this.pick) {
      let target = this.snap(x, y, true)
      if (target) {
        this.fit(target)
        return
      }
      if (this.hit(x, y) > 0) {
        g.toast(this.pick.k === 1 ? 'Leave space between the tires' : 'Choose a highlighted socket', 1100)
        return
      }
      this.cancel()
      return
    }
    let id = tile ? -1 : this.hit(x, y)
    if (!tile && id < 1) {
      this.cancel()
      return
    }
    const k = tile ? +tile.dataset.kind : kind(id)
    this.choose(k, id)
    if (!this.pick) return
    // Carry exactly the original subtree until a legal drop is selected.
    this.floatRig = id > 0 ? g.engine.rig(remove(this.b, id)) : g.rig
    const origin = id > 0 ? g.rig.parts[id] : null
    this.drag = {
      offsetX: origin ? this.pos.cx + origin.x * this.pos.s - x : 0,
      offsetY: origin ? this.pos.cy - origin.y * this.pos.s - y : 0,
      pointer: e.pointerId,
      x,
      y,
      startX: x,
      startY: y,
      id,
      k,
      touch: e.pointerType !== 'mouse',
      moved: false,
    }
    g.canvas.setPointerCapture(e.pointerId)
    this.render()
  }
  move(e) {
    let d = this.drag
    if (!d) {
      if (this.pos && e.target === this.g.canvas && e.pointerType === 'mouse') {
        const hover = this.pick ? -1 : this.hit(e.clientX, e.clientY)
        this.g.canvas.style.cursor = this.pick ? 'crosshair' : hover > 0 ? 'grab' : 'default'
      }
      return
    }
    if (d.pointer !== e.pointerId) return
    d.x = e.clientX
    d.y = e.clientY
    if (!d.moved && Math.hypot(d.x - d.startX, d.y - d.startY) > 6) {
      d.moved = true
      this.render()
    }
    if (!d.moved) return
    // A fitted part keeps its grab point. For parts pulled from the tray,
    // support both the lifted touch ghost and direct finger placement.
    d.gx = d.x + d.offsetX
    d.gy = d.y + d.offsetY - (d.touch ? 44 : 0)
    const alt = d.touch ? { x: d.gx, y: d.gy + 44 } : null
    const returning = d.y >= this.pos.tray
    this.snapped = returning ? null : this.snap(d.gx, d.gy, false, alt)
    this.g.ui.querySelector('.tray')?.classList.toggle('returning', d.id > 0 && !this.snapped)
    const hint = this.g.ui.querySelector('.tc.hint')
    if (hint && hint.textContent !== this.hint) hint.textContent = this.hint
  }
  up(e) {
    let d = this.drag
    if (!d || d.pointer !== e.pointerId) return
    this.move(e)
    this.drag = null
    if (!d.moved) {
      if (d.id > 0) {
        this.tool = d.id
        this.pick = null
        this.targets = []
      }
      this.render()
      return
    }
    if (this.snapped) this.fit(this.snapped)
    else if (d.id > 0) {
      this.change(remove(this.b, d.id))
      this.g.toast(names[d.k] + ' returned · Undo to restore', 1300)
    } else this.cancel()
  }
  draw(c, w, h, t) {
    let { g, b, drag: d, pick } = this,
      rig = g.rig
    if (this.preview && this.preview < performance.now()) {
      this.cancel()
      pick = null
      d = null
    }
    if (!this.trayTop || g.dirty) this.trayTop = g.ui.querySelector('.tray')?.getBoundingClientRect().top || h * 0.84
    const tray = this.trayTop
    const seat = tray - Math.max(13, Math.min(h * 0.074, 54)),
      top = w < h ? Math.max(h * 0.22, 146) : Math.max(60, h * 0.148)
    board(c, w, h, 0, seat)
    let high = b[4] === 2 ? 1.68 : g.course.kit[3] ? 1.45 : 1.05,
      low = g.course.flight ? 0.66 : g.i < 2 ? 1.1 : 1.32
    let s = Math.min((seat - top) / (high + low), w / (g.i < 2 ? 3.46 : 4.42))
    const rx = rig.parts[1].x
    const reach = rig.parts[1].on && g.course.kit[2] ? 2.32 - rx : 1.75
    const left = Math.max(b[4] === 3 ? 2.04 : 1.75, reach),
      right = Math.max(1.65, rx + (g.course.kit[5] ? 1.64 : 1.42))
    const gutter = Math.min(w * 0.05, 24)
    s = Math.min(s, (w - 2 * gutter) / (left + right))
    let cx = clamp(
        w * 0.5 + ((b[2] || b[6]) === 2 ? 0.18 * s : 0),
        gutter + left * s,
        w - gutter - right * s,
      ),
      cy = seat - low * s
    if (w < h) cy -= Math.max(0, seat - top - s * (low + high)) * 0.23
    const now = performance.now()
    const spread = !this.preview
      ? 0
      : ease(Math.min((now - this.previewStart) / 265, (this.preview - now) / 210))
    const lower = b[4] === 1 ? 0.325 * spread : 0
    cy += (b[4] === 2 ? 0.22 : b[4] === 1 ? -0.15 : 0) * spread * s
    this.pos = { cx, cy, s, tray }
    const moving = d?.moved
    const snap = moving ? this.snapped : null
    // Render the complete proposed machine, so inserting or relocating a
    // collar moves every affected part before the drop is committed.
    const shown = snap?.rig || (moving ? this.floatRig : rig)
    jack(c, shown, s, cx, cy + lower * s, seat)
    c.save()
    c.translate(cx, cy)
    c.scale(s, s)
    let bounce = null
    if (this.flash) {
      let f = (performance.now() - this.flash.when) / 280
      if (f < 1) bounce = { id: this.flash.id, f }
      else this.flash = null
    }
    let render = { t, look: pick?.k === 1 ? 0.85 : 0.22, bounce }
    const branch = moving && d.id > 0 ? rig.mask ^ this.floatRig.mask : 0
    if (this.preview) {
      machine(c, rig, rig.mask ^ rig.drop, { ...render, half: 1 })
      c.save()
      c.translate(b[4] === 3 ? -0.38 * spread : 0, b[4] === 2 ? -0.31 * spread : lower)
      machine(c, rig, rig.drop, { ...render, half: 2 })
      c.restore()
    } else machine(c, shown, shown.mask, render)
    const selected = snap ? part(d.k, snap.v) : this.tool
    if ((!moving || snap) && selected > 0) {
      const p = shown.parts[selected]
      c.save()
      c.translate(p.x, -p.y)
      const wheel = kind(selected) === 1
      const w = wheel ? 0.43 : p.w + (selected === 3 ? 0.26 : 0.068)
      const h = wheel ? 0.43 : p.h + (selected === 3 ? 0.196 : 0.068)
      const pad = 4 / s
      c.stamp(
        'select' + [selected, w, h, s],
        -w - pad,
        -h - pad,
        2 * (w + pad),
        2 * (h + pad),
        (layer) => {
          layer.beginPath()
          if (wheel) layer.arc(0, 0, w, 0, tau)
          else layer.roundRect(-w, -h, 2 * w, 2 * h, 0.1)
          layer.lineWidth = 4.5 / s
          layer.strokeStyle = '#064c4dcc'
          layer.stroke()
          layer.lineWidth = 2.3 / s
          layer.strokeStyle = '#abffe0'
          layer.stroke()
        },
        Math.min(420, s * g.dpr),
      )
      c.restore()
    }
    if (bounce) {
      let p = rig.parts[bounce.id]
      c.globalAlpha = 1 - bounce.f
      for (let a = 0; a < tau; a += tau / 7) {
        let r = 0.23 + 0.37 * bounce.f,
          x = Math.cos(a),
          y = Math.sin(a)
        line(c, p.x + x * r, -p.y + y * r, p.x + x * (r + 0.1), -p.y + y * (r + 0.1), '#fff7b2', 0.044)
      }
    }
    c.restore()
    if (this.preview) return
    if (this.wheelMenu) {
      for (const p of rig.parts.slice(5, 10))
        if (p.on) {
          const x = cx + p.x * s,
            y = cy - p.y * s
          const r = clamp(s * 0.145, 13, 32)
          ellipse(c, x, y, r + 2, r + 2, '#acffe0')
          ellipse(c, x, y, r, r, '#0c4250')
          axleLabel(c, p.id - 4, x, y + 1, r * 1.35, '#ffefc8')
        }
      return
    }
    const targets = this.lessonTargets || this.targets
    for (let target of targets) {
      let x = cx + target.x * s,
        y = cy - target.y * s,
        active = this.snapped === target
      let radius =
        pick?.k === 1 || (!pick && g.i === 0 && b[0])
          ? Math.max(21, s * 0.375)
          : Math.max(17, Math.min(31, s * 0.16))
      if (targets.length > 1 && pick?.k === 1) radius = Math.min(radius, Math.max(14, 0.205 * s))
      if (targets.length > 1 && [0, 3].includes(pick?.k))
        radius = Math.min(radius, Math.max(8, s * (pick.k === 0 ? 0.14 : 0.093)))
      c.save()
      c.translate(x, y)
      if (moving) {
        let size = active ? radius + 9 : radius + 5
        ellipse(c, 0, 0, size, size, active ? '#ffcd3f99' : '#24ffaa55')
        if (snap && !active) c.globalAlpha = 0.72
      }
      let pulse = Math.sin(t * 5)
      c.scale(1 + pulse * 0.044, 1 + pulse * 0.044)
      ellipse(c, 0, 0, radius, radius, active ? '#09a177cc' : '#0fa87fbb')
      const extent = radius + 4
      c.stamp(
        'socket' + [radius, active],
        -extent,
        -extent,
        2 * extent,
        2 * extent,
        (layer) => {
          layer.beginPath()
          layer.arc(0, 0, radius, 0, tau)
          layer.strokeStyle = '#105749'
          layer.lineWidth = 5
          layer.stroke()
          layer.strokeStyle = active ? '#adffcf' : '#fff9df'
          layer.lineWidth = 3
          layer.setLineDash(active ? [] : [9, 5])
          layer.stroke()
        },
        2,
      )
      if (pick?.k === 1 && targets.length > 1) {
        ellipse(c, 0, 0, radius * 0.84, radius * 0.84, '#11605e')
        axleLabel(c, target.label, 0, 1, radius * 1.27, '#fff9df')
      } else if (!active) {
        line(c, -radius * 0.37, 0, radius * 0.37, 0, '#fffce7', 3.5)
        line(c, 0, -radius * 0.37, 0, radius * 0.37, '#fffce7', 3.5)
      }
      c.restore()
    }
    if (moving) {
      const sn = snap,
        dx = sn ? cx + sn.x * s : d.gx,
        dy = sn ? cy - sn.y * s : d.gy
      if (!sn) {
        const temp = branch ? rig : targets[0].rig,
          id = branch ? d.id : part(d.k, targets[0].v),
          p = temp.parts[id]
        c.save()
        c.translate(dx, dy)
        c.scale(s, s)
        c.translate(-p.x, p.y)
        c.globalAlpha = 0.83
        render.loose = id === 11
        if (branch) machine(c, temp, branch, render)
        else piece(c, id, temp, render)
        c.restore()
      }
      if (!sn && d.y < tray && this.hit(dx, dy) > 0) {
        ellipse(c, dx, dy, 14, 14, '#bb3424')
        line(c, dx - 6, dy - 6, dx + 6, dy + 6, '#fff2dc', 3)
        line(c, dx + 6, dy - 6, dx - 6, dy + 6, '#fff2dc', 3)
      }
      if (sn) {
        ellipse(c, dx + 18, dy - 18, 14, 14, '#136950')
        line(c, dx + 11, dy - 18, dx + 16, dy - 13, '#fffce2', 3)
        line(c, dx + 16, dy - 13, dx + 25, dy - 23, '#fffce2', 3)
      }
    }
  }
}
