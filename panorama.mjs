import { compileProgram } from './gpu.mjs'

// A separate full-frame triangle keeps animated reflections and lighting out
// of the hot path for every other sprite. The scissor also covers tall replays.
const vertex = `#version 300 es
uniform vec4 bounds;
out vec2 uv;
void main(){
  uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4((bounds.xy + uv * bounds.zw) * vec2(2., -2.) + vec2(-1.,1.),0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D painting;
uniform vec4 frame;  // offsetX, uSpan, offsetY, vSpan (aspect-locked uniform UV)
uniform vec4 light;  // painting waterline, time, water amount, focus blur
uniform vec4 sky;    // position of the light, its strength, aurora intensity
in vec2 uv;
out vec4 pixel;
void main(){
  float t = light.y;
  vec2 p = vec2(frame.x + uv.x * frame.y, frame.z + uv.y * frame.w);
  float depth = max((p.y - light.x) / max(1.0 - light.x, 0.0001), 0.0);
  // Unperturbed gradients avoid visible mip transitions at moving crests.
  vec2 dx = dFdx(p) * light.w, dy = dFdy(p) * light.w;
  float shimmer = 0.;
  if (depth > 0. && light.z > 0.) {
    float a = sin(p.x*45. + p.y*325. + 1.65*t);
    float b = sin(p.x*21. - p.y*566. + 1.22*t);
    float r = sin(p.x*81. + p.y*119. - 1.96*t);
    float wave = (a+b)*.5+r*.4;
    float strength = light.z * smoothstep(0.,.07,depth) * (.28+.72*depth);
    p.x += wave*.0046*strength;
    p.y += (.0017*(r+a) + .0021*b)*strength;
    shimmer = smoothstep(.96,1.4,wave)*strength;
  }
  vec4 texel = textureGrad(painting, p, dx, dy);
  vec3 col = texel.rgb;
  if (sky.w > 0. && p.y < .45) {
    float curtain = .8+.2*sin(t*.58+p.x*28.-p.y*7.);
    col += vec3(.015,.23,.17)*curtain*smoothstep(.15,.55,col.g-col.r);
  }
  col += vec3(.45,.55,.49)*shimmer;
  col *= 1. - .43*depth*depth*light.z;
  vec2 d = p-sky.xy;
  d.x *= 1.9;
  float glow = max(0.,1.0-dot(d,d)*2.1);
  col += vec3(1.,.75,.41)*glow*glow*sky.z*(1.+.08*sin(t*1.6));
  vec2 edge = 2.*uv-1.;
  col *= 1. - dot(edge*edge,edge*edge)*.081;
  pixel = vec4(col*texel.a,texel.a);
}`

const cache = new WeakMap()

export function panorama(c, img, w, h, offsetX, uSpan, offsetY, vSpan, t, lighting, blur) {
  const { gl } = c
  let pass = cache.get(c)
  if (!pass) {
    const p = compileProgram(gl, vertex, fragment)
    pass = { p }
    for (const key of ['bounds', 'painting', 'frame', 'light', 'sky'])
      pass[key] = gl.getUniformLocation(p, key)
    cache.set(c, pass)
  }
  if (c.mesh.mesh_count()) c.flush()
  const unit = c.texture(img)
  gl.useProgram(pass.p)
  gl.uniform1i(pass.painting, unit)
  const [sx, , , sy, x, y] = c.matrix()
  gl.uniform4f(pass.bounds, x / c.width, y / c.height, w * sx / c.width, h * sy / c.height)
  gl.uniform4f(pass.frame, offsetX, uSpan, offsetY, vSpan)
  gl.uniform4f(pass.light, lighting[0], t, lighting[1], blur)
  gl.uniform4f(pass.sky, lighting[2], lighting[3], lighting[4], lighting[5] || 0)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.useProgram(c.pipeline)
}
