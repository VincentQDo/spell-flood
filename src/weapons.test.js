import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, RUNES } from './sim.js'
import { Campaign } from './campaign.js'
import { equip } from './armory.js'
import { HEROES } from './heroes.js'
import { enableProgress, setModifiers } from './progression.js'
import { castCraft, tickCraft } from './spellcraft.js'
import { WEAPONS, weaponsFor, weaponFor } from './weapons.js'
import { isMelee } from './melee.js'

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

test('three distinct weapons per hero, with safe defaults for unknown gear', () => {
  const all = new Set()
  for (const id of Object.keys(HEROES)) {
    const rack = weaponsFor(id)
    assert.equal(rack.length, 3)
    assert.equal(new Run(1, 'normal', id).weapon, rack[0].id)
    for (const weapon of rack) {
      assert.equal(weapon.hero, id)
      assert.equal(weaponFor(id, weapon.id), weapon)
      assert.ok(RUNES[weapon.art] && weapon.description && weapon.surge)
      all.add(weapon.id)
    }
    for (const invalid of ['constructor', '__proto__', id === 'hero' ? 'fan' : 'astrolabe'])
      assert.equal(weaponFor(id, invalid), rack[0])
  }
  assert.equal(all.size, 15)
})

test('every trigger preserves all Fork, Mirror, Echo and Recall lanes, with one weapon beat', () => {
  const ranks = { fork: 10, echo: 1, mirror: 1, recall: 1, pierce: 1, blast: 5, velocity: 5 }
  for (const { id } of Object.values(WEAPONS)) {
    const run = arena(id, true, ranks)
    if (isMelee(id)) {
      const front = dummy(run, 60)
      const back = dummy(run, -62)
      fire(run)
      assert.ok(front.hp < front.maxHp && back.hp < back.maxHp)
      tickCraft(run, 0.16)
      tickCraft(run, 0.14)
      tickCraft(run, 0.16)
      const passes = run.events.filter((e) => e.type === 'melee')
      assert.deepEqual(passes.map((e) => [e.echo, e.returning]), [
        [false, false], [false, true], [true, false], [true, true],
      ])
      assert.ok(passes.every((e) => e.forks === 12 && e.mirror && e.beat === 1))
      assert.equal(run.shots.length, 0)
      castCraft(run, Math.PI, run.player, 1, true)
      assert.equal(run.shots.length, 24)
      assert.ok(run.shots.every((s) => s.parry && s.power === 40))
      assert.equal(run.weaponCasts, 1)
      continue
    }
    dummy(run, 220)
    fire(run)
    assert.equal(run.shots.length, 24, id)
    const primary = run.shots.slice()
    tickCraft(run, 0.3)
    assert.equal(run.shots.length, 48)
    for (const [i, first] of primary.entries()) {
      const second = run.shots[i + 24]
      assert.equal(first.craft.phase, 'out')
      assert.equal(first.craft.primary, id)
      assert.equal(second.craft.primary, undefined)
      for (const field of ['speed', 'r', 'x', 'y', 'vx', 'vy'])
        assert.equal(first[field], second[field])
      assert.equal(second.power, first.power * 0.6)
    }
    castCraft(run, Math.PI, run.player, 1, true)
    assert.equal(run.weaponCasts, 1)
    assert.ok(run.shots.slice(-24).every((s) => s.parry && s.power === 40))
    for (let tick = 0; tick < 160; tick++) run.moveShots(1 / 60)
    assert.ok(
      primary.every((shot) => shot.craft.phase === 'back'),
      id,
    )
    assert.equal(run.weaponCasts, 1)
  }
})

test('a full bolt pool blocks ranged casts and secondary damage but allows physical attacks', () => {
  for (const { id } of Object.values(WEAPONS)) {
    const run = arena(id)
    assert.equal(run.castSpell(run.runes), false)
    const target = dummy(run, 100)
    run.hasRoom = () => false
    run.weaponCasts = 11
    assert.equal(run.castSpell(run.runes), isMelee(id))
    assert.equal(run.weaponCasts, isMelee(id) ? 12 : 11)
    assert.equal(target.hp < target.maxHp, isMelee(id))
    assert.equal(run.shots.length, 0)
  }
})

test('Orin can rain stars, overlap two rings, or cast from behind a pack', () => {
  const rod = arena('astrolabe')
  const star = dummy(rod, 210)
  fire(rod, 3)
  assert.equal(star.hp, star.maxHp)
  fire(rod)
  assert.equal(star.hp, star.maxHp - 29)
  const dial = arena('sundial')
  const overlap = dummy(dial, 65)
  const outside = dummy(dial, 190)
  fire(dial, 3)
  assert.equal(overlap.hp, overlap.maxHp - 36)
  assert.equal(outside.hp, outside.maxHp - 18)
  const quill = arena('rift')
  const foe = dummy(quill, 190)
  fire(quill, 3)
  assert.ok(quill.shots[0].vx < 0 && quill.shots[0].x > foe.x)
  assert.ok(foe.x > quill.player.x + 190)
})

