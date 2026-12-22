import { extra } from './extras.mjs'
import { art, driveRail, fan, seam } from './art.mjs'
import { courses, number, names, stock, desc, specs } from './model.mjs'
const paths = {
  races: '<path d="M4 22V3m0 1c6-5 10 5 17 0v11c-7 5-11-5-17 0"/><path d="M4 9.5c6-5 10 5 17 0M10 4v11m6-10v11" stroke-width="1.7"/>',
  waves: '<path d="M2 8q2.5 3 5 0t5 0 5 0 5 0M2 15q2.5 3 5 0t5 0 5 0 5 0"/>',
  flame:
    '<path fill="currentColor" d="M12 2C14 8 20 9 20 15a8 8 0 1 1-16 0c0-3 2-6 4-8-1 5 1 6 1 6 4-4 3-11 3-11Z"/><path d="M12 13q6 8 0 8t0-8" stroke="none" fill="#ff8121"/>',
  shield: '<path d="M12 2Q7 5 3 5C3 14 5 18 12 22Q21 17 21 5Q17 5 12 2Z"/><path d="M12 7v9M8 11h8"/>',
  laser:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1" fill="currentColor"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  nitro: '<path fill="currentColor" d="M14 2 4 14h7l-2 8 11-13h-7z"/>',
  endless: '<path d="M12 12C8 5 2 6 2 12s6 7 10 0 10-6 10 0-6 7-10 0z"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3 Q6 1 8 2 L22 11 Q23 12 22 13 L8 22 Q6 23 6 21Z"/>',
  back: '<path d="M10 4 2 12l8 8m-7-8h19"/>',
  undo: '<path d="M8 3 2 8l6 5M3 8h11a6 6 0 0 1 0 12H7"/>',
  redo: '<path d="m16 3 6 5-6 5m5-5H10a6 6 0 0 0 0 12h7"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  exitFull: '<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
  volume: '<path fill="currentColor" d="M3 9h4l5-5v16l-5-5H3z"/><path d="M16 8q4 4 0 8m3-12q7 8 0 16"/>',
  muted: '<path fill="currentColor" d="M2 9h4l5-5v16l-5-5H2z"/><path d="m16 9 6 6m0-6-6 6"/>',
  map: '<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3zm7-3v17m6-14v17"/>',
  wrench: '<path d="M20 5l-4 4-2-2 4-4a6 6 0 0 0-8 7L3 17q-3 5 3 4l8-8a6 6 0 0 0 6-8Z"/>',
  wing: '<path d="M3 9 21 3 12 20l-1-8zM11 12 21 3"/>',
  jump: '<path d="M5 11 12 4 19 11M12 5V20M4 20h16"/>',
  fan: '<circle cx="12" cy="12" r="2"/><path d="M10 10Q1 -1 13 3Q19 5 13 10M14 12Q28 10 18 19Q15 21 13 14M10 13Q7 26 3 15Q2 10 10 12Z"/>',
  pause: '<path stroke-width="6" d="M7 5v14M17 5v14"/>',
  cut: '<path d="M9 3a9 9 0 0 0 0 18M15 3a9 9 0 0 1 0 18M2 12h6m8 0h6"/>',
  retry: '<path d="M3 3v7h7M3 10a9 9 0 1 1 1 7"/>',
  close: '<path d="M5 5 19 19M5 19 19 5"/>',
  book: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M11 10h6m-6 4h3"/>',
  keys: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M7.5 10h.01M12 10h.01M16.5 10h.01M8 14.5h8"/>',
  eye: '<path d="M2 12q10-16 20 0-10 16-20 0Z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="m4 12 6 6L20 6"/>',
}
export const icon = (n) =>
  '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6" aria-hidden="true">' +
  paths[n] +
  '</svg>'
export const btn = (act, text, ic = '', cl = '', disabled = false, title = '') =>
  '<button data-act="' +
  act +
  '" class="' +
  cl +
  (text ? '' : ' ico') +
  '" ' +
  (disabled ? 'disabled ' : '') +
  'aria-label="' +
  (title || text || act) +
  '" title="' +
  (title || text || act) +
  '">' +
  (ic ? icon(ic) : '') +
  text +
  '</button>'
export const row = (cl, ...items) => '<div class="row ' + cl + '">' + items.join('') + '</div>'
export const panel = (body, cl = '') =>
  '<div class="veil"><div class="panel ' + cl + '">' + body + '</div></div>'
