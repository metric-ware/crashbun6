// Procedural Web Audio engine for RacingBunny.
// Combines organic real-time synthesis for continuous vehicle voices
// (tactile road/ice tires, cozy mini-kart motor, water wake, wing airflow,
// 3-blade brass propeller, nitro rocket afterburner, dragon flamethrower)
// with layered, musically tuned arcade SFX.

let ctx,
  master,
  runBus,
  muted = false
let buffers = null
let clipCurve = null
let rig = null

const MASTER_GAIN = 0.72
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

function makeSoftClip() {
  if (clipCurve) return clipCurve
  const n = 512,
    curve = new Float32Array(n),
    norm = Math.tanh(1.4)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1
    curve[i] = Math.tanh(x * 1.4) / norm
  }
  clipCurve = curve
  return curve
}

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return (s / 4294967296) * 2 - 1
  }
}

// Build 4-second seamlessly crossfaded noise textures once per AudioContext.
// No periodic AM is baked into the buffers, eliminating audible loop seams.
function ensureBuffers() {
  if (buffers) return buffers
  const rate = Math.min(48000, ctx.sampleRate || 44100)
  const n = Math.floor(rate * 4)
  const fade = Math.floor(rate * 0.14)

  function buildBuffer(seed, synth) {
    const buf = ctx.createBuffer(1, n, rate)
    const out = buf.getChannelData(0)
    const rand = rng(seed)
    const state = {}
    let sumSq = 0
    for (let i = 0; i < n + fade; i++) {
      const sample = synth(rand(), state)
      if (i < n) {
        out[i] = sample
      } else {
        const j = i - n
        const u = j / fade
        const a = Math.sin(u * Math.PI * 0.5)
        const b = Math.cos(u * Math.PI * 0.5)
        out[j] = out[j] * a + sample * b
      }
    }
    let mean = 0
    for (let i = 0; i < n; i++) mean += out[i]
    mean /= n
    for (let i = 0; i < n; i++) {
      out[i] -= mean
      sumSq += out[i] * out[i]
    }
    const rms = Math.sqrt(sumSq / n) || 1
    const gain = 0.28 / rms
    for (let i = 0; i < n; i++) out[i] = clamp(out[i] * gain, -0.95, 0.95)
    return buf
  }

  // Paul Kellet 7-pole pink noise: warm -3 dB/oct natural acoustic spectrum.
  const pink = buildBuffer(104729, (w, s) => {
    s.b0 = 0.99886 * (s.b0 || 0) + w * 0.0555179
    s.b1 = 0.99332 * (s.b1 || 0) + w * 0.0750759
    s.b2 = 0.969 * (s.b2 || 0) + w * 0.153852
    s.b3 = 0.8665 * (s.b3 || 0) + w * 0.3104856
    s.b4 = 0.55 * (s.b4 || 0) + w * 0.5329522
    s.b5 = -0.7616 * (s.b5 || 0) - w * 0.016898
    const y = s.b0 + s.b1 + s.b2 + s.b3 + s.b4 + s.b5 + (s.b6 || 0) + w * 0.5362
    s.b6 = w * 0.115926
    return y * 0.11
  })

  // Deep smooth brown rumble (DC-blocked to stay tight and punchy).
  const brown = buildBuffer(224737, (w, s) => {
    s.lp = (s.lp || 0) * 0.962 + w * 0.038
    s.dc = (s.dc || 0) * 0.995 + s.lp * 0.005
    return (s.lp - s.dc) * 6.5
  })

  // Warm fiery crackle: soft hot hiss bed + lively organic ember pops.
  const crackle = buildBuffer(350377, (w, s) => {
    s.hp = (s.hp || 0) * 0.68 + w * 0.32
    const hi = w - s.hp
    s.pop = (s.pop || 0) * 0.84
    if (Math.abs(w) > 0.978) s.pop += Math.sign(w) * (0.55 + 0.45 * Math.abs(w))
    s.smooth = (s.smooth || 0) * 0.45 + (hi * 0.22 + s.pop * 0.72) * 0.55
    return s.smooth
  })

  buffers = { pink, brown, crackle }
  return buffers
}

function ensureGraph() {
  if (master) return
  master = ctx.createGain()
  master.gain.value = muted ? 0 : MASTER_GAIN

  // Gentle high-shelf smooths digital edges while keeping crispness.
  const tone = ctx.createBiquadFilter()
  tone.type = 'highshelf'
  tone.frequency.value = 6000
  tone.gain.value = -2.4

  // Transparent bus limiter/compressor prevents clipping when voices & SFX stack.
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -11
  comp.knee.value = 14
  comp.ratio.value = 4.5
  comp.attack.value = 0.004
  comp.release.value = 0.14

  master.connect(tone).connect(comp).connect(ctx.destination)
  freshBus()
}

function freshBus() {
  if (!ctx || !master) return
  runBus = ctx.createGain()
  runBus.gain.value = 1
  runBus.connect(master)
}

