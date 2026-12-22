import { textures } from './textures.mjs'
import { restoreProgress, saveProgress, betterMedal } from './progress.mjs'
import { loadTexture, textureUrl, clamp, machine, warmFan, warmMachine } from './art.mjs'
import { Bench } from './bench.mjs'
import { engine, courses, number, validate, adaptBuild, evaluateRun } from './model.mjs'
import { trackFor, ENDLESS, endlessStage, kilometre } from './routes.mjs'
import { mapView, catalog, preview, clock, paintCards } from './map.mjs'
import { world } from './world.mjs'
import { roadScale } from './camera.mjs'
import { landscape } from './scenery.mjs'
import { SpriteBatch } from './gpu.mjs'
import { presentationClock } from './presentation.mjs'
import { warmTerrain } from './terrain.mjs'
import { warmAllEffects } from './rivals.mjs'
import { ParticleSystem } from './particles.mjs'
import { btn, icon, panel, row, isTouchDevice, canFullscreen, isFullscreen, muteBtn, fullscreenBtn } from './ui.mjs'
import { unlock, stop, fx, motors } from './audio.mjs'

const $ = (s) => document.querySelector(s)
const g = {
  canvas: $('#scene'),
  ui: $('#ui'),
  mode: 'loading',
  i: 0,
  stage: 0,
  pit: null,
  endlessBest: { stage: 0, score: 0 },
  records: [],
  lastBuild: null,
  muted: false,
  fsUnlocked: false,
  fsDismissed: false,
  fsPromptRace: undefined,
  particles: new ParticleSystem(),
  replayFx: new ParticleSystem(),
  replayAt: -1,
  replayEventIdx: 0,
  bulletCut: 0,
  runCheckpointX: 0,
  usedCheckpoint: false,
  lastEval: null,
  showFullscreen() {
    return !isTouchDevice() || this.fsUnlocked || isFullscreen()
  },
  urgeFullscreen() {
    if (!isTouchDevice() || !canFullscreen() || isFullscreen() || this.fsDismissed) return false
    return this.i === this.fsPromptRace || (this.fsPromptRace === 0 && this.i === 1)
  },
  get course() {
    return this.map?.level || courses[this.i]
  },
  set(b) {
    if (!validate(this.i, b, this.engine)) throw Error('Invalid machine')
    this.b = b.slice()
    this.rig = this.engine.rig(this.b)
  },
  toast(msg, ms = 1550) {
    const el = $('#toast')
    clearTimeout(this.timer)
    el.textContent = msg
    el.classList.toggle('visible', !!msg)
    if (msg) this.timer = setTimeout(() => g.toast(''), ms)
  },
}

const bench = new Bench(g)
let ctx,
  queued = false

function requestDraw() {
  if (queued || !ctx) return
  queued = true
  requestAnimationFrame(draw)
}

function initGraphics(wasm) {
  ctx = new SpriteBatch(g.canvas, wasm)
  g.canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    ctx = null
    interrupt()
    $('#game').inert = true
    showLoading()
    $('#percent').textContent = ''
    $('#load-text').textContent = 'Restoring graphics…'
    $('#load-retry').hidden = false
    $('#load-retry').onclick = () => location.reload()
  })
  g.canvas.addEventListener('webglcontextrestored', () => {
    try {
      ctx = new SpriteBatch(g.canvas, wasm)
      $('#game').inert = !!g.rotating
      $('#load-retry').hidden = true
      readyScreen()
      previous = performance.now()
      resizePending = true
      requestDraw()
    } catch (error) {
      failed(error, () => location.reload())
    }
  })
}

const held = new Map()
const displayOffset = presentationClock()
let pulse = 0,
  previous = 0,
  phase = 0

function switchTo(mode, html = '') {
  held.clear()
  pulse = 0
  g.toast('')
  g.mode = mode
  g.ui.dataset.mode = mode
  phase = displayOffset(0)
  g.preview = null
  g.ui.classList.remove('cutting')
  g.clock = 0
  g.dirty = true
  g.ui.innerHTML = html
  g.canvas.style.cursor = 'default'
  g.canvas.setAttribute('aria-label', (mode === 'bench' ? 'Workshop · ' : '') + g.course.name)
}

const touchScreen = matchMedia('(pointer: coarse)')
let resizePending = false

function rotationScreen(w, h) {
  landscape(ctx, w, h, 'bay', { still: true })
  const plane = g.engine.rig([0, 0, 1, 2, 0, 0, 0])
  const s = Math.min(w * 0.265, h * 0.194)
  ctx.save()
  ctx.translate(w * 0.52, h * 0.39)
  ctx.scale(s, s)
  ctx.rotate(-0.11)
  machine(ctx, plane, plane.mask, { t: 0.9, phase: 1.6 })
  ctx.restore()
}

function resize() {
  resizePending = false
  const { width: w, height: h } = g.canvas.getBoundingClientRect()
  const budget = isTouchDevice() ? 2600000 : 4194304
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (w * h)))
  g.dpr = dpr
  g.w = w
  g.h = h
  const width = Math.round(w * dpr),
    height = Math.round(h * dpr)
  if (g.canvas.width !== width) g.canvas.width = width
  if (g.canvas.height !== height) g.canvas.height = height
  g.dirty = true
  const upright = h > w && (touchScreen.matches || navigator.userAgentData?.mobile === true)
  if (upright !== !!g.rotating) {
    g.rotating = upright
    $('#rotate').hidden = !upright
    $('#game').inert = upright
    held.clear()
    pulse = 0
    if (upright) stop()
  }
  if (g.mode === 'bench' && bench.drag) bench.cancel()
  if (upright) {
    ctx.begin(dpr)
    rotationScreen(w, h)
    ctx.present()
  } else g.preview?.up()
}

