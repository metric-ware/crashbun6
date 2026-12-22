import { clamp, mix } from './art.mjs'
import { waterline } from './routes.mjs'

// A quintic ease has zero velocity and acceleration at both ends.
export function glide(u) {
  u = clamp(u)
  return u * u * u * (10 + u * (6 * u - 15))
}

// Use the same time base as replay, including when seeking backwards. Sampling
// velocity over an interval prevents impulses at boost pads or wheel contacts
// from knocking the camera. The latest stored sample may trail live time by 1/30 s.
function cruisingSpeed(frames, t) {
  const pos = (at) => {
    const n = clamp(at * 30, 0, frames.length - 1)
    const i = Math.floor(n)
    return mix(frames[i].x, frames[Math.min(i + 1, frames.length - 1)].x, n - i)
  }
  const end = t - 1 / 30
  if (end < 0.7) return 0
  return (pos(end) + pos(end - 0.3) - pos(end - 0.4) - pos(end - 0.7)) / 0.8
}

export function roadScale(w, h, flying = 0) {
  return Math.min(w / (w < h ? 10 : 15.6 + 8.4 * flying), h / (8.6 + 4.3 * flying))
}

export function framing(w, h, g, f, after = 0) {
  const { map } = g
  const q = map.level
  const { x, y, preview } = f
  const vertical = w < h
  const t = (f.tick - (f.fraction || 0)) / 120
  const flying = q.flight ? 1 : q.split ? glide((x - map.release + 10) / 28) : 0
  if (preview) {
    const s = Math.min(w / (vertical ? 15 : 30), h / 16.8)
    g.previewScale = Math.max(1, s - (0.56 * w) / map.length)
    const center = w * mix(0.16, 0.72, x / map.length)
    return { s, center, oy: mix(h * 0.6, h * 0.51 + 3.26 * s, flying), focus: 0, zoom: 0, lift: 0, flying }
  }
  const lost = f.end === 2
  const focus = glide(after * (f.end === 1 ? 1.26 : lost ? 1.95 : 1.6))
  const intro = 1 - glide((t - 0.045) / (q.flight || g.run.frames[0].x > 1 ? 1.05 : 1.45))
  const speed = glide((cruisingSpeed(g.run.frames, t) - 10.5) / 7.1)
  const base = map.cameraHeight(x)
  const rise = Math.max(0, y - base - 2.25)
  const fall = Math.max(0, base - y - 0.15)
  const climb = rise * rise / (rise + 1.5)
  const follow = base + climb - 0.62 * fall * fall / (fall + 1)
  const widen = speed * mix(0.175, 0.09, flying) + glide(climb / 3.5) * 0.085 * (1 - flying)
  const zoom = (0.53 - 0.22 * flying) * intro - widen + focus * (lost ? 0.47 : 0.35)
  const s = roadScale(w, h, flying) * (1 + zoom)
  // Keep the car on a continuous subpixel path. The whole scene, including the
  // suspension, shadows and signs, is projected through exactly this transform.
  const anchor = mix(vertical ? 0.29 : 0.279, 0.366, intro) - 0.029 * speed
  const center = w * mix(anchor, 0.485, focus)
  const ground = h * ((vertical ? 0.59 : 0.677) + intro * 0.045) + follow * s
  const airborne = h * 0.5 + 3.26 * s
  let oy = mix(ground, airborne, flying)
  if (lost) oy = mix(oy, h * 0.655 + waterline * s, focus)
  return { s, center, oy, focus, zoom, lift: mix(follow, 2.35, flying), flying }
}
