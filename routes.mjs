// Courses are authored lines. Widths, grades, triggers, thermals,
// checkpoints and rivals share one metre scale across map, renderer and simulation.
export const density = 8,
  waterline = -2.6
export const zones = { boost: 1, pad: 2, lava: 9, ice: 10, sky: 11 }
const rivalElements = {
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

const routes = [
  ['Practice lap', 'bay', '', 'j', 'Fit rail & two wheels. Hold Jump for height.'],
  ['Beach Road', 'bay', '', 'h J M r g M v J m G', 'Tap Jump for low hops, hold for high arcs.'],
  ['Pine Lake', 'alpine', '2', 'r M v G h D s J + M - g M', 'Hold Fan to boost over wide gaps.'],
  ['Sand Dunes', 'dunes', '23', 'h W + D v - F r W M k G D', 'Fit a wing to glide across dunes.'],
  ['River Crossing', 'bay', '25', 'M C h D N v m L r M C D', 'Fit a float to skim water and wave-hop.'],
  ['First Flight', 'sky', '23', '', 'Fit wing & cab fan. Chain rings for speed.', '3345321245532143', 2.2],
  ['Frozen Lake', 'frost', '2', 'z M I g v D i M h J s G M I D', 'Ice Imps charge fast. Use Flame or Battle Shield.'],
  ['Dark Cave', 'cave', '2', 'A g + M - U J D v A T s G U M', 'Cave Bats swoop down. Stay low under crystals.'],
  ['Lava Lake', 'caldera', '234', 'r G D + W m - F h J M v W D G', 'Nitro unlocked. One finite tank per race.'],
  ['Desert Hills', 'dunes', '23', 'v B M k B + D h - G M r B D B', 'Dune Beetles hop mid-charge.'],
  [
    'Cliff Jump',
    'maple',
    '234',
    'r W M + D - h F T v X',
    'Fit wing, belly collar & cab engine. Cut (C) at launch.',
    '43212455324',
    2.1,
  ],
  ['Black Ice', 'aurora', '23', 'I G D z W i T r I F v M g D W + T - G', 'Ice carries high speed across gaps.'],
  ['Narrow Cave', 'cave', '23', 'W U D A g + W - M U F v T A G D U W', 'Glide over pools, tap low hops under crystals.'],
  ['Island Hopping', 'lagoon', '235', 'h D L M k N T v C D r M N D L T M', 'Laser & Regen Shield unlocked. Press F to fire.'],
  ['High Clouds', 'sky', '23', '', 'Ride glowing updrafts between rings.', '2452135542312531255421325', 1.72],
  [
    'Volcano Jump',
    'caldera',
    '234',
    'D W + T - F M v G r W D k G X',
    'Dodge Golem fireballs, then Cut (C) off the lip.',
    '4325145312542',
    1.9,
  ],
  ['Ice Road', 'frost', '234', 'I T z G D + W h - i F M I G z D W i M F T', 'Chain boost strips across icy crests.'],
  [
    'Cave Escape',
    'cave',
    '234',
    'D U G + T - A W M v U D F A g T U X',
    'Stay low under crystals, then cut wheels to fly.',
    '3245124352214',
    1.8,
  ],
  ['Lava Falls', 'caldera', '23', 'M g D W + T F - D J v T k G h W D F M + W - D', 'Watch for Golem embers and double bombs.'],
  ['Northern Lights', 'aurora', '23', '', 'Ride thermals and chain rings for speed.', '354212542153124351225341532451', 1.52],
  [
    'Coast Road',
    'lagoon',
    '2345',
    'D C M + W - N T v D L M G k T C D X',
    'Skim past pufferfish, then cut the float at launch.',
    '432152354215213543215',
    1.62,
  ],
  [
    'Icy Peaks',
    'frost',
    '23',
    'I z D v W i T G + M I F -  i W z D J I G T v M F  h + T B i - D W r T G M  ' +
      'z G i M + D F I - T h W D  v T I G M s F D J i W M  ' +
      'I + W z M B h D - T F M  i G T z W + D J I - W M  ' +
      'v F i M B T I G D W h M  + T F z G M - i D W T B  I D G F v T W M J D F',
    'Endurance · Checkpoints at 1 km & 2 km.',
  ],
  [
    'Active Volcano',
    'caldera',
    '23',
    'h D W M B + G D F - T J  r G + M W T - v D F G M  ' +
      'J T B D h F M W + B D -  i W M D G k T G F v D W  ' +
      'M F r + D T J - W B T D  v G M W F T + W D - J M  ' +
      'D F i W T B G h M D J W  k D G M + T W B - F D G  ' +
      'T G W M v F D h J T B M  D F W T + G J - D W M F',
    'Endurance · Checkpoints at 1 km & 2 km.',
  ],
  [
    'Dangerous Cave',
    'cave',
    '23',
    'A M G U D A F v W T U G M  + D W - A M U G v T F A D  ' +
      'i J U M B A G W T A D F U  D + T U G - W M A D v J M  ' +
      'h U W M F T A G D U W v M  A B D J A T G v M U D W F  ' +
      'U M + F T - A J D W A M B  v W U G D A M F A T J M D  ' +
      'A D B M U W T G v D A J F  U T D W M A G F U M B D W',
    'Endurance · Checkpoints at 1 km & 2 km.',
  ],
  [
    'Storm Clouds',
    'sky',
    '23',
    '',
    'Endurance · Checkpoints at 1 km & 2 km.',
    '342125345152314' +
      '521354123521435' +
      '234512354212543' +
      '512324513245125' +
      '431215421354124' +
      '235124512354215' +
      '343512452153245' +
      '122541325435124' +
      '531242154325125' +
      '432152354215324',
    1.62,
  ],
  [
    'Final Flight',
    'lagoon',
    '2345',
    'z T C B D h M v W T  + T N M - k D G M C  D W v M J D L T h M  ' +
      'v D G N T M + D W -  M C D v J T k D W M  D L T G h M C D X',
    'Finale · Checkpoints at 1 km & 2 km.',
    '432152354215324' + '532412531452123' + '542134512345214' + '5321524132514',
    1.58,
  ],
]

const lengths = {
  j: 42,
  r: 30,
  v: 25,
  h: 21,
  z: 27,
  k: 22,
  '+': 18,
  '-': 18,
  s: 14,
  M: 23,
  m: 19,
  D: 25,
  T: 20,
  g: 20,
  J: 24,
  G: 26,
  B: 30,
  W: 32,
  F: 35,
  C: 43,
  N: 46,
  L: 54,
  A: 19,
  U: 15,
  I: 25,
  i: 23,
  X: 24,
}
const spans = { j: 3.25, g: 4, J: 5.25, G: 7.25, B: 9, W: 11, F: 13.5, C: 23, N: 26, L: 34 }

function computeMedals(length, flight, channels, split) {
  // Bronze = finish, Silver = clean run, Gold = fast momentum & active boost.
  const baseSpeed = flight ? 10.6 : channels ? 8.8 : split ? 10.4 : 11.4
  const raw = length / baseSpeed
  return {
    bronze: Math.ceil(raw * 1.18),
    silver: Math.ceil(raw * 0.99),
    gold: Math.max(4, Math.round(raw * 0.84)),
  }
}

export const courses = routes.map(([name, scene, parts, order, tip, path = '', radius], i) => {
  const seq = [...order.replaceAll(' ', '')]
  const flight = seq.length === 0
  const split = seq.includes('X')
  const channels = seq.some((c) => 'CNL'.includes(c))
  const ice = scene === 'frost' || i === 11
  const lava = scene === 'caldera'
  if (i >= 8) parts += '6'
  if (i >= 13) parts += '78'
  const kit = [+!flight, flight ? 0 : 2, ...[2, 3, 4, 5, 6, 7, 8].map((k) => +parts.includes(k))]
  kit.push(+(i >= 6), +(i >= 6))
  const start = Array(9).fill(0)
  const launch = seq.reduce((s, c) => s + lengths[c], 0)
  const spacing = i === 5 ? 23 : i === 19 ? 16 : 19
  const length = launch + (path ? (split ? 32 : 22) + (path.length - 1) * spacing + 16 : i ? 10 : 0)
  const type = flight
    ? 'Flight'
    : split
      ? 'Breakaway'
      : ice
        ? 'Ice'
        : lava
          ? 'Lava'
          : scene === 'cave'
            ? 'Cavern'
            : channels
              ? 'Amphibious'
              : 'Rally'
  const medals = i ? computeMedals(length, flight, channels, split) : null
  return {
    name,
    scene,
    kit,
    seq,
    tip,
    start,
    length,
    type,
    flight,
    split,
    ice,
    lava,
    channels,
    assisted: i <= 5,
    path,
    radius,
    spacing,
    launch,
    medals,
  }
})

export const ENDLESS = courses.length // 26
export const kilometre = 1000

// One deterministic kilometre at a time keeps physics, scenery and replays bounded.
// Endless cycles through all biomes (Rally, Ice, Cavern, Lava, Amphibious)
// with a garage and full refill every 1,000 m.
export function endlessStage(stage) {
  const tier = Math.min(stage, 10)
  const scenes = [
    'bay',
    'alpine',
    'dunes',
    'cave',
    'lagoon',
    'frost',
    'caldera',
    'maple',
    'cave',
    'aurora',
    'caldera',
  ]
  const scene = scenes[stage % scenes.length]
  const ice = scene === 'frost' || scene === 'aurora'
  const lava = scene === 'caldera'
  const cavern = scene === 'cave'
  const channels = scene === 'lagoon'
  let seed = (Math.imul(stage + 1, 2654435761) ^ 0x7f4a7c15) >>> 0
  function random(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((n * seed) / 4294967296)
  }
  // 36 sections averaging 27 m, with a flat 14 m apron at both ends.
  const seq = Array.from({ length: 36 }, () =>
    cavern ? 'hAvUi'[random(5)] : ice ? 'zIivh'[random(5)] : 'hivzI'[random(5)],
  )
  const count = 14 + 2 * tier
  const slots = []
  for (let j = 0; j < count; j++) {
    const start = Math.floor((j * 36) / count)
    slots.push(start + random(Math.floor(((j + 1) * 36) / count) - start))
  }
  for (let n = 0; n < count; n++) {
    const index = slots.splice(random(slots.length), 1)[0]
    if (n % 2 === 0) seq[index] = n < 2 * tier ? 'D' : 'mMT'[random(3)]
    else if (channels && n % 4 === 1) seq[index] = 'CN'[random(2)]
    else if (channels) seq[index] = 'gJG'[random(3)]
    else
      seq[index] =
        n < 2 * Math.max(0, tier - 2) ? 'W' : (tier < 3 ? 'gJ' : 'JGB')[random(tier < 3 ? 2 : 3)]
  }
  // Keep cavern roofs away from bomb/gap slots so jump arcs stay clean
  if (cavern) {
    for (let j = 0; j < 36; j++) {
      if ('AU'.includes(seq[j]) && j > 0 && 'gJGBWFmMTD'.includes(seq[j - 1])) seq[j] = 'h'
    }
  }
  const widths = Array(36).fill(27)
  // Channel sections need enough room for clean entry/exit banks
  if (channels) {
    for (let j = 0; j < 36; j++) {
      if ('CN'.includes(seq[j])) {
        widths[j] = 35
      }
    }
    let excess = widths.reduce((s, w) => s + w, 28) - kilometre
    for (let j = 0; j < 36 && excess > 0; j++) {
      if (!'CN'.includes(seq[j]) && widths[j] > 21) {
        const take = Math.min(excess, widths[j] - 21)
        widths[j] -= take
        excess -= take
      }
    }
  }
  for (let j = 0; j < 35; j++) {
    if (!'gJGMTmD'.includes(seq[j]) || !'gJGBWMTmD'.includes(seq[j + 1])) continue
    const shift = random(Math.min(7, 3 + Math.floor(tier / 2)))
    if (widths[j] - shift >= 19) {
      widths[j] -= shift
      widths[j + 1] += shift
      if (tier >= 6 && seq[j + 1] === 'W' && shift >= 4) seq[j + 1] = 'F'
    }
    j++
  }
  return {
    widths,
    name: 'Endless',
    endless: true,
    stage,
    tier,
    scene,
    ice,
    lava,
    split: false,
    flight: false,
    channels,
    assisted: false,
    seq,
    kit: [1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    start: Array(9).fill(0),
    length: kilometre,
    launch: kilometre,
    path: '',
    medals: null,
    type: lava ? 'Lava' : ice ? 'Ice' : cavern ? 'Cavern' : channels ? 'Amphibious' : 'Rally',
    tip:
      stage === 0
        ? 'All parts available. Rebuild and refuel every 1,000 m.'
        : (channels ? 'Water ahead · ' : cavern ? 'Low crystals ahead · ' : lava ? 'Lava ahead · ' : ice ? 'Ice ahead · ' : '') +
          'Next pit-stop at ' +
          ((stage + 1) * kilometre).toLocaleString('en-US') +
          ' m.',
  }
}

courses.push(endlessStage(0))

export function trackFor(i, stage = 0) {
  const level = i === ENDLESS ? endlessStage(stage) : courses[i],
    { length, seq, flight, launch } = level
  const road = new Float64Array(length * density + 1),
    field = new Uint8Array(road.length)
  const items = [],
    marks = [],
    waters = [],
    holes = [],
    bombs = [],
    roofs = [],
    gates = [],
    thermals = [],
    checkpoints = [],
    obstacles = []

    const zone = (type, x, size) => {
    items.push({ type, x, size })
    field.fill(zones[type], Math.round(x * density), Math.round((x + size) * density))
  }
  const height = (x) => road[Math.min(road.length - 1, Math.max(0, Math.round(x * density)))]
  const bump = (x, at, r, a) =>
    Math.abs(x - at) > r ? 0 : a * (0.5 + 0.5 * Math.cos((Math.PI * (x - at)) / r))
  const smooth = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t))
  let at = level.endless ? 14 : 0,
    base = 0
  if (level.ice) field.fill(zones.ice)

  for (const [j, code] of seq.entries()) {
    const len = level.widths?.[j] ?? lengths[code],
      width = spans[code] || 0,
      channel = 'CNL'.includes(code)
    const lip =
      code === 'j'
        ? 23
        : channel
          ? Math.min(10, Math.max(5, Math.floor((len - width) / 2)))
          : code === 'F'
            ? 13
            : Math.floor((len - width) / 2) + ((i + j) % 3) - 1
    const x = at + lip
    const step = code === '+' ? 1.8 : code === '-' ? -1.8 : 0
    if (width) {
      const inlet = { x, end: x + width, lava: level.lava, ice: level.ice }
      if (channel) {
        inlet.current = code === 'N' ? 8 : 7
        field.fill(inlet.current, x * density, (x + width) * density)
      } else {
        holes.push(inlet)
        marks.push({ x: x - 2.25, kind: 'edge', target: x })
        if (code === 'F') zone('boost', x - 10.5, 8)
        if (level.lava) field.fill(zones.lava, x * density, (x + width) * density)
      }
      waters.push(inlet)
    }
    if (code === 's') zone('boost', at + 1, 8)
    if (code === 'k') zone('boost', at + 7, 8)
    const lastStrip = items.at(-1)?.x ?? -40
    if (i && at >= 24 && at - lastStrip >= 58 && seq[j + 1] !== 'F') {
      if ('WB'.includes(code)) zone('boost', x - 10.5, 8)
      else if (code === 'v') zone('boost', at + 8, 8)
      else if (code === 'r') zone('boost', at + 10, 8)
      else if (code === '-') zone('boost', at + 1, 8)
      else if (code === 'A') zone('boost', at + 3, 8)
      else if ('ihI'.includes(code)) zone('boost', at + 4, 8)
      else if (level.endless && 'GJg'.includes(code) && lip >= 8)
        zone('boost', x - 10.5, 8)
    }
    if (code === 'X') zone('pad', at + len - 3, 2.5)
    for (let n = 0; n < len * density; n++) {
      const u = n / density
      let y = base
      if (width) {
        const dist = u < lip ? lip - u : u >= lip + width ? u - lip - width : -1
        if (dist < 0) y = -100
        else if (level.channels && channel)
          y =
            waterline +
            (base - waterline) *
              smooth((dist - 0.42) / Math.min(9, Math.max(1.5, lip - 0.5), Math.max(1.5, len - lip - width - 0.5)))
        else if (level.kit[5] && !level.endless)
          y =
            waterline +
            (base - waterline) * smooth((dist - 0.42) / Math.min(9, lip - 0.5, len - lip - width - 0.5))
        else if (code === 'F' || code === 'W')
          y += u < lip ? smooth((u - lip + 7) / 6) * 1.12 : bump(u, lip + width, 6, -0.54)
      } else if (step) y += step * smooth((u - 1) / (len - 2))
      else if (code === 'r') y += bump(u, 12, 12, 3.55) - bump(u, 25, 5, 1.15)
      else if (code === 'h') y += bump(u, 6, 6, 1.35) + bump(u, 15, 6, 1.05)
      else if (code === 'v') y -= bump(u, 13, 11, 2.3)
      else if (code === 'z') y += bump(u, 8, 8, 2.2) - bump(u, 19, 8, 1.85)
      else if (code === 'i') y += bump(u, 8, 8, 1.1) - bump(u, 16, 6, 0.66)
      else if (code === 'I') y += bump(u, 8, 8, 2.5) + bump(u, 19, 6, 1.4)
      else if (code === 'k') y += bump(u, 11, 10, 1.5)
      else if (code === 'M') y += bump(u, 11, 10, 1.12)
      else if (code === 'T') y -= bump(u, 10, 9, 0.88)
      else if (code === 'D') y += bump(u, 12, 11, 0.5)
      road[at * density + n] = y
    }
    if ('MDmT'.includes(code)) {
      const center = at + Math.round(len / 2)
      for (const dx of code === 'D' ? [-1.3, 1.3] : [0]) {
        const bx = center + dx,
          y = height(bx) + 0.54
        bombs.push({ x: bx, y, id: obstacles.length + 1 })
        obstacles.push([0, bx, y, 0.51])
      }
      marks.push({
        x: center - (level.kit[3] ? 6.25 : code === 'D' ? 5.8 : 5.15),
        kind: 'bomb',
        target: center,
      })
    }
    if ('AU'.includes(code)) {
      const rx = at + len / 2,
        y = base + (code === 'A' ? 3.55 : 3.24),
        r = code === 'A' ? 3.3 : 2.35
      roofs.push({ x: rx, y, r })
      obstacles.push([1, rx, y, r])
    }
    // Add updraft thermal over wide lava flows on wing-equipped volcano courses
    if (level.lava && code === 'F' && level.kit[3]) {
      const tx = x + width * 0.5
      thermals.push({ x: tx, y: waterline + 0.4, r: 2.3 })
      obstacles.push([3, tx, waterline + 0.4, 2.3])
    }
    at += len
    base += step
  }

  // Validate boost strips stay strictly on dry ground (trimming any overlap with prior channels/pits)
  for (let idx = items.length - 1; idx >= 0; idx--) {
    const it = items[idx]
    if (it.type !== 'boost') continue
    const lo = Math.max(0, Math.round(it.x * density))
    const hi = Math.min(road.length, Math.round((it.x + it.size) * density))
    let dry = hi > lo
    for (let k = lo; k < hi; k++) {
      if (road[k] <= -50) {
        dry = false
        break
      }
    }
    if (!dry) {
      for (let k = lo; k < hi; k++) if (field[k] === zones.boost) field[k] = level.ice ? zones.ice : 0
      items.splice(idx, 1)
    }
  }

  const release = level.path ? (flight ? 0 : launch - 3) : -1
  if (level.path) {
    road.fill(-100, launch * density)
    field.fill(zones.sky, launch * density)
    for (const [j, v] of [...level.path].entries()) {
      const gx = launch + (flight ? 22 : 32) + level.spacing * j,
        gy = 0.1 + Number(v) * 1.02,
        gr = level.radius
      // Place glowing updraft thermal before steep climbs!
      if (j > 0 && gy - (0.1 + Number(level.path[j - 1]) * 1.02) >= 1.9 && j % 2 === 1) {
        const tx = gx - level.spacing * 0.48
        thermals.push({ x: tx, y: -1.4, r: 2.5 })
        obstacles.push([3, tx, -1.4, 2.5])
      }
      gates.push({ x: gx, y: gy, r: gr, id: obstacles.length + 1 })
      obstacles.push([2, gx, gy, gr])
    }
  }

  // Master Series 1 km & 2 km Checkpoints!
  if (!level.endless && length >= 2200) {
    for (let idx = 1; idx <= 2; idx++) {
      let cx = idx * 1000
      if (level.flight) {
        const nearGate = gates.find((g) => g.x >= cx)
        cx = nearGate ? nearGate.x - 6 : cx
        const cy = nearGate ? nearGate.y : 3.2
        checkpoints.push({ x: cx, y: cy, index: idx })
        obstacles.push([4, cx, cy, idx])
      } else {
        // Snap onto safe dry road clear of bombs, pits and roofs
        while (
          cx < length - 80 &&
          (height(cx) < -20 ||
            height(cx - 4) < -20 ||
            height(cx + 6) < -20 ||
            waters.some((w) => cx >= w.x - 6 && cx <= w.end + 6) ||
            bombs.some((b) => Math.abs(b.x - cx) < 8) ||
            roofs.some((r) => Math.abs(r.x - cx) < r.r + 5))
        ) {
          cx += 4
        }
        const cy = height(cx)
        checkpoints.push({ x: cx, y: cy, index: idx })
        obstacles.push([4, cx, cy, idx])
      }
    }
  }

  // Sort obstacles by x so Rust's `self.next` cursor retires everything in strict x order!
  obstacles.sort((a, b) => a[1] - b[1])
  // Re-sync 1-based obstacle IDs on bombs & gates after sorting
  for (let idx = 0; idx < obstacles.length; idx++) {
    const [kind, ox, oy] = obstacles[idx]
    if (kind === 0) {
      const b = bombs.find((o) => o.x === ox && o.y === oy)
      if (b) b.id = idx + 1
    } else if (kind === 2) {
      const g = gates.find((o) => o.x === ox && o.y === oy)
      if (g) g.id = idx + 1
    }
  }

  // Typed elemental rivals: [origin_x, altitude, kind]
  const rivals = []
  if (i >= 6) {
    const interval = level.endless
      ? Math.max(54, 124 - level.tier * 6)
      : i >= 21
        ? 63
        : i >= 15
          ? 96
          : 118
    let x = i === 13 ? 114 : i === 6 ? 61 : 54
    while (x < length - 15) {
      if (level.path && x >= launch) {
        const gate = gates.find((a) => a.x > x + 3)
        if (!gate) break
        if (gate.x < launch + 48) {
          x += 5
          continue
        }
        x = gate.x - 3
        const prev = gates[gates.indexOf(gate) - 1]
        rivals.push([x, (gate.y + (prev?.y ?? gate.y)) / 2, 5])
      } else {
        const y = height(x - 5)
        const inWater = waters.some((a) => a.current && x >= a.x + 8 && x <= a.end - 8)
        if (
          (level.split && x > launch - 24) ||
          (!inWater && waters.some((a) => x >= a.x - 4 && x <= a.end + 18)) ||
          roofs.some((a) => Math.abs(a.x - x + 5) < a.r + 11) ||
          bombs.some((a) => Math.abs(a.x - x + 5) < 8) ||
          checkpoints.some((c) => Math.abs(c.x - x) < 16) ||
          (!inWater && (Math.abs(y - height(x)) > 0.72 || Math.abs(y - height(x - 10)) > 1.3))
        ) {
          x += 2
          continue
        }
        const kind = inWater ? 4 : (rivalElements[level.scene] ?? 3)
        rivals.push([x, inWater ? waterline + 0.95 : y + 1.12, kind])
      }
      x += interval + ((rivals.length * 23 + i) % 15) - 7
    }
  }

  return {
    level,
    rivals,
    thermals,
    checkpoints,
    cameraHeight: cameraPath(road, waters),
    length,
    items,
    marks,
    holes,
    waters,
    bombs,
    roofs,
    gates,
    obstacles,
    road,
    field,
    release,
    height,
  }
}

