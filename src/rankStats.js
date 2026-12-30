import { weaponInterval } from './weapons.js'
import { modRanks } from './modifiers.js'

export function setModifiers(run, ranks) {
  const max = run.player.maxHp
  run.mods = modRanks(ranks, run.hero)
  run.updateStats()
  const p = run.player
  // Drought forbids between-wave healing even when the maximum increases.
  const drought = run.status === 'reward' && run.pacts?.includes('drought')
  p.hp = Math.min(p.maxHp, p.hp + (drought ? 0 : Math.max(0, p.maxHp - max)))
  p.cooldown = Math.min(p.cooldown, p.dashCD)
  run.castInterval = run.castCD * weaponInterval(run) * (p.haste ? 0.68 : 1)
  run.cast = Math.min(run.cast, run.castInterval)
}
