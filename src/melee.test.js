import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from './sim.js'
import { WEAPONS, weaponInterval } from './weapons.js'
import { isMelee, meleeShape } from './melee.js'
import { allIds, maxMelee } from './modifiers.js'
import { enableProgress } from './progression.js'
import { tickCraft } from './spellcraft.js'

const weapons = Object.keys(WEAPONS).filter(isMelee)
const events = (run, type) => run.events.filter((e) => e.type === type)

function setup(id, ranks = {}, world = false) {
  const run = new Run(127, 'normal', WEAPONS[id].hero)
  if (world) run.world = { width: 3200, height: 2200 }
  run.weapon = id
  enableProgress(run, ranks)
  run.cast = 0
  return run
}
function body(run, x, y = 0, type = 'brute') {
  const e = run.spawn(type, run.player.x + x, run.player.y + y)
  e.hp = e.maxHp = 10000
  return e
}
function fire(run) {
  assert.ok(run.castSpell(), run.weapon)
  return events(run, 'melee').at(-1)
}

test('one thumb can retreat, keep a swing ready across a gap, and strike without turning', () => {
  for (const world of [true, false]) {
    for (const id of weapons) {
      const run = setup(id, { overcharge: 1 }, world)
      const p = run.player
      const startX = p.x
      const far = body(run, 495)
      run.weaponCasts = 4
      tickCraft(run, 0)
      run.craftState.casts = 4
      run.moveHero(1 / 60, { x: -1 })
      assert.equal(run.cast, 0)
      assert.equal(run.weaponCasts, 4)
      assert.equal(run.craftState.casts, 4)
      assert.equal(events(run, 'cast').length, 0)
      const near = body(run, 60)
      run.moveHero(1 / 60, { x: -1 })
      assert.ok(p.x < startX && p.dx === -1)
      const [swing] = events(run, 'melee')
      assert.equal(swing.angle, 0)
      assert.ok(swing.charged && swing.beat === 5 && swing.targets === 1)
      assert.ok(run.cast > 0 && near.hp < near.maxHp)
      assert.equal(far.hp, far.maxHp)
      assert.equal(run.shots.length, 0)
      assert.equal(events(run, 'hit')[0].weapon, id)
    }
  }
})

test('all six volumes reach the feet and true endpoint, including even Fork fans', () => {
  for (const id of weapons) {
    for (const fork of [0, 1, 2, 10]) {
      for (const beat of [1, 2, 3]) {
        const run = setup(id, { fork }, true)
        run.weaponCasts = beat - 1
        run.awakened = true
        const r = meleeShape(run, id, beat).r
        const foot = body(run, 0)
        const edge = body(run, r)
        edge.x += edge.r - 0.0001
        run.reindex()
        const pass = fire(run)
        assert.equal(pass.targets, 2, id)
        assert.ok(foot.hp < foot.maxHp && edge.hp < edge.maxHp)
      }
    }
  }
})

test('Needle catches a flanking foe only with Fork, and a rear foe only with Mirror', () => {
  for (const ranks of [{}, { fork: 1 }, { fork: 1, mirror: 1 }]) {
    const run = setup('needle', ranks)
    body(run, 35)
    const side = body(run, 123, 58)
    const back = body(run, -65)
    const edge = body(run, 202)
    fire(run)
    assert.equal(side.hp < side.maxHp, !!ranks.fork)
    assert.equal(back.hp < back.maxHp, !!ranks.mirror)
    assert.equal(edge.hp, edge.maxHp)
  }
})

test('shove, Heavy Hands and Singularity never displace bosses or active telegraphs', () => {
  const run = setup('drum', { heavy: 3, knockback: 3, singularity: 1 })
  const ordinary = body(run, 40)
  const warned = body(run, -60)
  warned.state = 'aim'
  const boss = body(run, 80, 0, 'moth')
  const x = run.player.x
  fire(run)
  assert.ok(ordinary.x > x + 40)
  assert.equal(warned.x, x - 60)
  assert.equal(warned.state, 'aim')
  assert.equal(boss.x, x + 80)
  assert.ok(warned.hp < warned.maxHp && boss.hp < boss.maxHp)
})

test('one direct hit per target per pass, independent of overlapping fans and splash', () => {
  for (const id of weapons) {
    const run = setup(id, { fork: 1, blast: 1, recall: 1, pierce: 1 })
    const target = body(run, 50, 0, 'king')
    assert.equal(fire(run).forks, 3)
    const hp = target.hp
    assert.ok(hp < target.maxHp)
    tickCraft(run, 0.15)
    assert.equal(target.hp, hp)
    tickCraft(run, 0.01)
    assert.ok(target.hp < hp)
    const direct = events(run, 'hit').filter((e) => e.impactRune)
    assert.equal(direct.length, 2)
    assert.ok(direct.every((e) => e.id === target.id))
    assert.equal(events(run, 'burst').filter((e) => e.rune === 'blast').length, 2)
    assert.equal(run.craftState.echoes.length, 0)
  }
})

