import { density } from './routes.mjs'
import { brass } from './art.mjs'
import { bedrock, ceiling, cliff, pier } from './track-art.mjs'

const width = 6
// Give the bilinear filter real neighbours on both sides of each join.
const gutter = 2
const pathDefs = {
  padArrow: 'M.046 .26L.248 .012L.45 .26L.31 .26L.248 .184L.186 .26Z',
  boostChevron: 'M.054 .014H.24L.44 .15L.24 .289H.054L.25 .15Z',
}
let paths = null
function getPaths() {
  if (!paths) {
    paths = {}
    for (const [k, d] of Object.entries(pathDefs)) paths[k] = new Path2D(d)
  }
  return paths
}

// Recycle equal-sized terrain tiles. Bound spare RGBA surfaces by bytes
// as well as count because a cave tile can be much taller than a pier.
const pools = new Map()
const spareBytes = 16 * 1024 * 1024
let poolTotal = 0,
  poolBytes = 0
function acquire(pw, ph) {
  const key = pw + 'x' + ph
  const bucket = pools.get(key)
  if (bucket && bucket.length) {
    poolTotal--
    const cv = bucket.pop()
    poolBytes -= 4 * pw * ph
    if (!bucket.length) pools.delete(key)
    const c = cv.getContext('2d')
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, pw, ph)
    return cv
  }
  const cv = document.createElement('canvas')
  cv.width = pw
  cv.height = ph
  return cv
}
function release(tile) {
  if (!tile?.cv) return
  const bytes = 4 * tile.cv.width * tile.cv.height
  if (bytes > spareBytes) return
  while (poolTotal >= 24 || poolBytes + bytes > spareBytes) {
    const [key, bucket] = pools.entries().next().value
    const cv = bucket.pop()
    poolBytes -= 4 * cv.width * cv.height
    poolTotal--
    if (!bucket.length) pools.delete(key)
  }
  const key = tile.cv.width + 'x' + tile.cv.height
  let bucket = pools.get(key)
  if (!bucket) {
    bucket = []
    pools.set(key, bucket)
  }
  if (bucket.length < 8) {
    bucket.push(tile.cv)
    poolTotal++
    poolBytes += bytes
  }
}

