// Usage: node tests/fixtures/freeze-2.10.mjs <4f8c8fc> <b346730> <2.8.0>
// Use independent clean source directories. The campaigns are synthetic,
// use only local simulation, and write no live player or deployment data.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

assert.ok(process.argv[4], 'Provide 2.10, 2.9.1 and 2.8 worktree paths')
const from = (path, file) => import(pathToFileURL(resolve(path, file)))
const old = (name) => from(process.argv[2], 'src/' + name + '.js')
const { input, choose, settle } = await from(process.argv[2], 'tests/campaign-policy.mjs')
const { Campaign } = await old('campaign')
const { claimReward, setSandboxMythics } = await old('rewards')
const { learn, enableProgress, collectXP } = await old('progression')
const { phoneFrame } = await old('viewport')
const { snapshot, restore } = await old('saves')
const { Wildlands } = await old('wildlands')
const { tickSites } = await old('sites')
const { CombatLog } = await old('report')
const fixtures = {}
function capture(name, run) {
  const item = JSON.parse(JSON.stringify(snapshot(run)))
  restore(run.sandbox ? 'sandbox' : 'save', item)
  fixtures[name] = item
}

const dt = 1 / 60
// Play the original controller all the way through wave 15. The last
// Mythic and Continue are separate decisions with one shared receipt.
const run = new Campaign(2100)
run.frame = phoneFrame(390, 844)
assert.equal(run.finalWave, 15)
assert.equal(run.rules, undefined)
while (run.wave <= 15) {
  while (run.status === 'playing' && run.time < 210) {
    if (!run.skill && run.weaponTarget()) run.useSkill()
    run.step(dt, input(run, 'evade'))
    collectXP(run, dt)
    run.events.length = 0
    if (run.wave === 1 && run.kills >= 4 && !run.offer && !fixtures.live) capture('live', run)
    if (run.wave === 3 && run.boss && !run.boss.approaching && !fixtures.duel) capture('duel', run)
    while (run.offer) {
      if (run.offer.kind === 'level' && !fixtures.level) capture('level', run)
      learn(run, choose(run.offer))
    }
  }
  assert.equal(run.status, 'reward')
  if (run.wave === 3) capture('bounty', run)
  if (run.wave === 15) {
    capture('refinement', run)
    assert.ok(claimReward(run, run.rewards.pending.choices[0]))
    capture('victory', run)
    assert.ok(claimReward(run, 'continue'))
    capture('endless', run)
  } else {
    settle(run)
    if (run.wave === 4) capture('claimed', run)
    if (run.wave === 10) capture('three', run)
  }
}
for (const key of ['live', 'duel', 'level']) assert.ok(fixtures[key])

// Complete original shrine circuit with both boon flags and healing timer.
const journey = new Campaign(2118)
journey.pacts = ['iron', 'crosswind']
for (const site of journey.sites) {
  Object.assign(journey.player, { x: site.x, y: site.y })
  tickSites(journey, dt)
}
capture('shrines', journey)

const sandbox = new Wildlands({ seed: 1122, immortal: true, population: 200 })
sandbox.log = new CombatLog()
enableProgress(sandbox, { fork: 4, frost: 3, blast: 5, recall: 1 })
setSandboxMythics(sandbox, ['crown', 'halo', 'path'])
for (let i = 0; i < 80; i++) sandbox.step(dt, { x: 1, y: 0 })
capture('sandbox', sandbox)
for (const [path, name] of [
  [process.argv[3], 'timed'],
  [process.argv[4], 'nine'],
]) {
  const { Campaign: Legacy } = await from(path, 'src/campaign.js')
  const { snapshot: save } = await from(path, 'src/saves.js')
  const legacy = new Legacy(771)
  for (let i = 0; i < 130; i++) legacy.step(dt, { x: 0, y: 1 })
  fixtures[name] = save(legacy)
  restore('save', fixtures[name])
}
writeFileSync(new URL('saves-2.10.json.gz', import.meta.url), gzipSync(JSON.stringify(fixtures)))