function persist(resume) {
  if (resume !== undefined) g.resume = resume
  if (!saveProgress(g) && !g.storageWarning) {
    g.storageWarning = true
    setTimeout(() => g.toast('Saving unavailable · Progress lasts until you close this tab', 3200), 0)
  }
}

function select(i, direct = '') {
  stop()
  if (g.fsPromptRace !== undefined && i !== g.fsPromptRace && !(g.fsPromptRace === 0 && i === 1)) {
    g.fsDismissed = true
  }
  const pit = i === ENDLESS ? g.pit : null
  const stage = pit?.stage || 0
  const map = trackFor(i, stage)
  g.i = i
  g.stage = stage
  g.map = map
  if (i) persist(i)
  g.bulletCut = 0
  g.runCheckpointX = 0
  g.usedCheckpoint = false
  g.undo = []
  g.redo = []
  g.frame = null
  g.run = null
  // Carry forward the player's previous contraption instead of wiping to empty every race!
  const initialBuild =
    i === 0
      ? g.course.start
      : pit?.build
        ? pit.build
        : g.lastBuild
          ? adaptBuild(i, g.lastBuild, g.engine)
          : g.course.start
  g.set(initialBuild)
  if (direct === 'drive') runFrom()
  else if (direct === 'map') overview('build')
  else edit()
}

function overview(action) {
  switchTo('map', mapView(g, action))
  g.mapReturn = action
  g.preview = preview(g)
}

function edit() {
  stop()
  g.run = null
  g.frame = null
  bench.clear()
  switchTo('bench')
  bench.render()
}

function allRaces() {
  stop()
  g.run = null
  g.frame = null
  switchTo('catalog', catalog(g.records, g.pit, { show: g.showFullscreen() }, { endlessBest: g.endlessBest, muted: g.muted }))
  paintCards(g.engine)
}

function runFrom(startX = 0) {
  if (!bench.ready) {
    g.toast(bench.hint || 'Finish the build first')
    return
  }
  stop()
  bench.clear()
  if (!g.fsUnlocked) {
    g.fsUnlocked = true
    g.fsPromptRace = g.i
  }
  g.bulletCut = 0
  g.usedCheckpoint = startX > 0
  g.runCheckpointX = startX
  g.lastEval = null
  g.particles.reset()
  g.replayFx.reset()
  g.replayAt = -1
  g.replayEventIdx = 0
  // Remember player's build across races
  if (g.i && !g.course.flight) g.lastBuild = g.b.slice()
  g.run = { time: 0, frames: [], events: [] }
  g.frame = g.engine.start(g.b, g.map, { startX })
  if (g.course.endless) {
    g.pit = {
      stage: g.stage,
      build: g.b.slice(),
      score: g.pit?.score || 0,
    }
    persist(ENDLESS)
  } else if (g.i) {
    persist(g.i)
  }
  g.run.frames.push(g.frame)
  g.lag = 0
  warmMachine(g.rig)
  if (!g.course.flight) {
    const s = roadScale(g.w, g.h)
    const ratio = g.dpr
    const center = g.w * 0.29
    const left = startX - center / s - 1
    warmTerrain(g.map, left, left + g.w / s + 2, s * ratio)
  }
  raceUI()
  fx('start')
  previous = performance.now()
}

function raceUI() {
  const { b, i } = g
  switchTo(
    'race',
    row(
      'tl',
      btn('pause', '', 'pause'),
      ...(i ? [] : [btn('skip', 'Skip tutorial', '', 'skip')]),
      b[7] === 2
        ? '<span class="shield-status battle" title="Battle Shield charges">' +
            icon('shield') +
            '<span></span></span>'
        : b[7]
          ? '<span class="shield-status" title="Rechargeable Shield recharging" hidden>' +
            icon('shield') +
            '<span></span></span>'
          : '',
    ) +
      '<div class="tc timing"><div class="bar"><span></span></div><div class="stats"><strong></strong><b></b><small></small><em class="spd-read"></em></div></div>' +
      row(
        'tr',
        muteBtn(g.muted),
        fullscreenBtn('', { show: g.showFullscreen(), urge: g.urgeFullscreen() }),
        btn('retry', '', 'retry', 'restart', false, 'Restart race'),
      ) +
      '<div class="tc pop-feed" aria-live="polite"></div>' +
      row(
        'bl pedals',
        ...(b[8] === 2
          ? [btn('flame', '<span>Flame</span>', 'flame', 'pedal flame', false, 'Hold Flame or F')]
          : b[8] === 1
            ? [btn('flame', '<span>Laser</span>', 'laser', 'pedal laser-btn', false, 'Fire Laser (F)')]
            : []),
        ...(b[6]
          ? [btn('boost', 'Nitro', 'nitro', 'pedal prop nitro')]
          : b[2]
            ? [btn('boost', 'Fan', 'fan', 'pedal prop')]
            : []),
      ) +
      row(
        'br pedals',
        ...(b[4] && g.course.split ? [btn('cut', 'Cut', 'cut', 'pedal cut', false, 'Cut (C)')] : []),
        btn('jump', 'Jump', 'jump', 'gold pedal jump'),
      ),
  )
  g.hud = {
    bar: $('.bar span'),
    level: $('.stats strong'),
    timer: $('.stats b'),
    metres: $('.stats small'),
    speed: $('.spd-read'),
    feed: $('.pop-feed'),
    jump: $('.jump'),
    fan: $('.prop'),
    cut: $('[data-act=cut]'),
    shield: $('.shield-status'),
    flame: $('.pedal.flame, .pedal.laser-btn'),
  }
  g.hud.level.textContent = g.course.endless ? 'Endless' : i ? 'Race ' + number(i) : 'Practice'
  updateHUD()
}

function isHeld(bit) {
  for (const value of held.values()) if (value === bit) return true
  return false
}