function cameraPath(road, waters) {
  const samples = new Float32Array(road)
  for (const inlet of waters) {
    const l = Math.max(1, Math.round(inlet.x * density)),
      r = Math.min(samples.length - 1, Math.round(inlet.end * density))
    const a = road[l - 1],
      b = road[r]
    for (let i = l; i < r; i++) samples[i] = a + ((b - a) * (i - l)) / Math.max(1, r - l)
  }
  const last = samples.length - 1
  const path = new Float32Array(last + 1)
  const span = 7 * density
  function smooth(src, dst) {
    const at = (i) => src[Math.max(0, Math.min(last, i))]
    let sum = 0
    for (let i = -span; i <= span; i++) sum += at(i)
    for (let i = 0; i <= last; i++) {
      dst[i] = sum / (span * 2 + 1)
      sum += at(i + span + 1) - at(i - span)
    }
  }
  for (let i = 0; i <= last; i++) if (samples[i] < -50) samples[i] = 0
  smooth(samples, path)
  smooth(path, samples)
  return (x) => {
    const i = Math.min(last - 1, Math.max(0, Math.floor(x * density)))
    const y = samples[i] + (samples[i + 1] - samples[i]) * Math.min(1, Math.max(0, x * density - i))
    return y * (y < 0 ? 0.65 : 0.52)
  }
}
