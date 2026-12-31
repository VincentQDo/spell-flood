// Compare a center route through the first hunt and level 10. For a tagged
// control copy this file and campaign-policy.mjs to the 2.10.0 checkout.
import { Campaign } from '../src/campaign.js'
import * as cards from '../src/progression.js'
import { phoneFrame } from '../src/viewport.js'
import { input, choose, settle } from './campaign-policy.mjs'

const dt = 1 / 60
const count = Number(process.argv[2] || 32)
function attempt(seed, broad) {
  const run = new Campaign(seed)
  run.frame = phoneFrame(390, 844)
  let bossTime = 0,
    levelTime = null,
    picks,
    hand,
    cleared = false
  for (let i = 0; i < 60 * 300; i++) {
    if (!run.skill && run.weaponTarget()) run.useSkill()
    run.step(dt, input(run, 'evade'))
    if (run.wave === 3 && run.boss && !run.boss.approaching) bossTime += dt
    cards.collectXP(run, dt)
    run.events.length = 0
    while (run.offer || run.evolutionPending) {
      if (run.evolutionPending) cards.chooseEvolution(run, 'starcaller')
      else {
        if (run.level === 5) hand = run.offer.choices
        if (run.level === 10) levelTime = run.elapsed
        cards.learn(run, broad ? run.offer.choices[0] : choose(run.offer))
      }
    }
    if (run.status === 'dead') break
    if (run.status === 'reward') {
      if (run.wave === 3) cleared = true
      settle(run, 'defense')
      if (run.wave === 3) picks = ['recall', 'pierce', 'blast'].filter((id) => run.mods[id] > 0)
    }
    if (cleared && levelTime) break
  }
  return { seed, cleared, picks, hand, bossTime, levelTime, dead: run.status === 'dead' }
}
const mean = (values) => +(values.reduce((sum, v) => sum + v, 0) / values.length).toFixed(2)
for (const policy of ['broad', 'combo']) {
  const attempts = Array.from({ length: count }, (_, i) => attempt(2100 + i, policy === 'broad'))
  console.log(policy, {
    count,
    enteringWave3: attempts.filter((a) => a.picks).length,
    ...Object.fromEntries(
      ['recall', 'pierce', 'blast'].map((id) => [
        id,
        attempts.filter((a) => a.picks?.includes(id)).length,
      ]),
    ),
    defeated: attempts.filter((a) => a.dead).length,
    timeouts: attempts.filter((a) => !a.dead && (!a.levelTime || !a.cleared)).length,
    cleared: attempts.filter((a) => a.cleared).length,
    bossSeconds: mean(attempts.filter((a) => a.cleared).map((a) => a.bossTime)),
    level10: attempts.filter((a) => a.levelTime).length,
    levelSeconds: mean(attempts.filter((a) => a.levelTime).map((a) => a.levelTime)),
  })
}
