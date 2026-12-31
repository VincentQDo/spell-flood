// Hold the save fixed at each branch point. The paired arms select different
// routes or fourth casts, then use the exact same policy for all other choices.
import assert from 'node:assert/strict'
import { Campaign } from '../src/campaign.js'
import { learn, collectXP, chooseEvolution } from '../src/progression.js'
import { input, choose, settle } from './campaign-policy.mjs'
import { rewardOffer, claimReward } from '../src/rewards.js'
import { evolutionIds } from '../src/evolutionCatalog.js'
import { phoneFrame } from '../src/viewport.js'
import { PACTS } from '../src/pacts.js'
import { wallHit } from '../src/terrain.js'
const dt = 1 / 60
const log = (data) => console.log(JSON.stringify(data))
const copy = (run) => Campaign.loadCampaign(structuredClone(run.saveCampaign()))
function play(
  run,
  label,
  { evolution = 'starcaller', track = false, end = 15, style = 'evade', weak = false } = {},
) {
  run.frame = phoneFrame(390, 844)
  const start = run.elapsed,
    hp = run.player.hp,
    kills = run.kills,
    damage = run.log.damage,
    level = run.level,
    firstWave = run.wave
  const rows = []
  let hits = 0,
    covered = 0,
    boss = 0,
    untilTarget
  for (; run.wave <= end;) {
    while (run.status === 'playing' && run.time < 210) {
      const target = run.weaponTarget()
      if (!run.skill && target) run.useSkill()
      if (target) untilTarget ??= run.elapsed - start
      if (run.boss && !run.boss.approaching) boss += dt
      if (
        run.enemies.some(
          (e) =>
            !e.approaching &&
            e.type === 'archer' &&
            wallHit(e.x, e.y, run.player.x, run.player.y, 0),
        )
      )
        covered += dt
      run.step(dt, input(run, style))
      collectXP(run, dt)
      run.events.length = 0
      while (run.offer || run.evolutionPending) {
        if (run.evolutionPending) {
          if (track) {
            for (const id of evolutionIds) {
              const fork = copy(run)
              assert(chooseEvolution(fork, id))
              play(fork, 'rod:' + id, { evolution: id })
            }
          }
          assert(chooseEvolution(run, evolution))
        } else {
          const id = weak
            ? ['agility', 'quickstep', 'velocity', 'vitality', 'magnify'].find((id) =>
                run.offer.choices.includes(id),
              )
            : null
          assert(learn(run, id ?? choose(run.offer)))
        }
      }
    }
    hits += run.waveHits
    rows.push([run.wave, run.player.hp, run.waveHits, Math.round(run.time * 10) / 10, run.route])
    if (run.status !== 'reward' || run.wave === end) break
    if (track && run.wave % 3 === 0 && run.wave < 15) {
      assert(claimReward(run, rewardOffer(run).choices[0]))
      const offer = rewardOffer(run)
      assert.equal(offer.kind, 'route')
      for (const id of offer.choices) {
        const fork = copy(run)
        assert(claimReward(fork, id))
        play(fork, 'route:' + id, { end: run.wave + 3 })
      }
    }
    settle(run, 'defense', end > 15)
  }
  const secs = run.elapsed - start
  log({
    label,
    seed: run.seed,
    pacts: run.pacts,
    difficulty: run.difficulty,
    firstWave,
    end,
    rows,
    hp,
    hits,
    seconds: secs,
    levelGain: run.level - level,
    damage: run.log.damage - damage,
    kpm: ((run.kills - kills) * 60) / secs,
    cover: covered,
    boss,
    untilTarget,
    evolution: run.evolution,
    reason: run.status === 'dead' ? run.lastHit : null,
    outcome: run.status === 'playing' ? 'timeout' : run.status === 'reward' ? 'clear' : run.status,
  })
}
const ids = Object.keys(PACTS)
const mode = process.argv[2]
if (mode === 'split') {
  for (const seed of [2100, 2101, 2102, 2103, 2104, 2105])
    play(new Campaign(seed), 'split', { track: true })
} else if (mode === 'pacts') {
  for (let mask = 0; mask < 16; mask++) {
    const run = new Campaign(2100)
    run.pacts = ids.filter((_, i) => mask & (1 << i))
    play(run, 'pacts')
  }
  for (const difficulty of ['relaxed', 'normal', 'hard']) {
    for (const style of ['orbit', 'evade']) play(new Campaign(2100, difficulty), style, { style })
    play(new Campaign(2100, difficulty), 'weak', { weak: true })
  }
  for (const seed of [2100, 2102]) play(new Campaign(seed, 'relaxed'), 'endless', { end: 35 })
} else throw Error('Use split or pacts')
