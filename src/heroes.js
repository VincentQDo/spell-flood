import { castCraft, skillHit } from './spellcraft.js'

// The pair field identifies a starting modifier preset and preserves old
// save identity. Combat reads the complete set of acquired ranks.
export const HEROES = {
  hero: {
    name: 'Orin',
    title: 'Astral Mage',
    color: '#c59aff',
    passive: 'Perfect dodges recharge Starfall by 2s.',
    skill: 'Starfall',
    desc: 'Fire three rotating rings of your full spell.',
    pair: ['fork', 'recall'],
    cooldown: 10,
  },
  ranger: {
    name: 'Briar',
    title: 'Elven Archer',
    color: '#64f7a9',
    passive: 'Deal 25% more damage beyond 240 pixels.',
    skill: 'Thorn Rain',
    desc: 'Strike five areas with slowing arrows and spell volleys.',
    pair: ['pierce', 'fork'],
    cooldown: 9,
  },
  knightess: {
    name: 'Valka',
    title: 'Sun Paladin',
    color: '#ffd469',
    passive: 'Gain one extra heart.',
    skill: 'Sunward',
    desc: 'Block damage for 3s. Three spell pulses clear arrows.',
    pair: ['blast', 'orbit'],
    cooldown: 13,
  },
  kitsune: {
    name: 'Yuzu',
    title: 'Fox Mage',
    color: '#ff92c6',
    passive: 'Dash recharges 20% sooner.',
    skill: 'Foxfire',
    desc: 'Summon two spirits that cast your full spell for 4s.',
    pair: ['vortex', 'frost'],
    cooldown: 12,
  },
  tempest: {
    name: 'Raik',
    title: 'Storm Monk',
    color: '#64edff',
    passive:
      'Move 15% faster. Moving hits build Momentum for up to +25% attack speed. Dash for a stronger strike.',
    skill: 'Tempest',
    desc: 'Refresh dash. Fire three volleys and arc through eight foes.',
    pair: ['chain', 'recall'],
    cooldown: 10,
  },
}

const TAU = 2 * Math.PI
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const alive = (e) => e.hp > 0

// Simulation time drives every pulse. Pausing the scene suspends summons,
// targeting and recharge together, without any outstanding wall-clock timers.
export const TIMING = {
  hero: { duration: 0.75, radius: 104, at: [0, 0.25, 0.5] },
  ranger: { duration: 0.8, radius: 84, at: [0.55] },
  knightess: { duration: 3, radius: 155, at: [0, 1, 2] },
  kitsune: { duration: 4, radius: 72, at: [0, 1, 2, 3] },
  tempest: { duration: 1, radius: 48, at: [0, 0.35, 0.7] },
}

export function resetSkill(run) {
  run.skill = 0
  run.skillCD = HEROES[run.hero].cooldown
  run.skillActive = 0
  run.skillIndex = 0
  run.spirits = []
  run.marks = []
}

function markTargets(run) {
  const { player: p, hero } = run
  const used = new Set()
  const { color } = HEROES[hero]
  const { at, radius } = TIMING[hero]
  const r = radius * run.spellReach
  const b = run.bounds
  for (let i = 0; i < 5; i++) {
    const target = run.nearest(p.x, p.y, used)
    let point
    if (target) {
      used.add(target.id)
      // Lead moving targets, but never chase them after the mark is placed.
      point = {
        x: clamp(target.x + 0.4 * target.vx, b.ex, b.ex2),
        y: clamp(target.y + 0.4 * target.vy, b.ey, b.ey2),
      }
    } else {
      // When fighting a lone boss, spread the remaining shots around it.
      const anchor = used.size ? run.marks[0] : p
      const angle = ((i - used.size) * TAU) / (5 - used.size)
      point = {
        x: clamp(anchor.x + 110 * run.spellReach * Math.cos(angle), b.ex, b.ex2),
        y: clamp(anchor.y + 110 * run.spellReach * Math.sin(angle), b.ey, b.ey2),
      }
    }
    run.marks.push(point)
    run.emit('skillMark', point, { hero, color, r, duration: at[0] })
  }
}

function moveSpirits(run, elapsed) {
  const p = run.player
  const r = TIMING.kitsune.radius * run.spellReach
  for (let i = 0; i < run.spirits.length; i++) {
    const s = run.spirits[i]
    s.angle = elapsed * 2.5 + Math.PI * i
    s.x = p.x + r * Math.cos(s.angle)
    s.y = p.y + r * Math.sin(s.angle)
  }
}

