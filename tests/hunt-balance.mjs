import { chooseEvolution } from '../src/progression.js'
// Run with "node tests/hunt-balance.mjs 2100 40" for 40 independent
// campaigns. Use the same motion and rewards as pressure-campaign.mjs.
import { Campaign } from '../src/campaign.js'
import { input, choose, settle } from './campaign-policy.mjs'
import { collectXP, learn } from '../src/progression.js'
import { phoneFrame } from '../src/viewport.js'
import { encounterView, outside } from '../src/arrivals.js'
const dt = 1 / 60
function play(seed) {
  const run = new Campaign(seed)
  run.frame = phoneFrame(390, 844)
  const rows = []
  for (let wave = 1; wave <= run.finalWave; wave++) {
    let blank = 0,
      away = 0,
      fighting = 0,
      gate = 0
    const start = run.kills
    while (run.status === 'playing' && run.time < 210) {
      if (!run.skill && run.weaponTarget()) run.useSkill()
      run.step(dt, input(run, 'evade'))
      collectXP(run, dt)
      run.events.length = 0
      while (run.offer || run.evolutionPending) {
        if (run.evolutionPending) chooseEvolution(run, 'starcaller')
        else learn(run, choose(run.offer))
      }
      if (!gate && run.waveKills >= run.killGoal) gate = run.time
      const v = encounterView(run),
        boss = run.boss
      if (!run.weaponTarget()) blank += dt
      if (boss && !boss.approaching) {
        fighting += dt
        if (outside(v, boss.x, boss.y, 0)) away += dt
      }
    }
    const seconds = (n) => Math.round(n * 100) / 100
    rows.push({
      wave,
      kills: run.kills - start,
      clear: run.status === 'reward',
      time: seconds(run.time),
      hits: run.waveHits,
      level: run.level,
      gate: seconds(gate),
      blank: seconds(blank),
      fighting: seconds(fighting),
      away: seconds(away),
      status: run.status,
    })
    if (run.status !== 'reward') break
    settle(run)
  }
  return { seed, rows }
}
const first = Number(process.argv[2] ?? 2100),
  count = Number(process.argv[3] ?? 1)
for (let i = 0; i < count; i++) console.log(JSON.stringify(play(first + i)))