function toggleClass(el, name, on, hud, key) {
  if (hud[key] !== on) {
    hud[key] = on
    el.classList.toggle(name, on)
  }
}

function updateHUD() {
  const { frame: f, run, map, hud } = g
  const barStep = Math.round(clamp(f.x / map.length) * 2000)
  if (hud.barStep !== barStep) {
    hud.barStep = barStep
    hud.bar.style.transform = 'scaleX(' + barStep / 2000 + ')'
  }
  const set = (el, text) => {
    if (el && el.textContent !== text) el.textContent = text
  }
  set(hud.timer, clock(run.time / 120))
  const base = g.stage * kilometre
  const metres = base + Math.floor(f.x)
  if (hud.metresVal !== metres) {
    hud.metresVal = metres
    hud.metres.textContent = metres + ' / ' + (base + map.length) + ' m'
  }
  const spdText = Math.round((f.vx || 0) * 3.6) + ' km/h'
  set(hud.speed, spdText)
  // Keep the live region stable while each callout fades.
  const calls = g.particles.callouts
  while (hud.feed.childElementCount > calls.length) hud.feed.lastElementChild.remove()
  for (let i = 0; i < calls.length; i++) {
    const call = calls[i]
    const el = hud.feed.children[i] || hud.feed.appendChild(document.createElement('span'))
    if (el.textContent !== call.text) {
      el.className = 'pop ' + call.tone
      el.textContent = call.text
    }
    el.style.opacity = clamp((call.life - call.age) * 2.5)
  }

  let markIdx = hud.markIdx || 0
  const marks = map.marks
  if (markIdx > 0 && marks[markIdx - 1].x >= f.x - 0.7) markIdx = 0
  while (markIdx < marks.length && marks[markIdx].x < f.x - 0.7) markIdx++
  hud.markIdx = markIdx
  const near = markIdx < marks.length ? marks[markIdx].x - f.x : 1000
  const cutNow = g.bulletCut > 0
  if (hud.cutting !== cutNow) {
    hud.cutting = cutNow
    g.ui.classList.toggle('cutting', cutNow)
  }
  const rival = map.rivals[f.enemy]
  const distance = rival && f.blasted !== f.enemy + 1 ? rival[0] - f.rivalAdvance - f.x : Infinity
  const threat = distance >= 0 && distance <= 19
  const waiting = !!(hud.flame && g.b[8] === 2 && !f.flameOn && !f.end && isHeld(32))
  if (g.b[7] === 2) {
    set(hud.shield.lastElementChild, String(f.battleHits))
    toggleClass(hud.shield, 'empty', !f.battleHits, hud, 'shieldEmpty')
  } else if (hud.shield) {
    const remaining = f.shieldReadyAt - f.tick
    const hide = remaining <= 0
    if (hud.shield.hidden !== hide) hud.shield.hidden = hide
    if (!hide) set(hud.shield.lastElementChild, Math.ceil(remaining / 120) + 's')
  }
  if (hud.flame && g.b[8] === 2) {
    const charge = Math.floor(f.flameLeft / 36)
    if (hud.flameCharge !== charge) {
      hud.flameCharge = charge
      hud.flame.style.setProperty('--charge', charge + '%')
    }
    toggleClass(hud.flame, 'refilling', !f.flameOn && charge < 100, hud, 'flameRefill')
    if (hud.burning !== f.flameOn) {
      hud.burning = f.flameOn
      hud.flame.setAttribute('aria-pressed', String(!!f.flameOn))
    }
    toggleClass(
      hud.flame,
      'locked',
      !f.flameOn && !waiting && threat && distance <= g.flameRange + 2.5 && charge > 0,
      hud,
      'flameLocked',
    )
    set(hud.flame.lastElementChild, charge === 100 ? 'Flame' : charge + '%')
  } else if (hud.flame && g.b[8] === 1) {
    const reload = f.laserTime ? Math.max(0, f.laserTime + f.laserCd - f.tick) : 0
    const ready = reload === 0
    if (hud.flame.disabled !== !ready) hud.flame.disabled = !ready
    set(hud.flame.lastElementChild, ready ? 'Laser' : Math.ceil(reload / 120) + 's')
  }
  const action = f.flight ? 'Lift' : f.wet ? 'Hop' : 'Jump'
  if (hud.action !== action) {
    hud.action = action
    hud.jump.disabled = false
    hud.jump.innerHTML = icon(f.wet ? 'waves' : f.flight ? 'wing' : 'jump') + action
    hud.jump.title = f.wet ? 'Wave-Hop' : action
    hud.jump.setAttribute('aria-label', hud.jump.title)
  }
  toggleClass(hud.jump, 'hot', g.course.assisted && !f.wet && near < 1.85 && f.ground === 1, hud, 'jumpHot')
  if (hud.fan) {
    const charge = Math.ceil(f.fuel * 100)
    if (charge !== hud.charge) {
      hud.fan.style.setProperty('--charge', charge + '%')
      hud.charge = charge
    }
    const disabled = g.b[6] ? !(f.mask & 2048 && f.fuel > 0) : !(f.mask & 4)
    if (hud.fan.disabled !== disabled) {
      hud.fan.disabled = disabled
      if (g.b[6] && !f.fuel) {
        if (hud.charge === 0) g.toast('Nitro empty')
        hud.fan.innerHTML = icon('nitro') + '0%'
      } else if (g.b[6] && f.fuel > 0) {
        hud.fan.innerHTML = icon('nitro') + 'Nitro'
      }
    }
  }
  if (hud.cut) {
    const inCutZone = g.course.split && f.x >= g.map.release - 2
    const disabled = f.cut >= 0 || !inCutZone || (!!f.ground && !f.wet)
    if (hud.cut.disabled !== disabled) hud.cut.disabled = disabled
    toggleClass(hud.cut, 'hot', cutNow, hud, 'cutHot')
    if (hud.cut.hidden !== f.cut >= 0) hud.cut.hidden = f.cut >= 0
  }
}

