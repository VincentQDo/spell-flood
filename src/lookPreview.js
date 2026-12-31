import { equippedFrame } from './heroFrames.js'
import { companions } from './heroArt.js'
import { describeSpell } from './spellFusion.js'
import { drawFusionStrip } from './spellPixels.js'
import { engraveWake } from './projectileFx.js'

// A still release pose is enough to inspect a locked finish. No live gameplay
// objects, profile mutations, animation loop or sound on the preview screen.
export function drawLook(
  canvas,
  looks,
  frame = 2,
  action = 'Technique',
  face = 0,
  calm = false,
  clear = true,
) {
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  if (clear) {
    c.fillStyle = '#0a1030'
    c.fillRect(0, 0, 250, 124)
  }
  const run = {
    hero: 'hero',
    weapon: 'astrolabe',
    looks,
    ascended: looks.crown,
    player: { x: 54, y: 64 },
  }
  const tile = equippedFrame(
    'hero',
    'astrolabe',
    action,
    face,
    frame,
    { n: 8, releaseFrame: 3 },
    1,
    calm,
    looks,
  )
  c.drawImage(tile.image, 54 + tile.dx * 2, 98 + tile.dy * 2, tile.w * 2, tile.h * 2)
  companions(c, run, frame / 5, calm)
  const style = describeSpell(run)
  const bolt = drawFusionStrip(style)
  c.save()
  c.translate(98, 34)
  c.scale(1.24, 1.24)
  engraveWake(c, 0, frame, style)
  c.drawImage(bolt, (frame % 4) * 32, 0, 32, 32, 80, 8, 32, 32)
  c.restore()
}
