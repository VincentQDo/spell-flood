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

function skin(number, size) {
  const name = 'mobs/strips/' + creatures[number - 1]
  return {
    action: name + '-action',
    defeat: name + '-defeat',
    finish: 'effects/strips/fx-' + effects[number - 1],
    size,
  }
}

// One registration per existing role. Burrowers, gunners, archers, summoners
// and warders keep their unique silhouettes and distinct attack cues.
const packs = {
  bat: [skin(1, 42), skin(5, 44), skin(9, 42), skin(13, 44)],
  wisp: [skin(3, 42), skin(7, 44), skin(9, 42), skin(15, 44)],
  brute: [skin(2, 76), null, skin(10, 78), skin(14, 72)],
  mage: [null, skin(6, 60), null, null],
}
// Alternate between the armoured defenders of Cinder Scar.
const firebound = skin(11, 76)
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

function boss(name, primary, secondary, finish, size) {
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
    size,
  }
}
export const bosses = {
  knight: boss('B01-oathbreaker', 'sundering-arc', 'shield-flare', '51-broken-oath', 138),
  moth: boss('B02-eclipse-moth', 'starfall-silk', 'eclipse-wheel', '52-lost-eclipse', 174),
  dragon: boss('B03-thunder-wyrm', 'storm-breath', 'split-current', '53-wyrm-discharge', 180),
  king: boss('B04-ash-king', 'meteor-rain', 'crown-orbit', '54-crown-of-ash', 174),
}

// One tracker per visible boss, kept outside simulation/checkpoint state.
// Half health queues a single phase cue. Locked aim and release have priority.
export function bossPose(e, track) {
  const low = e.hp < e.maxHp / 2
  if (low && track.low === false) track.pending = true
  track.low = low
  if (track.state !== e.state) {
    track.state = e.state
    track.start = e.age
  }
  const elapsed = Math.max(0, e.age - track.start)
  if (e.state === 'aim') {
    track.attack = e.aim[0]?.kind
    return { clip: 'windup', progress: windupProgress(e) }
  }
  if (e.state === 'charge') {
    return {
      clip: e.type === 'knight' ? 'primary' : 'windup',
      seconds: e.type === 'knight' ? elapsed : 1,
    }
  }
  if (e.state === 'rest') {
    if (e.type === 'king' && track.attack === 'circle')
      return { clip: 'primary', progress: Math.min(1, (0.5 - e.timer) / 0.5) }
    return { clip: 'recovery', seconds: elapsed }
  }
  if (track.pending) {
    track.phase = e.age
    track.pending = false
  }
  if (e.age - track.phase < 0.735) return { clip: 'change', seconds: e.age - track.phase }
  // Approach resets age as the actor crosses the arrival threshold.
  if (e.approaching || e.age < 0.72) return { clip: 'arrival', seconds: e.approaching ? 0 : e.age }
  return { clip: 'movement', seconds: e.age }
}
