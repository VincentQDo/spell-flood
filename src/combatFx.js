// Event names are presentation-only. Every effect follows the event's clock.
// The engine owns the lifetime so a missed frame never delays contact, and
// the fallback can pick up in the middle if an image is still decoding.
import { clipMeta, drawClip, prewarm } from './moonwell.js'

const clips = {
  steam: '11-thermal-shock',
  shatter: '12-shatter',
  conduct: '13-conduction',
  flashover: '14-flashover',
  spectrum: '15-refraction',
  ricochet: '16-crosscut',
  ember: '21-fire-tornado',
  frost: '22-chilled-nova',
  vortex: '23-vortex',
  thunder: '24-chain-shockwave',
  lightning: '25-ground-lightning',
  toxin: '26-venom-pool',
  perfect: '31-perfect-dodge',
  portal: '33-quickstep',
  block: '34-spectral-shield',
  feather: '35-phoenix-feather',
  gate: '36-recall',
  sitePulse: '61-moonwell-pulse',
  shrine: '62-shrine-blessing',
  blood: '63-blood-offering',
  rare: '64-rare-discovery',
  unique: '65-unique-surge',
  endless: '66-endless-gate',
  blast: '71-arcane-explosion',
  hit: '72-stagger',
  freeze: '73-deep-freeze',
  spores: '74-toxin-splash',
  singularity: '75-singularity',
  prism: '76-prism-break',
}
export const effectKeys = Object.fromEntries(
  Object.entries(clips).map(([id, name]) => [id, 'effects/strips/fx-' + name]),
)

const casters = {
  hero: 'orin',
  ranger: 'briar',
  knightess: 'valka',
  kitsune: 'yuzu',
  tempest: 'raik',
}
export const heroMotions = Object.fromEntries(
  Object.entries(casters).map(([id, name]) => [
    id,
    { dash: 'effects/motion/dash-' + name, aura: 'effects/motion/aura-' + name },
  ]),
)

const particles = [
  'coal-chip',
  'crown-ash',
  'candle',
  'hot-spark',
  'melt-drop',
  'cinder-puff',
  'magma-crack',
  'scorch-curl',
  'rime-needle',
  'broken-ice',
  'snow-star',
  'mist',
  'ice-pearl',
  'glint',
  'puddle',
  'crackle',
  'oak-leaf',
  'briar-thorn',
  'bog-spore',
  'slime-drop',
  'sap-bead',
  'fern-curl',
  'pollen',
  'seed-wing',
  'wing-scale',
  'rose-petal',
  'sunflower',
  'butterfly',
  'forager',
  'silk-curl',
  'firefly',
  'dew-heart',
  'moon-shard',
  'north-star',
  'astral-wheel',
  'crescent',
  'wisp-flame',
  'dream-prism',
  'tide',
  'comet',
  'gold-fleck',
  'sword-nick',
  'dash-arrow',
  'split-ring',
  'heal-tick',
  'ward-glyph',
  'drain',
  'critical',
]
export const particleKeys = particles.map(
  (name, i) => 'effects/particles/px-' + String(i + 1).padStart(2, '0') + '-' + name,
)

export function warmImpacts() {
  prewarm([effectKeys.hit, effectKeys.portal, effectKeys.blast, effectKeys.perfect])
}

// Select an eight-strip family once per burst. The caller cycles its accents
// without consuming the gameplay PRNG or generating string keys for each spark.
export function sparkFamily(color) {
  if (!color) return 40
  const rgb = parseInt(color.slice(1, 7), 16)
  const r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255
  if (b > r && b >= g) return g > 195 ? 8 : 32
  if (g > r && g > b) return b > 225 ? 8 : 16
  if (b > g || (r > 218 && b > 125 && g < 170)) return 24
  return g < 178 ? 0 : 40
}

// Bursts of the same material can have different lifetimes. Fit all their
// frames to the event. A static contact at 3/8 retains the original calm cue.
export function effectFrame(key, progress, calm = false) {
  const n = clipMeta(key)?.n ?? 1
  return Math.max(0, Math.min(n - 1, Math.floor(n * (calm ? 0.375 : progress))))
}

export function paintSpark(c, f, calm, fast) {
  const a = f.age
  const q = 1 - a / f.life
  const x = Math.round(f.x + f.dx * a)
  const y = Math.round(f.y + f.dy * a + 125 * a * a)
  if (!fast && !calm) {
    const key = particleKeys[f.particle]
    if (drawClip(c, key, effectFrame(key, a / f.life), x, y, 0.77)) return
  }
  c.fillStyle = f.color
  const size = Math.ceil(q * 5)
  c.fillRect(x, y, size, size)
}

export function paintImpact(c, kind, f, calm, radius = f.r || 48) {
  const key = effectKeys[kind]
  if (!key) return false
  const progress = f.age / f.life
  const frame = effectFrame(key, progress, calm)
  const size = Math.min(300, radius) / 54
  if (kind === 'portal') {
    const dash = !calm && heroMotions[f.hero]?.dash
    c.save()
    c.translate(f.x, f.y)
    c.rotate(f.angle || 0)
    // The departure point is 24px into a 160px cell. A 117px wake tracks
    // the 182-unit impulse. Retain Quickstep if the hero pack is still cold.
    const drawn =
      (dash && drawClip(c, dash, effectFrame(dash, progress), 0, 0, 182 / 117)) ||
      drawClip(c, key, frame, 0, 0, size)
    c.restore()
    return drawn
  }
  return drawClip(c, key, frame, f.x, f.y, size)
}

// Keep interactive links, radial Nova spokes, and launch rings in the
// original renderer. A frozen badge and a damaging nova are distinct cues.
export function paintSpellAccent(c, f, calm) {
  if (f.kind === 'accent') {
    paintImpact(c, f.accent, f, calm)
    return true // Text, rings or the shrine beneath remain when unavailable.
  }
  if (f.kind === 'gate' && f.rune !== 'recall') return false
  if (f.kind === 'portal' || f.kind === 'gate')
    return paintImpact(c, f.kind, f, calm, f.kind === 'portal' ? 74 : 45)
  return paintImpact(c, f.accent || f.kind, f, calm)
}
