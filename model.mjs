import { courses, waterline } from './routes.mjs'
export { courses }

export const names = [
  'Drive rail',
  'Wheel',
  'Fan',
  'Wing',
  'Collar',
  'Float',
  'Nitro',
  'Rechargeable Shield',
  'Laser',
  'Battle Shield',
  'Flamethrower',
]
export const desc = [
  'Holds both wheels under the cab.',
  'Fit two wheels with space between.',
  'Boosts along your nose. Recharges.',
  'Glides after jumps and powers flight.',
  'Drops attached parts midair (C).',
  'Skims across water and wave-hops.',
  'Strong boost. One tank per race.',
  'Blocks one hit. Recharges in 5s.',
  'Press F to blast rivals and bombs.',
  'Blocks 3 hits with a ram speed boost.',
  'Hold F to burn bombs and rivals.',
]
export const specs = [
  '5 axles',
  '2 wheels',
  'Recharges',
  'Glide',
  'Cut (C)',
  'Water',
  '1 tank',
  '5s',
  '3s reload',
  '3 hits',
  'Hold F',
]

export const EVT = {
  JUMP: 1,
  LAND: 2,
  CUT: 3,
  WATER: 4,
  RING: 5,
  LASER: 6,
  SHIELD_READY: 7,
  DEFLECT: 8,
  BOOST_STRIP: 9,
  BURN: 10,
  CHECKPOINT: 11,
  CRASH: 12,
  WIN: 13,
}

export const number = (i) => String(i).padStart(2, '0')
export const count = (n) => n.toString(2).split('1').length - 1
export const slot = (k) => (k >= 9 ? k - 2 : k)
const variant = (k) => (k >= 9 ? 2 : 1)
export const stock = (i, b) =>
  courses[i].kit.map((n, k) => n - (k === 1 ? count(b[k]) : k < 7 ? +!!b[k] : +(b[slot(k)] === variant(k))))
export const kind = (id) => (id >= 10 ? id - 5 : id >= 5 ? 1 : [-1, 0, 2, 3, 4][id])
export const part = (k, v) => (k === 1 ? 5 + Math.log2(v) : [1, 5, 2, 3, 4, 10, 11, 12, 13, 14, 15][k])

export function validate(i, b, eng) {
  return (
    Array.isArray(b) &&
    (b.length === 7 || b.length === 9) &&
    b.slice(7).every((n) => n <= 2) &&
    b.every((n) => Number.isInteger(n) && n >= 0 && n <= 31) &&
    stock(i, b).every((n) => n >= 0) &&
    !!eng.rig(b)
  )
}

export function remove(b, id, rejoin = false) {
  const next = b.slice()
  if (kind(id) === 1) next[1] &= ~(1 << (id - 5))
  else {
    if (id === 1 || (id === 4 && !rejoin && b[4] === 1)) {
      next[0] = next[1] = next[5] = 0
      for (const k of [2, 6]) if (b[k] === 2) next[k] = 0
    }
    if (id === 4 && !rejoin && b[4] === 2) next[3] = 0
    if (id === 4 && !rejoin && b[4] === 3) for (const k of [2, 6]) if (b[k] === 1) next[k] = 0
    if (id > 0) next[slot(kind(id))] = 0
  }
  return next
}

