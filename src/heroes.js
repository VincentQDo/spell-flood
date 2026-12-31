import { crownPulse, winterHalo } from './relicCombat.js'
import { encounterView, outside } from './arrivals.js'
import { castCraft } from './spellcraft.js'

// The pair field identifies a starting modifier preset and preserves old
// save identity. Combat reads the complete set of acquired ranks.
export const HEROES = {
  hero: {
    name: 'Orin',
    title: 'Astral Mage',
    color: '#c59aff',
    passive: 'Perfect dodges recharge Starfall by 2s.',
    skill: 'Starfall',
    desc: 'Fire three spell rings. Disable visible crab shields for 4s.',
    pair: ['fork', 'recall'],
    cooldown: 10,
  },
}

const TAU = 2 * Math.PI
// Simulation time drives every pulse. Pausing the scene suspends summons,
// targeting and recharge together, without any outstanding wall-clock timers.
export const TIMING = {
  hero: { duration: 0.75, radius: 104, at: [0, 0.25, 0.5] },
}

export function resetSkill(run) {
  run.skill = 0
  run.skillCD = HEROES[run.hero].cooldown
  run.skillActive = 0
  run.skillIndex = 0
  run.spirits = []
  run.marks = []
}

function pulse(run, index) {
  const { hero, player: p } = run
  const { color } = HEROES[hero]
  const r = TIMING[hero].radius * run.spellReach
  const flash = (from, angle = 0) => run.emit('skillPulse', from, { hero, color, r, angle, index })

  if (hero === 'hero') {
    const enemy = run.weaponTarget()
    const angle = enemy ? Math.atan2(enemy.y - p.y, enemy.x - p.x) : Math.atan2(p.dy, p.dx)
    const origin = angle + (index * TAU) / 18
    flash(p, origin)
    if (run.mods) castCraft(run, origin, p, 6)
    else
      for (let i = 0; i < 6; i++) {
        run.projectile('bolt', p.x, p.y, origin + (i * TAU) / 6, run.runes)
      }
  }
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
  // Starfall disrupts the field through the front line, even when no
  // bolt can reach the crab. Slow is already stored in live checkpoints.
  if (run.grid?.warders.length) {
    const view = encounterView(run)
    for (const crab of run.grid.warders) {
      if (crab.hp > 0 && !crab.approaching && !outside(view, crab.x, crab.y, 0))
        crab.slow = Math.max(4, crab.slow)
    }
  }
  if (run.rewards?.ranks?.halo) winterHalo(run)
  tickSkill(run, 0)
  return true
}

export function tickSkill(run, dt) {
  run.skill = run.skill - dt < 1e-8 ? 0 : run.skill - dt
  if (run.skillActive <= 0) return
  const { duration, at } = TIMING[run.hero]
  run.skillActive = run.skillActive - dt < 1e-8 ? 0 : run.skillActive - dt
  const elapsed = duration - run.skillActive
  while (run.skillIndex < at.length && elapsed + 1e-8 >= at[run.skillIndex]) {
    pulse(run, run.skillIndex++)
  }
  if (run.skillActive === 0) {
    if (run.rewards?.ranks?.crown && run.skillIndex === 3) {
      run.skillIndex++
      crownPulse(run)
    }
    run.spirits = []
  }
}
