import { cliff } from './track-art.mjs'
import { trackFor, kilometre, ENDLESS } from './routes.mjs'

import { art, clamp, machine } from './art.mjs'
import { portrait } from './rivals.mjs'
import { world } from './world.mjs'
import { courses, number } from './model.mjs'
import { btn, icon, muteBtn, fullscreenBtn } from './ui.mjs'
export function clock(seconds) {
  const s = Math.floor(seconds)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
export function catalog(records, pit, fs = {}, extra = {}) {
  const bestKm = extra.endlessBest?.stage || 0
  const distance = pit?.stage ? (pit.stage * kilometre).toLocaleString('en-US') + ' m' : ''
  const bestLabel = bestKm ? 'Best ' + (bestKm * kilometre).toLocaleString('en-US') + ' m' : ''
  const endless =
    '<section class="series"><h2>Endless<small> · Pit stop every 1 km</small></h2><div class="stages">' +
    '<button data-act="endless" class="stage endless-card">' +
    '<canvas class="endless-art" width="480" height="270"></canvas>' +
    (distance ? '<b>' + distance + '</b>' : '') +
    (bestLabel ? '<em>' + bestLabel + '</em>' : '') +
    '<span>' +
    (distance ? 'Resume Endless' : 'Endless Run') +
    '</span></button></div></section>'
  return (
    '<section class="atlas"><header><h1>Choose a race</h1>' +
    '<div class="row">' +
    btn('practice', 'Tutorial', 'book') +
    muteBtn(extra.muted) +
    fullscreenBtn('', fs) +
    '</div>' +
    '</header><div class="atlas-list">' +
    [1, 2, 3, 4, 5]
      .map(
        (m) =>
          '<section class="series"><h2>' +
          ['', 'Beginner', 'Intermediate', 'Advanced', 'Expert', 'Master'][m] +
          '<small> · ' +
          number(m * 5 - 4) +
          '–' +
          number(m * 5) +
          '</small></h2><div class="stages">' +
          courses
            .map((q, id) => {
              if (id === 0 || id >= ENDLESS || Math.ceil(id / 5) !== m) return ''
              let score = records[id]
              const medal = score?.medal ? `<i class="medal ${score.medal}">${score.medal}</i>` : ''
              return (
                '<button class="stage" data-act="race' +
                id +
                '"><canvas data-scene="' +
                q.scene +
                '" width="480" height="226"></canvas><b>' +
                number(id) +
                '</b>' +
                medal +
                '<span>' +
                q.name +
                '</span>' +
                (score ? '<em>' + clock(score.time) + '</em>' : '') +
                '</button>'
              )
            })
            .join('') +
          '</div></section>',
      )
      .join('') +
    endless +
    '</div></section>'
  )
}
export function mapView(g, action) {
  const q = g.course
  const label = q.endless ? 'Km ' + (g.stage + 1) + ' · ' + q.type : 'Race ' + number(g.i) + ' · ' + q.type
  const foes = g.map.rivals.length
  const rivals = foes ? ' &nbsp; / &nbsp; ' + foes + (foes === 1 ? ' rival' : ' rivals') : ''
  return `<section class="scout">
    <header>
      <div><small>${label} &nbsp; / &nbsp; ${q.length.toLocaleString('en-US')} m${rivals}</small>
      <h1>${q.name}</h1>
      <p>${q.tip}</p></div>
      <div class="row scout-actions">${q.endless && g.stage && action !== 'resume' ? btn('restartEndless', 'From 0 m', 'retry') : ''}${btn('back', 'Races', 'races')}${muteBtn(g.muted)}${fullscreenBtn('', { show: g.showFullscreen() })}</div>
    </header>
    <footer>
      <div class="transport">
        ${btn('tour', '', 'play', '', '', 'Play course preview')}
        <div class="distance">
          <div><span>Drag to explore</span><output></output></div>
          <input type="range" min="0" max="${g.map.length}" step="0.1" value="0" aria-label="Course position">
        </div>
      </div>
      ${btn(action, action === 'build' ? 'Build' : action === 'edit' ? 'Garage' : 'Resume', action === 'resume' ? 'play' : 'wrench', 'gold')}
    </footer>
  </section>`
}

// Move the camera alone. A visit from the pause screen must leave the run untouched.
export function preview(g) {
  const range = g.ui.querySelector('.distance input'),
    readout = g.ui.querySelector('output'),
    play = g.ui.querySelector('[data-act=tour]'),
    canvas = g.canvas
  const length = g.map.length
  let x = 0,
    auto = false,
    drag = null
  function setPlay(on) {
    auto = on
    play.innerHTML = icon(auto ? 'pause' : 'play')
    play.title = auto ? 'Pause course preview' : 'Play course preview'
    play.setAttribute('aria-label', play.title)
  }
  function seek(at, manual = true) {
    x = clamp(at, 0, length)
    if (auto && (manual || x === length)) setPlay(false)
    range.value = x
    range.style.setProperty('--pos', (100 * x) / length + '%')
    const metres = g.stage * length
    const label = Math.floor(x) + metres + ' / ' + (length + metres) + ' m'
    if (label !== readout.textContent) {
      readout.textContent = label
      range.setAttribute('aria-valuetext', label)
    }
  }
  canvas.style.cursor = 'grab'
  range.oninput = () => seek(+range.value)
  range.onpointerdown = () => setPlay(false)
  seek(g.frame?.x || 0)
  return {
    toggle() {
      if (x >= length) seek(0)
      setPlay(!auto)
    },
    down(e) {
      if (e.target !== canvas || !e.isPrimary) return
      setPlay(false)
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'grabbing'
      drag = { x, at: e.clientX, id: e.pointerId }
    },
    move(e) {
      if (g.previewScale && drag?.id === e.pointerId) seek(drag.x + (drag.at - e.clientX) / g.previewScale)
    },
    up(e) {
      if (e && drag?.id !== e.pointerId) return
      drag = null
      canvas.style.cursor = 'grab'
    },
    shift(dx) {
      seek(x + dx)
    },
    render(c, dt) {
      if (auto) seek(x + dt * (length > 2000 ? 33 : 17), false)
      world(c, g.w, g.h, g, { x, tick: g.clock * 120, cut: -1, y: 0, preview: true })
    },
  }
}
export function paintCards(engine) {
  const endlessCanvas = document.querySelector('.endless-art')
  if (endlessCanvas) {
    endlessCanvas
      .getContext('2d')
      .drawImage(art.endless, 0, 0, art.endless.width, art.endless.height, 0, 0, endlessCanvas.width, endlessCanvas.height)
  }
  for (const canvas of document.querySelectorAll('canvas[data-scene]')) {
    const id = Number(canvas.parentElement.dataset.act.slice(4))
    const map = trackFor(id)
    const im = art[canvas.dataset.scene]
    const { width, height } = im
    const c = canvas.getContext('2d'),
      w = canvas.width,
      h = canvas.height
    const crop = 0.54 + 0.075 * (id % 4)
    const offset = 0.5 + 0.46 * Math.cos(id * 3.93)
    c.drawImage(
      im,
      width * (1 - crop) * offset,
      height * (1 - crop) * 0.67,
      width * crop,
      height * crop,
      0,
      0,
      w,
      h,
    )
    if (id >= 21) {
      // The final series showcases the local rival on each card.
      portrait(c, map.level.scene, w * 0.68, h * 0.5, h * 0.88)
      continue
    }
    if (map.level.flight) {
      const plane = engine.rig([0, 0, 1, 2, 0, 0, 0])
      c.save()
      c.translate(w * 0.59, h * 0.62)
      c.scale(81, 81)
      c.rotate(-0.1)
      machine(c, plane, plane.mask, { t: 1, phase: 1.75 })
      c.restore()
      continue
    }
    c.save()
    c.translate(0, 192)
    c.scale(24, 16)
    cliff(c, map, { from: 0, to: map.waters[0]?.x ?? map.length }, 0, 20)
    c.restore()
  }
}