function destroyRig(oldRig, now) {
  if (!oldRig) return
  for (const node of oldRig.nodes) {
    try {
      node.stop(now + 0.06)
    } catch {}
  }
}

export function unlock(off) {
  muted = !!off
  try {
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!AudioCtx) return
    ctx ??= new AudioCtx()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    ensureGraph()
    ensureBuffers()
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, now, 0.015)
  } catch {}
}

export function stop() {
  if (!ctx || !master) return
  const now = ctx.currentTime
  if (runBus) {
    const oldBus = runBus
    const oldRig = rig
    rig = null
    oldBus.gain.cancelScheduledValues(now)
    oldBus.gain.setTargetAtTime(0, now, 0.012)
    destroyRig(oldRig, now)
    setTimeout(() => {
      try {
        oldBus.disconnect()
      } catch {}
    }, 95)
  }
  freshBus()
}

// ---------------------------------------------------------------------------
// One-shot SFX building blocks
// ---------------------------------------------------------------------------

function makeFilter(type, freq, q = 1, endFreq = null, t = 0, dur = 0.1) {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(Math.max(20, freq), t)
  if (endFreq && endFreq !== freq) {
    f.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur)
  }
  return f
}

function tone({
  from,
  to = from,
  dur,
  vol = 0.25,
  type = 'triangle',
  delay = 0,
  attack = 0.005,
  filterFreq = 0,
  filterEnd = 0,
  filterQ = 1,
  dest = runBus,
}) {
  if (!ctx || muted || !dest) return
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const env = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(18, from), t)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(18, to), t + dur)
  env.gain.setValueAtTime(0.0001, t)
  env.gain.linearRampToValueAtTime(vol, t + Math.min(attack, dur * 0.4))
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  if (filterFreq > 0) {
    const flt = makeFilter('lowpass', filterFreq, filterQ, filterEnd || filterFreq, t, dur)
    osc.connect(flt).connect(env)
  } else {
    osc.connect(env)
  }
  env.connect(dest)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function noiseBurst({
  buf = 'pink',
  dur,
  vol = 0.25,
  delay = 0,
  attack = 0.006,
  type = 'bandpass',
  from = 800,
  to = from,
  q = 1,
  saturate = false,
  dest = runBus,
}) {
  if (!ctx || muted || !dest) return
  const b = ensureBuffers()[buf]
  const t = ctx.currentTime + delay
  const src = ctx.createBufferSource()
  src.buffer = b
  src.loop = true
  const offset = (t * 1.73 + from * 0.0013) % (b.duration - 0.15)
  const flt = makeFilter(type, from, q, to, t, dur)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.linearRampToValueAtTime(vol, t + Math.min(attack, dur * 0.35))
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(flt)
  if (saturate) {
    const shaper = ctx.createWaveShaper()
    shaper.curve = makeSoftClip()
    flt.connect(shaper).connect(env)
  } else {
    flt.connect(env)
  }
  env.connect(dest)
  src.start(t, Math.max(0, offset))
  src.stop(t + dur + 0.025)
}

function bell(freq, dur, vol, delay = 0) {
  tone({ from: freq, dur, vol, type: 'triangle', delay, attack: 0.004, filterFreq: freq * 3.4 })
  tone({ from: freq * 2, dur: dur * 0.65, vol: vol * 0.32, type: 'sine', delay, attack: 0.003 })
  tone({ from: freq * 3.01, dur: dur * 0.3, vol: vol * 0.1, type: 'sine', delay, attack: 0.002 })
}

// ---------------------------------------------------------------------------
// Sound effects catalog
// ---------------------------------------------------------------------------