function playEvent(key, pitch) {
  fx(key === 'jump' && g.frame.flight ? 'lift' : key, pitch)
}

function tickRace(dt) {
  const run = g.run
  let keys = pulse
  for (let value of held.values()) keys |= value

  // Bullet-time Breakaway Cut: smooth 0.22x slow motion at the launch lip
  if (g.bulletCut > 0) {
    g.bulletCut = Math.max(0, g.bulletCut - dt)
  }

  const timeScale = g.bulletCut > 0 ? 0.22 : 1
  const rate = 120 * timeScale
  g.lag += dt * rate
  g.drawOffset = phase * rate
  g.particles.update(dt * (g.bulletCut > 0 ? 0.45 : 1), g.frame, g.course.scene, g.rig)

  if (g.lag < 1) {
    updateHUD()
    return
  }
  pulse = 0
  while (g.lag >= 1) {
    const n = Math.min(4, Math.floor(g.lag), 4 - (g.frame.tick % 4))
    const f = (g.frame = g.engine.step(n, keys))
    keys &= 1 | 2 | 32
    g.lag -= n
    run.time = f.tick
    if (f.eventList.length) {
      g.particles.ingest(f.eventList, g.course.scene, playEvent)
      for (const ev of f.eventList) run.events.push(ev)
    }
    if (f.tick % 4 === 0 || f.end) run.frames.push(f)
    if (f.checkpointX > g.runCheckpointX) g.runCheckpointX = f.checkpointX
    if (f.cut >= 0 && g.bulletCut > 0) {
      g.bulletCut = 0
    }
    if (f.end) break
    // Enter smooth bullet-time at the Breakaway launch lip!
    if (g.course.split && f.cut < 0 && !f.ground && f.x >= g.course.launch && g.bulletCut === 0) {
      g.bulletCut = 1.8
      fx('flag')
      g.particles.popup('PRESS CUT (C)', 'gold')
      break
    }
  }

  updateHUD()
  motors(g.frame)

  if (g.frame.end) {
    stop()
    g.bulletCut = 0
    if (g.frame.end === 1) {
      const timeSec = run.time / 120
      const evalRes = evaluateRun(g.course, timeSec, g.usedCheckpoint)
      g.lastEval = evalRes
      if (g.course.endless) {
        const nextStage = g.stage + 1
        const totalScore = (g.pit?.score || 0) + (g.frame.score || 0)
        g.pit = { stage: nextStage, build: g.b.slice(), score: totalScore }
        if (nextStage > g.endlessBest.stage) g.endlessBest.stage = nextStage
        if (totalScore > g.endlessBest.score) g.endlessBest.score = totalScore
      } else if (g.i > 0) {
        const old = g.records[g.i]
        const isPb = !g.usedCheckpoint && (!old || timeSec < old.time)
        g.lastEval.isPb = isPb
        g.lastEval.delta = !g.usedCheckpoint && old ? timeSec - old.time : null
        g.records[g.i] = {
          time: g.usedCheckpoint && old ? old.time : Math.min(old?.time ?? Infinity, timeSec),
          medal: betterMedal(old?.medal, evalRes.medal),
          score: Math.max(old?.score || 0, g.frame.score || 0),
        }
      }
      persist(g.course.endless ? ENDLESS : g.i ? Math.min(ENDLESS, g.i + 1) : g.resume || 1)
      fx('win')
    } else fx(g.frame.end === 2 ? 'splash' : g.frame.end === 4 ? 'lava' : 'crash')
    switchTo('after')
  }
}

function showControls() {
  const rows = [
    ['Jump / Lift', 'Space'],
    ['Fan / Nitro', 'D'],
    ['Cut collar', 'C'],
    ['Laser / Flame', 'F'],
    ['Retry race', 'R'],
    ['Garage', 'E'],
    ['Pause', 'Esc'],
  ]
  switchTo(
    'controls',
    panel(
      '<div class="eyebrow">Keyboard</div><h1>Controls</h1>' +
        '<div class="key-list">' +
        rows.map(([label, key]) => `<div class="key-row"><span>${label}</span><kbd>${key}</kbd></div>`).join('') +
        '</div>' +
        row('', btn('pause', 'Back', 'back', 'gold')),
      'controls-panel',
    ),
  )
}

function pause() {
  if (g.mode !== 'race' && g.mode !== 'paused' && g.mode !== 'controls') return
  stop()
  const items = [
    btn('resume', 'Resume', 'play', 'gold'),
    btn('retry', 'Retry', 'retry'),
    btn('edit', 'Garage', 'wrench'),
    g.i ? btn('overview', 'Map', 'map') : btn('skip', 'Skip tutorial'),
    ...(!isTouchDevice() ? [btn('controls', 'Controls', 'keys')] : []),
    btn('back', 'Races', 'races'),
  ]
  switchTo(
    'paused',
    panel(
      '<div class="eyebrow">' +
        g.course.name +
        '</div><h1>Paused</h1><div class="pause-grid">' +
        items.join('') +
        '</div>',
      'pause-panel',
    ),
  )
}

