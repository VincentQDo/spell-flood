import { GLBatch } from './glBatch.js'

// Translate the game's existing pixel-art drawing vocabulary to geometry.
// The only Canvas sources in this path are small, cached textures (text,
// animation tiles, masks). No scene framebuffer is copied from Canvas 2D.
const TAU = Math.PI * 2
const colors = new Map()
function color(code) {
  let value = colors.get(code)
  if (value) return value
  let hex = code.slice(1)
  if (hex.length === 3) hex = hex.replace(/./g, '$&$&')
  const rgb = parseInt(hex.slice(0, 6), 16)
  value = [
    (rgb >> 16) / 255,
    ((rgb >> 8) & 255) / 255,
    (rgb & 255) / 255,
    hex.length === 8 ? parseInt(hex.slice(6), 16) / 255 : 1,
  ]
  colors.set(code, value)
  return value
}
export class GLPaint extends GLBatch {
  constructor(gl) {
    super(gl)
    this.stack = []
    this.stripPages = new WeakMap()
    this.depth = 0
    this.setTransform(1, 0, 0, 1, 0, 0)
    this.fillStyle = this.strokeStyle = '#000'
    this.font = '23px "Jersey 10"'
    this.lineWidth = 1
    this.globalAlpha = 1
    this.globalCompositeOperation = 'source-over'
    this.dash = null
    this.points = new Float64Array(1024)
    this.vignette = Symbol('hurt')
    this.labels = new Map()
    this.measure = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    this.beginPath()
  }
  save() {
    // Use fixed properties in this hot path. Spell bursts save and restore
    // the transform and styles hundreds of times per frame.
    const state = (this.stack[this.depth] ??= {})
    state.a = this.a
    state.b = this.b
    state.c = this.c
    state.d = this.d
    state.x = this.x
    state.y = this.y
    state.fillStyle = this.fillStyle
    state.strokeStyle = this.strokeStyle
    state.lineWidth = this.lineWidth
    state.font = this.font
    state.dash = this.dash
    state.globalAlpha = this.globalAlpha
    state.globalCompositeOperation = this.globalCompositeOperation
    this.depth++
  }
  restore() {
    const state = this.stack[--this.depth]
    this.a = state.a
    this.b = state.b
    this.c = state.c
    this.d = state.d
    this.x = state.x
    this.y = state.y
    this.fillStyle = state.fillStyle
    this.strokeStyle = state.strokeStyle
    this.lineWidth = state.lineWidth
    this.font = state.font
    this.dash = state.dash
    this.globalAlpha = state.globalAlpha
    this.globalCompositeOperation = state.globalCompositeOperation
  }
  setTransform(a, b, c, d, x, y) {
    this.a = a
    this.b = b
    this.c = c
    this.d = d
    this.x = x
    this.y = y
  }
  scale(x, y) {
    this.a *= x
    this.b *= x
    this.c *= y
    this.d *= y
  }
  translate(x, y) {
    this.x += x * this.a + y * this.c
    this.y += x * this.b + y * this.d
  }
  rotate(angle) {
    const q = Math.cos(angle),
      s = Math.sin(angle)
    const { a, b, c, d } = this
    this.a = a * q + c * s
    this.b = b * q + d * s
    this.c = c * q - a * s
    this.d = d * q - b * s
  }
  // All three drawImage forms are used by the game. Resolve a source
  // only on first use, then feed the same instance stream as vector art.
  drawImage(img, sx, sy, sw, sh, x, y, w, h) {
    if (x === undefined) {
      x = sx
      y = sy
      w = sw ?? img.width
      h = sh ?? img.height
      sx = sy = 0
      sw = img.width
      sh = img.height
    }
    if (!w || !h) return
    // Cache immutable cell-aligned pages for large effect strips. Cropping via
    // UVs alone would still upload the entire source and exceed the GL atlas.
    if (img.width > 2048) {
      let pages = this.stripPages.get(img)
      const width = Math.floor(2048 / sw) * sw
      if (!width || img.height > 2048 || sx % sw) throw Error('Invalid strip crop')
      if (!pages || pages.width !== width) {
        pages = { width, data: [] }
        this.stripPages.set(img, pages)
      }
      const page = Math.floor(sx / width)
      const left = page * width
      if (!pages.data[page]) {
        const tile = document.createElement('canvas')
        tile.width = Math.min(width, img.width - left)
        tile.height = img.height
        tile.getContext('2d').drawImage(img, -left, 0)
        pages.data[page] = tile
      }
      sx -= left
      img = pages.data[page]
    }
    const r = this.region(img)
    const alpha = this.globalCompositeOperation === 'lighter' ? -this.globalAlpha : this.globalAlpha
    this.rect(x, y, w, h, r.x + sx, r.y + sy, sw, sh, 1, 1, 1, alpha, r.page)
  }
  rect(x, y, w, h, u, v, du, dv, r, g, b, alpha, page) {
    const px = this.x + x * this.a + y * this.c,
      py = this.y + x * this.b + y * this.d
    const xx = w * this.a,
      xy = w * this.b,
      yx = h * this.c,
      yy = h * this.d
    this.quad(
      px,
      py,
      px + xx,
      py + xy,
      px + yx,
      py + yy,
      px + xx + yx,
      py + xy + yy,
      u,
      v,
      du,
      dv,
      r,
      g,
      b,
      alpha,
      page,
    )
  }
  fillRect(x, y, w, h) {
    if (this.fillStyle === this.vignette) {
      this.rect(x, y, w, h, x, y, w, h, 1, 1, 1, this.globalAlpha, -3)
      return
    }
    const t = color(this.fillStyle)
    this.rect(x, y, w, h, 0, 0, 0, 0, t[0], t[1], t[2], t[3] * this.globalAlpha, -1)
  }
  solid(x0, y0, x1, y1, x2, y2, x3, y3, t) {
    const { a, b, c, d, x, y } = this
    this.quad(
      x + x0 * a + y0 * c,
      y + x0 * b + y0 * d,
      x + x1 * a + y1 * c,
      y + x1 * b + y1 * d,
      x + x2 * a + y2 * c,
      y + x2 * b + y2 * d,
      x + x3 * a + y3 * c,
      y + x3 * b + y3 * d,
      0,
      0,
      0,
      0,
      t[0],
      t[1],
      t[2],
      t[3] * this.globalAlpha,
      -1,
    )
  }
  beginPath() {
    this.n = 0
    this.first = 0
    this.radiusX = null
  }
  moveTo(x, y) {
    if (this.n) this.lineTo(NaN, NaN)
    this.first = this.n
    this.lineTo(x, y)
  }
  lineTo(x, y) {
    if (this.n === this.points.length) {
      const next = new Float64Array(this.n * 2)
      next.set(this.points)
      this.points = next
    }
    this.points[this.n++] = x
    this.points[this.n++] = y
  }
  closePath() {
    if (this.n) this.lineTo(this.points[this.first], this.points[this.first + 1])
  }
  setLineDash(pair) {
    this.dash = pair
  }
  // Rings are thin strips. Tessellate only their circumference, so a
  // map-wide pulse doesn't shade millions of pixels inside the hollow ring.
  arc(x, y, r, start, end) {
    this.ellipse(x, y, r, r, 0, start, end)
  }
  ellipse(x, y, rx, ry, rotation, start, end) {
    this.centerX = x
    this.centerY = y
    this.radiusX = rx
    this.radiusY = ry
    this.start = start
    this.arcSize = Math.min(TAU, end - start)
  }
  ring(t, fill) {
    const { centerX: x, centerY: y, radiusX: rx, radiusY: ry, arcSize: span } = this
    // A pack flashing on hit can need hundreds of foot shadows. One masked
    // quad each avoids streaming a triangle fan for every small ellipse.
    // Keep the perimeter strips for hollow rings and the mesh for arcs.
    if (fill && span === TAU && Math.max(rx, ry) <= 64) {
      this.rect(
        x - rx,
        y - ry,
        2 * rx,
        2 * ry,
        -1,
        -1,
        2,
        2,
        t[0],
        t[1],
        t[2],
        t[3] * this.globalAlpha,
        -4,
      )
      return
    }
    const half = fill ? 0 : this.lineWidth * 0.5
    const outerX = rx + half,
      outerY = ry + half
    const innerX = fill ? 0 : Math.max(0, rx - half),
      innerY = fill ? 0 : Math.max(0, ry - half)
    const count = Math.max(3, Math.min(144, Math.ceil(span * Math.sqrt(Math.max(rx, ry) * 0.8))))
    const cs = Math.cos(span / count),
      sn = Math.sin(span / count)
    let a = Math.cos(this.start),
      b = Math.sin(this.start)
    for (let i = 0; i < count; i++) {
      const c = a * cs - b * sn,
        d = a * sn + b * cs
      this.solid(
        x + outerX * a,
        y + outerY * b,
        x + innerX * a,
        y + innerY * b,
        x + outerX * c,
        y + outerY * d,
        x + innerX * c,
        y + innerY * d,
        t,
      )
      a = c
      b = d
    }
  }
  stroke() {
    const t = color(this.strokeStyle)
    if (this.radiusX !== null) return this.ring(t, false)
    const p = this.points,
      half = this.lineWidth * 0.5
    for (let i = 2; i < this.n; i += 2) {
      const x = p[i - 2],
        y = p[i - 1],
        dx = p[i] - x,
        dy = p[i + 1] - y
      const length = Math.sqrt(dx * dx + dy * dy)
      if (!length) continue
      const ux = dx / length,
        uy = dy / length
      const nx = -uy * half,
        ny = ux * half
      const dash = this.dash
      const step = dash ? dash[0] + dash[1] : length
      for (let from = 0; from < length; from += step) {
        const end = dash ? Math.min(length, from + dash[0]) : length
        const x0 = x + from * ux,
          y0 = y + from * uy,
          x1 = x + end * ux,
          y1 = y + end * uy
        this.solid(x0 + nx, y0 + ny, x0 - nx, y0 - ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, t)
      }
    }
  }
  fill() {
    const t = color(this.fillStyle)
    if (this.radiusX !== null) return this.ring(t, true)
    const p = this.points
    for (let i = 4; i < this.n; i += 2) {
      this.solid(p[0], p[1], p[i - 2], p[i - 1], p[i], p[i + 1], p[i], p[i + 1], t)
    }
  }
  // Spell ribbons are a forward edge followed by the reversed other edge.
  // Reconnect adjacent pairs, keeping bent trails hollow on the inside.
  fillRibbon() {
    const p = this.points,
      t = color(this.fillStyle)
    for (let i = 2, j = this.n - 4; i < this.n / 2; i += 2, j -= 2) {
      this.solid(p[i - 2], p[i - 1], p[j + 2], p[j + 3], p[i], p[i + 1], p[j], p[j + 1], t)
    }
  }
  // Share one small glyph strip for every numeric damage value and tint.
  // This bounds texture growth even for long sessions with thousands of hits.
  damage(x, y, value, shade) {
    if (!this.digits) {
      const sheet = document.createElement('canvas')
      sheet.width = 240
      sheet.height = 29
      const ctx = sheet.getContext('2d', { willReadFrequently: true })
      ctx.textAlign = 'center'
      ctx.font = '23px "Jersey 10"'
      ctx.lineWidth = 4
      ctx.strokeStyle = '#090924'
      ctx.fillStyle = '#ffffff'
      this.widths = []
      for (let i = 0; i < 10; i++) {
        this.widths.push(Math.round(ctx.measureText(i).width))
        ctx.strokeText(i, i * 24 + 12, 22)
        ctx.fillText(i, i * 24 + 12, 22)
      }
      this.digits = sheet
    }
    const region = this.region(this.digits)
    const str = String(value),
      t = color(shade)
    let width = 0
    for (let i = 0; i < str.length; i++) width += this.widths[str.charCodeAt(i) - 48]
    x -= width / 2
    for (let i = 0; i < str.length; i++) {
      const d = str.charCodeAt(i) - 48,
        w = this.widths[d]
      this.rect(
        x + w / 2 - 12,
        y - 22,
        24,
        29,
        region.x + d * 24,
        region.y,
        24,
        29,
        t[0],
        t[1],
        t[2],
        this.globalAlpha,
        region.page,
      )
      x += w
    }
  }
  measureText(text) {
    this.measure.font = this.font
    return this.measure.measureText(text)
  }
  strokeText(text, x, y) {
    this.text(text, x, y, true)
  }
  fillText(text, x, y) {
    this.text(text, x, y, false)
  }
  text(value, x, y, outline) {
    const shade = outline ? this.strokeStyle : this.fillStyle
    const key = [this.font, shade, outline ? this.lineWidth : 0, value].join('/')
    let tile = this.labels.get(key)
    if (!tile) {
      tile = document.createElement('canvas')
      tile.width = 2 * Math.ceil(this.measureText(value).width / 2 + 8)
      tile.height = 60
      const c = tile.getContext('2d', { willReadFrequently: true })
      c.font = this.font
      c.textAlign = 'center'
      if (outline) {
        c.strokeStyle = shade
        c.lineWidth = this.lineWidth
        c.strokeText(value, tile.width / 2, 42)
      } else {
        c.fillStyle = shade
        c.fillText(value, tile.width / 2, 42)
      }
      if (this.labels.size >= 128) this.labels.delete(this.labels.keys().next().value)
      this.labels.set(key, tile)
    }
    this.drawImage(tile, x - tile.width / 2, y - 42)
  }
}
