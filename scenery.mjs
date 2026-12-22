import { art, clamp, ellipse, mix } from './art.mjs'
import { panorama } from './panorama.mjs'

// Source horizon level, ripple strength, principal light and aurora.
// Ripples stay off so framed foreground rocks, flora and trees never warp.
const illumination = {
  bay:     [.50, 0, .52, .16, .10],
  lagoon:  [.56, 0, .45, .36, .16],
  alpine:  [.59, 0, .30, .15, .10],
  frost:   [.62, 0, .46, .16, .10],
  aurora:  [.59, 0, .50, .18, .10, 1],
  dunes:   [.44, 0, .42, .14, .11],
  sky:     [.64, 0, .45, .18, .10],
  maple:   [.54, 0, .48, .20, .11],
  caldera: [.62, 0, .24, .28, .16],
  cave:    [.62, 0, .62, .12, .14],
}

const wrap = (v) => v - Math.floor(v)
const seed = (i) => wrap(Math.sin(i * 35.927 + 3.2) * 15247.89)

function skyLife(c, scene, w, h, x, t) {
  if (scene === 'bay' || scene === 'lagoon' || scene === 'sky' || scene === 'alpine') {
    for (let j = 0; j < 5; j++) {
      const sx = w * (1.3 * wrap(.39 - x * .004 - t * .045) - .16) + h * j * .051
      const sy = h * (.24 + .022 * Math.sin(t * 1.25 + j * .6) + .026 * Math.abs(2 - j))
      const size = h * (.038 + .016 * seed(j))
      c.drawImage(art.gull, sx, sy, size, size * (.216 + .12 * Math.sin(t * 5.2 + j * 1.4)))
    }
  }
  if (scene === 'aurora') {
    for (let j = 0; j < 35; j++) {
      const sx = w * wrap(seed(j) - x * .00064), sy = h * seed(j + 19) * .31
      const r = h * .0018 * (1 + .65 * Math.sin(t * 2.7 + j))
      ellipse(c, sx, sy, r, r, '#fffada')
      if (j % 4 === 0) ellipse(c, sx, sy, r * .48, r * 3.1, '#bfffff88')
    }
  }
}

export function landscape(c, w, h, scene, { x=0, t=0, still=false }={}) {
  const img = art[scene]
  const style = illumination[scene]
  const imgAspect = img.width / img.height
  const viewAspect = w / h
  // Strict 1:1 aspect-locked framing: never stretch sky or water, and keep
  // the distant panorama rock-steady during jumps, hills and camera zooms.
  const maxUSpan = Math.min(1, viewAspect / imgAspect)
  const uSpan = Math.min(.93, maxUSpan * (w < h ? .98 : .93))
  const vSpan = uSpan * imgAspect / viewAspect
  const position = w < h
    ? .68 + .22 * Math.tanh(x / 220 - .6)
    : .42 + .46 * Math.tanh(x / 220 - .88)
  const offsetX = (1 - uSpan) * position
  const offsetY = clamp(style[0] - .68 * vSpan, 0, Math.max(0, 1 - vSpan))
  panorama(c, img, w, h, offsetX, uSpan, offsetY, vSpan, t, style, 1.0)
  if (still) return
  const hy = ((style[0] - offsetY) / vSpan) * h
  // A subtle veil of bounced light separates the high-contrast racer from the
  // distant landscape without softening or washing out the horizon.
  const mist = scene === 'caldera' ? '#ffa480' : scene === 'aurora' || scene === 'cave' ? '#95cfff' : '#fff9ed'
  const color = mist + '26'
  c.fillRect(0,hy*.4,w,hy*.6,mist+'00',color)
  c.fillRect(0,hy,w,h-hy,color,mist+'00')
  skyLife(c, scene, w, h, x, t)
  if (style[1] > 0) {
    const color = scene === 'caldera' ? '#ffd65e' : '#fffde6'
    for (let i=0;i<47;i++) {
      const d = seed(i+17)
      const u = wrap(seed(i*9)-x*.001*(1+5*d)+t*.004)
      const r = h*(.0007+d*.0021)*Math.pow(.5+.5*Math.sin(i*37.12+t*(2+i%4)),2)
      if (r<.2) continue
      const sy = mix(hy,h,.018+.9*d)
      ellipse(c, u*w, sy, r*5.7, r*.75, color)
      if(i%4===0) ellipse(c, u*w, sy, r*.63, r*3.4, color)
    }
  }
}

export function weather(c,w,h,scene,x,t) {
  const snow = scene==='frost' || scene==='aurora'
  const hot = scene==='caldera'
  const leaves = scene==='maple'
  if (!snow && !hot && !leaves && scene!=='cave' && scene!=='alpine' && scene!=='dunes') return
  const color = snow ? '#ffffffcc' : hot ? '#ffca51ed' : scene==='cave' ? '#9dfff6e3' : '#fff3a7b3'
  for (let i=0;i<(snow?46:hot?27:18);i++) {
    const depth = seed(i)
    const sx = wrap(seed(i+9)-x*(.005+depth*.033)-t*(.014+depth*.036)+.015*Math.sin(t+i))*(w+32)-16
    const sy = wrap(seed(i+39)+(snow||leaves?1:-1)*t*(.023+depth*.071))*(h+20)-10
    const r = h*(.0011+depth*.0023)
    if(leaves) {
      ellipse(c,sx,sy,r*2.1,r*(.62+.51*Math.sin(t*3+i)),i%2?'#ff8b23cc':'#fb4912be',t*2+i)
      continue
    }
    if(!snow) ellipse(c,sx,sy,r*2,r*2,hot?'#ff741b33':'#fff49b1c')
    ellipse(c,sx,sy,r*(hot?.6:1),r*(hot?1.69:1),color,.36)
  }
}