export function fx(key, pitch = 1) {
  if (!ctx || muted || !runBus) return
  const p = clamp(pitch, 0.7, 1.8)
  if (key === 'snap') {
    // Tactile wood-and-brass workbench snap.
    noiseBurst({ dur: 0.025, vol: 0.26, type: 'bandpass', from: 2250, to: 1150, q: 1.7, attack: 0.002 })
    tone({ from: 215, to: 82, dur: 0.085, vol: 0.34, type: 'triangle', attack: 0.003 })
    tone({ from: 660, to: 880, dur: 0.08, vol: 0.11, type: 'sine', delay: 0.016, attack: 0.004 })
  } else if (key === 'start') {
    // Cheerful race-launch chime + mechanical click.
    tone({ from: 155, to: 88, dur: 0.075, vol: 0.22, type: 'triangle', attack: 0.003 })
    bell(523.25, 0.15, 0.19, 0.01)
    bell(659.25, 0.24, 0.23, 0.075)
  } else if (key === 'board') {
    // Cushioned rubber-tire landing thump.
    tone({ from: 98, to: 38, dur: 0.12, vol: 0.34, type: 'sine', attack: 0.003 })
    tone({ from: 160, to: 62, dur: 0.07, vol: 0.14, type: 'triangle', attack: 0.003 })
    noiseBurst({ dur: 0.06, vol: 0.22, type: 'lowpass', from: 480, to: 150, q: 0.9, attack: 0.003 })
  } else if (key === 'jump') {
    // Playful, snappy arcade spring-whoosh.
    tone({ from: 185, to: 520, dur: 0.18, vol: 0.24, type: 'triangle', filterFreq: 1800, attack: 0.004 })
    tone({ from: 278, to: 780, dur: 0.14, vol: 0.1, type: 'sine', delay: 0.012, attack: 0.005 })
    noiseBurst({ dur: 0.075, vol: 0.15, type: 'bandpass', from: 580, to: 1700, q: 1.3, attack: 0.004 })
  } else if (key === 'lift') {
    // Breezy, responsive wing flap in flight stages.
    noiseBurst({ dur: 0.125, vol: 0.24, type: 'bandpass', from: 350, to: 1020, q: 1.0, attack: 0.007 })
    tone({ from: 310, to: 523, dur: 0.13, vol: 0.14, type: 'sine', delay: 0.008, attack: 0.006 })
  } else if (key === 'boost') {
    // Crisp, exhilarating speed-strip turbo chime + rush.
    tone({ from: 293.66, to: 587.33, dur: 0.26, vol: 0.18, type: 'triangle', filterFreq: 2400, attack: 0.005 })
    tone({ from: 440, to: 880, dur: 0.26, vol: 0.15, type: 'triangle', delay: 0.02, filterFreq: 2800 })
    tone({ from: 587.33, to: 1174.7, dur: 0.22, vol: 0.1, type: 'sine', delay: 0.04 })
    noiseBurst({ dur: 0.26, vol: 0.22, type: 'bandpass', from: 680, to: 3100, q: 1.1, attack: 0.008 })
  } else if (key === 'cut') {
    // Crisp mechanical collar shear + metallic latch ring.
    noiseBurst({ dur: 0.048, vol: 0.32, type: 'bandpass', from: 2800, to: 1200, q: 1.5, attack: 0.002 })
    tone({ from: 340, to: 98, dur: 0.12, vol: 0.28, type: 'triangle', attack: 0.003 })
    tone({ from: 1420, to: 1290, dur: 0.16, vol: 0.13, type: 'sine', delay: 0.012, attack: 0.002 })
    tone({ from: 2240, to: 2020, dur: 0.11, vol: 0.085, type: 'sine', delay: 0.018, attack: 0.002 })
  } else if (key === 'wake') {
    // Refreshing hull skim entering water with Float.
    noiseBurst({ dur: 0.24, vol: 0.28, type: 'bandpass', from: 1750, to: 520, q: 0.85, attack: 0.008 })
    tone({ from: 310, to: 590, dur: 0.09, vol: 0.12, type: 'sine', delay: 0.02, attack: 0.005 })
    tone({ from: 430, to: 770, dur: 0.08, vol: 0.09, type: 'sine', delay: 0.075, attack: 0.005 })
  } else if (key === 'splash') {
    // Full plunge splash cascade + bubbly glugs.
    tone({ from: 152, to: 46, dur: 0.2, vol: 0.38, type: 'sine', attack: 0.004 })
    noiseBurst({ dur: 0.46, vol: 0.48, type: 'bandpass', from: 1900, to: 340, q: 0.7, attack: 0.007 })
    noiseBurst({
      dur: 0.36,
      vol: 0.28,
      type: 'bandpass',
      from: 3300,
      to: 720,
      q: 1.0,
      delay: 0.025,
      attack: 0.01,
    })
    tone({ from: 280, to: 470, dur: 0.085, vol: 0.12, type: 'sine', delay: 0.13, attack: 0.005 })
    tone({ from: 230, to: 375, dur: 0.085, vol: 0.1, type: 'sine', delay: 0.21, attack: 0.005 })
    tone({ from: 190, to: 305, dur: 0.095, vol: 0.09, type: 'sine', delay: 0.29, attack: 0.005 })
  } else if (key === 'lava') {
    // Molten plunge thud + hot steam sizzle & crackle.
    tone({ from: 118, to: 34, dur: 0.25, vol: 0.4, type: 'triangle', attack: 0.004 })
    noiseBurst({
      buf: 'crackle',
      dur: 0.48,
      vol: 0.46,
      type: 'bandpass',
      from: 3200,
      to: 1000,
      q: 0.7,
      attack: 0.008,
    })
    noiseBurst({ dur: 0.42, vol: 0.32, type: 'lowpass', from: 1250, to: 210, q: 1.15, delay: 0.015 })
  } else if (key === 'crash') {
    // Punchy cartoon explosion / collision crunch.
    tone({ from: 132, to: 26, dur: 0.4, vol: 0.52, type: 'sine', attack: 0.003 })
    tone({ from: 205, to: 42, dur: 0.24, vol: 0.26, type: 'triangle', filterFreq: 540, attack: 0.003 })
    noiseBurst({
      buf: 'pink',
      dur: 0.46,
      vol: 0.52,
      type: 'lowpass',
      from: 2050,
      to: 135,
      q: 1.2,
      attack: 0.003,
      saturate: true,
    })
    noiseBurst({
      buf: 'crackle',
      dur: 0.26,
      vol: 0.25,
      type: 'bandpass',
      from: 2450,
      to: 660,
      q: 0.9,
      delay: 0.02,
      attack: 0.004,
    })
  } else if (key === 'pop') {
    // Juicy fiery pop when flamethrower clears a bomb or rival.
    tone({ from: 255, to: 68, dur: 0.14, vol: 0.34, type: 'triangle', attack: 0.003 })
    noiseBurst({
      buf: 'pink',
      dur: 0.17,
      vol: 0.32,
      type: 'bandpass',
      from: 1300,
      to: 350,
      q: 0.9,
      attack: 0.004,
      saturate: true,
    })
    noiseBurst({
      buf: 'crackle',
      dur: 0.16,
      vol: 0.18,
      type: 'bandpass',
      from: 2650,
      to: 1400,
      q: 0.95,
      delay: 0.015,
    })
  } else if (key === 'laser') {
    // Sleek retro-brass ray-gun zap.
    tone({
      from: 1620,
      to: 235,
      dur: 0.17,
      vol: 0.21,
      type: 'triangle',
      filterFreq: 2400,
      filterEnd: 480,
      filterQ: 2.0,
      attack: 0.003,
    })
    tone({ from: 2420, to: 390, dur: 0.12, vol: 0.12, type: 'sine', attack: 0.003 })
    noiseBurst({ dur: 0.035, vol: 0.16, type: 'bandpass', from: 3100, to: 1350, q: 1.4, attack: 0.002 })
  } else if (key === 'shield') {
    // Luminous crystalline recharge arpeggio.
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, 0.23, 0.14, i * 0.044))
  } else if (key === 'deflect') {
    // Resonant energy-dome bounce + sparkle.
    tone({ from: 195, to: 82, dur: 0.14, vol: 0.3, type: 'sine', attack: 0.003 })
    tone({ from: 660, to: 1320, dur: 0.2, vol: 0.17, type: 'triangle', filterFreq: 3200, attack: 0.003 })
    tone({ from: 990, to: 1680, dur: 0.26, vol: 0.13, type: 'sine', delay: 0.024, attack: 0.004 })
    bell(1318.5, 0.22, 0.1, 0.03)
    noiseBurst({ dur: 0.095, vol: 0.17, type: 'bandpass', from: 2800, to: 1200, q: 1.3, attack: 0.003 })
  } else if (key === 'ring') {
    // Sparkling ring chime escalating subtly with ring streak!
    bell(880 * p, 0.17, 0.16, 0)
    bell(1318.5 * p, 0.24, 0.17, 0.048)
  } else if (key === 'perfect') {
    // Warm major-9th shimmer for Perfect Cut
    ;[523.25, 659.25, 783.99, 1174.7].forEach((f, i) => bell(f, 0.24, 0.15, i * 0.028))
    noiseBurst({ dur: 0.16, vol: 0.18, type: 'bandpass', from: 900, to: 3200, q: 1.0, attack: 0.006 })
  } else if (key === 'checkpoint') {
    // Bright brass checkpoint chime!
    ;[587.33, 739.99, 880, 1174.7].forEach((f, i) => bell(f, 0.28, 0.18, i * 0.055))
  } else if (key === 'flag') {
    // Friendly two-tone brass attention cue for cut prompt.
    bell(523.25, 0.19, 0.2, 0)
    bell(783.99, 0.26, 0.22, 0.1)
  } else if (key === 'win') {
    // Celebratory confetti pop + warm triumphant fanfare!
    tone({ from: 145, to: 48, dur: 0.17, vol: 0.36, type: 'sine', attack: 0.004 })
    noiseBurst({ dur: 0.12, vol: 0.22, type: 'bandpass', from: 1900, to: 740, q: 0.95, attack: 0.004 })
    ;[
      [523.25, 0.25, 0.135],
      [659.25, 0.25, 0.23],
      [783.99, 0.27, 0.325],
      [1046.5, 0.62, 0.43],
    ].forEach(([f, d, at]) => bell(f, d, 0.22, at))
    // Warm final major chord bloom.
    tone({ from: 523.25, dur: 0.6, vol: 0.12, type: 'triangle', delay: 0.43, attack: 0.015, filterFreq: 1600 })
    tone({ from: 659.25, dur: 0.6, vol: 0.11, type: 'triangle', delay: 0.43, attack: 0.015, filterFreq: 1900 })
    tone({ from: 783.99, dur: 0.6, vol: 0.1, type: 'sine', delay: 0.43, attack: 0.015 })
  } else {
    tone({ from: 520, to: 340, dur: 0.06, vol: 0.14, type: 'triangle', attack: 0.003 })
  }
}

