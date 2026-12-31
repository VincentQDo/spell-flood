import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, generator } from './sim.js'
import { mobDamage } from './mobs.js'

const size = { width: 8192, height: 6144 }
const dt = 1 / 60

function openWorld(hero = 'hero') {
  const run = new Run(419, 'normal', hero)
  run.world = size
  run.schedule = []
  run.duration = run.cast = Infinity
  Object.assign(run.player, { x: 4096, y: 3072 })
  return run
}

function referenceNearest(enemies, x, y, ignore, range) {
  let best
  let distance = range ** 2
  for (const e of enemies) {
    if (e.hp <= 0 || ignore.has(e.id)) continue
    const d = (e.x - x) ** 2 + (e.y - y) ** 2
    if (d <= distance) {
      best = e
      distance = d
    }
  }
  return best
}

test('world queries cover every circle intersection and match exhaustive nearest searches', () => {
  const run = openWorld()
  const rand = generator(112358)
  for (let i = 0; i < 1400; i++) {
    const e = run.spawn(i % 20 ? 'wisp' : 'king', rand() * size.width, rand() * size.height)
    if (i % 17 === 0) e.hp = 0
  }
  const ignore = new Set(run.enemies.slice(200, 650).map((e) => e.id))
  const scratch = []
  for (let i = 0; i < 150; i++) {
    const x = rand() * (size.width + 200) - 100
    const y = rand() * (size.height + 200) - 100
    const range = [0, 32, 96, 160, 600, Infinity][i % 6]
    assert.equal(
      run.nearest(x, y, ignore, range),
      referenceNearest(run.enemies, x, y, ignore, range),
    )
    const r = rand() * 250
    const found = run.targets(x, y, r, scratch)
    assert.equal(found, scratch)
    const unique = new Set(found)
    assert.equal(unique.size, found.length)
    let overlap = false
    for (const e of run.enemies) {
      if (e.hp > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 <= (e.r + r) ** 2) assert.ok(unique.has(e))
      if (e.hp > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 < (e.r + r) ** 2) overlap = true
    }
    assert.equal(run.grid.overlaps(x, y, r), overlap)
  }
})

test('spawn clearance accepts exact tangency and skips dead neighbors across cell boundaries', () => {
  const run = openWorld()
  const e = run.spawn('brute', 205, 250)
  const x = e.x - e.r - 15
  assert.equal(run.grid.overlaps(x, 250, 15), false)
  assert.equal(run.grid.overlaps(x + 0.01, 250, 15), true)
  e.hp = 0
  assert.equal(run.grid.overlaps(x + 0.01, 250, 15), false)
})

test('flanking keeps full precision at and beyond the maximum bat and wisp leads', () => {
  for (const run of [openWorld(), new Run()]) {
    const p = run.player
    Object.assign(p, { moving: true, dx: 0.6, dy: -0.8 })
    for (const type of ['bat', 'wisp']) {
      for (const d of [348, 350, 351, 800, 1120]) {
        const e = run.spawn(type, p.x - d, p.y)
        const lead = Math.min(d * 0.67, (type === 'bat' ? 166 : 80) * (run.world ? 1.4 : 1))
        const angle = Math.atan2(p.y + p.dy * lead - e.y, p.x + p.dx * lead - e.x)
        const facing = angle + (e.id % 2 ? -1 : 1) * (type === 'bat' ? 0.52 : 0.23)
        const x = e.x + Math.cos(facing) * e.speed * dt
        const y = e.y + Math.sin(facing) * e.speed * dt
        run.pursue(e, dt)
        assert.deepEqual([e.x, e.y], [x, y])
      }
    }
  }
})

test('nearest respects equal distances, zero range, dead targets and manual teleport reindexing', () => {
  const run = openWorld()
  assert.equal(run.nearest(0, 0), undefined)
  const first = run.spawn('wisp', 2015, 3800)
  const second = run.spawn('wisp', 2017, 3800)
  assert.equal(run.nearest(2016, 3800, null, 1), second)
  assert.equal(run.nearest(2016, 3800, new Set([second.id])), first)
  first.hp = 0
  second.x = 7100
  run.reindex()
  assert.equal(run.nearest(2016, 3800, null, 1500), undefined)
  assert.equal(run.nearest(7100, 3800, null, 0), second)
  assert.equal(run.nearest(-200, -200), second)
})

test('the original arena keeps its movement, projectile reach and limits without a grid', () => {
  const run = new Run()
  assert.equal(run.world, null)
  assert.equal(run.grid, null)
  assert.equal(run.spellReach, 1)
  run.sitePower = run.siteHaste = true
  run.moveHero(0.5, { x: 1 })
  assert.equal(run.player.x, 640 + 114)
  run.moveHero(0.1, { x: 1, dash: true })
  assert.equal(run.player.x, 640 + 114 + 87)
  run.moveHero(20, { x: 1, y: 1 })
  assert.deepEqual([run.player.x, run.player.y], [1198, 630])
  const e = run.spawn('brute', 800, 200)
  run.damage(e, 10, '#ffffff')
  assert.equal(e.maxHp - e.hp, 10)
  assert.equal(run.projectile('bolt', 300, 300, 0, run.runes).speed, 650)
})

