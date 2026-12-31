import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, RUNES } from './sim.js'
import { Campaign } from './campaign.js'
import { equip } from './armory.js'
import { enableProgress, setModifiers } from './progression.js'
import { castCraft, tickCraft } from './spellcraft.js'
import { WEAPONS, weaponsFor, weaponFor } from './weapons.js'

function arena(id, awakened = true, ranks = {}) {
  const run = new Run(811, 'normal', WEAPONS[id].hero)
  enableProgress(run, ranks)
  Object.assign(run, { weapon: id, awakened })
  return run
}

function dummy(run, x, y = 0, type = 'brute') {
  const e = run.spawn(type, run.player.x + x, run.player.y + y)
  e.hp = e.maxHp = 2000
  return e
}

function fire(run, times = 1) {
  for (let i = 0; i < times; i++) assert.ok(run.castSpell(run.runes))
}

test('the only live weapon is the Moonwell Rod, including obsolete selections', () => {
  const rod = weaponFor('hero', 'astrolabe')
  assert.deepEqual(Object.keys(WEAPONS), ['astrolabe'])
  assert.equal(rod.power, 20)
  assert.equal(rod.interval, 1)
  assert.ok(RUNES[rod.art] && rod.description && rod.surge)
  for (const hero of ['hero', 'knightess', 'tempest', 'kitsune', 'ranger', 'constructor']) {
    assert.deepEqual(weaponsFor(hero), [rod])
    assert.equal(new Campaign(1, 'normal', hero).weapon, rod.id)
    for (const invalid of ['constructor', '__proto__', 'fan', 'sundial'])
      assert.equal(weaponFor(hero, invalid), rod)
  }
})

test('every trigger preserves all Fork, Mirror, Echo and Recall lanes, with one weapon beat', () => {
  const ranks = { fork: 5, echo: 1, mirror: 1, recall: 1, pierce: 1, blast: 5, velocity: 5 }
  for (const { id } of Object.values(WEAPONS)) {
    const run = arena(id, true, ranks)
    dummy(run, 220)
    fire(run)
    assert.equal(run.shots.length, 14, id)
    const primary = run.shots.slice()
    tickCraft(run, 0.3)
    assert.equal(run.shots.length, 28)
    for (const [i, first] of primary.entries()) {
      const second = run.shots[i + 14]
      assert.equal(first.craft.phase, 'out')
      assert.equal(first.craft.primary, id)
      assert.equal(second.craft.primary, undefined)
      for (const field of ['speed', 'r', 'x', 'y', 'vx', 'vy'])
        assert.equal(first[field], second[field])
      assert.equal(second.power, first.power * 0.6)
    }
    castCraft(run, Math.PI, run.player, 1, true)
    assert.equal(run.weaponCasts, 1)
    assert.ok(run.shots.slice(-14).every((s) => s.parry && s.power === 40))
    for (let tick = 0; tick < 160; tick++) run.moveShots(1 / 60)
    assert.ok(
      primary.every((shot) => shot.craft.phase === 'back'),
      id,
    )
    assert.equal(run.weaponCasts, 1)
  }
})

test('a full bolt pool blocks primary casts and their awakened stars', () => {
  const run = arena('astrolabe')
  assert.equal(run.castSpell(run.runes), false)
  const target = dummy(run, 100)
  run.hasRoom = () => false
  run.weaponCasts = 11
  assert.equal(run.castSpell(run.runes), false)
  assert.equal(run.weaponCasts, 11)
  assert.equal(target.hp, target.maxHp)
  assert.equal(run.shots.length, 0)
})

test('only a fourth successful primary drops the awakened star', () => {
  const rod = arena('astrolabe')
  const star = dummy(rod, 210)
  fire(rod, 3)
  assert.equal(star.hp, star.maxHp)
  castCraft(rod, 0, rod.player, 6)
  castCraft(rod, 0, rod.player, 1, true)
  assert.equal(star.hp, star.maxHp)
  assert.equal(rod.weaponCasts, 3)
  fire(rod)
  assert.equal(star.hp, star.maxHp - 29)
  assert.equal(rod.weaponCasts, 4)
})

test('the rod and its pending echo resume deterministically even at maximum velocity', () => {
  const copy = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
  for (const { id, hero } of Object.values(WEAPONS)) {
    const run = new Campaign(667, 'normal', hero)
    run.level = 10
    run.evolution = 'stormweaver'
    equip(run, { weapon: id })
    setModifiers(run, { echo: 1, fork: 2, blast: 3, velocity: 5, magnify: 5, recall: 1 })
    dummy(run, 225)
    run.weaponCasts = 11
    fire(run)
    const save = copy(run)
    const restored = Campaign.loadCampaign(save)
    assert.deepEqual(copy(restored), save)
    for (const game of [run, restored]) {
      tickCraft(game, 0.3)
      fire(game)
    }
    assert.deepEqual(copy(restored), copy(run), id)
  }
})

test('archived Hawk requests still fire a centered Rod volley in Campaign', () => {
  for (const gap of [50, 500]) {
    const run = new Campaign(500, 'normal', 'ranger')
    equip(run, { weapon: 'hawk' })
    dummy(run, gap)
    run.reindex()
    fire(run)
    assert.equal(run.weapon, 'astrolabe')
    assert.equal(run.shots.length, 3)
    assert.ok(run.shots.some((s) => Math.abs(s.vy) < 0.001))
  }
})