// ---------------------------------------------------------------------------
// Ignition edge-bursts for Nitro & Dragon Flamethrower
// ---------------------------------------------------------------------------

function igniteNitro() {
  tone({ from: 112, to: 40, dur: 0.17, vol: 0.3, type: 'sine', attack: 0.004 })
  noiseBurst({
    buf: 'pink',
    dur: 0.22,
    vol: 0.32,
    type: 'bandpass',
    from: 300,
    to: 1650,
    q: 0.95,
    attack: 0.009,
    saturate: true,
  })
  noiseBurst({
    buf: 'crackle',
    dur: 0.14,
    vol: 0.14,
    type: 'bandpass',
    from: 2800,
    to: 1800,
    q: 1.0,
    delay: 0.015,
  })
}

function igniteFlame() {
  tone({ from: 126, to: 50, dur: 0.15, vol: 0.24, type: 'triangle', filterFreq: 320, attack: 0.005 })
  noiseBurst({
    buf: 'pink',
    dur: 0.2,
    vol: 0.32,
    type: 'bandpass',
    from: 280,
    to: 1150,
    q: 0.85,
    attack: 0.008,
  })
  noiseBurst({
    buf: 'crackle',
    dur: 0.18,
    vol: 0.2,
    type: 'bandpass',
    from: 2500,
    to: 1400,
    q: 0.85,
    delay: 0.012,
  })
}

