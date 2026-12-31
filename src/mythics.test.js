import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { setModifiers, enableProgress } from './progression.js'
import { MYTHICS, claimReward, rewardOffer, setSandboxMythics } from './rewards.js'
import { castCraft, castWeapon, tickCraft } from './spellcraft.js'
import { tickSkill } from './heroes.js'
import { maxRanks } from './modifiers.js'
import { Wildlands } from './wildlands.js'

const dt = 1 / 60
const json = (value) => JSON.parse(JSON.stringify(value))
const checkpoint = (run) => json(run.saveCampaign())
const load = (run) => Campaign.loadCampaign(checkpoint(run))
const effects = Object.keys(MYTHICS)
const combo = { fork: 2, recall: 1, pierce: 1, blast: 1 }
const typed = (run, id) => run.shots.filter((s) => s.craft?.mythic === id)

function equipped(ids, mods = {}) {
  const run = new Campaign(54)
  run.wave = ids.length * 3
  run.startWave()
  run.rewards.relics = [...ids]
  run.rewards.ranks = Object.fromEntries(ids.map((id) => [id, 1]))
  setModifiers(run, mods)
  return run
}
function dummy(run, distance = 100) {
  const target = run.spawn('brute', run.player.x + distance, run.player.y)
  target.hp = target.maxHp = 90000
  return target
}

test('all six Mythics can occupy any slot, with one candidate per remaining style when possible', () => {
  let orders = 0
  const trios = new Set()
  for (const first of effects) {
    for (const second of effects.filter((id) => id !== first)) {
      for (const third of effects.filter((id) => id !== first && id !== second)) {
        const ids = [first, second, third]
        // Vary the campaign seed at each slot to exhaust eligible outcomes.
        for (let i = 0; i < 3; i++) {
          const run = equipped(ids.slice(0, i))
          run.wave += 2
          run.rewards.claimed = run.wave - 1
          run.prepareSchedule()
          run.kills = run.killGoal + 1
          run.bossSpawns = 1
          run.clearWave()
          let found = false
          for (let seed = 1; seed <= 30; seed++) {
            run.seed = seed
            run.status = 'playing'
            run.rewards.pending = null
            run.clearWave()
            const offer = rewardOffer(run)
            assert.equal(offer.kind, 'mythic')
            assert.equal(new Set(offer.choices).size, 3)
            assert.ok(offer.choices.every((id) => !run.rewards.relics.includes(id)))
            const available = effects.filter((id) => !run.rewards.relics.includes(id))
            assert.deepEqual(
              new Set(offer.choices.map((id) => MYTHICS[id].style)),
              new Set(available.map((id) => MYTHICS[id].style)),
            )
            if (!offer.choices.includes(ids[i])) continue
            assert.ok(claimReward(run, ids[i]))
            assert.deepEqual(run.rewards.relics, ids.slice(0, i + 1))
            found = true
            break
          }
          assert.ok(found)
        }
        orders++
        trios.add([...ids].sort().join('/'))
      }
    }
  }
  assert.equal(orders, 120)
  assert.equal(trios.size, 20)
})

test('Twin Comet is delayed exactly 0.35s with no rod awakening required. Death and wave changes cancel it', () => {
  const run = equipped(['comet'])
  const target = dummy(run)
  run.weaponCasts = 3
  assert.ok(castWeapon(run, target))
  assert.equal(run.awakened, false)
  assert.equal(target.hp, target.maxHp)
  tickCraft(run, 0.2)
  const resumed = load(run)
  const dead = load(run)
  dead.player.hp = 0
  tickCraft(dead, 0.2)
  assert.equal(dead.enemies[0].hp, target.maxHp)
  assert.equal(dead.rewards.strike, null)
  for (const game of [run, resumed]) {
    tickCraft(game, 0.149)
    assert.equal(game.enemies[0].hp, target.maxHp)
    tickCraft(game, 0.001)
    assert.equal(game.enemies[0].hp, target.maxHp - 20)
    assert.equal(game.rewards.strike, null)
    game.weaponCasts = 7
    game.awakened = true
    castWeapon(game, game.enemies[0])
    assert.equal(game.enemies[0].hp, target.maxHp - 49)
    assert.ok(game.rewards.strike)
    game.startWave()
    assert.equal(game.rewards.strike, null)
  }
})

test('a gate at a map edge carries the whole spell through the target once and echoes without another beat', () => {
  const run = equipped(['gate'], { ...combo, echo: 1 })
  run.player.x = run.bounds.ex2 - 140
  const target = dummy(run)
  run.weaponCasts = 4
  assert.ok(castWeapon(run, target))
  assert.equal(run.weaponCasts, 5)
  const fan = typed(run, 'gate')
  assert.equal(fan.length, 4)
  assert.ok(fan.every((s) => s.x === run.bounds.ex2 && s.vx < 0 && s.power === 11))
  assert.equal(run.craftState.echoes.length, 2)
  const resumed = load(run)
  for (const game of [run, resumed]) {
    game.moveShots(dt)
    assert.ok(typed(game, 'gate').some((s) => s.hit.has(target.id)))
    assert.ok(game.events.some((e) => e.type === 'burst' && e.rune === 'blast'))
    tickCraft(game, 0.3)
    assert.equal(typed(game, 'gate').length, 8)
    assert.equal(game.weaponCasts, 5)
    assert.equal(game.craftState.echoes.length, 0)
    for (let i = 0; i < 105; i++) game.moveShots(dt)
    assert.ok(typed(game, 'gate').some((s) => s.craft.phase === 'back'))
  }
  assert.deepEqual(checkpoint(run), checkpoint(resumed))
})

