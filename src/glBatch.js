// Compact ordered WebGL 2 display list. The four vertices come from
// gl_VertexID, so one uploaded instance represents a whole sprite or strip.
// Texture pixels are premultiplied. Setting output alpha to zero adds a glow
// without a blend-state change or a break in the ordering of translucent art.
const SIZE = 2048
const LAYERS = 3
const LIMIT = 24576
const STRIDE = 17
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 topCorners;
layout(location=1) in vec4 bottomCorners;
layout(location=2) in vec4 texRect;
layout(location=3) in vec4 tint;
layout(location=4) in float layer;
uniform vec2 pixelScale;
out vec2 uv;
flat out vec4 color;
flat out float page;
void main() {
  vec2 unit = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec4 row = mix(topCorners, bottomCorners, unit.y);
  vec2 pixel = mix(row.xy, row.zw, unit.x);
  gl_Position = vec4(pixel * pixelScale + vec2(-1.0, 1.0), 0., 1.);
  uv = texRect.xy + unit * texRect.zw;
  page = layer;
  color = tint;
}`
const fragment = `#version 300 es
precision highp float;
uniform highp sampler2DArray atlas;
uniform sampler2D ground;
in vec2 uv;
flat in vec4 color;
flat in float page;
out vec4 pixel;
void main() {
  vec4 texel;
  if (page >= 0.) texel = texture(atlas, vec3(uv / 2048.0, page));
  else if (page == -1.) texel = vec4(1.);
  else if (page == -2.) texel = texture(ground, uv);
  else if (page == -4.) texel = vec4(step(dot(uv, uv), 1.));
  else {
    float a = clamp((length(uv) - 276.) / 196., 0., 1.);
    texel = vec4(vec3(1., .125, .251) * a, a);
  }
  pixel = vec4(texel.rgb * color.rgb * abs(color.a), texel.a * max(0.,color.a));
}`

function program(gl) {
  const p = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(p, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  gl.uniform1i(gl.getUniformLocation(p, 'atlas'), 0)
  gl.uniform1i(gl.getUniformLocation(p, 'ground'), 1)
  return p
}
function texture(gl, unit, target) {
  const result = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(target, result)
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  return result
}

// A separate surface lets the game switch modes and survive context loss
// without destroying the Phaser scene, loaded assets or the simulation.
export function probeGL(mobile = false) {
  const canvas = document.createElement('canvas')
  canvas.width = mobile ? 1280 : 1920
  canvas.height = mobile ? 720 : 1080
  canvas.style.width = '1280px'
  canvas.style.height = '720px'
  canvas.dataset.renderer = 'webgl2'
  canvas.hidden = true
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    // The opaque terrain covers every pixel. Mobile photos redraw on demand
    // so the browser can discard the back buffer after compositing a frame.
    preserveDrawingBuffer: !mobile,
    powerPreference: mobile ? 'default' : 'high-performance',
  })
  if (!gl) return null
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const name = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  const software = /swiftshader|llvmpipe|softpipe|lavapipe|software|microsoft basic render|warp\b/i.test(
    name,
  )
  return { gl, canvas, name, hardware: !software }
}

export class GLBatch {
  constructor(gl) {
    this.gl = gl
    this.canvas = gl.canvas
    this.program = program(gl)
    this.count = 0
    this.calls = this.uploads = 0
    this.instances = 0
    this.data = new Float32Array(LIMIT * STRIDE)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.pixelScale = gl.getUniformLocation(this.program, 'pixelScale')
    this.viewport()
    this.vao = gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    this.buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i === 4 ? 1 : 4, gl.FLOAT, false, STRIDE * 4, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    this.ground = texture(gl, 1, gl.TEXTURE_2D)
    // Both samplers must be complete before the first frame.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    this.atlas = texture(gl, 0, gl.TEXTURE_2D_ARRAY)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, SIZE, SIZE, LAYERS)
    this.shelves = []
    this.generation = new Uint32Array(LAYERS)
    this.regions = new WeakMap()
    this.bottom = this.page = 0
    if (gl.getError() !== gl.NO_ERROR) throw Error('Could not allocate the WebGL sprite atlas')
  }
  viewport() {
    const { gl, canvas } = this
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(this.pixelScale, 2 / canvas.width, -2 / canvas.height)
  }
  resize(scale, { width, height }) {
    if (this.canvas.width === width * scale && this.canvas.height === height * scale) return
    this.canvas.width = width * scale
    this.canvas.height = height * scale
    this.viewport()
  }
  begin() {
    this.calls = this.instances = this.uploads = 0
    this.count = 0
  }
  // The scrolling map and the current fixed arena share a single texture
  // slot. Switching zones uploads it once, movement just changes its UVs.
  background(img, sx, sy, sw, sh) {
    if (this.groundSource !== img) {
      const gl = this.gl
      gl.activeTexture(gl.TEXTURE1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.activeTexture(gl.TEXTURE0)
      this.groundSource = img
      this.uploads++
    }
    this.quad(
      0,
      0,
      this.canvas.width,
      0,
      0,
      this.canvas.height,
      this.canvas.width,
      this.canvas.height,
      sx / img.width,
      sy / img.height,
      sw / img.width,
      sh / img.height,
      1,
      1,
      1,
      1,
      -2,
    )
  }
  region(img) {
    let r = this.regions.get(img)
    if (r && r.generation === this.generation[r.page]) return r
    const w = img.width,
      h = img.height
    if (w > SIZE || h > SIZE) throw Error('Sprite exceeds atlas page size')
    // Find the tightest matching shelf. A fresh generation is safe even
    // after a very long endless game because pending instances flush first.
    let row
    for (const candidate of this.shelves) {
      if (candidate.height >= h && candidate.x + w <= SIZE && (!row || candidate.height < row.height))
        row = candidate
    }
    if (!row) {
      const height = Math.ceil(h / 8) * 8
      if (this.bottom + height > SIZE) {
        this.bottom = 0
        this.page = (this.page + 1) % LAYERS
        if (this.shelves.some((s) => s.page === this.page)) {
          // Reclaim one page at a time. Leave the other cached poses resident.
          this.flush()
          this.generation[this.page]++
          this.shelves = this.shelves.filter((s) => s.page !== this.page)
        }
      }
      row = { x: 0, y: this.bottom, page: this.page, height }
      this.bottom += height
      this.shelves.push(row)
    }
    r = { x: row.x, y: row.y, page: row.page, generation: this.generation[row.page] }
    row.x += w
    const gl = this.gl
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, r.x, r.y, r.page, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, img)
    this.regions.set(img, r)
    this.uploads++
    return r
  }
  quad(x0, y0, x1, y1, x2, y2, x3, y3, u, v, w, h, r, g, b, a, page) {
    if (this.count === LIMIT) this.flush()
    let i = this.count++ * STRIDE
    const d = this.data
    d[i++] = x0
    d[i++] = y0
    d[i++] = x1
    d[i++] = y1
    d[i++] = x2
    d[i++] = y2
    d[i++] = x3
    d[i++] = y3
    d[i++] = u
    d[i++] = v
    d[i++] = w
    d[i++] = h
    d[i++] = r
    d[i++] = g
    d[i++] = b
    d[i++] = a
    d[i] = page
  }
  flush() {
    const n = this.count
    if (!n) return
    const gl = this.gl
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, n * STRIDE)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
    this.calls++
    this.instances += n
    this.count = 0
  }
}