// ---------------------------------------------------------------------------
// Continuous real-time vehicle sound rig
// ---------------------------------------------------------------------------

function makeLoop(buf, dest) {
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.connect(dest)
  src.start(0, Math.random() * (buf.duration - 0.25))
  return src
}

function createRig() {
  const { pink, brown, crackle } = ensureBuffers()
  const nodes = []
  const now = ctx.currentTime

  // 1. Cozy damped mini-kart motor purr (soft triangle + sub, heavily low-passed,
  //    with subtle mechanical chug — never a harsh sawtooth drone!)
  const engOsc = ctx.createOscillator()
  engOsc.type = 'triangle'
  engOsc.frequency.value = 52
  const engSub = ctx.createOscillator()
  engSub.type = 'sine'
  engSub.frequency.value = 26

  const engOscGain = ctx.createGain()
  engOscGain.gain.value = 0.28
  const engSubGain = ctx.createGain()
  engSubGain.gain.value = 0.34

  const engFilter = ctx.createBiquadFilter()
  engFilter.type = 'lowpass'
  engFilter.frequency.value = 180
  engFilter.Q.value = 0.9

  // Gentle chug pulse adds warm vintage-kart mechanical character.
  const engLfo = ctx.createOscillator()
  engLfo.type = 'sine'
  engLfo.frequency.value = 19
  const engPulse = ctx.createGain()
  engPulse.gain.value = 0.84
  const engPulseDepth = ctx.createGain()
  engPulseDepth.gain.value = 0.16
  engLfo.connect(engPulseDepth).connect(engPulse.gain)

  const engGain = ctx.createGain()
  engGain.gain.value = 0

  engOsc.connect(engOscGain).connect(engFilter)
  engSub.connect(engSubGain).connect(engFilter)
  engFilter.connect(engPulse).connect(engGain).connect(runBus)
  engOsc.start(now)
  engSub.start(now)
  engLfo.start(now)
  nodes.push(engOsc, engSub, engLfo)

  // 2. Tactile tire roll (warm rubber low-rumble + soft road texture, or crisp ice skate)
  const tireLowFilter = ctx.createBiquadFilter()
  tireLowFilter.type = 'lowpass'
  tireLowFilter.frequency.value = 165
  tireLowFilter.Q.value = 0.8
  const tireLowGain = ctx.createGain()
  tireLowGain.gain.value = 0
  tireLowFilter.connect(tireLowGain).connect(runBus)

  const roadTexFilter = ctx.createBiquadFilter()
  roadTexFilter.type = 'bandpass'
  roadTexFilter.frequency.value = 520
  roadTexFilter.Q.value = 1.0
  const roadTexGain = ctx.createGain()
  roadTexGain.gain.value = 0
  roadTexFilter.connect(roadTexGain).connect(runBus)
  nodes.push(makeLoop(brown, tireLowFilter), makeLoop(pink, roadTexFilter))

  // 3. Water float wake (refreshing bow wash + delicate foam spray)
  const waterBodyFilter = ctx.createBiquadFilter()
  waterBodyFilter.type = 'bandpass'
  waterBodyFilter.frequency.value = 520
  waterBodyFilter.Q.value = 0.8
  const waterSprayFilter = ctx.createBiquadFilter()
  waterSprayFilter.type = 'bandpass'
  waterSprayFilter.frequency.value = 1650
  waterSprayFilter.Q.value = 1.1
  const waterSprayMix = ctx.createGain()
  waterSprayMix.gain.value = 0.36
  const waterGain = ctx.createGain()
  waterGain.gain.value = 0
  const waterLfo = ctx.createOscillator()
  waterLfo.frequency.value = 2.8
  const waterLfoDepth = ctx.createGain()
  waterLfoDepth.gain.value = 115
  waterLfo.connect(waterLfoDepth).connect(waterBodyFilter.frequency)
  waterBodyFilter.connect(waterGain)
  waterSprayFilter.connect(waterSprayMix).connect(waterGain)
  waterGain.connect(runBus)
  waterLfo.start(now)
  nodes.push(makeLoop(pink, waterBodyFilter), makeLoop(pink, waterSprayFilter), waterLfo)

  // 4. Gliding / flight airflow
  const windFilter = ctx.createBiquadFilter()
  windFilter.type = 'bandpass'
  windFilter.frequency.value = 460
  windFilter.Q.value = 1.0
  const windGain = ctx.createGain()
  windGain.gain.value = 0
  windFilter.connect(windGain).connect(runBus)
  nodes.push(makeLoop(pink, windFilter))

  // 5. Brass 3-blade propeller fan: airy chopped prop-wash + whisper-warm wooden hum
  const fanLowFilter = ctx.createBiquadFilter()
  fanLowFilter.type = 'bandpass'
  fanLowFilter.frequency.value = 420
  fanLowFilter.Q.value = 0.9
  const fanHighFilter = ctx.createBiquadFilter()
  fanHighFilter.type = 'bandpass'
  fanHighFilter.frequency.value = 1350
  fanHighFilter.Q.value = 1.0
  const fanHighMix = ctx.createGain()
  fanHighMix.gain.value = 0.38

  const fanChopGain = ctx.createGain()
  fanChopGain.gain.value = 0.68
  const fanChopLfo = ctx.createOscillator()
  fanChopLfo.frequency.value = 34
  const fanChopDepth = ctx.createGain()
  fanChopDepth.gain.value = 0.3
  fanChopLfo.connect(fanChopDepth).connect(fanChopGain.gain)

  // Subtle warm mechanical hub hum (pure low-passed sine, zero buzz).
  const fanHum = ctx.createOscillator()
  fanHum.type = 'sine'
  fanHum.frequency.value = 96
  const fanHumMix = ctx.createGain()
  fanHumMix.gain.value = 0.09

  const fanGain = ctx.createGain()
  fanGain.gain.value = 0
  fanLowFilter.connect(fanChopGain)
  fanHighFilter.connect(fanHighMix).connect(fanChopGain)
  fanChopGain.connect(fanGain)
  fanHum.connect(fanHumMix).connect(fanGain)
  fanGain.connect(runBus)
  fanChopLfo.start(now)
  fanHum.start(now)
  nodes.push(makeLoop(pink, fanLowFilter), makeLoop(pink, fanHighFilter), fanChopLfo, fanHum)

  // 6. Nitro rocket afterburner (deep tight sub + wide turbulent jet + crisp sizzle)
  const nitroSubFilter = ctx.createBiquadFilter()
  nitroSubFilter.type = 'lowpass'
  nitroSubFilter.frequency.value = 185
  nitroSubFilter.Q.value = 1.2
  const nitroSubGain = ctx.createGain()
  nitroSubGain.gain.value = 0.56

  const nitroMidFilter = ctx.createBiquadFilter()
  nitroMidFilter.type = 'bandpass'
  nitroMidFilter.frequency.value = 740
  nitroMidFilter.Q.value = 0.8
  const nitroMidGain = ctx.createGain()
  nitroMidGain.gain.value = 0.44

  const nitroAirFilter = ctx.createBiquadFilter()
  nitroAirFilter.type = 'bandpass'
  nitroAirFilter.frequency.value = 2850
  nitroAirFilter.Q.value = 1.05
  const nitroAirGain = ctx.createGain()
  nitroAirGain.gain.value = 0.16

  // Irrational dual-LFO turbulence keeps the jet roar alive with zero rhythmic loop.
  const nitroLfo1 = ctx.createOscillator()
  nitroLfo1.frequency.value = 6.7
  const nitroLfo1Depth = ctx.createGain()
  nitroLfo1Depth.gain.value = 105
  const nitroLfo2 = ctx.createOscillator()
  nitroLfo2.frequency.value = 11.3
  const nitroLfo2Depth = ctx.createGain()
  nitroLfo2Depth.gain.value = 65
  nitroLfo1.connect(nitroLfo1Depth).connect(nitroMidFilter.frequency)
  nitroLfo2.connect(nitroLfo2Depth).connect(nitroMidFilter.frequency)

  const nitroShaper = ctx.createWaveShaper()
  nitroShaper.curve = makeSoftClip()
  const nitroGain = ctx.createGain()
  nitroGain.gain.value = 0

  nitroSubFilter.connect(nitroSubGain).connect(nitroShaper)
  nitroMidFilter.connect(nitroMidGain).connect(nitroShaper)
  nitroAirFilter.connect(nitroAirGain).connect(nitroGain)
  nitroShaper.connect(nitroGain).connect(runBus)
  nitroLfo1.start(now)
  nitroLfo2.start(now)
  nodes.push(
    makeLoop(brown, nitroSubFilter),
    makeLoop(pink, nitroMidFilter),
    makeLoop(pink, nitroAirFilter),
    nitroLfo1,
    nitroLfo2,
  )

  // 7. Dragon flamethrower (billowing thermal torch roar + rich hot ember crackle)
  const fireBodyFilter = ctx.createBiquadFilter()
  fireBodyFilter.type = 'bandpass'
  fireBodyFilter.frequency.value = 340
  fireBodyFilter.Q.value = 0.72
  const fireBodyGain = ctx.createGain()
  fireBodyGain.gain.value = 0.88

  const fireLfo1 = ctx.createOscillator()
  fireLfo1.frequency.value = 5.9
  const fireLfo1Depth = ctx.createGain()
  fireLfo1Depth.gain.value = 100
  const fireLfo2 = ctx.createOscillator()
  fireLfo2.frequency.value = 13.4
  const fireLfo2Depth = ctx.createGain()
  fireLfo2Depth.gain.value = 55
  fireLfo1.connect(fireLfo1Depth).connect(fireBodyFilter.frequency)
  fireLfo2.connect(fireLfo2Depth).connect(fireBodyFilter.frequency)

  const fireCrackleFilter = ctx.createBiquadFilter()
  fireCrackleFilter.type = 'bandpass'
  fireCrackleFilter.frequency.value = 2300
  fireCrackleFilter.Q.value = 0.7
  const fireCrackleGain = ctx.createGain()
  fireCrackleGain.gain.value = 0.42

  const fireGain = ctx.createGain()
  fireGain.gain.value = 0
  fireBodyFilter.connect(fireBodyGain).connect(fireGain)
  fireCrackleFilter.connect(fireCrackleGain).connect(fireGain)
  fireGain.connect(runBus)
  fireLfo1.start(now)
  fireLfo2.start(now)
  nodes.push(
    makeLoop(brown, fireBodyFilter),
    makeLoop(pink, fireBodyFilter),
    makeLoop(crackle, fireCrackleFilter),
    fireLfo1,
    fireLfo2,
  )

  return {
    nodes,
    engOsc,
    engSub,
    engFilter,
    engLfo,
    engGain,
    tireLowFilter,
    tireLowGain,
    roadTexFilter,
    roadTexGain,
    waterBodyFilter,
    waterSprayFilter,
    waterGain,
    windFilter,
    windGain,
    fanLowFilter,
    fanHighFilter,
    fanChopLfo,
    fanHum,
    fanGain,
    nitroSubFilter,
    nitroMidFilter,
    nitroAirFilter,
    nitroGain,
    fireGain,
    wasFan: false,
    wasNitro: false,
    wasFire: false,
  }
}

