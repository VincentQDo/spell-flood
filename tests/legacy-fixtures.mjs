// Usage: node tests/legacy-fixtures.mjs /path/to/checkout-of-v2.2.1
// Only encounters manufactured by this script enter the regression fixtures.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
const base = process.argv[2]
assert.ok(base, 'Pass the old checkout as an argument')
assert.equal(JSON.parse(readFileSync(resolve(base, 'package.json'))).version, '2.2.1')
const old = (name) => import(pathToFileURL(resolve(base, 'src', name + '.js')))
const { Campaign } = await old('campaign')
const { Wildlands } = await old('wildlands')
const { advance, reroll, xpCost, setModifiers, enableProgress } = await old('progression')
const { snapshot, restore } = await old('saves')
const fixtures = {}
function add(name, run) {
  const save = JSON.parse(JSON.stringify(snapshot(run)))
  const slot = run.sandbox ? 'sandbox' : 'save'
  const restored = restore(slot, save)
  const { wave, status, score, player, rerolls } = restored
  fixtures[name] = {
    slot,
    save,
    expected: { wave, status, score, hp: player.hp, rerolls, offer: restored.offer },
  }
}
const bolt = new Campaign(290)
setModifiers(bolt, { fork: 1, recall: 1, frost: 1, ember: 1, chain: 1 })
for (let i = 0; i < 160 && !bolt.shots.some((s) => s.craft?.phase === 'back'); i++)
  bolt.step(1 / 60, {})
assert.ok(bolt.shots.some((s) => s.craft?.phase === 'back'))
add('recall', bolt)
const milestone = new Campaign(66)
milestone.level = 4
milestone.xp = xpCost(4)
advance(milestone)
assert.ok(reroll(milestone))
add('milestone', milestone)
for (const wave of [1, 3, 9, 11]) {
  const r = new Campaign(200 + wave)
  r.wave = wave
  r.time = 30
  r.elapsed = 30 * wave
  r.player.hp = 1
  if (wave === 3) {
    r.pacts = ['crosswind', 'drought']
    r.chests = 1
    r.xp = xpCost(1)
  }
  r.clearWave()
  advance(r)
  add({ 1: 'healed', 3: 'chest', 9: 'victory', 11: 'endless' }[wave], r)
}
const arena = new Wildlands({ seed: 287, legion: true })
enableProgress(arena)
add('sandbox', arena)
writeFileSync(
  new URL('./legacy-saves.json', import.meta.url),
  JSON.stringify(fixtures, null, 2) + '\n',
)
