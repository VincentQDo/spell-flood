// Weapon choices belong to heroes, not to the random level-up pool. All 15
// use the same bolt and modifier machinery. Only the primary trigger advances
// a weapon's rhythm. Extra rays, reflected spells and echoes never advance it.
import { layField, poison } from './elements.js'

// Power is damage per bolt. Size, flight speed, fan spread and the time
// between attacks are multipliers on the player's current modifier ranks.
const catalog = [
  {
    id: 'astrolabe',
    hero: 'hero',
    name: 'Moonwell Rod',
    color: '#c59aff',
    art: 'recall',
    description: 'Send a balanced volley straight at the nearest foe.',
    surge: 'Every fourth cast drops a star on the target.',
  },
  {
    id: 'sundial',
    hero: 'hero',
    name: 'Noon Dial',
    color: '#ffd06b',
    art: 'orbit',
    description: 'Wide sun disks. Every third cast burns a ring around you.',
    surge: 'The ring also erupts around your target.',
    power: 18,
    size: 1.35,
    speed: 0.9,
    spread: 1.3,
  },
  {
    id: 'rift',
    hero: 'hero',
    name: 'Rift Quill',
    color: '#fc79d6',
    art: 'vortex',
    description: 'Write a gate behind nearby enemies and shoot back through them.',
    surge: 'Every third gate drags nearby foes into its path.',
    power: 21,
    spread: 1.15,
  },
  {
    id: 'longbow',
    hero: 'ranger',
    name: 'Thistle Bow',
    color: '#68eeaa',
    art: 'pierce',
    description: 'Rapid arrows in a narrow fan. Best at long range.',
    surge: 'Every third cast cuts a line through the whole pack.',
    power: 16,
    interval: 0.8,
    speed: 1.45,
    spread: 0.46,
  },
  {
    id: 'briartrap',
    hero: 'ranger',
    name: 'Bramble Snare',
    color: '#b6ef76',
    art: 'toxin',
    description: 'Every third cast tangles the target and its neighbors in slowing vines.',
    surge: 'The vines also inflict spreading poison.',
    power: 19,
    size: 1.25,
    speed: 0.94,
    spread: 1.12,
  },
  {
    id: 'hawk',
    hero: 'ranger',
    name: 'Hawk Talon',
    color: '#ffe48a',
    art: 'fork',
    description: 'Alternate between left and right flanks to cross enemy lines.',
    surge: 'Every second cast sends a diving strike from the opposite flank.',
    speed: 1.22,
    spread: 0.85,
  },
  {
    id: 'maul',
    hero: 'knightess',
    name: 'Dawn Maul',
    color: '#ffbe4b',
    art: 'blast',
    description: 'Heavy bolts. Every second swing slams the ground ahead.',
    surge: 'Slams grow wider and knock enemies back.',
    power: 18,
    size: 1.7,
    speed: 0.82,
  },
  {
    id: 'bulwark',
    hero: 'knightess',
    name: 'Citadel',
    color: '#ff8760',
    art: 'ricochet',
    description: 'Throw a broad shield. Every third cast breaks nearby enemy shots.',
    surge: 'Each shield pulse strikes harder for every shot it absorbs.',
    size: 1.55,
    speed: 1.05,
    spread: 0.76,
  },
  {
    id: 'glaive',
    hero: 'knightess',
    name: 'Sun Glaive',
    color: '#ffe56e',
    art: 'ember',
    description: 'Quick blades. Every second throw sweeps a half circle in front.',
    surge: 'The sweep also cuts behind you.',
    power: 15,
    interval: 0.8,
    speed: 1.08,
    spread: 1.15,
  },
  {
    id: 'fan',
    hero: 'kitsune',
    name: 'Blossom Fan',
    color: '#ff94c2',
    art: 'fork',
    description: 'Flick quick petals. Fork opens to alternating sides of your target.',
    surge: 'Every third flick chills the enemies in front of you.',
    power: 15,
    interval: 0.7,
    spread: 1.18,
  },
  {
    id: 'lantern',
    hero: 'kitsune',
    name: 'Night Lantern',
    color: '#86ceff',
    art: 'frost',
    description: 'Fire from a spirit light that circles you in six steps.',
    surge: 'Every fourth shot lights a fire pool beneath the target.',
    power: 20,
    speed: 1.19,
    size: 1.12,
  },
  {
    id: 'bell',
    hero: 'kitsune',
    name: 'Dream Chime',
    color: '#ffabe7',
    art: 'prism',
    description: 'Every third note slows enemies in a circle around you.',
    surge: 'The chime briefly freezes ordinary enemies in place.',
    power: 17,
    interval: 0.86,
    size: 1.25,
    spread: 1.35,
  },
  {
    id: 'tonfa',
    hero: 'tempest',
    name: 'Storm Tonfa',
    color: '#64eaff',
    art: 'chain',
    description: 'Alternate fists. Every second cast sparks against a close foe.',
    surge: 'Sparks strike three times as hard while dash recharges.',
    power: 14,
    interval: 0.74,
    speed: 1.13,
    spread: 0.89,
  },
  {
    id: 'drum',
    hero: 'tempest',
    name: 'Thunder Drum',
    color: '#88acff',
    art: 'blast',
    description: 'Two quick beats, then a thunderclap around the target.',
    surge: 'Thunderclaps shave half a second off dash cooldown.',
    power: 14,
    interval: 0.53,
    speed: 0.96,
    size: 1.32,
  },
  {
    id: 'needle',
    hero: 'tempest',
    name: 'Sky Needle',
    color: '#b3fcff',
    art: 'pierce',
    description: 'Fast spears. Every third cast skips lightning across two foes.',
    surge: 'The lightning reaches farther and strikes up to five foes.',
    power: 18,
    speed: 1.5,
    spread: 0.63,
  },
]