// Carry the player's previous contraption forward cleanly to the next race!
// Drops parts unavailable on the new track and adapts rail/flight layout cleanly.
export function adaptBuild(i, prev, eng) {
  const q = courses[i]
  if (!i || !Array.isArray(prev) || prev.length < 7) return q.start.slice()
  const k = q.kit
  const b = [
    prev[0] || 0,
    prev[1] || 0,
    prev[2] || 0,
    prev[3] || 0,
    prev[4] || 0,
    prev[5] || 0,
    prev[6] || 0,
    prev[7] || 0,
    prev[8] || 0,
  ]
  if (q.flight) {
    b[0] = b[1] = b[4] = b[5] = 0
    if (b[2] === 2) b[2] = 1
    if (b[6] === 2) b[6] = 1
    if (!b[2] && !b[6]) b[2] = k[2] ? 1 : 0
    if (!b[3] && k[3]) b[3] = 2
  } else {
    if (!b[0]) {
      b[0] = 2
      b[1] = 17
    }
    if (count(b[1]) !== 2) b[1] = 17
  }
  // Enforce course kit availability
  if (!k[2]) b[2] = 0
  if (!k[3]) b[3] = 0
  if (!k[4]) b[4] = 0
  if (!k[5]) b[5] = 0
  if (!k[6]) b[6] = 0
  if (b[6] && b[2]) b[2] = 0
  if (b[7] === 1 && !k[7]) b[7] = k[9] ? 2 : 0
  if (b[7] === 2 && !k[9]) b[7] = k[7] ? 1 : 0
  if (b[8] === 1 && !k[8]) b[8] = k[10] ? 2 : 0
  if (b[8] === 2 && !k[10]) b[8] = k[8] ? 1 : 0
  // Breakaway helper: add belly collar on split tracks; drop unused collar on regular tracks
  if (q.split) {
    if (k[4]) b[4] = 1
    if (k[3] && !b[3]) b[3] = 2
    if (b[6] === 2) b[6] = 1
    if (b[2] === 2) b[2] = 1
    if (!b[2] && !b[6] && k[2]) b[2] = 1
  } else {
    b[4] = 0
  }
  // Remove float automatically on dry tracks unless channels exist
  if (!q.channels && !q.endless) b[5] = 0
  if (q.channels && k[5]) b[5] = 1
  // Ensure collar has an attached branch
  if (b[4] === 2 && !b[3]) b[4] = 0
  if (b[4] === 3 && b[2] !== 1 && b[6] !== 1) b[4] = 0
  return validate(i, b, eng) ? b : q.start.slice()
}

export function evaluateRun(course, timeSec, usedCheckpoint = false) {
  const m = course.medals
  let medal = ''
  if (m && !usedCheckpoint) {
    if (timeSec <= m.gold) medal = 'gold'
    else if (timeSec <= m.silver) medal = 'silver'
    else medal = 'bronze'
  } else if (m) {
    medal = 'bronze'
  }
  return { medal }
}

export function options(i, b, k, id, lesson, eng) {
  let next = b.slice()
  if (kind(id) === 1) next = remove(next, id)
  if (id === 4) next[4] = 0
  if (k === 2 || k === 6) next[8 - k] = 0
  const values =
    k >= 7 ? [variant(k)] : [[2, 1, 3], [1, 2, 4, 8, 16], [1, 2], [2, 1, 3], [1, 2, 3], [1], [1, 2]][k]
  const result = []
  for (let v of values) {
    if (lesson && i === 0 && v !== (k === 0 ? 2 : next[1] & 1 ? 16 : 1)) continue
    if (k === 1 && next[1] & v) continue
    let a = next.slice()
    if (k >= 7 && a.length === 7) a.push(0, 0)
    a[slot(k)] = k === 1 ? next[k] | v : v
    if (!validate(i, a, eng)) continue
    const rig = eng.rig(a),
      p = rig.parts[part(k, v)]
    let { x, y } = p
    if (k === 3 && id < 0) {
      y = b[4] === 2 ? 0.55 : 0.34
      if (b[4] === 2) x += 0.61
    }
    if (k === 4 && v === 1) y = -0.35
    if (k === 4 && v === 2) y = 0.35
    if (k === 0) y = b[4] === 1 ? -0.635 : -0.435
    result.push({
      a,
      v,
      x,
      y,
      rig,
      label:
        k >= 7
          ? names[k]
          : k === 4
            ? ['', 'Belly', 'Roof', 'Rear'][v]
            : k === 2 || k === 6
              ? ['', 'Cab', 'Rail'][v]
              : k === 1
                ? String(Math.log2(v) + 1)
                : ['', 'Aft', 'Center', 'Fore'][v],
    })
  }
  return k === 0 || k === 3 ? result.sort((a, b) => a.x - b.x) : result
}