test('world shrine bonuses stack with perks, ignore retired speed bonuses and never alter dash speed', () => {
  const run = openWorld('tempest')
  const p = run.player
  run.sitePower = run.siteHaste = true
  run.moveHero(0.5, { x: 1 })
  assert.equal(p.x, 4096 + 355 * 1.2 * 0.5)
  const x = p.x
  run.moveHero(0.1, { x: 1, dash: true })
  assert.equal(p.x - x, 114)
  Object.assign(p, { x: 8050, y: 6000 })
  run.moveHero(60, { x: 1, y: 1 })
  assert.deepEqual([p.x, p.y], [8096, 6048])
  Object.assign(p, { x: 150, y: 150 })
  run.moveHero(60, { x: -1, y: -1 })
  assert.deepEqual([p.x, p.y], [96, 96])
  const e = run.spawn('brute', 190, 100)
  run.levels.power = 2
  run.damage(e, 25, '#ffffff')
  assert.equal(e.maxHp - e.hp, 48)
})

test('a world shot travels past the old arena edge, hits a neighboring cell and releases its tail', () => {
  const run = openWorld()
  const target = run.spawn('brute', 5810, 3072)
  const shot = run.projectile('bolt', 4096, 3072, 0, ['frost'])
  assert.equal(shot.speed, 1105)
  for (let i = 0; i < 100; i++) run.moveShots(dt)
  assert.ok(target.chill > 0)
  assert.equal(target.maxHp - target.hp, 20 + 12)
  assert.equal(run.shots.length, 0)
  const outward = run.projectile('pierce', 8190, 4000, 0, [])
  outward.hostile = true
  run.projectile('pierce', 6000, 6143, Math.PI / 2, [])
  run.moveShots(dt)
  assert.equal(run.shots.length, 0)
})

test('Vortex and Blast update cells before follow-up hits in the same tick', () => {
  const run = openWorld()
  const a = run.spawn('brute', 6300, 4550)
  const b = run.spawn('brute', 6305, 4550)
  run.trigger(['vortex', 'blast'], 6060, 4550, 0)
  for (const e of [a, b]) {
    assert.equal(e.maxHp - e.hp, 16 + 28)
    assert.ok(e.x > 6150 && e.x < 6170)
    assert.ok(run.nearby(e.x, e.y, 1).includes(e))
    assert.ok(!run.nearby(6300, 4550, 1).includes(e))
  }
  const corner = run.spawn('brute', 8160, 6100)
  run.trigger(['blast'], 8100, 6040, 0)
  assert.equal(corner.x, 8168)
  assert.equal(corner.y, 6120)
})

test('large wards, poison and pool effects use local coordinates without harming a remote pack', () => {
  const run = openWorld()
  const e = run.spawn('king', 7050, 5200)
  const distant = run.spawn('brute', 6200, 5200)
  const ally = run.spawn('warder', e.x + 140, e.y)
  for (let i = 0; i < 40; i++) run.spawn('warder', 100 + i * 100, 300)
  assert.equal(mobDamage(run, e, 100), 65)
  ally.slow = 1
  assert.equal(mobDamage(run, e, 100), 100)
  run.trigger(['toxin', 'ember'], 6900, 5200, 0)
  assert.equal(run.reactionCounts.flashover, 1)
  assert.equal(e.venom, 0)
  assert.equal(distant.hp, distant.maxHp)
  assert.ok(run.pools[0].r > 135)
})

test('warnings, burrow exits, hero targeting and loot stay in the same far corner', () => {
  const run = openWorld('ranger')
  Object.assign(run.player, { x: 8096, y: 6048, moving: true, dx: 1, dy: 0 })
  const burrower = run.spawn('burrower', 7700, 5960)
  burrower.attackCD = 0
  run.pursue(burrower, dt)
  assert.deepEqual([burrower.aim[0].x, burrower.aim[0].y], [8096, 6048])
  run.release(burrower)
  assert.equal(run.player.hp, run.player.maxHp - 1)
  const charger = run.spawn('knight', 7670, 5650)
  run.telegraph(charger, 'charge')
  const [line] = charger.aim
  assert.ok(line.tx > 8000 && line.tx <= 8168 && line.ty > 6000 && line.ty <= 6120)
  run.reindex()
  run.useSkill()
  assert.ok(run.marks.every(({ x, y }) => x > 7000 && y > 5300))
  run.loot = () => 0
  run.damage(burrower, 999, '#ffffff')
  const [heart] = run.drops
  assert.deepEqual([heart.x, heart.y], [8096, 6048])
  run.moveDrops(dt)
  assert.equal(run.player.hp, run.player.maxHp)
})

test('crowd separation stays bounded at 1400 clustered enemies and never shifts a locked aim', () => {
  const run = openWorld()
  const mage = run.spawn('mage', 4030, 3080)
  run.telegraph(mage, 'circle')
  for (let i = 1; i < 1400; i++) run.spawn('wisp', 4030, 3080)
  run.moveEnemies(dt)
  assert.deepEqual([mage.x, mage.y], [4030, 3080])
  assert.ok(run.grid.checks <= 64 * run.enemies.length)
  assert.ok(run.grid.checks > 0)
  for (const e of run.enemies) {
    assert.ok(Number.isFinite(e.x + e.y))
    assert.equal(e.cell, run.grid.key(e.x, e.y))
    assert.equal(run.grid.bins[e.cell][e.slot], e)
  }
})
