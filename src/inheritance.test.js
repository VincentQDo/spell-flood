import assert from 'node:assert/strict'
import test from 'node:test'
import { Run } from './sim.js'
import { tickSkill } from './heroes.js'
import { Sandbox } from './sandbox.js'
import { Wildlands } from './wildlands.js'
import { maxRanks } from './modifiers.js'
import { enableProgress, setModifiers } from './progression.js'
import { castCraft, tickCraft } from './spellcraft.js'

const build = {
  fork: 1,
  mirror: 1,
  echo: 1,
  ricochet: 2,
  pierce: 1,
  recall: 1,
  blast: 1,
  velocity: 2,
  magnify: 1,
  toxin: 1,
  frost: 1,
}
const dt = 1 / 60
const json = (v) => JSON.parse(JSON.stringify(v))
function heroRun(hero) {
  const run = new Run(42, 'normal', hero)
  enableProgress(run, build)
  return run
}
function dummy(run, dx = 120) {
  const e = run.spawn('brute', run.player.x + dx, run.player.y)
  e.hp = e.maxHp = 5000
  return e
}

for (const [hero, beams] of Object.entries({
  hero: 6,
  ranger: 5,
  knightess: 4,
  kitsune: 2,
  tempest: 1,
})) {
  test(hero + ' casts every rank from its real skill origins, including the delayed echo', () => {
    const run = heroRun(hero)
    const target = dummy(run)
    assert.equal(run.useSkill(), true)
    if (hero === 'ranger') tickSkill(run, 0.55)
    const at = (s) => [s.x, s.y]
    const points = run.shots.map(at)
    assert.equal(points.length, beams * 3 * 2)
    assert.equal(
      new Set(points.map((p) => p.toString())).size,
      hero === 'ranger' ? 5 : hero === 'kitsune' ? 2 : 1,
    )
    if (['ranger', 'knightess', 'tempest'].includes(hero)) {
      assert.ok(target.venom > 0 && target.slow > 0)
      assert.ok(run.events.some((e) => e.type === 'burst' && e.rune === 'blast'))
    }
    run.player.x += 60
    tickCraft(run, 0.3)
    assert.deepEqual(run.shots.slice(points.length).map(at), points)
    for (const s of run.shots) {
      assert.equal(s.runes.length, 0)
      assert.equal(s.speed, 650 * 1.3)
      assert.equal(s.r, 8 * 1.15)
      assert.equal(s.craft.walls, 2)
      assert.equal(s.craft.phase, 'out')
    }
    assert.ok(run.shots.slice(points.length).every((s) => s.power === 12))
    assert.equal(run.craftState.echoes.length, 0)
  })
}

function arrow(run) {
  const p = run.player
  run.shots.push({
    id: ++run.uid,
    x: p.x + 6,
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
}

test('one perfect dodge reflects the first arrow as a complete double-power cast', () => {
  const run = heroRun('hero')
  dummy(run, 230)
  const p = run.player
  p.dash = 0.1
  p.invuln = 0.3
  arrow(run)
  arrow(run)
  run.moveShots(dt)
  assert.equal(run.perfects, 1)
  assert.ok(run.events.some((e) => e.type === 'perfect' && e.parried))
  assert.equal(run.shots.length, 6)
  assert.equal(run.shots.filter((s) => s.vx < 0).length, 3)
  assert.ok(
    run.shots.every(
      (s) =>
        s.parry && s.power === 40 && Math.abs(s.speed - 920 * 1.3) < 1e-8 && s.craft.walls === 2,
    ),
  )
  const origin = run.shots[0].x
  p.x -= 40
  tickCraft(run, 0.3)
  assert.equal(run.shots.length, 12)
  assert.ok(run.shots.slice(6).every((s) => s.parry && s.x === origin && s.power === 24))
  for (let i = 0; i < 25; i++) run.moveShots(dt)
  assert.ok(run.events.some((e) => e.type === 'hit' && e.reflected))
  assert.ok(run.events.some((e) => e.type === 'burst' && e.rune === 'blast'))
})

test('a checkpoint preserves a pending spirit cast and a reflected echo at their original positions', () => {
  const run = heroRun('kitsune')
  run.time = run.elapsed = 1
  run.player.dash = 0.1
  run.player.invuln = 0.3
  run.useSkill()
  arrow(run)
  run.moveShots(dt)
  const checkpoint = json(run.saveCampaign())
  const loaded = Run.loadCampaign(checkpoint)
  assert.deepEqual(json(loaded.saveCampaign()), checkpoint)
  for (let i = 0; i < 25; i++) {
    run.moveShots(dt)
    loaded.moveShots(dt)
  }
  assert.deepEqual(json(loaded.saveCampaign()), json(run.saveCampaign()))
  assert.equal(loaded.shots.filter((s) => s.parry).length, 12)
})

test('Nova, dash and automatic shots all inherit the build with no legacy ordering', () => {
  const run = new Sandbox()
  enableProgress(run, build)
  run.cast = 1
  run.moveHero(dt, { dash: true, x: 1 })
  assert.equal(run.shots.length, 6)
  assert.equal(run.fireNova(), true)
  assert.equal(run.shots.length, 6 + 12 * 6)
  assert.ok(run.shots.every((s) => s.craft?.walls === 2))
  const player = heroRun('ranger')
  dummy(player)
  for (const mod of ['blast', 'chain', 'toxin', 'frost']) {
    setModifiers(player, { [mod]: 1 })
    player.castSpell(['recall', 'fork'])
    assert.equal(player.shots.at(-1).art, mod)
    assert.equal(player.events.at(-1).rune, mod)
  }
})

test('reusing a reflected bolt clears its old marks, movement and parry bonus', () => {
  const run = heroRun('tempest')
  setModifiers(run, { chain: 1 })
  castCraft(run, 0, run.player, 1, true)
  const first = run.shots[0]
  const id = first.id
  first.hit.add(7)
  first.lit = true
  first.life = 0
  run.moveShots(dt)
  castCraft(run, Math.PI)
  const shot = run.shots[0]
  assert.equal(shot, first)
  assert.ok(shot.id > id && !shot.lit && !shot.parry)
  assert.equal(shot.hit.size, 0)
  assert.equal(shot.power, 20)
  assert.equal(shot.speed, 650)
  assert.ok(shot.vx < 0)
})

test('maxed dash, spirits and Nova share bounded echo and trail queues against a dense crowd', () => {
  const run = new Wildlands({
    legion: true,
    power: 'chaos',
    threat: 'cataclysm',
    hero: 'kitsune',
    immortal: true,
  })
  enableProgress(run, maxRanks)
  run.useSkill()
  run.fireNova()
  for (let i = 0; i < 90; i++) {
    run.step(dt, { x: 1, dash: i === 0 })
    run.events.length = 0
    assert.ok(run.shots.length < 640)
    assert.ok(run.craftState.echoes.length < 12)
    assert.ok(run.craftState.trails.length <= 256)
    assert.ok(run.shots.every((s) => Number.isFinite(s.x + s.y + s.vx + s.vy + s.life)))
  }
  assert.equal(run.craftState.echoes.length, 0)
  assert.ok(run.kills > 100)
})