test('Thunderpath strikes six crossed foes on dash completion, including after a mid-dash checkpoint', () => {
  const run = equipped(['path'])
  for (let i = 1; i <= 8; i++) dummy(run, 20 * i)
  run.cast = 1
  run.moveHero(dt, { dash: true, x: 1 })
  assert.equal(run.rewards.dash.x, run.player.x - 19)
  const resumed = load(run)
  for (const game of [run, resumed]) {
    for (let i = 0; i < 15; i++) game.moveHero(dt, {})
    assert.equal(game.rewards.dash, null)
    assert.equal(game.enemies.filter((e) => e.slow === 1 && e.hp === 89965).length, 6)
    assert.equal(game.enemies.filter((e) => e.hp === 90000).length, 2)
    assert.equal(game.events.filter((e) => e.type === 'arc').length, 1)
  }
  assert.deepEqual(checkpoint(run), checkpoint(resumed))
})

test('Second Light fires once on a body dodge or a parry and preserves the ordinary reflection', () => {
  for (const arrow of [false, true]) {
    const run = equipped(['light'], combo)
    dummy(run, 200)
    const p = run.player
    p.dash = 0.1
    p.invuln = 0.3
    if (arrow) {
      run.shots.push({
        id: ++run.uid,
        x: p.x + 5,
        y: p.y,
        r: 6,
        vx: -120,
        vy: 0,
        color: '#ff8899',
        kind: 'enemy',
        source: 'archer',
        hostile: true,
        life: 1,
      })
      run.moveShots(dt)
    }
    run.hurt('brute')
    run.hurt('brute')
    assert.equal(run.perfects, 1)
    assert.equal(typed(run, 'light').length, 4)
    assert.ok(typed(run, 'light').every((s) => s.power === 14))
    assert.equal(run.shots.filter((s) => s.parry && s.power === 40).length, arrow ? 4 : 0)
    assert.equal(run.weaponCasts, 0)
  }
})

test('Winter Halo works on its own at cast time and Crown adds one pulse at the exact end of Starfall', () => {
  const run = equipped(['halo', 'crown'], { fork: 2 })
  for (let i = 0; i < 12; i++) dummy(run, 100 + i * 5)
  assert.ok(run.useSkill())
  assert.equal(run.enemies.filter((e) => e.hp === 89960 && e.chill === 1.5).length, 8)
  tickSkill(run, 0.5)
  assert.equal(run.skillIndex, 3)
  const resumed = load(run)
  for (const game of [run, resumed]) {
    tickSkill(game, 0.249)
    assert.equal(typed(game, 'crown').length, 0)
    tickSkill(game, 0.001)
    tickSkill(game, 0.1)
    assert.equal(game.skillIndex, 4)
    assert.equal(typed(game, 'crown').length, 24)
    assert.ok(typed(game, 'crown').every((s) => s.power === 15))
    assert.equal(game.weaponCasts, 0)
    assert.deepEqual(checkpoint(load(game)), checkpoint(game))
  }
})

test('a saturated pool cannot spend a rod beat or launch part of a fan', () => {
  const run = equipped(['comet', 'light', 'gate'], { ...combo, echo: 1, mirror: 1 })
  run.weaponCasts = 19
  const target = dummy(run)
  run.shots = Array(241).fill({})
  assert.ok(!castWeapon(run, target))
  assert.equal(run.weaponCasts, 19)
  assert.equal(run.shots.length, 241)
  assert.equal(run.rewards.strike, null)
  assert.equal(run.craftState.echoes.length, 0)
  run.shots.pop()
  assert.ok(castWeapon(run, target))
  assert.equal(run.shots.length, 248)
  assert.equal(typed(run, 'gate').length, 0)
  tickCraft(run, 0.3)
  assert.equal(run.shots.length, 256)
  assert.equal(run.weaponCasts, 20)
  assert.equal(run.craftState.echoes.length, 0)
  assert.ok(!castCraft(run, 0))
})

test('all trios keep bounded shot, trail and echo counts with all shared ranks', () => {
  const run = new Wildlands({ population: 100, power: 'chaos', immortal: true })
  enableProgress(run, maxRanks)
  for (let a = 0; a < 4; a++)
    for (let b = a + 1; b < 5; b++)
      for (let c = b + 1; c < 6; c++) {
        const ids = [effects[a], effects[b], effects[c]]
        assert.ok(setSandboxMythics(run, ids))
        run.skill = run.cast = run.player.cooldown = 0
        run.weaponCasts = 19
        run.shots = []
        run.craftState = null
        run.useSkill()
        for (let i = 0; i < 55; i++) {
          run.step(dt, { x: 1, dash: i === 0 })
          run.events.length = 0
          assert.ok(run.shots.length <= 512)
          assert.ok(run.craftState.echoes.length <= 32)
          assert.ok(run.craftState.trails.length <= 256)
          assert.ok(run.shots.every((s) => Number.isFinite(s.x + s.y + s.vx + s.vy)))
        }
      }
})