export function isTouchDevice() {
  if (typeof window === 'undefined') return false
  return matchMedia('(pointer: coarse)').matches || navigator.userAgentData?.mobile === true
}
export function canFullscreen() {
  const el = typeof document !== 'undefined' ? document.documentElement : null
  if (!el) return false
  const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled
  if (enabled === false) return false
  return !!(el.requestFullscreen || el.webkitRequestFullscreen)
}
export function isFullscreen() {
  return !!(
    typeof document !== 'undefined' &&
    (document.fullscreenElement || document.webkitFullscreenElement)
  )
}
export function muteBtn(muted) {
  const label = muted ? 'Unmute sound' : 'Mute sound'
  return (
    '<button data-act="mute" class="ico" aria-pressed="' +
    !!muted +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    icon(muted ? 'muted' : 'volume') +
    '</button>'
  )
}
export function fullscreenBtn(cl = '', { show = true, urge = false } = {}) {
  if (!canFullscreen() || !show) return ''
  const active = isFullscreen()
  const label = active ? 'Exit fullscreen' : 'Fullscreen'
  return (
    '<button data-act="fullscreen" class="ico fs' +
    (cl ? ' ' + cl : '') +
    (!active && urge ? ' fs-urge' : '') +
    '" aria-pressed="' +
    active +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    icon(active ? 'exitFull' : 'full') +
    '</button>'
  )
}
const compact = { 0: 'Rail', 7: 'Regen', 9: 'Battle', 10: 'Flame' }

export function partGuide(k, detail) {
  return (
    '<div class="part-guide hint" role="status"><canvas aria-hidden="true" width="240" height="180"></canvas><div><header><strong>' +
    names[k] +
    '</strong><small>' +
    (detail || specs[k]) +
    '</small></header><p>' +
    desc[k] +
    '</p></div></div>'
  )
}
export function tray(i, b, can, chosen, suggest, stage) {
  const left = stock(i, b)
  return (
    '<div class="tray ' +
    (i ? 'full' : 'practice') +
    (left.filter((n, k) => courses[i].kit[k]).length > 5 ? ' loaded' : '') +
    '"><div class="tray-name"><small>' +
    (courses[i].endless ? stage * 1000 + ' m' : i ? 'Race ' + number(i) : 'Tutorial') +
    '</small>' +
    courses[i].name +
    '</div>' +
    [0, 1, 2, 3, 4, 5, 6, 7, 9, 8, 10]
      .map((k) => {
        const n = left[k]
        if (!courses[i].kit[k]) return ''
        const fitted = n === 0
        const state = chosen === k ? ' chosen' : !fitted && suggest === k ? ' next' : ''
        const label = fitted ? 'Edit fitted ' + names[k].toLowerCase() : names[k] + ', ' + n + ' left'
        const action = fitted ? ' data-act="fitted' + k + '"' : ''
        return (
          '<button class="tile' +
          state +
          (fitted ? ' installed' : '') +
          '" data-kind="' +
          k +
          '"' +
          action +
          ' title="' +
          label +
          ' · ' +
          specs[k] +
          ' · ' +
          desc[k] +
          '" aria-label="' +
          label +
          '"><canvas width="240" height="180"></canvas>' +
          '<span class="short-name">' +
          (compact[k] || names[k]) +
          '</span>' +
          (compact[k]
            ? '<span class="full-name">' + names[k].replace(' Shield', '<br>Shield') + '</span>'
            : '') +
          '<b>' +
          (fitted ? icon('check') : n) +
          '</b></button>'
        )
      })
      .join('') +
    btn('launch', '', 'play', 'gold launch', !can, 'Race') +
    '</div>'
  )
}
export function tiles() {
  for (const cv of document.querySelectorAll('.tile canvas')) {
    const k = +cv.parentNode.dataset.kind,
      c = cv.getContext('2d')
    c.translate(120, 90)
    switch (k) {
      case 0:
        c.scale(86, 161)
        driveRail(c)
        break
      case 1:
        c.drawImage(art.wheel, -79, -79, 158, 158)
        break
      case 2:
        c.scale(221, 221)
        fan(c, 1, false)
        break
      case 3:
        c.rotate(-0.08)
        c.drawImage(art.wing, -114, -59, 228, 104)
        break
      case 4:
        c.scale(282, 383)
        seam(c, 1)
        break
      default:
        const scale = [0, 0, 0, 0, 0, 80, 258, 410, 354, 400, 340][k]
        c.scale(scale, scale)
        extra(c, k + 5, { tile: true })
    }
  }
}
