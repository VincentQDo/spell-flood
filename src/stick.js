// CSS pixels keep the dead zone independent of the camera and display DPI.
// Taper each axis separately so a vertical drag doesn't flip the sprite
// left/right and a tiny thumb tremor can't redirect a dash.
function thumbAxis(n) {
  const d = Math.abs(n)
  if (d <= 3) return 0
  return d >= 9 ? n : (n * (d - 3)) / 6
}

export function stickVector(x, y, radius, touch) {
  if (touch) {
    x = thumbAxis(x)
    y = thumbAxis(y)
  }
  const length = Math.max(radius, Math.hypot(x, y))
  return { x: x / length, y: y / length }
}
