// Eight-connected pixels keep diagonal strokes together. Discard detached
// sparks, retaining the main body and held gear for every travel frame.
export function bounds({ width, height: n, data }, i) {
  const mask = new Uint8Array(n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) mask[y * n + x] = data[(y * width + i * n + x) * 4 + 3] >= 128
  let body = [],
    lo = n,
    hi = -1
  for (let j = 0; j < mask.length; j++) {
    if (!mask[j]) continue
    const pixels = [j]
    mask[j] = 0
    let top = n,
      bottom = 0
    for (const pos of pixels) {
      const x = pos % n,
        y = (pos - x) / n
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (let u = Math.max(0, x - 1); u <= Math.min(n - 1, x + 1); u++)
        for (let v = Math.max(0, y - 1); v <= Math.min(n - 1, y + 1); v++) {
          if (mask[v * n + u]) {
            mask[v * n + u] = 0
            pixels.push(v * n + u)
          }
        }
    }
    if (pixels.length > body.length) {
      lo = top
      hi = bottom
      body = pixels
    }
  }
  return { h: hi + 1 - lo, foot: hi + 1 - n / 2, pixels: body }
}
