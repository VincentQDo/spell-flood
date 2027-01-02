import { knightScale, kingScale } from './bossSize.js'
import { changeDuration, crown } from './bossPatterns.js'

// Skin keys follow the Moonwell catalog. A role never changes speed, radius,
// attacks or loot. Champions are separate rehearsal actors, never elite skins.
export const creatures = [
  'M01-briar-guard',
  'M02-charging-treant',
  'M03-sporecap',
  'M04-crownroot-hart',
  'M05-glass-skater',
  'M06-fen-illusionist',
  'M07-lightning-wisp',
  'M08-opal-basilisk',
  'M09-coal-beetle',
  'M10-lava-golem',
  'M11-firebound-knight',
  'M12-the-crucible',
  'M13-lantern-moth',
  'M14-snapbloom',
  'M15-bloom-spirit',
  'M16-sunpetal-matron',
]

const effects = [
  '41-briar-break',
  '41-briar-break',
  '42-spore-cloud',
  '55-spirit-antlers',
  '43-glass-wake',
  '43-glass-wake',
  '43-glass-wake',
  null,
  '44-coal-burst',
  '44-coal-burst',
  '44-coal-burst',
  null,
  '45-lantern-dust',
  '46-sunpetal-bloom',
  '46-sunpetal-bloom',
  null,
]

function skin(number, size, shift) {
  const name = 'mobs/strips/' + creatures[number - 1]
  return {
    action: name + '-action',
    defeat: name + '-defeat',
    finish: 'effects/strips/fx-' + effects[number - 1],
    size,
    shift,
  }
}

// One registration per existing role. Burrowers, gunners, archers, summoners
// and warders keep their unique silhouettes and distinct attack cues.
const packs = {
  bat: [skin(1, 74, -1), skin(5, 88, -1), skin(9, 80, -3), skin(13, 88, -2)],
  wisp: [skin(3, 64, -2), skin(7, 72, -3), skin(9, 80, -3), skin(15, 72, -2)],
  brute: [skin(2, 102, 1), null, skin(10, 118, -6), skin(14, 106, -2)],
  mage: [null, skin(6, 93, 0), null, null],
}
// Alternate between the armoured defenders of Cinder Scar.
const firebound = skin(11, 116, -1)
export const packSkins = [...Object.values(packs).flat().filter(Boolean), firebound]
export const eliteFinish = 'effects/strips/fx-56-elite-harvest'

export function regionalSkin(type, id, homeland) {
  if (homeland === undefined) return null // Checkpoint from an earlier release.
  const variants = packs[type]
  if (!variants) return null
  // The central crossroads hosts visitors from the four lands. Mix high
  // bits so regional choice isn't correlated with pose or alternating spawns.
  const hash = Math.imul(id, 0x9e3779b1)
  const region = homeland === 4 ? hash >>> 30 : homeland
  if (region === 2 && type === 'brute' && hash & 0x10000000) return firebound
  return variants[region] ?? null
}

// The action strips all use four 120 ms travel poses. Share a single clock
// per paint pass and avoid per-unit metadata lookups in both crowd loops.
export function travelTick(time) {
  return Math.floor(time / 0.12)
}
export function travelPose(e, tick) {
  return (e.id + tick) & 3
}
export function windupProgress(e) {
  return Math.max(0, Math.min(1, 1 - e.timer / e.windup))
}

function boss(name, primary, secondary, finish, crest, size, shift = 0) {
  const prefix = 'bosses/strips/' + name + '-'
  return {
    arrival: prefix + '01-arrival',
    movement: prefix + '02-movement',
    windup: prefix + '03-windup',
    primary: prefix + '04-' + primary,
    secondary: prefix + '05-' + secondary,
    change: prefix + '06-phase-change',
    recovery: prefix + '07-recovery',
    defeat: prefix + '08-defeat',
    finish: 'effects/strips/fx-' + finish,
    crest: 'effects/motion/crest-' + crest,
    size,
    shift,
  }
}
export const bosses = {
  knight: boss(
    'B01-oathbreaker',
    'sundering-arc',
    'shield-flare',
    '51-broken-oath',
    'oath',
    540 * knightScale,
    11 * knightScale,
  ),
  moth: boss(
    'B02-eclipse-moth',
    'starfall-silk',
    'eclipse-wheel',
    '52-lost-eclipse',
    'eclipse',
    174,
  ),
  dragon: boss(
    'B03-thunder-wyrm',
    'storm-breath',
    'split-current',
    '53-wyrm-discharge',
    'wyrm',
    180,
  ),
  king: boss(
    'B04-ash-king',
    'meteor-rain',
    'crown-orbit',
    '54-crown-of-ash',
    'ash',
    379 * kingScale,
    3 * kingScale,
  ),
}