function result() {
  const f = g.frame,
    { run, i } = g,
    win = f.end === 1,
    ev = g.lastEval
  const stats =
    '<div class="summary">' +
    clock(run.time / 120) +
    ' &nbsp; · &nbsp; ' +
    (g.stage * kilometre + (win ? g.map.length : Math.floor(f.x))) +
    ' m</div>'

  if (win && g.course.endless) {
    const distance = ((g.stage + 1) * kilometre).toLocaleString('en-US')
    const nextStage = endlessStage(g.stage + 1)
    switchTo(
      'result',
      panel(
        '<div class="eyebrow">Endless</div><h1>' +
          distance +
          ' m</h1>' +
          `<div class="next-biome">Next: <b>Km ${g.stage + 2} · ${nextStage.type}</b></div>` +
          row('', btn('continue', 'Continue', 'play', 'gold'), btn('rebuild', 'Garage', 'wrench')) +
          row('', btn('watch', 'Replay', 'eye'), btn('endlessMap', 'Map', 'map'), btn('back', 'Races', 'races')),
        'outcome pitstop',
      ),
    )
    return
  }

  const messages = {
    2: [
      g.course.ice ? 'Ice break!' : 'Splash!',
      g.course.channels && !(f.mask & 1024) ? 'Fit the float for water.' : 'Hold Jump longer.',
    ],
    3: ['Boom!', 'Jump earlier or clear with F.'],
    4: ['Too hot!', g.b[3] ? 'Boost or glide across lava.' : 'Fit a wing for wide lava.'],
    5: ['Clipped the roof!', 'Tap Jump lightly under crystals.'],
    6: [
      f.y > 7 ? 'Too high!' : 'Lost altitude!',
      f.y > 7 ? 'Coast down.' : 'Tap Lift or ride thermals.',
    ],
    7: ['Missed a ring!', 'Fly through each blue hoop.'],
    9: ['Collided!', 'Dodge, shoot, or fit a shield.'],
    8: ['Missed takeoff', 'Press Cut (C) after the pink pad.'],
  }

  const lead = win
    ? i === ENDLESS - 1
      ? 'Tour complete!'
      : i
        ? 'Finish!'
        : 'Ready to race!'
    : (messages[f.end]?.[0] || 'Crashed!')

  let body = '<div class="eyebrow">' + g.course.name + '</div><h1>' + lead + '</h1>' + stats
  if (win && ev && ev.medal) {
    const medalTag = `<span class="medal-big ${ev.medal}">${ev.medal.toUpperCase()}</span>`
    const pbTag = ev.isPb
      ? `<span class="pb-tag">NEW PB!${ev.delta ? ' ' + ev.delta.toFixed(1) + 's' : ''}</span>`
      : ''
    const m = g.course.medals
    const nextHint =
      m && ev.medal === 'bronze'
        ? `<span class="next-target">Silver ≤ ${clock(m.silver)}</span>`
        : m && ev.medal === 'silver'
          ? `<span class="next-target">Gold ≤ ${clock(m.gold)}</span>`
          : ''
    body += `<div class="reward-row">${medalTag}${pbTag}${nextHint}</div>`
  } else if (!win) {
    body += '<p>' + (messages[f.end]?.[1] || 'Adjust your contraption or timing and try again.') + '</p>'
  }

  if (win) {
    body += row(
      '',
      i === ENDLESS - 1
        ? btn('endless', 'Endless', 'endless', 'gold')
        : btn('next', i ? 'Next race' : 'Race 01', 'play', 'gold'),
      btn('retry', 'Retry', 'retry'),
    )
  } else if (g.runCheckpointX > 0) {
    body += row(
      '',
      btn('retryCheckpoint', `From ${Math.round(g.runCheckpointX)} m`, 'retry', 'gold'),
      btn('retry', 'Restart', 'retry'),
      btn('edit', 'Garage', 'wrench'),
    )
  } else {
    body += row(
      '',
      btn('retry', g.stage ? 'From ' + (g.stage * kilometre).toLocaleString('en-US') + ' m' : 'Try again', 'retry', 'gold'),
      btn('edit', 'Garage', 'wrench'),
    )
  }
  body += row(
    '',
    btn('watch', 'Replay', 'eye'),
    win ? btn('edit', 'Garage', 'wrench') : i ? btn('overview', 'Map', 'map') : '',
    !i && !win ? btn('skip', 'Skip') : btn('back', 'Races', 'races'),
  )
  switchTo('result', panel(body, 'outcome'))
}

function replayUI() {
  switchTo(
    'replay',
    g.clean
      ? ''
      : row(
          'bc film',
          btn('exitReplay', '', 'back'),
          btn('toggle', '', g.hold ? 'play' : 'pause'),
          '<input aria-label="Replay position" type="range" min="0" max="' +
            (g.run.frames.length - 1) +
            '" step="1" value="' +
            Math.floor(g.head) +
            '">',
          btn('speed', g.rate + '×'),
          btn('portrait', g.vertical ? 'Wide' : '9:16'),
          btn('clean', '', 'eye'),
        ),
  )
  const range = $('.film input')
  if (range)
    range.oninput = () => {
      g.head = +range.value
      g.hold = true
      document.querySelector('[data-act=toggle]').innerHTML = icon('play')
    }
}

function syncMute() {
  const label = g.muted ? 'Unmute sound' : 'Mute sound'
  for (const el of document.querySelectorAll('button[data-act="mute"]')) {
    el.innerHTML = icon(g.muted ? 'muted' : 'volume')
    el.setAttribute('aria-pressed', String(!!g.muted))
    el.setAttribute('aria-label', label)
    el.title = label
  }
}

function syncFullscreen() {
  const active = isFullscreen()
  if (active) {
    g.fsUnlocked = true
    g.fsDismissed = true
  }
  const label = active ? 'Exit fullscreen' : 'Fullscreen'
  for (const el of document.querySelectorAll('button[data-act="fullscreen"]')) {
    el.innerHTML = icon(active ? 'exitFull' : 'full')
    el.setAttribute('aria-pressed', String(active))
    el.setAttribute('aria-label', label)
    el.title = label
    if (active) el.classList.remove('fs-urge')
  }
}

