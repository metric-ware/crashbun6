import { art, line, brass } from './art.mjs'

const nitroPathDefs = {
  railBody: 'M.41 -.07 L.589 -.073 Q.626 -.1 .68 -.085 L.755 -.064 V.104 L.54 .1 .41 .065Z',
  railSteel: 'M.426 -.047H.575L.636 -.064 .68 -.035 .618 .04H.425Z',
  collarSteel: 'M.403 -.067 H.458V.067H.403Z',
  collarBody: 'M.446 -.106H.475V.106H.446Z',
  cabBody: 'M.41 -.066 L.48 -.068 .6 -.034 .602 .16 .492 .122 .416 .065Z',
  cabSteel: 'M.432 -.04L.511 -.035 .575 .063 .535 .107 .439 .048Z',
}
let nitroPaths = null
function getNitroPaths() {
  if (!nitroPaths) {
    nitroPaths = {}
    for (const [k, d] of Object.entries(nitroPathDefs)) nitroPaths[k] = new Path2D(d)
  }
  return nitroPaths
}

const grads = new WeakMap()
function nitroGrads(c) {
  let g = grads.get(c)
  if (!g) {
    const metal = c.createLinearGradient(0, -0.106, 0, 0.108)
    ;['#84390d', '#fda72e', '#fff594', '#cd690a', '#87320c', '#ffbe3d'].forEach((v, i) =>
      metal.addColorStop(i / 5, v),
    )
    const steel = c.createLinearGradient(0, -0.067, 0, 0.067)
    ;['#213340', '#98afbb', '#3e4555', '#102032'].forEach((v, i) => steel.addColorStop(i / 3, v))
    g = { metal, steel }
    grads.set(c, g)
  }
  return g
}

export function extra(c, id, o = {}, mount) {
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  if (id === 10) {
    const ink = '#48230f',
      gold = '#ef971e'
    if (!o.tile)
      for (let x of [-0.6, 0.6]) {
        line(c, x, -0.21, x, -0.02, ink, 0.09)
        line(c, x, -0.21, x, -0.02, gold, 0.045)
      }
    c.drawImage(art.float, -1.43, -0.22, 2.86, 0.35)
  } else if (id === 11) {
    if (!o.tile && !o.loose) {
      if (c.stamp)
        c.stamp('mount' + mount, 0.38, -0.15, 0.41, 0.35, (layer) => mountingShoe(layer, mount), 420)
      else mountingShoe(c, mount)
    }
    c.drawImage(art.nitro, -0.438, -0.233, 0.876, 0.467)
  } else if (id === 12 || id === 14) {
    c.drawImage(id === 12 ? art.shield : art.battle, -0.17, -0.2, 0.34, 0.4)
  } else if (id === 13) {
    c.drawImage(art.laser, -0.295, -0.185, 0.59, 0.35)
  } else if (id === 15) {
    c.drawImage(art.dragon, -0.28, -0.25, 0.56, 0.465)
  }
  c.restore()
}

function mountingShoe(c, mount) {
  const ink = '#48230f'
  function shape(p, fill, w = 0.022) {
    c.fillStyle = fill
    c.strokeStyle = ink
    c.lineWidth = w
    c.fill(p)
    c.stroke(p)
  }
  // The booster ends at its flange. The shoe beneath is different
  // for a rail, a vertical rear collar, and the swept tail of the cab.
  const { metal, steel } = nitroGrads(c)
  const p = getNitroPaths()
  if (mount === 1) {
    shape(p.railBody, metal, 0.016)
    shape(p.railSteel, steel, 0.009)
    for (let x of [0.488, 0.539, 0.59]) line(c, x, -0.06, x, 0.056, metal, 0.027)
    brass(c, 0.659, -0.036, 0.041)
  } else if (mount === 4) {
    shape(p.collarSteel, steel, 0.012)
    shape(p.collarBody, metal, 0.012)
    brass(c, 0.463, 0, 0.024)
  } else {
    shape(p.cabBody, metal, 0.016)
    shape(p.cabSteel, steel, 0.01)
    line(c, 0.454, -0.065, 0.454, 0.077, metal, 0.022)
    brass(c, 0.482, 0.035, 0.034)
  }
}