function shape(c, p, color, edge, size = 0.024) {
  c.fillStyle = color
  c.fill(p)
  if (edge) {
    c.lineWidth = size
    c.strokeStyle = edge
    c.stroke(p)
  }
}
function ramp(c, a, b, colors) {
  const g = c.createLinearGradient(0, a, 0, b)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
// Partition the authored track at the exact collision edges. Piers have
// their own apron on non-flight courses. The practice bridge is all timber.
const segments = new WeakMap()
function intervals(map) {
  let runs = segments.get(map)
  if (runs) return runs
  runs = []
  const practice = map.level.seq.length === 1 && map.level.seq[0] === 'j'
  if (!map.level.path && !practice) runs.push({ from: -Infinity, to: 0, pier: true })
  let from = map.level.path || practice ? -Infinity : 0
  for (const gap of map.waters) {
    runs.push({ from, to: gap.x, pier: practice })
    from = gap.end
  }
  const to = map.level.path ? map.level.launch : practice ? Infinity : map.length - 8
  runs.push({ from, to, pier: practice })
  if (!map.level.path && !practice) runs.push({ from: to, to: Infinity, pier: true })
  segments.set(map, runs)
  return runs
}

function bake(map, start, res) {
  const end = start + width
  const base = bedrock(map.level.scene)
  const runs = intervals(map).filter((a) => a.from < end + 0.25 && a.to > start - 0.25)
  let minY = Infinity, maxY = -Infinity
  let hasGround = false, hasPier = false, hasRoof = false
  for (const run of runs) {
    if (run.pier) {
      hasPier = true
      minY = Math.min(minY, -0.15)
      maxY = Math.max(maxY, 3.35)
    } else {
      hasGround = true
      for (let x = Math.max(run.from, start - 0.25); x < Math.min(run.to, end + 0.375); x += 1 / density) {
        const y = -map.height(x)
        minY = Math.min(minY, y - 0.45)
        maxY = Math.max(maxY, y + 6.2)
      }
    }
  }
  const solidBottom = !hasPier && runs.some((a) => a.from <= start && a.to >= end)
  for (const a of map.roofs) {
    if (a.x + a.r >= start - 1 && a.x - a.r <= start + width + 1) {
      hasRoof = true
      const ry = -a.y - 5.8
      if (ry < minY) minY = ry
      if (-a.y + 0.25 > maxY) maxY = -a.y + 0.25
    }
  }
  if (!hasGround && !hasPier && !hasRoof) return { empty: true }

  // Snap height to 2 m buckets so recycled pool canvases reuse identical dimensions.
  const tileTop = Math.floor(minY * 2) / 2
  const tileH = Math.max(4, Math.ceil((maxY - tileTop) / 2) * 2)
  const tileBot = tileTop + tileH
  const cv = acquire(width * res + 2 * gutter, tileH * res)
  cv.tileVersion = (cv.tileVersion || 0) + 1
  getPaths()
  const c = cv.getContext('2d')
  c.setTransform(res, 0, 0, res, gutter - start * res, -tileTop * res)
  c.imageSmoothingQuality = 'medium'
  c.lineJoin = c.lineCap = 'round'

  for (const run of runs) {
    if (run.pier) pier(c, run, start, end)
    else cliff(c, map, run, start, end)
  }
  let padGrad = null,
    boostGrad = null
  for (const a of map.items) {
    if (a.x + a.size < start - 0.5 || a.x > start + width + 0.5) continue
    const launch = a.type === 'pad'
    const plateGrad = launch
      ? (padGrad ??= ramp(c, -0.05, 0.32, ['#ffb481', '#ff4879', '#a10f55']))
      : (boostGrad ??= ramp(c, -0.05, 0.32, ['#fff282', '#ffd216', '#f4a909']))
    const loX = Math.max(a.x, Math.floor((start - 0.5) * 2) / 2)
    const hiX = Math.min(a.x + a.size, start + width + 0.5)
    for (let x = loX; x < hiX; x += 0.5) {
      if (x < a.x) continue
      c.save()
      c.translate(x, -map.height(x))
      c.transform(1, 2 * (map.height(x) - map.height(x + 0.5)), 0, 1, 0, 0)
      c.fillStyle = '#190f3459'
      c.fillRect(0, 0.26, 0.515, 0.258)
      c.fillStyle = launch ? '#531334' : '#161a32'
      c.fillRect(0, -0.064, 0.515, 0.486)
      c.fillStyle = launch ? '#f74960' : '#f69a15'
      c.fillRect(0.026, 0.36, 0.448, 0.027)
      c.fillStyle = plateGrad
      c.fillRect(0, -0.05, 0.515, 0.371)
      c.fillStyle = launch ? '#ffd99e' : '#fff6aa'
      c.fillRect(0, -0.049, 0.515, 0.044)
      shape(
        c,
        launch ? paths.padArrow : paths.boostChevron,
        launch ? '#fffbea' : '#16203b',
        launch ? '#ab1043' : '#16203b',
        0.014,
      )
      if (x === a.x || x + 0.5 === a.x + a.size) {
        const edge = x === a.x ? 0.01 : 0.49
        c.fillStyle = '#653715'
        c.fillRect(edge - 0.049, -0.069, 0.098, 0.491)
        c.fillStyle = '#ffbc34'
        c.fillRect(edge - 0.035, -0.054, 0.07, 0.39)
        brass(c, edge, 0.15, 0.06)
      }
      c.restore()
    }
  }
  if (hasRoof) {
    for (const a of map.roofs)
      if (a.x + a.r >= start - 1 && a.x - a.r <= end + 1) ceiling(c, a)
  }
  return {
    cv,
    top: tileTop,
    bot: tileBot,
    base,
    hasRoof,
    hasGround,
    solidBottom,
  }
}

function chooseRes(map, pixels) {
  // Base camera scale only. A preview, resize or finish zoom must never
  // leave the race stretching stale low-resolution tiles. A small margin
  // retains detail between texels. Snap quarter metres to whole texels
  // so the same surface sample lands on both tiles at a join.
  const res = Math.min(112, Math.max(40, 4 * Math.ceil(pixels * 1.15 / 4)))
  if (map.res !== res) {
    if (map.tiles) for (const tile of map.tiles.values()) release(tile)
    map.tiles = new Map()
    map.res = res
  }
  return res
}

// Pre-bake the initial visible tiles before race frame 1 to eliminate startup hitches.
export function warmTerrain(map, left, right, pixels) {
  if (map.level.flight || (left >= map.level.launch && map.level.path)) return
  const res = chooseRes(map, pixels)
  const tiles = map.tiles
  const lo = Math.floor(left / width),
    hi = Math.floor(right / width) + 1
  for (let i = lo; i <= hi; i++) {
    const x = i * width
    if (map.level.path && x >= map.level.launch) break
    if (!tiles.has(i)) tiles.set(i, bake(map, x, res))
  }
}

// A short rolling cache keeps texture reads and hundreds of vector commands
// off the frame loop. Scale is independent of windowed/full-screen position.
export function terrain(c, map, left, right, pixels, above, below) {
  if (map.level.flight || (left >= map.level.launch && map.level.path)) return
  const res = chooseRes(map, pixels)
  const tiles = map.tiles
  const lo = Math.floor(left / width),
    hi = Math.floor(right / width)
  for (const [i, tile] of tiles) {
    if (i < lo - 1 || i > hi + 2) {
      release(tile)
      tiles.delete(i)
    }
  }
  // Adjacent quads share world coordinates. The two-pixel gutters are
  // sampled by the linear filter, outside each textured face.
  let baked = false
  for (let i = lo; i <= hi; i++) {
    const x = i * width
    if (map.level.path && x >= map.level.launch) break
    let tile = tiles.get(i)
    if (!tile) {
      tile = bake(map, x, res)
      tiles.set(i, tile)
      baked = true
    }
    if (tile.empty) continue
    const sw = width * res
    c.drawImage(tile.cv, gutter, 0, sw, tile.cv.height, x, tile.top, width, tile.bot - tile.top)
    if (tile.hasRoof && -above < tile.top)
      c.drawImage(tile.cv, gutter, 0, sw, 1, x, -above, width, tile.top + above + 0.03)
    if (below > tile.bot) {
      if (tile.solidBottom) {
        c.fillStyle = tile.base
        c.fillRect(x, tile.bot - 0.03, width, below - tile.bot + 0.04)
      } else if (tile.hasGround) {
        c.drawImage(
          tile.cv,
          gutter,
          tile.cv.height - 1,
          sw,
          1,
          x,
          tile.bot - 0.03,
          width,
          below - tile.bot + 0.04,
        )
      }
    }
  }
  // Pre-bake at most one upcoming tile per idle frame so driving stays spike-free.
  if (!baked) {
    for (const next of [hi + 1, hi + 2]) {
      const x = next * width
      if (x > map.length + width || (map.level.path && x >= map.level.launch)) break
      if (!tiles.has(next)) {
        tiles.set(next, bake(map, x, res))
        break
      }
    }
  }
}
