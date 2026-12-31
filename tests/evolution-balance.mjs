// Replay a single saved level 10 hand through a stationary five-second
// target range. Measure both a full volley and that same volley with the
// fourth-cast component off. Enemy movement and the director are disabled.
import assert from 'node:assert/strict'
import { Campaign } from '../src/campaign.js'
import { advance, chooseEvolution, learn, setModifiers, xpCost } from '../src/progression.js'
import { MODS } from '../src/modifiers.js'
import { evolutionIds } from '../src/evolutionCatalog.js'
import { castWeapon } from '../src/spellcraft.js'
import { tickElements } from '../src/elements.js'
import { awakenedStar } from '../src/weapons.js'

const hist = Object.fromEntries(
  Object.keys(MODS)
    .filter((id) => MODS[id].rarity === 'rare')
    .map((id) => [id, [0, 0]]),
)
for (let i = 0; i < 1000; i++) {
  const run = new Campaign(1 + Math.round((i * 999998) / 999))
  for (let level = 2; level <= 5; level++) {
    run.xp = xpCost(run.level)
    const { choices } = advance(run)
    if (level === 5) {
      hist[choices[0]][0]++
      hist[choices[1]][1]++
      assert.equal(MODS[choices[2]].rarity, 'normal')
    } else learn(run, choices[0])
  }
}
console.log('Rare frequencies, first and second position')
console.table(hist)

const paths = ['off', 'original', ...evolutionIds]
const builds = {
  base: { fork: 1, velocity: 1 },
  return: { fork: 1, pierce: 1, recall: 1, blast: 2 },
  conductor: { fork: 1, chain: 5, toxin: 1, homing: 1 },
  fire: { fork: 1, ember: 5, toxin: 1, echo: 1, mirror: 1 },
  frost: { fork: 1, blast: 2, frost: 3, ember: 1, absolute: 1 },
  gravity: { fork: 2, blast: 1, recall: 1, pierce: 1, singularity: 1 },
  mythic: { fork: 2, blast: 1, chain: 2, recall: 1, echo: 1, mirror: 1, magnify: 3 },
}
const seeds = [2100, 2101, 2102, 2103, 2104, 2105]
function boundary(seed) {
  const run = new Campaign(seed)
  run.level = 9
  run.xp = xpCost(9)
  run.weaponCasts = 19
  const hand = advance(run)
  learn(run, hand.choices[1])
  return JSON.parse(JSON.stringify(run.saveCampaign()))
}
function range(save, path, scene, build) {
  const run = Campaign.loadCampaign(save)
  chooseEvolution(run, path === 'original' || path === 'off' ? 'starcaller' : path)
  // The controls differ only in whether this release also lands a star.
  if (path === 'off' || path === 'original') {
    run.evolution = null
    run.awakened = path === 'original'
  }
  setModifiers(run, builds[build])
  if (build === 'mythic') {
    run.rewards.relics = ['gate', 'comet']
    run.rewards.ranks = { gate: 1, comet: 1 }
  }
  run.sideSpells = null
  const x = scene === 'gate' ? 3630 : 1000
  const y = scene === 'gate' ? 2580 : 1100
  run.player.x = x - 310
  run.player.y = y
  const add = (dx, dy, type = 'archer') => {
    const e = run.spawn(type, x + dx, y + dy)
    e.hp = e.maxHp = 500000
    return e
  }
  const target = add(0, 0, scene === 'boss' ? 'knight' : 'archer')
  if (scene === 'pack') {
    for (let i = 1; i <= 12; i++) {
      const a = run.seed * 0.1 + 2.39996 * i
      add(Math.cos(a) * 42 * Math.sqrt(i), Math.sin(a) * 42 * Math.sqrt(i))
    }
  }
  if (scene === 'line') for (let i = 1; i < 6; i++) add(184 * i, ((run.seed + i) % 5) * 22)
  if (scene === 'gate') {
    add(160, 0)
    add(-18, 106)
    add(-25, -123)
    add(50, 143)
  }
  run.reindex()
  assert.ok(castWeapon(run, target))
  const opening = run.log.damage
  const dt = 1 / 60
  let high = 0
  for (let tick = 0; tick < 300; tick++) {
    run.time = run.elapsed = (tick + 1) * dt
    tickElements(run, dt)
    run.moveShots(dt)
    for (const e of run.enemies) {
      for (const key of ['slow', 'chill', 'frozen', 'freezeGuard'])
        if (e[key]) e[key] = Math.max(0, e[key] - dt)
    }
    high = Math.max(high, run.shots.length)
  }
  assert.equal(run.weaponCasts, 20)
  assert.equal(run.events.filter((e) => e.type === 'cast' && e.primary).length, 1)
  assert.equal(
    run.events.filter((e) => e.type === 'evolution').length,
    Number(evolutionIds.includes(path)),
  )
  assert.equal(
    run.events.filter((e) => e.type === 'gate' && e.rune === 'vortex').length,
    Number(build === 'mythic'),
  )
  assert.equal(run.events.filter((e) => e.type === 'skillMark').length, Number(build === 'mythic'))
  assert.ok(!run.rewards.strike)
  assert.ok(high <= 256)
  return { opening, high, total: run.log.damage, reactions: run.reactions }
}

const totals = {}
const means = {}
for (const scene of ['boss', 'pack', 'line', 'gate']) {
  const rows = {}
  for (const [name] of Object.entries(builds)) {
    const row = (rows[name] = {})
    for (const path of paths) {
      const samples = seeds.map((seed) => range(boundary(seed), path, scene, name))
      const mean = (key) => samples.reduce((n, v) => n + v[key], 0) / samples.length
      totals[scene + '/' + name + '/' + path] = samples
      row[path] = Math.round(mean('total'))
      const key = scene + '/' + path
      const average = (means[key] ??= { opening: 0, delta: 0, high: 0 })
      average.opening += mean('opening') / Object.keys(builds).length
      average.delta += (mean('total') - row.off) / Object.keys(builds).length
      average.high = Math.max(average.high, ...samples.map((s) => s.high))
    }
  }
  console.log('Five-second damage, scene', scene)
  console.table(rows)
}
console.table(
  Object.fromEntries(
    Object.entries(means).map(([id, row]) => [
      id,
      { ...row, opening: Math.round(row.opening), delta: Math.round(row.delta) },
    ]),
  ),
)
console.log(Object.values(totals).flat().length, 'accepted cast-20 releases')
for (const ember of [0, 5]) {
  for (const id of [null, 'pyromancer']) {
    const run = Campaign.loadCampaign(boundary(2100))
    chooseEvolution(run, 'pyromancer')
    run.evolution = id
    setModifiers(run, { ember })
    const target = run.spawn('archer', 1000, 1100)
    target.hp = target.maxHp = 10000
    run.reindex()
    awakenedStar(run, { cast: 4, target })
    for (let i = 0; i < 300; i++) tickElements(run, 1 / 60)
    console.log(
      'Isolated fourth cast, stationary target, Ember ' + ember,
      id ?? 'original',
      run.log.damage,
    )
  }
}