export function motors(f) {
  if (!ctx || muted || !runBus) return
  if (f.end) {
    if (rig) stop()
    return
  }
  const r = (rig ??= createRig())
  const now = ctx.currentTime

  const vx = Math.abs(f.vx || 0)
  const vy = f.vy || 0
  const spd = clamp(vx / 13.5, 0, 1.55)
  const airSpd = clamp(Math.hypot(vx, vy) / 14, 0, 1.5)
  const hasRail = !!(f.mask & 2)
  const nitro = !!(f.mask & 2048)
  const stripBoost = f.last > f.tick
  const onIce = f.zone === 10
  const fanOn = !!(f.thrust && !nitro)
  const nitroOn = !!(f.thrust && nitro)
  const fireOn = !!(f.flameOn && !f.end)
  const loudBoost = nitroOn || fireOn

  // 1. Cozy mini-kart motor purr (subtle, warm, ducks gently when Nitro/Flame roar)
  if (hasRail && !f.flight) {
    const pitch = f.wet
      ? 48 + spd * 20
      : 48 + spd * 44 + (stripBoost ? 14 : 0) + (f.ground ? 0 : 6)
    const cutoff = f.wet
      ? 145 + spd * 60
      : (f.ground ? 155 : 130) + spd * 135 + (stripBoost ? 55 : 0)
    const baseLevel = f.wet
      ? 0.045 * clamp(spd * 1.4, 0.2, 1)
      : f.ground
        ? (onIce ? 0.068 : 0.095) + 0.045 * Math.min(1, spd)
        : 0.045 * clamp(spd, 0.3, 1)
    const level = baseLevel * (stripBoost ? 1.15 : 1) * (loudBoost ? 0.62 : 1)
    r.engOsc.frequency.setTargetAtTime(pitch, now, 0.045)
    r.engSub.frequency.setTargetAtTime(pitch * 0.5, now, 0.045)
    r.engLfo.frequency.setTargetAtTime(16 + spd * 18, now, 0.06)
    r.engFilter.frequency.setTargetAtTime(cutoff, now, 0.05)
    r.engGain.gain.setTargetAtTime(level, now, 0.05)
  } else {
    r.engGain.gain.setTargetAtTime(0, now, 0.06)
  }

  // 2. Tactile tires & road / ice surface
  if (f.ground && !f.wet && !f.flight) {
    const speedFade = Math.min(1, spd * 1.15)
    r.tireLowFilter.frequency.setTargetAtTime(onIce ? 130 + spd * 60 : 145 + spd * 105, now, 0.045)
    r.tireLowGain.gain.setTargetAtTime((onIce ? 0.055 : 0.14) * speedFade, now, 0.045)
    r.roadTexFilter.frequency.setTargetAtTime(onIce ? 1480 + spd * 720 : 420 + spd * 310, now, 0.04)
    r.roadTexFilter.Q.setTargetAtTime(onIce ? 1.45 : 0.9, now, 0.04)
    r.roadTexGain.gain.setTargetAtTime((onIce ? 0.115 : 0.08) * speedFade, now, 0.045)
  } else {
    r.tireLowGain.gain.setTargetAtTime(0, now, 0.04)
    r.roadTexGain.gain.setTargetAtTime(0, now, 0.04)
  }

  // 3. Water float wake
  if (f.wet) {
    r.waterBodyFilter.frequency.setTargetAtTime(460 + spd * 440, now, 0.06)
    r.waterSprayFilter.frequency.setTargetAtTime(1550 + spd * 680, now, 0.06)
    r.waterGain.gain.setTargetAtTime(0.28 * clamp(spd * 1.5, 0.38, 1.15), now, 0.06)
  } else {
    r.waterGain.gain.setTargetAtTime(0, now, 0.06)
  }

  // 4. Gliding / flight airflow
  const windLevel = f.flight
    ? 0.105 + 0.08 * clamp(airSpd, 0, 1.3)
    : f.glide
      ? 0.09 * clamp(airSpd, 0, 1.3)
      : !f.ground && airSpd > 0.6
        ? 0.065 * clamp(airSpd - 0.45, 0, 1)
        : 0
  if (windLevel > 0) {
    const dive = clamp(-vy / 12, -0.3, 0.5)
    r.windFilter.frequency.setTargetAtTime(340 + airSpd * 480 + dive * 220, now, 0.07)
    r.windGain.gain.setTargetAtTime(windLevel, now, 0.07)
  } else {
    r.windGain.gain.setTargetAtTime(0, now, 0.06)
  }

  // 5. Brass 3-blade propeller fan (airy choppy prop-wash + gentle spool-up/down)
  if (fanOn) {
    const humHz = 92 + spd * 28
    const chopHz = 29 + spd * 13
    if (!r.wasFan) {
      r.fanHum.frequency.cancelScheduledValues(now)
      r.fanChopLfo.frequency.cancelScheduledValues(now)
      r.fanLowFilter.frequency.cancelScheduledValues(now)
      r.fanHum.frequency.setValueAtTime(humHz * 0.66, now)
      r.fanChopLfo.frequency.setValueAtTime(18, now)
      r.fanLowFilter.frequency.setValueAtTime(280, now)
    }
    r.fanHum.frequency.setTargetAtTime(humHz, now, 0.1)
    r.fanChopLfo.frequency.setTargetAtTime(chopHz, now, 0.095)
    r.fanLowFilter.frequency.setTargetAtTime(410 + spd * 240, now, 0.08)
    r.fanHighFilter.frequency.setTargetAtTime(1250 + spd * 540, now, 0.08)
    r.fanGain.gain.setTargetAtTime(0.34, now, 0.045)
  } else {
    if (r.wasFan) {
      r.fanHum.frequency.setTargetAtTime(64, now, 0.13)
      r.fanChopLfo.frequency.setTargetAtTime(17, now, 0.13)
      r.fanLowFilter.frequency.setTargetAtTime(260, now, 0.12)
    }
    r.fanGain.gain.setTargetAtTime(0, now, 0.075)
  }
  r.wasFan = fanOn

  // 6. Nitro rocket afterburner (ignition punch + deep wide turbulent roar)
  if (nitroOn) {
    if (!r.wasNitro) igniteNitro()
    r.nitroSubFilter.frequency.setTargetAtTime(180 + spd * 80, now, 0.05)
    r.nitroMidFilter.frequency.setTargetAtTime(620 + spd * 460, now, 0.06)
    r.nitroAirFilter.frequency.setTargetAtTime(2650 + spd * 740, now, 0.06)
    r.nitroGain.gain.setTargetAtTime(0.36, now, 0.025)
  } else {
    r.nitroGain.gain.setTargetAtTime(0, now, 0.06)
  }
  r.wasNitro = nitroOn

  // 7. Dragon flamethrower (gas-whoosh ignition + billowing thermal roar & crackle)
  if (fireOn) {
    if (!r.wasFire) igniteFlame()
    r.fireGain.gain.setTargetAtTime(0.34, now, 0.03)
  } else {
    r.fireGain.gain.setTargetAtTime(0, now, 0.06)
  }
  r.wasFire = fireOn
}