export function engine(wasm) {
  let memBuf = null,
    stepPtr = 0,
    stepView = null
  const data = (ptr, n) => new Float64Array(wasm.memory.buffer, ptr, n)
  const devices = (b) =>
    (b[7] === 2 ? 1 << 14 : b[7] ? 1 << 12 : 0) | (b[8] === 2 ? 1 << 15 : b[8] ? 1 << 13 : 0)

  function rig(b) {
    const ptr = wasm.layout(...b.slice(0, 7))
    if (!ptr) return null
    const a = data(ptr, 62)
    const parts = Array.from({ length: 12 }, (_, i) => {
      const j = 2 + 5 * i
      return {
        id: i,
        on: !!(a[0] & (1 << i)),
        x: a[j],
        y: a[j + 1],
        w: a[j + 2],
        h: a[j + 3],
        parent: a[j + 4],
      }
    })
    parts.push(
      { id: 12, on: b[7] === 1, x: 0.35, y: -0.064, w: 0.17, h: 0.2, parent: 0 },
      { id: 13, on: b[8] === 1, x: 0.855, y: 0.13, w: 0.295, h: 0.18, parent: 0 },
      { id: 14, on: b[7] === 2, x: 0.35, y: -0.064, w: 0.17, h: 0.2, parent: 0 },
      { id: 15, on: b[8] === 2, x: 0.85, y: 0.155, w: 0.28, h: 0.23, parent: 0 },
    )
    return { b, mask: a[0] | devices(b), drop: a[1], parts }
  }

  function step(n = 1, keys = 0) {
    const ptr = wasm.advance(n, keys)
    if (wasm.memory.buffer !== memBuf || ptr !== stepPtr) {
      memBuf = wasm.memory.buffer
      stepPtr = ptr
      stepView = new Float64Array(memBuf, ptr, 73)
    }
    const a = stepView
    const evCount = wasm.event_count()
    const eventList = []
    if (evCount > 0) {
      const evData = new Float64Array(wasm.memory.buffer, wasm.events_ptr(), evCount * 7)
      for (let i = 0; i < evCount; i++) {
        const j = i * 7
        eventList.push({
          tick: evData[j],
          kind: evData[j + 1],
          x: evData[j + 2],
          y: evData[j + 3],
          vx: evData[j + 4],
          vy: evData[j + 5],
          mag: evData[j + 6],
        })
      }
    }
    return {
      tick: a[0],
      end: a[1],
      x: a[2],
      y: a[3],
      vx: a[4],
      vy: a[5],
      angle: a[6],
      spin: a[7],
      mask: a[8],
      ground: a[9],
      fuel: a[10],
      thrust: a[11],
      zone: a[12],
      events: a[13],
      impact: a[14],
      cut: a[15],
      cx: a[16],
      cy: a[17],
      cv: a[18],
      dy: a[19],
      flight: a[20],
      wet: a[21],
      glide: a[22],
      coyote: a[23],
      last: a[25],
      shaft: a[26],
      x0: a[27],
      y0: a[28],
      angle0: a[29],
      spin0: a[30],
      shaft0: a[31],
      enemy: a[32],
      rivalAdvance: a[33],
      rivalDelta: a[34],
      hitX: a[35],
      hitY: a[36],
      shieldReadyAt: a[37],
      laserTime: a[38],
      blasted: a[39],
      blockedAt: a[40],
      blockX: a[41],
      blockY: a[42],
      spentBomb: a[43],
      retired: a[44],
      retiredAt: a[45],
      battleHits: a[46],
      flameLeft: a[47],
      flameOn: a[48],
      flameHitAt: a[49],
      burnAt: a[50],
      burnX: a[51],
      burnY: a[52],
      cleared: [a[53], a[54], a[55], a[56], a[57], a[58], a[59], a[60]],
      ringsHit: a[62],
      score: a[63],
      checkpointX: a[64],
      rivalYOff: a[66],
      rivalScale: a[67],
      projActive: a[68],
      projX: a[69],
      projY: a[70],
      laserCd: a[71],
      laserHit: a[72],
      eventList,
    }
  }

  function start(b, map, { startX = 0 } = {}) {
    if (
      map.road.length > wasm.capacity() ||
      map.field.length !== map.road.length ||
      wasm.sea_level() !== waterline
    )
      throw Error('Course geometry mismatch')
    const h = wasm.heights(),
      z = wasm.fields()
    const heights = new Float64Array(wasm.memory.buffer, h, wasm.capacity())
    heights.set(map.road)
    heights.fill(0, map.road.length, map.road.length + 24)
    new Uint8Array(wasm.memory.buffer, z, map.field.length).set(map.field)
    if (map.obstacles.length > 256 || map.rivals.length > 96)
      throw Error('Course obstacle capacity exceeded')
    data(wasm.obstacles(), map.obstacles.length * 4).set(map.obstacles.flat())
    data(wasm.rivals(), map.rivals.length * 3).set(map.rivals.flat())
    if (
      !wasm.start(
        ...b.slice(0, 7),
        map.length,
        map.release,
        map.obstacles.length,
        map.rivals.length,
        devices(b),
        startX,
      )
    )
      throw Error('Incomplete build')
    return step(0)
  }
  return { rig, step, start }
}