function pulse(run, index) {
  const { hero, player: p } = run
  const { color } = HEROES[hero]
  const r = TIMING[hero].radius * run.spellReach
  const flash = (from, angle = 0) => run.emit('skillPulse', from, { hero, color, r, angle, index })

  if (hero === 'hero') {
    const enemy = run.nearest(p.x, p.y)
    const angle = enemy ? Math.atan2(enemy.y - p.y, enemy.x - p.x) : Math.atan2(p.dy, p.dx)
    const origin = angle + (index * TAU) / 18
    flash(p, origin)
    if (run.mods) castCraft(run, origin, p, 6)
    else
      for (let i = 0; i < 6; i++) {
        run.projectile('bolt', p.x, p.y, origin + (i * TAU) / 6, run.runes)
      }
  } else if (hero === 'ranger') {
    for (const mark of run.marks) {
      flash(mark)
      for (const e of run.targets(mark.x, mark.y, r)) {
        if (e.hp <= 0 || Math.hypot(e.x - mark.x, e.y - mark.y) > r + e.r) continue
        skillHit(run, e, 47, color, mark)
        e.slow = Math.max(e.slow, 2.5)
      }
      if (run.mods) {
        const target = run.nearest(mark.x, mark.y)
        const angle = target
          ? Math.atan2(target.y - mark.y, target.x - mark.x)
          : Math.atan2(mark.y - p.y, mark.x - p.x)
        castCraft(run, angle, mark)
      }
    }
    run.marks = []
  } else if (hero === 'knightess') {
    flash(p)
    const inside = (obj) => Math.hypot(obj.x - p.x, obj.y - p.y) <= r + obj.r
    let deflections = 0
    run.shots = run.shots.filter((s) => {
      if (!s.hostile || !inside(s)) return true
      // Sample a few actual contacts, regardless of how many arrows were cleared.
      if (deflections++ < 4) run.emit('deflect', s, { hero, color, r: 42 })
      return false
    })
    for (const e of run.targets(p.x, p.y, r)) if (inside(e)) skillHit(run, e, 54, color, p)
    if (run.mods) castCraft(run, Math.atan2(p.dy, p.dx) + (index * TAU) / 12, p, 4)
  } else if (hero === 'kitsune') {
    const used = new Set()
    for (const [i, s] of run.spirits.entries()) {
      const enemy = run.nearest(s.x, s.y, used) || run.nearest(s.x, s.y)
      if (enemy) used.add(enemy.id)
      const angle = enemy ? Math.atan2(enemy.y - s.y, enemy.x - s.x) : s.angle
      flash(s, angle)
      if (run.mods) castCraft(run, angle, s)
      else run.projectile('bolt', s.x, s.y, angle, i === 0 ? run.runes : [...run.runes].reverse())
    }
  } else if (hero === 'tempest') {
    const used = new Set()
    let from = p,
      aim = Math.atan2(p.dy, p.dx)
    for (let i = 0; i < 8; i++) {
      const enemy = run.nearest(from.x, from.y, used, i === 0 ? Infinity : 360 * run.spellReach)
      if (!enemy) break
      used.add(enemy.id)
      run.emit('arc', from, { tx: enemy.x, ty: enemy.y, color })
      flash(enemy, Math.atan2(enemy.y - from.y, enemy.x - from.x))
      if (i === 0) aim = Math.atan2(enemy.y - p.y, enemy.x - p.x)
      skillHit(run, enemy, 38, color, from)
      from = enemy
    }
    if (run.mods) castCraft(run, aim, p)
  }
  // A skill can also fire between simulation ticks. Remove defeated attackers
  // before the next contact pass, including any pending charge telegraphs.
  run.enemies = run.enemies.filter(alive)
}

export function activateSkill(run) {
  if (run.status !== 'playing' || run.player.hp <= 0 || run.skill > 0) return false
  const { hero, player: p } = run
  const { duration, radius } = TIMING[hero]
  const r = radius * run.spellReach
  run.skill = run.skillCD
  run.skillActive = duration
  run.skillIndex = 0
  run.emit('skill', p, { hero, color: HEROES[hero].color, r, duration })
  if (hero === 'ranger') markTargets(run)
  if (hero === 'kitsune') run.spirits = [{}, {}]
  if (hero === 'tempest') {
    p.cooldown = 0
    p.buffered = false
  }
  tickSkill(run, 0)
  return true
}

export function tickSkill(run, dt) {
  run.skill = run.skill - dt < 1e-8 ? 0 : run.skill - dt
  if (run.skillActive <= 0) return
  const { duration, at } = TIMING[run.hero]
  run.skillActive = run.skillActive - dt < 1e-8 ? 0 : run.skillActive - dt
  const elapsed = duration - run.skillActive
  if (run.spirits.length) moveSpirits(run, elapsed)
  while (run.skillIndex < at.length && elapsed + 1e-8 >= at[run.skillIndex]) {
    pulse(run, run.skillIndex++)
  }
  if (run.skillActive === 0) run.spirits = []
}