test('Pierce expands the cleave cap and nested effects cannot change its membership', () => {
  for (const world of [false, true]) {
    for (const pierce of [0, 1]) {
      const run = setup('tonfa', { pierce, blast: 1, singularity: 1, chain: 1 }, world)
      const pack = Array.from({ length: 12 }, (_, i) => body(run, 42 + i * 2))
      const n = pierce ? 9 : 3
      assert.equal(fire(run).targets, n)
      const touched = events(run, 'hit').filter((e) => e.weapon).map((e) => e.id)
      assert.deepEqual(touched, pack.slice(0, n).map((e) => e.id))
    }
  }
})

test('Homing turns a return after moving while a regular return keeps facing', () => {
  for (const homing of [0, 1]) {
    const run = setup('needle', { homing, recall: 1 })
    const first = body(run, 40)
    const behind = body(run, -60)
    fire(run)
    first.hp = 0
    run.player.x += 18
    tickCraft(run, 0.16)
    assert.equal(behind.hp < behind.maxHp, !!homing)
    assert.equal(events(run, 'melee').at(-1).x, run.player.x)
  }
})

test('moving builds bounded momentum, dash accelerates one hit, and both buffs expire', () => {
  const run = setup('tonfa')
  const start = weaponInterval(run)
  const target = body(run, 50, 0, 'knight')
  run.cast = 0.3
  run.moveHero(1 / 60, { dash: true, x: 1 })
  assert.ok(run.cast < 0.065)
  for (let i = 0; i < 3; i++) run.moveHero(1 / 60, { x: 1 })
  assert.ok(events(run, 'melee')[0].dash)
  assert.equal(target.maxHp - target.hp, Math.round(WEAPONS.tonfa.power * 1.4))
  assert.equal(fire(run).dash, false)
  for (let i = 0; i < 7; i++) fire(run)
  assert.equal(run.craftState.momentum, 5)
  assert.ok(weaponInterval(run) < start)
  tickCraft(run, 6)
  assert.equal(weaponInterval(run), start)
  assert.equal(run.craftState.dashCharge, 0)
})

test('Counterstrike reacts once per dodge and cannot advance, charge or repeat the weapon', () => {
  const run = setup('bulwark', { counter: 1, recall: 1, echo: 1, blast: 1 })
  const target = body(run, 45)
  run.weaponCasts = 2
  run.player.invuln = run.player.dash = 0.1
  run.shots.push({ hostile: true, x: target.x, y: target.y, r: 5 })
  run.hurt('wisp')
  run.hurt('wisp')
  assert.ok(target.hp < target.maxHp)
  assert.equal(run.shots.length, 1)
  assert.equal(run.weaponCasts, 2)
  assert.equal(run.craftState.casts, 0)
  assert.equal(run.craftState.echoes.length, 0)
  assert.equal(events(run, 'melee').length, 1)
  assert.ok(events(run, 'melee')[0].counter)
})

test('Executioner spares bosses and Bloodlust speeds recovery for two seconds', () => {
  const run = setup('drum', { execute: 1, bloodlust: 1 })
  const base = weaponInterval(run)
  const target = body(run, 45)
  const boss = body(run, -55, 0, 'dragon')
  target.hp = boss.hp = 1400
  target.elite = 'iron'
  fire(run)
  assert.equal(target.hp, 0)
  assert.ok(boss.hp > 0)
  assert.ok(weaponInterval(run) < base)
  tickCraft(run, 2)
  assert.equal(weaponInterval(run), base)
})

test('Thousand Arms seeks new bodies and taps a lone boss without extra explosions', () => {
  const run = setup('needle', { arms: 1 })
  body(run, 40)
  const flanks = [body(run, -45), body(run, -55)]
  fire(run)
  assert.ok(flanks.every((e) => e.hp < e.maxHp))
  const lone = setup('maul', { arms: 1, blast: 1 })
  body(lone, 60, 0, 'king')
  fire(lone)
  assert.equal(events(lone, 'arc').length, 2)
  assert.equal(events(lone, 'burst').length, 1)
  assert.deepEqual(events(lone, 'hit').slice(-2).map((e) => e.damage), [4, 4])
})

test('Blade Storm, Earthsplitter and Phantom use independent immediate and delayed zones', () => {
  const run = setup('needle', { storm: 1, fissure: 1, phantom: 1 })
  run.weaponCasts = 4
  body(run, 50)
  const back = body(run, -75)
  const far = body(run, 245)
  fire(run)
  assert.ok(back.hp < back.maxHp)
  assert.equal(far.hp, far.maxHp)
  assert.equal(run.craftState.trails.length, 4)
  tickCraft(run, 0.14)
  assert.ok(far.hp < far.maxHp)
  assert.equal(run.craftState.trails.length, 0)
})

