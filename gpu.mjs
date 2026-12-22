// Rust assembles screen-space vertices in painter order. WebGL owns the
// textures and draws a run of quads together, including lines and ellipses.
const slots = 12
const vertex = `#version 300 es
layout(location=0) in vec2 point;
layout(location=1) in vec2 coords;
layout(location=2) in vec4 color;
layout(location=3) in vec2 material;
uniform vec2 viewport;
out vec2 uv;
out vec4 tint;
flat out int kind;
flat out float detail;
void main(){
  gl_Position = vec4(point * vec2(2.,-2.) / viewport + vec2(-1.,1.),0.,1.);
  uv=coords;
  tint=vec4(color.rgb*color.a,color.a);
  kind=int(material.x);
  detail=material.y;
}`
const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
in vec4 tint;
flat in int kind;
flat in float detail;
uniform sampler2D images[${slots}];
out vec4 pixel;
void main(){
  // Take derivatives before branching so neighbouring fragments of
  // different sprites agree on filtering at their edges.
  vec2 du=dFdx(uv), dv=dFdy(uv);
  if(kind<0){
    vec2 p=uv;
    if(kind==-2) p.x=max(abs(p.x)-detail,0.);
    float d=length(p)-1.;
    pixel=tint*clamp(0.5-d/max(fwidth(d),0.0001),0.,1.);
    return;
  }
  switch(kind) {
    ${Array.from({ length: slots }, (_, i) => 'case ' + (i + 1) + ': pixel=textureGrad(images[' + i + '],uv,du,dv)*tint; break;').join('\n    ')}
    default: pixel=tint;
  }
}`
export function compileProgram(gl, vertex, fragment) {
  const p = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader)
      gl.deleteShader(shader)
      gl.deleteProgram(p)
      throw Error(error || 'Shader compilation failed')
    }
    gl.attachShader(p, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(p)
    gl.deleteProgram(p)
    throw Error(error || 'Shader link failed')
  }
  return p
}
function program(gl) {
  const p = compileProgram(gl, vertex, fragment)
  gl.useProgram(p)
  gl.uniform1iv(
    gl.getUniformLocation(p, 'images[0]'),
    Int32Array.from({ length: slots }, (_, i) => i),
  )
  return p
}

const paints = new Map()
function rgba(css, alpha) {
  let bits = paints.get(css)
  if (bits === undefined) {
    const raw = css === 'white' ? 'ffffff' : css.slice(1)
    const hex = raw.length === 3 ? raw.replace(/./g, '$&$&') : raw
    bits =
      parseInt(hex.slice(0, 2), 16) |
      (parseInt(hex.slice(2, 4), 16) << 8) |
      (parseInt(hex.slice(4, 6), 16) << 16) |
      ((hex.length === 8 ? parseInt(hex.slice(6), 16) : 255) << 24)
    paints.set(css, bits)
  }
  return alpha === 1 ? bits : (bits & 0xffffff) | (Math.round((bits >>> 24) * alpha) << 24)
}

// Only the drawing operations used by the race are streamed. Complicated
// fixed artwork is rasterised once, then sampled at subpixel coordinates.
export class SpriteBatch {
  constructor(canvas, wasm) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
    })
    if (!gl) throw Error('WebGL 2 unavailable')
    this.canvas = canvas
    this.gl = gl
    this.mesh = wasm
    this.frames = 0
    this.textureBytes = 0
    this.textures = new Map()
    this.stamps = new Map()
    this.stack = []
    this.bound = []
    this.points = []
    this.ovals = []
    this.capacity = 0
    this.pipeline = program(gl)
    this.viewport = gl.getUniformLocation(this.pipeline, 'viewport')
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    for (const [id, n, offset] of [
      [0, 2, 0],
      [1, 2, 8],
      [2, 4, 16],
      [3, 2, 20],
    ]) {
      gl.enableVertexAttribArray(id)
      gl.vertexAttribPointer(id, n, id === 2 ? gl.UNSIGNED_BYTE : gl.FLOAT, id === 2, 28, offset)
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }
  begin(dpr) {
    const {
      canvas: { width: w, height: h },
      gl,
    } = this
    if (w !== this.width || h !== this.height) {
      this.width = w
      this.height = h
      gl.viewport(0, 0, w, h)
      gl.uniform2f(this.viewport, w, h)
    }
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.mesh.mesh_begin(w, h, dpr)
    this.depth = 0
    this.globalAlpha = 1
    this.fillStyle = this.strokeStyle = '#000'
    this.lineWidth = 1
    this.scissor = null
    this.frames++
  }
  flush() {
    const { gl, mesh, bound } = this
    const count = mesh.mesh_count()
    if (count) {
      if (count > this.capacity) {
        if (count > 16384) throw Error('Sprite buffer overflow')
        this.capacity = Math.max(256, 2 ** Math.ceil(Math.log2(count)))
        const indices = new Uint16Array(this.capacity * 6)
        for (let i = 0; i < this.capacity; i++) {
          const a = i * 4
          indices.set([a, a + 1, a + 2, a, a + 2, a + 3], i * 6)
        }
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
        gl.bufferData(gl.ARRAY_BUFFER, this.capacity * 4 * 28, gl.DYNAMIC_DRAW)
      }
      const ptr = mesh.mesh_ptr()
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(mesh.memory.buffer, ptr, count * 4 * 28))
      mesh.mesh_clear()
      gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, 0)
    }
    bound.length = 0
  }
  present() {
    this.flush()
    if (this.depth !== 0) throw Error('Unbalanced sprite transforms')
    // Old courses, recycled tile dimensions and previous builds can't
    // accumulate over a long Endless run. The active set stays resident.
    // Keep active textures, even if a large display needs more than the
    // target. Under memory pressure release unused ones on this frame.
    const trim = this.textureBytes > 32 * 1024 * 1024
    if (this.frames % 12 === 0 || this.textures.size > 64 || trim) {
      for (const [img, slot] of this.textures) {
        if (this.frames - slot.used > (trim ? 0 : img.tileVersion ? 6 : 90)) {
          this.gl.deleteTexture(slot.texture)
          this.textures.delete(img)
          this.textureBytes -= slot.bytes
        }
      }
    }
  }
  texture(img) {
    const { gl, bound } = this
    const existing = bound.indexOf(img)
    if (existing !== -1) return existing
    if (bound.length === slots) this.flush()
    const unit = bound.length
    bound.push(img)
    let item = this.textures.get(img)
    if (!item) {
      const bytes = Math.ceil(img.width * img.height * 4 * (img.tileVersion ? 1 : 4 / 3))
      item = { texture: gl.createTexture(), version: -1, bytes }
      this.textureBytes += bytes
      this.textures.set(img, item)
    }
    item.used = this.frames
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, item.texture)
    const version = img.tileVersion || 0
    if (item.version !== version) {
      if (item.version === -1) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texParameteri(
          gl.TEXTURE_2D,
          gl.TEXTURE_MIN_FILTER,
          version ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR,
        )
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      } else {
        // Terrain canvases are pooled by exact size.
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img)
      }
      if (!version) gl.generateMipmap(gl.TEXTURE_2D)
      item.version = version
    }
    return unit
  }
  drawImage(img, x, y, w, h, dx, dy, dw, dh) {
    const unit = this.texture(img)
    if (dx === undefined)
      this.mesh.mesh_sprite(x, y, w ?? img.width, h ?? img.height, 0, 0, 1, 1, this.globalAlpha, unit)
    else
      this.mesh.mesh_sprite(
        dx,
        dy,
        dw,
        dh,
        x / img.width,
        y / img.height,
        (x + w) / img.width,
        (y + h) / img.height,
        this.globalAlpha,
        unit,
      )
  }
  stamp(key, x, y, w, h, paint, res = 128) {
    let cv = this.stamps.get(key)
    if (!cv) {
      cv = document.createElement('canvas')
      cv.width = Math.ceil(w * res)
      cv.height = Math.ceil(h * res)
      const layer = cv.getContext('2d')
      layer.scale(cv.width / w, cv.height / h)
      layer.translate(-x, -y)
      layer.lineJoin = layer.lineCap = 'round'
      paint(layer)
      if (this.stamps.size >= 48) this.stamps.delete(this.stamps.keys().next().value)
      this.stamps.set(key, cv)
    }
    this.drawImage(cv, x, y, w, h)
  }
  save() {
    this.mesh.mesh_save()
    const s = (this.stack[this.depth] ??= {})
    this.depth++
    s.fill = this.fillStyle
    s.stroke = this.strokeStyle
    s.width = this.lineWidth
    s.alpha = this.globalAlpha
    s.clip = this.scissor
  }
  restore() {
    this.mesh.mesh_restore()
    const s = this.stack[--this.depth]
    this.fillStyle = s.fill
    this.strokeStyle = s.stroke
    this.lineWidth = s.width
    this.globalAlpha = s.alpha
    if (this.scissor !== s.clip) this.setClip(s.clip)
  }
  translate(x, y) {
    this.mesh.mesh_transform(1, 0, 0, 1, x, y)
  }
  scale(x, y) {
    this.mesh.mesh_transform(x, 0, 0, y, 0, 0)
  }
  rotate(rad) {
    const c = Math.cos(rad),
      s = Math.sin(rad)
    this.mesh.mesh_transform(c, s, -s, c, 0, 0)
  }
  transform(a, b, c, d, e, f) {
    this.mesh.mesh_transform(a, b, c, d, e, f)
  }
  // A read-only view into Rust. Recreate it if the WASM heap grows.
  matrix() {
    const buffer = this.mesh.memory.buffer
    if (this.current?.buffer !== buffer) this.current = new Float64Array(buffer, this.mesh.mesh_matrix(), 6)
    return this.current
  }
  setClip(bounds) {
    this.flush()
    const gl = this.gl
    this.scissor = bounds
    if (!bounds) gl.disable(gl.SCISSOR_TEST)
    else {
      const [x, y, r, b] = bounds
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(x, this.canvas.height - b, Math.max(0, r - x), Math.max(0, b - y))
    }
  }
  rect(x, y, w, h) {
    const [a, b0, c, d, e, f] = this.matrix()
    const [l, t, r, b] = this.scissor || [0, 0, this.canvas.width, this.canvas.height]
    // All clips are axis-aligned, including a quarter-turned cut collar.
    const x0 = a * x + c * y + e,
      y0 = b0 * x + d * y + f
    const x1 = x0 + a * w + c * h,
      y1 = y0 + b0 * w + d * h
    this.bounds = [
      Math.max(l, Math.round(Math.min(x0, x1))),
      Math.max(t, Math.round(Math.min(y0, y1))),
      Math.min(r, Math.round(Math.max(x0, x1))),
      Math.min(b, Math.round(Math.max(y0, y1))),
    ]
  }
  clip() {
    this.setClip(this.bounds)
  }
  fillRect(x, y, w, h, top = this.fillStyle, bottom = top) {
    this.mesh.mesh_rect(x, y, w, h, rgba(top, this.globalAlpha), rgba(bottom, this.globalAlpha))
  }
  beginPath() {
    this.points.length = 0
    this.ovals.length = 0
    this.first = 0
    this.closed = false
  }
  moveTo(x, y) {
    this.first = this.points.length
    this.points.push(x, y, 0)
  }
  lineTo(x, y) {
    this.points.push(x, y, 1)
  }
  closePath() {
    this.closed = true
  }
  ellipse(x, y, rx, ry, angle, start, end) {
    if (end - start >= Math.PI * 2) {
      this.ovals.push(x, y, rx, ry, angle)
      return
    }
    const n = Math.max(2, Math.ceil((end - start) * 16))
    this.moveTo(x + rx * Math.cos(start), y + ry * Math.sin(start))
    for (let i = 1; i <= n; i++) {
      const a = start + ((end - start) * i) / n
      this.lineTo(x + rx * Math.cos(a), y + ry * Math.sin(a))
    }
  }
  arc(x, y, r, start, end) {
    this.ellipse(x, y, r, r, 0, start, end)
  }
  fill() {
    const color = rgba(this.fillStyle, this.globalAlpha)
    const e = this.ovals
    for (let i = 0; i < e.length; i += 5)
      this.mesh.mesh_ellipse(e[i], e[i + 1], e[i + 2], e[i + 3], e[i + 4], color)
    // Flag panels and the direction arrow are quads and triangles.
    const p = this.points
    if (!e.length && p.length >= 9) {
      const j = p.length - 3
      this.mesh.mesh_polygon(p[0], p[1], p[3], p[4], p[6], p[7], p[j], p[j + 1], color)
    }
  }
  stroke() {
    const color = rgba(this.strokeStyle, this.globalAlpha),
      p = this.points
    const line = this.mesh.mesh_line,
      w = this.lineWidth
    for (let j = 3; j < p.length; j += 3) {
      if (!p[j + 2]) continue
      const x = p[j - 3],
        y = p[j - 2],
        u = p[j],
        v = p[j + 1]
      line(x, y, u, v, w, color)
    }
    if (this.closed && p.length >= 9) {
      line(p[p.length - 3], p[p.length - 2], p[this.first], p[this.first + 1], w, color)
    }
    for (let i = 0; i < this.ovals.length; i += 5) {
      const e = this.ovals,
        x = e[i],
        y = e[i + 1],
        rx = e[i + 2],
        ry = e[i + 3]
      let a = x + rx,
        b = y
      for (let j = 1; j <= 24; j++) {
        const t = (j * Math.PI) / 12
        const u = x + rx * Math.cos(t),
          v = y + ry * Math.sin(t)
        line(a, b, u, v, w, color)
        a = u
        b = v
      }
    }
  }
}