async function toggleFullscreen() {
  if (!canFullscreen()) {
    g.toast('Fullscreen unavailable in this browser')
    return
  }
  try {
    if (isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen
      await exit?.call(document)
    } else {
      const el = document.documentElement
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' })
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    }
  } catch {
    g.toast('Fullscreen unavailable')
  }
  syncFullscreen()
}

function act(name) {
  if (name.startsWith('race')) {
    select(+name.slice(4))
    return
  }
  switch (name) {
    case 'tour':
      g.preview.toggle()
      break
    case 'restartEndless':
      switchTo(
        'restart',
        panel(
          '<div class="eyebrow">Endless</div><h1>Start at 0 m?</h1><p>Reset ' +
            (g.stage * kilometre).toLocaleString('en-US') +
            ' m run? Best distance stays saved.</p>' +
            row('', btn('endless', 'Keep going', 'back', 'gold'), btn('resetEndless', 'Start over', 'retry')),
        ),
      )
      break
    case 'resetEndless':
      g.pit = null
      persist(ENDLESS)
      select(ENDLESS)
      break
    case 'endless':
      select(ENDLESS)
      break
    case 'endlessMap':
      select(ENDLESS, 'map')
      break
    case 'continue':
      select(ENDLESS, 'drive')
      break
    case 'rebuild':
      select(ENDLESS, 'garage')
      break
    case 'back':
      allRaces()
      break
    case 'practice':
      select(0)
      break
    case 'skip':
      select(1)
      break
    case 'next':
      select(g.i + 1)
      break
    case 'build':
    case 'edit':
      edit()
      break
    case 'overview':
      overview(g.mode === 'paused' ? 'resume' : 'edit')
      break
    case 'launch':
    case 'retry':
      runFrom(0)
      break
    case 'retryCheckpoint':
      runFrom(g.runCheckpointX || 0)
      break
    case 'pause':
      pause()
      break
    case 'controls':
      showControls()
      break
    case 'resume':
      raceUI()
      break
    case 'mute':
      g.muted = !g.muted
      unlock(g.muted)
      if (g.muted) stop()
      syncMute()
      break
    case 'fullscreen':
      toggleFullscreen()
      break
    case 'watch':
      g.head = 0
      g.rate = 1
      g.hold = g.clean = g.vertical = false
      g.replayFx.reset()
      g.replayAt = -1
      g.replayEventIdx = 0
      replayUI()
      break
    case 'speed':
      g.rate = g.rate === 1 ? 0.5 : g.rate === 0.5 ? 2 : 1
      replayUI()
      break
    case 'toggle':
      if (g.head >= g.run.frames.length - 1) g.head = 0
      g.hold = !g.hold
      replayUI()
      break
    case 'clean':
      g.clean = !g.clean
      replayUI()
      break
    case 'exitReplay':
      result()
      break
    case 'portrait':
      g.vertical = !g.vertical
      replayUI()
      break
    default:
      if (g.mode === 'bench') bench.act(name)
  }
}

const poseKeys = ['x', 'y', 'angle', 'spin', 'shaft']
const poseOut = {}
function pose(f, u, other) {
  if (f.end || !f.tick || u === 0) return f
  const p = Object.assign(poseOut, f)
  p.fraction = other ? -u * (other.tick - f.tick) : u
  const contact = !other && (f.impact > 0.3 || f.events & 1)
  for (let i = 0; i < poseKeys.length; i++) {
    const key = poseKeys[i]
    const fraction = contact && key === 'y' ? clamp(u) : u
    p[key] += ((other || f)[other ? key : key + '0'] - f[key]) * fraction
  }
  if (other && other.enemy === f.enemy) p.rivalAdvance += (other.rivalAdvance - f.rivalAdvance) * u
  else if (!other) p.rivalAdvance -= f.rivalDelta * u
  return p
}

// Keep replay particles faithful to the recorded run both during playback
// (0.5x / 1x / 2x) and when scrubbing forward or backward.
function syncReplayParticles(head) {
  const { run, replayFx: fx, rig } = g
  const frames = run.frames
  const events = run.events || []
  const scene = g.course.scene
  const idx = Math.floor(head)
  const cur = frames[idx]
  if (!cur) return
  const next = frames[idx + 1]
  const curTick = next ? cur.tick + (next.tick - cur.tick) * (head - idx) : cur.tick
  const prevHead = g.replayAt
  if (prevHead >= 0 && head >= prevHead && head - prevHead <= 6) {
    const pIdx = Math.floor(prevHead)
    const pCur = frames[pIdx]
    const pNext = frames[pIdx + 1]
    const prevTick = pNext ? pCur.tick + (pNext.tick - pCur.tick) * (prevHead - pIdx) : pCur.tick
    const dt = (curTick - prevTick) / 120
    if (dt > 0) {
      fx.frame = cur
      fx.rig = rig
      while (g.replayEventIdx < events.length && events[g.replayEventIdx].tick <= curTick) {
        const ev = events[g.replayEventIdx++]
        if (ev.tick > prevTick) fx.ingest([ev], scene)
      }
      fx.update(dt, cur, scene, rig)
    }
    g.replayAt = head
    return
  }
  // Rebuild recent particle trails cleanly on seek or initial entry.
  fx.reset()
  const startIdx = Math.max(0, idx - 18)
  const startTick = frames[startIdx].tick
  let ei = 0
  while (ei < events.length && events[ei].tick < startTick) ei++
  for (let i = startIdx; i < idx; i++) {
    const a = frames[i],
      b = frames[i + 1]
    fx.frame = a
    fx.rig = rig
    while (ei < events.length && events[ei].tick <= b.tick) fx.ingest([events[ei++]], scene)
    fx.update((b.tick - a.tick) / 120, a, scene, rig)
  }
  const rem = (curTick - cur.tick) / 120
  fx.frame = cur
  fx.rig = rig
  while (ei < events.length && events[ei].tick <= curTick) fx.ingest([events[ei++]], scene)
  if (rem > 0) fx.update(rem, cur, scene, rig)
  g.replayEventIdx = ei
  g.replayAt = head
}

