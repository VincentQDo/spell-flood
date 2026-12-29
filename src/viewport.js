// Both game modes use the same bounds, scale choices and starting view.
export const worldSize = Object.freeze({ width: 8192, height: 6144 })
export const scales = Object.freeze([0.375, 0.5, 0.625, 0.75, 0.875, 1])
export const defaultZoom = scales.indexOf(0.75)

// Backing buffers track the phone's aspect while keeping the existing pixel
// budget. Multiples of four also fit ¾- and 1½-resolution renderers exactly.
export const standardFrame = { width: 1280, height: 720 }
const align = (n) => Math.max(4, Math.round(n / 4) * 4)
export function phoneFrame(width, height) {
  if (!(width > 0 && height > 0)) return standardFrame
  const aspect = width / height
  // Very narrow split-screen windows must still fit inside the map at 38%.
  const pixels = Math.min(1280 * 720, 2048 ** 2 * aspect, 2048 ** 2 / aspect)
  return {
    width: align(Math.sqrt(pixels * aspect)),
    height: align(Math.sqrt(pixels / aspect)),
  }
}

// Clamp after projecting the logical frame. Renderer resolution, pixel ratio
// and HUD cutouts must never change the area available to the director.
export function projectView(world, frame, zoomIndex, cx, cy, out = {}) {
  if (!(frame?.width > 0 && frame.width <= 2048 && frame.height > 0 && frame.height <= 2048))
    frame = standardFrame
  out.zoom = scales[zoomIndex] ?? scales[defaultZoom]
  out.w = frame.width / out.zoom
  out.h = frame.height / out.zoom
  out.x = Math.max(0, Math.min(world.width - out.w, cx - out.w / 2))
  out.y = Math.max(0, Math.min(world.height - out.h, cy - out.h / 2))
  return out
}