test('Briar slashes only in a line, poisons snared packs, or alternates flanks', () => {
  const bow = arena('longbow')
  const line = [dummy(bow, 170), dummy(bow, 350)]
  const beside = dummy(bow, 300, 65)
  fire(bow, 3)
  assert.ok(line.every((e) => e.hp < e.maxHp))
  assert.equal(beside.hp, beside.maxHp)
  const snare = arena('briartrap')
  const rooted = [dummy(snare, 125), dummy(snare, 189)]
  fire(snare, 3)
  assert.ok(rooted.every((e) => e.slow > 2 && e.venom === 1))
  const hawk = arena('hawk')
  const target = dummy(hawk, 225)
  fire(hawk, 2)
  assert.ok(hawk.shots[0].y < hawk.player.y && hawk.shots[1].y > hawk.player.y)
  assert.ok(target.hp < target.maxHp)
})

test('Valka knocks the front line back, intercepts close arrows, and sweeps both sides', () => {
  const maul = arena('maul')
  const target = dummy(maul, 80)
  fire(maul, 2)
  assert.ok(target.x > maul.player.x + 80)
  const shield = arena('bulwark')
  const nearby = dummy(shield, 85)
  for (const d of [50, 260])
    shield.shots.push({ hostile: true, x: shield.player.x + d, y: shield.player.y, r: 5 })
  fire(shield, 3)
  assert.equal(shield.shots.filter((s) => s.hostile).length, 1)
  assert.equal(shield.shots.length, 1)
  assert.equal(nearby.hp, nearby.maxHp - 96)
  const blade = arena('glaive', false)
  const front = dummy(blade, 75),
    back = dummy(blade, -120)
  fire(blade, 2)
  assert.ok(front.hp < front.maxHp && back.hp === back.maxHp)
  blade.awakened = true
  fire(blade, 2)
  assert.ok(back.hp < back.maxHp)
})

test('Yuzu alternates fans, leaves real fire pools or freezes ordinary foes', () => {
  const fan = arena('fan', true, { fork: 1 })
  const front = dummy(fan, 145)
  fire(fan, 3)
  assert.ok(fan.shots.slice(0, 3).every((s) => s.vy <= 0))
  assert.ok(fan.shots.slice(3, 6).every((s) => s.vy >= 0))
  assert.ok(front.chill > 0)
  const lamp = arena('lantern')
  const burn = dummy(lamp, 195)
  fire(lamp, 6)
  assert.equal(new Set(lamp.shots.map((s) => [s.x, s.y].join(','))).size, 6)
  assert.ok(burn.burn > 0 && lamp.pools.length === 1)
  const bell = arena('bell')
  const normal = dummy(bell, 100)
  const boss = dummy(bell, -140, 0, 'king')
  fire(bell, 3)
  assert.ok(normal.frozen > 0)
  assert.ok(!boss.frozen && boss.slow > 0)
})

test('Raik rewards dash timing, alternates a quick double beat with a rest and arcs to distinct foes', () => {
  const tonfa = arena('tonfa')
  const punch = dummy(tonfa, 70)
  fire(tonfa, 2)
  assert.equal(punch.hp, punch.maxHp - 36)
  tonfa.player.cooldown = 1
  fire(tonfa, 2)
  assert.equal(punch.hp, punch.maxHp - 97)
  const drum = arena('drum')
  dummy(drum, 60)
  drum.player.cooldown = 1
  for (const interval of [0.45, 0.45, 0.74]) {
    drum.cast = 0
    drum.moveHero(1 / 60, {})
    assert.equal(drum.castInterval, interval)
  }
  assert.ok(Math.abs(drum.player.cooldown - 0.45) < 1e-6)
  const needle = arena('needle')
  const targets = Array.from({ length: 6 }, (_, i) => dummy(needle, 70 + i * 65))
  fire(needle, 3)
  assert.equal(targets.filter((e) => e.hp < e.maxHp).length, 5)
})

test('every weapon and its pending echo resume deterministically even at maximum velocity', () => {
  const copy = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
  for (const { id, hero } of Object.values(WEAPONS)) {
    const run = new Campaign(667, 'normal', hero)
    run.level = 10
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

test('Hawk Talon tightens its crossfire to intercept a nearby enemy in Campaign', () => {
  for (const gap of [50, 500]) {
    const run = new Campaign(500, 'normal', 'ranger')
    equip(run, { weapon: 'hawk' })
    dummy(run, gap)
    run.reindex()
    fire(run)
    const flank = (gap === 50 ? 35 : 124) * run.spellReach
    assert.ok(Math.abs(run.shots[0].y - (run.player.y - flank)) < 0.001)
  }
})