function draw(ms) {
  queued = false
  if (!ctx) return
  if (resizePending) {
    if (g.rotating) previous = ms
    phase = displayOffset(0)
    resize()
  }
  if (g.rotating) return
  const dt = clamp((ms - previous) / 1000, 0, 0.15)
  previous = ms
  const lastPhase = phase
  phase = displayOffset(dt)
  const displayDt = Math.max(0, dt + lastPhase - phase)
  g.clock += dt
  const { w, h, mode } = g
  const active =
    mode === 'bench' ||
    mode === 'map' ||
    mode === 'replay' ||
    mode === 'race' ||
    mode === 'after'
  if (!active && !g.dirty) return requestDraw()
  ctx.begin(g.dpr)
  if (mode === 'bench') {
    bench.draw(ctx, w, h, ms / 1000)
  } else if (mode === 'map') {
    g.preview.render(ctx, displayDt)
  } else if (mode === 'catalog' || mode === 'restart') {
    landscape(ctx, w, h, 'bay', { still: true })
    ctx.fillStyle = '#021e36a1'
    ctx.fillRect(0, 0, w, h)
  } else if (mode === 'replay') {
    if (!g.hold) g.head = Math.min(g.run.frames.length - 1, g.head + displayDt * 30 * g.rate)
    if (!g.hold && g.head === g.run.frames.length - 1) {
      g.hold = true
      replayUI()
    }
    if (!g.clean && !g.hold) $('.film input').value = Math.floor(g.head)
    const ww = g.vertical ? Math.min(w, (h * 9) / 16) : w
    ctx.save()
    ctx.fillStyle = '#061d2f'
    ctx.fillRect(0, 0, w, h)
    ctx.translate((w - ww) * 0.5, 0)
    ctx.beginPath()
    ctx.rect(0, 0, ww, h)
    ctx.clip()
    const index = Math.floor(g.head)
    syncReplayParticles(g.head)
    world(ctx, ww, h, g, pose(g.run.frames[index], g.head - index, g.run.frames[index + 1]))
    ctx.restore()
  } else if (mode === 'race' || mode === 'after' || (g.dirty && g.frame)) {
    if (mode === 'race') tickRace(dt)
    if (mode === 'after') g.particles.update(dt, g.frame, g.course.scene)
    world(
      ctx,
      w,
      h,
      g,
      mode === 'race' ? pose(g.frame, 1 - g.lag + g.drawOffset) : g.frame,
      mode === 'after' ? g.clock : mode === 'result' ? 1.5 : 0,
    )
    if (mode === 'after' && g.clock > (g.frame.end === 1 ? 1.15 : g.frame.end === 2 ? 1.3 : 0.85)) result()
  }
  ctx.present()
  g.dirty = false
  requestDraw()
}

const pedal = { jump: 1, boost: 2, cut: 8, flame: 32 }
const keys = {
  Space: 1,
  ArrowUp: 1,
  KeyW: 1,
  ArrowRight: 2,
  KeyD: 2,
  KeyC: 8,
  KeyF: 32,
}

function press(id, value) {
  if (value === 8) {
    pulse |= 8
    return
  }
  if (value === 32) {
    if (g.b[8]) {
      held.set(id, value)
      pulse |= 32
    }
    return
  }
  if (value === 1) {
    held.set(id, 1)
    pulse |= 16
    return
  }
  if (value === 2) held.set(id, value)
  pulse |= value
}

function release(id) {
  held.delete(id)
}

function interrupt() {
  held.clear()
  pulse = 0
  if (g.mode === 'race') pause()
  else if (g.mode === 'bench') bench.cancel()
  else if (g.mode === 'map') g.preview.up()
  else if (g.mode === 'replay') {
    g.hold = true
    replayUI()
  }
}