const defaults = { power: 20, size: 1, speed: 1, interval: 1, spread: 1 }
export const WEAPONS = Object.fromEntries(
  catalog.map((w) => [w.id, Object.freeze({ ...defaults, ...w })]),
)
const racks = new Map()
for (const weapon of Object.values(WEAPONS)) {
  if (!racks.has(weapon.hero)) racks.set(weapon.hero, [])
  racks.get(weapon.hero).push(weapon)
}
export const weaponsFor = (hero) => racks.get(hero) ?? racks.get('hero')
export function weaponFor(hero, id) {
  const list = weaponsFor(hero)
  return list.find((w) => w.id === id) ?? list[0]
}

// This interval follows a successful cast. The drum rests on its downbeat.
export function weaponInterval(run) {
  const weapon = weaponFor(run.hero, run.weapon)
  return weapon.id === 'drum' && run.weaponCasts % 3 === 0 ? 1 : weapon.interval
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
function offset(run, center, angle, distance) {
  const b = run.bounds
  const r = distance * run.spellReach
  return {
    x: clamp(center.x + Math.cos(angle) * r, b.ex, b.ex2),
    y: clamp(center.y + Math.sin(angle) * r, b.ey, b.ey2),
  }
}

// Calculate aim before trying to reserve a fan. Until the cast succeeds,
// this plan must have no side effects, including advancing surge counters.
export function planWeapon(run, target, boltSpeed) {
  const weapon = weaponFor(run.hero, run.weapon)
  const cast = (run.weaponCasts ?? 0) + 1
  const p = run.player
  const facing = Math.atan2(target.y - p.y, target.x - p.x)
  let origin
  if (weapon.id === 'rift') {
    const distance = Math.hypot(target.x - p.x, target.y - p.y) / run.spellReach
    origin = offset(run, p, facing, Math.min(520, distance + 108))
  } else if (weapon.id === 'hawk') {
    // With an enemy at the player's feet, a full-width crossbow shot
    // arrived too late to defend the caster. Fold the wing inward.
    const gap = Math.hypot(target.x - p.x, target.y - p.y)
    const flank = run.campaign ? clamp((gap * 0.7) / run.spellReach, 35, 124) : 124
    origin = offset(run, p, facing + Math.PI / 2, cast % 2 ? -flank : flank)
  } else if (weapon.id === 'lantern') {
    origin = offset(run, p, ((cast % 6) * Math.PI) / 3, 86)
  } else if (weapon.id === 'tonfa') {
    origin = offset(run, p, facing + Math.PI / 2, cast % 2 ? -18 : 18)
  }
  const x = target.x - (origin ?? p).x
  const y = target.y - (origin ?? p).y
  const travel = Math.min(0.48, Math.sqrt(x * x + y * y) / (boltSpeed * weapon.speed))
  let angle = Math.atan2(y + target.vy * travel, x + target.vx * travel)
  if (weapon.id === 'fan' && run.mods.fork) {
    const count = run.mods.fork + 2
    const half = ((count - 1) / 2) * fanSpacing(weapon, count)
    angle += cast % 2 ? -half : half
  }
  return { weapon, cast, target, origin, angle, facing }
}

export const fanSpacing = (weapon, count) => Math.min(0.24, 1.65 / count) * (weapon?.spread ?? 1)

// Area pulses use a private broad-phase result. Damage may trigger secondary
// explosions that query the grid again. Never recurse back into a weapon.
function area(run, center, r, affect) {
  for (const e of run.targets(center.x, center.y, r, (run.weaponTargets ??= []))) {
    if (e.hp <= 0 || (e.x - center.x) ** 2 + (e.y - center.y) ** 2 > (r + e.r) ** 2) continue
    affect(e)
  }
}
const isBoss = (e) => ['knight', 'king', 'moth', 'dragon'].includes(e.type)

function sweep(run, angle, span, damage, color, chill = false) {
  const p = run.player
  const r = span * run.spellReach
  const dx = Math.cos(angle),
    dy = Math.sin(angle)
  run.emit('cleave', p, { r, angle, color })
  area(run, p, r, (e) => {
    if (dx * (e.x - p.x) + dy * (e.y - p.y) < 0) return
    if (chill) e.chill = e.slow = Math.max(1.3, e.slow, e.chill)
    run.damage(e, damage, color)
  })
}
function strike(run, from, to, color, power) {
  run.emit('arc', from, { tx: to.x, ty: to.y, color })
  run.damage(to, power, color)
}
function arrowLine(run, angle, color) {
  const p = run.player
  const length = 540 * run.spellReach
  const dx = Math.cos(angle),
    dy = Math.sin(angle)
  const end = offset(run, p, angle, 540)
  run.emit('arc', p, { tx: end.x, ty: end.y, color })
  const middle = offset(run, p, angle, 270)
  for (const e of run.targets(middle.x, middle.y, length / 2 + 10)) {
    if (e.hp <= 0) continue
    const x = e.x - p.x,
      y = e.y - p.y
    const along = x * dx + y * dy
    if (along >= 0 && along <= length && Math.abs(x * dy - y * dx) <= e.r + 10)
      run.damage(e, 24, color)
  }
}

// Use the same collision-safe push as regular knockback and Singularity.
export function finishWeapon(run, attack, push) {
  const { weapon, cast, origin, target, facing } = attack
  run.weaponCasts = cast
  const { color, id } = weapon
  const { player: p, awakened } = run
  const reach = run.spellReach
  const third = cast % 3 === 0
  const fourth = cast % 4 === 0
  switch (id) {
    case 'astrolabe':
      if (awakened && fourth) {
        const r = 87 * reach
        run.emit('lightning', target, { color, r })
        area(run, target, r, (e) => run.damage(e, 29, color))
      }
      break
    case 'sundial':
      if (third) {
        const r = 124 * reach
        for (const center of awakened ? [p, target] : [p]) {
          run.emit('skillPulse', center, { hero: 'knightess', color, angle: facing, r })
          area(run, center, r, (e) => run.damage(e, 18, color))
        }
      }
      break
    case 'rift':
      run.emit('gate', origin, { rune: 'vortex', color, angle: attack.angle })
      if (awakened && third) {
        const r = 151 * reach
        run.emit('vortex', origin, { color, r })
        area(run, origin, r, (e) => {
          push(run, e, (origin.x - e.x) * 0.48, (origin.y - e.y) * 0.48)
          run.damage(e, 14, color)
        })
      }
      break
    case 'longbow':
      if (awakened && third) arrowLine(run, facing, color)
      break
    case 'briartrap':
      if (third) {
        const r = 93 * reach
        run.emit('skillPulse', target, { hero: 'ranger', color, angle: facing, r })
        area(run, target, r, (e) => {
          e.slow = Math.max(e.slow, 2.2)
          if (awakened) poison(e)
          run.damage(e, 11, color)
        })
      }
      break
    case 'hawk':
      run.emit('burst', origin, { rune: 'fork', angle: attack.angle, r: 39, color })
      if (awakened && cast % 2 === 0)
        strike(run, offset(run, p, facing - Math.PI / 2, 124), target, color, 23)
      break
    case 'maul':
      if (cast % 2 === 0) {
        const center = offset(run, p, facing, 68)
        const r = (awakened ? 127 : 84) * reach
        run.emit('burst', center, { rune: 'blast', color, r })
        area(run, center, r, (e) => {
          if (awakened) push(run, e, (e.x - p.x) * 0.32, (e.y - p.y) * 0.32)
          run.damage(e, 17, color)
        })
      }
      break
    case 'bulwark':
      if (third) {
        const r = 158 * reach
        const before = run.shots.length
        run.shots = run.shots.filter(
          (s) => !s.hostile || (s.x - p.x) ** 2 + (s.y - p.y) ** 2 > (r + s.r) ** 2,
        )
        const absorbed = before - run.shots.length
        run.emit('burst', p, { r, color })
        if (awakened) area(run, p, r, (e) => run.damage(e, 10 + 12 * absorbed, color))
      }
      break
    case 'glaive':
      if (cast % 2 === 0) {
        sweep(run, facing, 149, 14, color)
        if (awakened) sweep(run, facing + Math.PI, 149, 14, color)
      }
      break
    case 'fan':
      run.emit('burst', p, { rune: 'fork', r: 56, color, angle: attack.angle })
      if (awakened && third) sweep(run, facing, 193, 10, color, true)
      break
    case 'lantern':
      run.emit('skillPulse', origin, { hero: 'kitsune', color, r: 46, angle: attack.angle })
      if (awakened && fourth) layField(run, 'ember', target.x, target.y, 0.82)
      break
    case 'bell':
      if (third) {
        const r = 184 * reach
        run.emit('burst', p, { color, r })
        area(run, p, r, (e) => {
          e.slow = Math.max(e.slow, 1.8)
          if (awakened && !isBoss(e)) e.frozen = Math.max(e.frozen ?? 0, 0.42)
          run.damage(e, 9, color)
        })
      }
      break
    case 'tonfa':
      if (cast % 2 === 0 && (target.x - p.x) ** 2 + (target.y - p.y) ** 2 <= (160 * reach) ** 2) {
        const charged = awakened && p.cooldown > 0
        strike(run, origin, target, color, charged ? 36 : 12)
        if (charged) run.emit('lightning', target, { color, r: 45 })
      }
      break
    case 'drum':
      if (third) {
        const r = 91 * reach
        run.emit('lightning', target, { color, r })
        area(run, target, r, (e) => run.damage(e, 12, color))
        if (awakened) p.cooldown = Math.max(0, p.cooldown - 0.5)
      }
      break
    case 'needle':
      if (third) {
        strike(run, p, target, color, 14)
        // Start the jumping arc on the struck enemy, not at the player.
        const seen = new Set([target.id])
        let from = target
        for (let i = 1; i < (awakened ? 5 : 2); i++) {
          const next = run.nearest(from.x, from.y, seen, (awakened ? 240 : 150) * reach)
          if (!next) break
          strike(run, from, next, color, 14)
          seen.add(next.id)
          from = next
        }
      }
      break
  }
}
