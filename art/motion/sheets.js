// Shared by the disk viewer and the batch exporter. Never loaded by the game.
const { items, plates } = window.motion
const pathFor = (file) => window.files?.[file] ?? file
const images = new Map()
let decoded = 0
const maxBytes = 40 * 1024 * 1024
function art(track, old = false) {
  const file = (old ? '../moonwell/atlas/' : '') + track.key + '.png'
  let entry = images.get(file)
  if (entry) images.delete(file)
  else {
    const { w, h, ms } = old ? track.old : track
    const bytes = w * h * ms.length * 4
    const img = new Image()
    img.src = pathFor(file)
    while (images.size && decoded + bytes > maxBytes) {
      const first = images.keys().next().value
      decoded -= images.get(first).bytes
      images.delete(first)
    }
    entry = { img, bytes }
    decoded += bytes
  }
  images.set(file, entry)
  return entry.img
}
const pad = (n) => String(n).padStart(2, '0')
const duration = (track) => track.ms.reduce((a, b) => a + b, 0)
function frameAt(track, fraction) {
  let t = fraction * duration(track)
  for (let i = 0; i < track.ms.length; i++) if ((t -= track.ms[i]) < 0) return i
  return track.ms.length - 1
}
function sprite(c, track, frame, x, y, scale, old = false) {
  const image = art(track, old)
  if (!image.complete || !image.naturalWidth) return
  const { w, h } = old ? track.old : track
  c.imageSmoothingEnabled = false
  c.drawImage(
    image,
    frame * w,
    0,
    w,
    h,
    Math.round(x - (w * scale) / 2),
    Math.round(y - (h * scale) / 2),
    w * scale,
    h * scale,
  )
}

async function makeSheet(index) {
  const item = items[index]
  const tracks = Object.entries(item.tracks)
  const track = tracks[0][1]
  const turntable = tracks.length > 1
  const total = track.ms.length
  const cols = turntable ? 8 : total === 28 ? 7 : total === 32 ? 8 : total > 30 ? 8 : 6
  const rows = turntable ? 8 : Math.ceil(total / cols)
  const cell = turntable ? 162 : total === 28 ? 218 : Math.floor(1520 / cols)
  const height = turntable ? 152 : track.w >= 128 ? 185 : 200
  const left = turntable ? 120 : 48
  const canvas = document.createElement('canvas')
  canvas.width = cell * cols + left + 48
  canvas.height = height * rows + 220
  const c = canvas.getContext('2d')
  const ink = '#f9f3dc',
    light = '#b5b9cf',
    accent = item.color
  function text(value, x, y, color = light, size = 20, right = false, display = false) {
    c.fillStyle = color
    c.textAlign = right ? 'right' : 'left'
    c.font = size + 'px ' + (display ? 'Jersey' : 'Grotesk')
    c.fillText(value, x, y)
  }
  await Promise.all([
    document.fonts.load('20px Grotesk'),
    document.fonts.load('60px Jersey'),
    ...tracks.map(([, t]) => art(t).decode()),
  ])
  const end = canvas.width - 50
  c.fillStyle = '#0b0d1d'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.fillStyle = accent
  c.fillRect(48, 34, 12, 12)
  text(
    'SPELL FLOOD     /     AFTERGLOW     +     ' + item.section.toUpperCase(),
    76,
    48,
    accent,
    19,
  )
  text(
    'PLATE   ' + String(index + 1).padStart(3, '0') + '   /   ' + items.length,
    end,
    48,
    light,
    19,
    true,
  )
  text(item.actor + '   /   ' + item.name, 46, 112, ink, 62, false, true)
  const info =
    total +
    ' frames     ·     ' +
    Math.round(duration(track)) +
    ' ms     ·     ' +
    track.w +
    ' × ' +
    track.h +
    ' px'
  text(info, end, 107, light, 21, true)
  for (let row = 0; row < rows; row++) {
    const [dir, t] = tracks[turntable ? row : 0]
    const y = 144 + row * height
    if (turntable) text(dir, 50, y + height / 2 + 6, accent, 24)
    for (let col = 0; col < cols; col++) {
      // Always print the exact weapon release even when subsampling a direction.
      const releaseColumn = Math.round((t.release * 7) / (total - 1))
      const sample = col === releaseColumn ? t.release : Math.round(((total - 1) * col) / 7)
      const f = turntable ? sample : row * cols + col
      if (f >= total) continue
      const x = left + col * cell
      c.fillStyle = (row + col) % 2 ? '#151a30' : '#181e36'
      c.fillRect(x, y, cell - 5, height - 5)
      c.fillStyle = accent + '2b'
      c.fillRect(x + cell / 2 - 12, y + height / 2, 24, 1)
      c.fillRect(x + cell / 2, y + height / 2 - 12, 1, 24)
      const scale = turntable
        ? 1.5
        : Math.max(1, Math.floor(Math.min(cell - 12, height - 28) / t.w))
      sprite(c, t, f, x + cell / 2 - 2, y + height / 2 - 2, scale)
      if (t.release === f) {
        c.fillStyle = accent
        c.fillRect(x, y, cell - 5, 3)
      }
      text(pad(f + 1), x + 10, y + 22, accent, 16)
      if (!turntable)
        text(
          Math.round(t.ms.slice(0, f).reduce((a, b) => a + b, 0)) + ' ms',
          x + cell - 16,
          y + height - 15,
          light,
          15,
          true,
        )
    }
  }
  text(item.note, 48, canvas.height - 31, light, 19)
  text(
    turntable
      ? track.release == null
        ? '8 directions    /    sampled poses'
        : '8 directions    /    release highlighted'
      : item.use === 'game'
        ? 'In game    /    all frames'
        : 'Art study    /    all frames',
    end,
    canvas.height - 31,
    accent,
    19,
    true,
  )
  return canvas
}