function inputs() {
  const queueResize = () => {
    if (g.rotating) requestDraw()
    resizePending = true
  }
  window.addEventListener('resize', queueResize)
  touchScreen.addEventListener('change', queueResize)
  const onFullscreenChange = () => {
    syncFullscreen()
    queueResize()
  }
  document.addEventListener('fullscreenchange', onFullscreenChange)
  document.addEventListener('webkitfullscreenchange', onFullscreenChange)
  window.addEventListener('blur', interrupt)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) interrupt()
  })
  document.addEventListener('contextmenu', (e) => e.preventDefault())
  document.addEventListener('pointerdown', (e) => {
    if (!ctx || g.rotating) return
    if (e.button !== 0) return
    unlock(g.muted)
    if (g.mode === 'bench') {
      if (e.isPrimary && !bench.drag) bench.down(e)
      else if (!e.isPrimary) bench.cancel()
    } else if (g.mode === 'map') g.preview.down(e)
    else if (g.mode === 'race') {
      let b = e.target.closest('button'),
        value = pedal[b?.dataset.act]
      if (value && !b.disabled) {
        e.preventDefault()
        b.setPointerCapture(e.pointerId)
        press(e.pointerId, value)
      }
    } else if (g.mode === 'replay' && g.clean) act('clean')
  })
  document.addEventListener('pointermove', (e) => {
    if (!ctx || g.rotating) return
    if (g.mode === 'bench') bench.move(e)
    else if (g.mode === 'map') g.preview.move(e)
  })
  document.addEventListener('pointerup', (e) => {
    if (!ctx || g.rotating) return
    release(e.pointerId)
    if (g.mode === 'map') g.preview.up(e)
    if (g.mode === 'bench') bench.up(e)
  })
  document.addEventListener('pointercancel', (e) => {
    if (!ctx || g.rotating) return
    release(e.pointerId)
    if (g.mode === 'map') g.preview.up(e)
    if (g.mode === 'bench') bench.cancel()
  })
  document.addEventListener('click', (e) => {
    if (!ctx || g.rotating) return
    if (g.mode === 'bench' && !e.detail) {
      const tile = e.target.closest('.tile:not(.installed)')
      if (tile) {
        bench.clear()
        bench.choose(+tile.dataset.kind)
        bench.render()
        g.ui.querySelector('[data-act=socket0], [data-act=needRail]')?.focus()
        return
      }
    }
    let b = e.target.closest('button[data-act]')
    if (!b || b.disabled) return
    let name = b.dataset.act
    if (pedal[name]) {
      if (!e.detail && g.mode === 'race') {
        press('button', pedal[name])
        release('button')
      }
      return
    }
    act(name)
    if ((name === 'fullscreen' || name === 'mute') && e.detail > 0) b.blur()
  })
  document.addEventListener('wheel', (e) => {
    if (ctx && g.mode === 'map' && !g.rotating) g.preview.shift((e.deltaX + e.deltaY) * 0.062)
  })
  document.addEventListener('keyup', (e) => release(e.code))
  document.addEventListener('keydown', (e) => {
    if (!ctx || g.rotating || g.mode === 'loading') return
    const k = e.code,
      m = g.mode
    if (m === 'map' && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) {
      e.preventDefault()
      g.preview.shift({ ArrowLeft: -6, ArrowRight: 6, Home: -Infinity, End: Infinity }[k])
      return
    }
    if (k === 'Space' && m === 'bench' && e.target.closest?.('button')) return
    if (keys[k] || k === 'Escape') e.preventDefault()
    if (e.repeat) return
    unlock(g.muted)
    if (m === 'race' && keys[k]) press(k, keys[k])
    else if (k === 'Escape') {
      if (m === 'race') pause()
      else if (m === 'paused') act('resume')
      else if (m === 'controls') pause()
      else if (m === 'replay') result()
      else if (m === 'restart') act('endless')
      else if (m === 'map') act(g.mapReturn)
      else if (m === 'bench') bench.cancel()
    } else if (k === 'Space') {
      if (m === 'bench') runFrom()
      if (m === 'map') act(g.mapReturn)
      if (m === 'replay') act('toggle')
    } else if (['race', 'paused', 'result', 'after'].includes(m)) {
      const checkpoint = g.course.endless && g.frame.end === 1
      if (k === 'KeyR') checkpoint ? select(ENDLESS, 'drive') : runFrom(g.runCheckpointX || 0)
      if (k === 'KeyE') checkpoint ? select(ENDLESS, 'garage') : edit()
    } else if (m === 'bench' && k === 'KeyZ' && (e.ctrlKey || e.metaKey))
      bench.act(e.shiftKey ? 'redo' : 'undo')
  })
}

const splash = $('#splash')
function loading(value) {
  const clamped = clamp(value)
  const percent = Math.round(clamped * 100)
  $('#percent').textContent = percent + '%'
  const fill = $('.meter span')
  fill.style.width = (clamped * 100).toFixed(2) + '%'
  fill.classList.toggle('active', clamped > 0.01)
  $('.meter').setAttribute('aria-valuenow', percent)
}

// Snappy 380 ms minimum splash (was 2,000 ms) so offline/cached launches feel instant!
async function track(tasks, cover) {
  let done = 0,
    timer
  let shown
  let visible = false
  const minMs = 380
  function report() {
    const elapsed = visible ? Math.max(0, Date.now() - shown) : 0
    loading(Math.min(done / tasks.length, elapsed / minMs))
  }
  try {
    const ready = Promise.all(
      tasks.map(async (task) => {
        const value = await task
        done++
        return value
      }),
    )
    const minimum = cover.decode().then(async () => {
      shown = Date.now()
      visible = true
      await new Promise((resolve) => setTimeout(resolve, minMs))
    })
    report()
    timer = setInterval(report, 35)
    const [values] = await Promise.all([ready, minimum])
    return values
  } finally {
    clearInterval(timer)
  }
}

function readyScreen() {
  loading(1)
  splash.classList.add('done')
  splash.setAttribute('aria-hidden', 'true')
}
function showLoading() {
  splash.classList.remove('done')
  splash.removeAttribute('aria-hidden')
}
function failed(error, retry) {
  console.warn('RacingBunny could not start', error)
  showLoading()
  $('#load-text').textContent =
    error.message === 'WebGL 2 unavailable'
      ? 'WebGL 2 required. Enable hardware acceleration or try another browser.'
      : 'Couldn’t load the game'
  $('#percent').textContent = ''
  const button = $('#load-retry')
  button.hidden = false
  button.onclick = () => {
    button.hidden = true
    $('#load-text').textContent = 'Loading Racing Bunny'
    retry()
  }
}

async function boot() {
  const cover = $('.cover')
  cover.src = textureUrl('lagoon')
  const texTasks = textures.map(loadTexture)
  const artwork = Promise.all(texTasks).then(() => {
    warmFan()
    warmAllEffects()
  })
  const [module] = await track(
    [
      fetch(globalThis.racingBunnyAssets?.wasm || 'racingbunny.wasm')
        .then((r) => r.arrayBuffer())
        .then((b) => WebAssembly.instantiate(b)),
      document.fonts.load('20px Lilita'),
      document.fonts.load('18px Nunito'),
      ...texTasks,
      artwork,
    ],
    cover,
  )
  initGraphics(module.instance.exports)
  g.flameRange = module.instance.exports.flame_range()
  g.engine = engine(module.instance.exports)
  Object.assign(g, restoreProgress(g.engine))
  resize()
  inputs()
  select(g.resume)
  readyScreen()
  if (!g.rotating) requestDraw()
}
boot().catch((err) => failed(err, () => location.reload()))