// The first and last poses of adjoining actions meet at the same joints.
// The simulation advances this clock once per tick. Actual distance
// travelled, telegraph and rest timers own the pose and its silhouette.
const arrivalSeconds = 0.72
const phaseSeconds = changeDuration
const kingSettleSeconds = 0.42

export function bossPose(e, track) {
  const low = e.hp < e.maxHp / 2
  if (low && track.low === false) track.pending = true
  track.low = low
  if (track.state !== e.state) {
    track.settle = e.state === 'move' && track.state === 'rest' && track.attack === 'circle'
    if (e.state === 'move') {
      track.walk = track.state ? e.age : arrivalSeconds
    } else {
      track.phase = undefined
    }
    track.state = e.state
    track.start = e.age
  }

  const elapsed = Math.max(0, e.age - track.start)
  if (e.pattern === 'change') {
    track.pending = false
    track.attack = null
    return { clip: 'change', seconds: phaseSeconds - e.timer }
  }
  if (e.pattern === 'recovery') return { clip: 'recovery', progress: 1 - e.timer / crown.recovery }
  if (e.pattern === 'sweep')
    return { clip: 'secondary', progress: 0.45 + 0.55 * (1 - e.timer / crown.duration) }
  if (e.pattern === 'flare' || e.pattern === 'orbit') {
    track.attack = e.pattern
    return { clip: 'secondary', progress: windupProgress(e) * (e.pattern === 'orbit' ? 0.45 : 1) }
  }
  if (e.state === 'aim') {
    const target = e.aim[0]
    track.attack = target?.kind
    if (track.attack === 'charge') {
      track.distance = Math.hypot(target.tx - target.x, target.ty - target.y)
    }
    return { clip: 'windup', progress: windupProgress(e) }
  }
  if (e.state === 'charge') {
    track.attack = 'charge'
    if (e.type === 'knight') {
      // A wall can shorten a dash. Keep the sword stroke in step with the
      // actual rush, even if the boss freezes partway through it.
      const remaining = Math.hypot(e.endX - e.x, e.endY - e.y)
      const progress = track.distance ? 1 - remaining / track.distance : elapsed / 0.605
      return { clip: 'primary', progress: Math.max(0, Math.min(1, progress)) }
    }
    // The king holds his charged orbs. Meteor Rain belongs to circles only.
    track.guard = 1 - 0.14 * Math.sin(elapsed * 6) ** 2
    return { clip: 'windup', progress: track.guard }
  }
  if (e.state === 'rest') {
    if (e.type === 'king' && track.attack === 'circle')
      return { clip: 'primary', progress: 1 - Math.min(1, e.timer / 0.5) }
    // No sweep followed an arrow volley or the king's dash. Lower the
    // raised weapon directly to neutral instead of snapping to a swung pose.
    if (track.attack === 'arrow' || e.type === 'king') {
      const charge = track.attack === 'charge'
      const raised = charge ? (track.guard ?? 1) : 1
      return { clip: 'windup', progress: raised * Math.min(1, e.timer / (charge ? 0.68 : 0.5)) }
    }
    return { clip: 'recovery', progress: 1 - Math.min(1, e.timer / 0.68) }
  }

  // Crossing the approach threshold resets age. Finish the entry before
  // spending a pending half-health cue. Locked aim and release always win.
  if (e.approaching || e.age < arrivalSeconds)
    return { clip: 'arrival', seconds: e.approaching ? 0 : e.age }
  if (track.pending) {
    track.phase = e.age
    track.pending = track.settle = false
    track.walk = e.age + phaseSeconds
  }
  if (track.phase !== undefined && e.age - track.phase < phaseSeconds)
    return { clip: 'change', seconds: e.age - track.phase }
  if (track.settle) {
    if (elapsed < kingSettleSeconds)
      return { clip: 'recovery', progress: elapsed / kingSettleSeconds }
    track.walk = track.start + kingSettleSeconds
    track.settle = false
  }
  return { clip: 'movement', seconds: Math.max(0, e.age - track.walk) }
}