test('Unstoppable guards contact on a heavy beat, leaves charges and later contact dangerous', () => {
  for (const attack of ['charge', 'contact']) {
    const run = setup('glaive', { unstoppable: 1, haste: 8, velocity: 5 })
    run.sandbox = true
    run.castCD = 1 / 12
    run.weaponCasts = 1
    const hp = run.player.hp
    body(run, 40)
    assert.ok(fire(run).heavy)
    run.hurt('wisp')
    assert.equal(run.player.hp, hp)
    if (attack === 'contact') tickCraft(run, 0.09)
    run.hurt('brute', attack)
    assert.equal(run.player.hp, hp - 1)
  }
})

test('Orbit, Event Horizon and Fragmentation are bounded under projectile saturation', () => {
  const run = setup('maul', { recall: 1, horizon: 1, orbit: 2, fragmentation: 2, fork: 1 })
  body(run, 50, 0, 'knight')
  fire(run)
  assert.equal(run.shots.length, 4)
  tickCraft(run, 0.16)
  assert.equal(run.shots.filter((s) => s.craft?.phase === 'star').length, 2)
  const captured = run.shots.filter((s) => s.craft?.phase === 'horizon')
  assert.equal(captured.length, 3)
  assert.ok(captured.every((s) => s.life === 1.08))
  const count = run.shots.length
  run.hasRoom = () => false
  assert.equal(fire(run).targets, 1)
  tickCraft(run, 0.16)
  assert.equal(run.shots.length, count)
})

test('a charged critical can trigger Lucky Dice, Celestial Rain and Recall without a second beat', () => {
  const run = setup('maul', {
    crit: 10, overcharge: 1, celestial: 1, recall: 1, echo: 1, mirror: 1,
  })
  run.seed = 26 // First contact is critical and the independent Dice roll succeeds.
  run.rewards = { relics: ['dice'], diceUntil: 0 }
  body(run, 40, 0, 'king')
  tickCraft(run, 0)
  run.craftState.casts = 4
  fire(run)
  assert.equal(run.rewards.diceUntil, 1)
  assert.equal(events(run, 'lightning').length, 1)
  assert.equal(events(run, 'hit')[0].damage, WEAPONS.maul.power * 3 * 2)
  assert.equal(events(run, 'hit').at(-1).damage, Math.round(WEAPONS.maul.power * 3 * 0.4))
  assert.equal(run.craftState.echoes.length, 3)
  tickCraft(run, 0.3)
  tickCraft(run, 0.16)
  assert.equal(run.craftState.echoes.length, 0)
  assert.equal(run.craftState.casts, 5)
  assert.equal(run.weaponCasts, 1)
  assert.equal(events(run, 'melee').length, 6)
  assert.ok(events(run, 'melee').every((e) => e.mirror && e.beat === 1))
})

test('every single modifier and pair resolves a primary and drains all pending passes', () => {
  for (const id of weapons) {
    for (let i = 0; i < allIds.length; i++) {
      for (let j = i; j < allIds.length; j++) {
        const a = allIds[i], b = allIds[j]
        const run = setup(id, { [a]: maxMelee[a], [b]: maxMelee[b] })
        const target = body(run, 45, 0, 'knight')
        body(run, 95)
        body(run, -55)
        fire(run)
        tickCraft(run, 0.3)
        tickCraft(run, 0.16)
        assert.ok(target.hp < target.maxHp)
        assert.equal(run.weaponCasts, 1)
        assert.equal(run.craftState.echoes.length, 0)
        assert.ok(events(run, 'melee').length <= 4)
        assert.ok(events(run, 'hit').every((e) => Number.isFinite(e.damage)))
      }
    }
  }
})

test('max ranks leave an escape window, bounded secondary contacts and no runaway casts', () => {
  for (const id of weapons) {
    const run = setup(id, maxMelee, true)
    run.awakened = true
    for (let i = 0; i < 90; i++) {
      const e = body(run, 35 + i % 10, 20 - (i % 7) * 3)
      e.hp = e.maxHp = 1e6
    }
    fire(run)
    tickCraft(run, 0.3)
    tickCraft(run, 0.16)
    tickCraft(run, 0.14)
    const passes = events(run, 'melee')
    assert.equal(passes.length, 4)
    assert.ok(passes.every((e) => e.targets <= 36 + 5 + 2))
    assert.equal(run.craftState.echoes.length, 0)
    assert.equal(run.craftState.trails.length, 0)
    assert.ok(run.shots.length <= 256)
    assert.ok(run.enemies.every((e) => Number.isFinite(e.hp + e.x + e.y)))
  }
})
