import { Campaign } from '../../src/campaign.js'
import { rewardCard, rewardDamage } from '../../src/rewards.js'
import { routeChoices, routes as routeCatalog } from '../../src/routes.js'

// A disposable hunt for the reference panel. No saved run, profile or claims.
export function scenario(wave) {
  if (wave !== 3 && wave !== 12) throw new RangeError('Choose wave 3 or 12')
  const run = new Campaign(777)
  run.wave = wave - 1
  run.startWave()
  run.rewards.receipt = 'study'
  run.rewards.bounties = wave / 3 - 1
  if (wave === 12) {
    run.rewards.relics = ['comet', 'path', 'crown']
    run.rewards.ranks = { comet: 1, path: 1, crown: 1 }
  }

  // Measure the automatic payout before the clear adds its own score and heal.
  run.bossSpawns = 1
  run.kills = run.killGoal + 1
  run.rerolls = 2
  const { score, rerolls } = run
  run.bossDefeated(run.schedule[run.huntIndex])
  const payout = {
    score: run.score - score,
    reroll: run.rerolls - rerolls,
    total: Math.round((rewardDamage(run) - 1) * 100),
  }
  run.clearWave()

  // Leave the original seeded hand intact for wavePanel. Only the mock uses these cards.
  const ids = wave === 3 ? ['comet', 'gate'] : run.rewards.relics
  const cards = ids.map((id) => rewardCard(run, id))
  const routes = routeChoices(run.seed, wave).map((id) => {
    const { name, hint } = routeCatalog[id]
    return { id, name, hint }
  })
  return { run, cards, routes, payout }
}
