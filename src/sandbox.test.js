import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, RUNES, PERKS } from './sim.js'
import { Sandbox } from './sandbox.js'

const dt = 1 / 60
const keys = Object.keys(RUNES)

test('sandbox power presets start full and leave campaign progress and perk data alone', () => {
  const campaign = new Run(17)
  const before = campaign.snapshot()
  const perks = structuredClone(PERKS)
  for (const power of ['run', 'max', 'chaos']) {
    const s = new Sandbox({ power })
    assert.ok(s.sandbox && !s.immortal)
    assert.equal(s.threat, 'onslaught')
    assert.equal(s.arena, 'horde')
    assert.equal(s.duration, Infinity)
    assert.equal(s.wave, 9)
    assert.deepEqual(s.unlocked, keys)
    assert.equal(s.player.hp, s.player.maxHp)
    assert.equal(s.snapshot(), null)
    assert.equal(s.upgrades.length, power === 'run' ? 8 : PERKS.reduce((n, u) => n + u.limit, 0))
    for (const perk of PERKS) {
      assert.ok(s.levels[perk.id] <= perk.limit)
      if (power !== 'run') assert.equal(s.levels[perk.id], perk.limit)
    }
    assert.equal(s.castCD, { run: 2 / 3, max: 0.5, chaos: 1 / 6 }[power])
    assert.ok(s.enemies.length > 0)
    s.step(dt)
  }
  assert.deepEqual(campaign.snapshot(), before)
  assert.deepEqual(PERKS, perks)
})

test('live configuration preserves score, combat state, existing branches and Nova cooldown', () => {
  const s = new Sandbox({ pair: ['orbit', 'recall'], arena: 'boss', immortal: false })
  assert.equal(s.boss.type, 'king')
  assert.ok(s.enemies.length > 1)
  for (let i = 0; i < 120; i++) s.step(dt)
  s.fireNova()
  const { hp, x, y } = s.player
  const before = structuredClone([s.score, s.kills, s.elapsed, s.casts, s.nova, s.enemies, s.shots])
  s.configure(['frost', 'chain'])
  assert.deepEqual(s.runes, ['frost', 'chain'])
  assert.equal(s.player.hp, hp)
  const pair = ['blast', 'fork']
  s.configure({ pair, power: 'run', immortal: true })
  pair.reverse()
  assert.deepEqual(s.runes, ['blast', 'fork'])
  assert.equal(s.power, 'run')
  assert.ok(s.immortal)
  assert.ok(s.player.hp > 0 && s.player.hp <= s.player.maxHp)
  assert.deepEqual([s.player.x, s.player.y], [x, y])
  assert.deepEqual([s.score, s.kills, s.elapsed, s.casts, s.nova, s.enemies, s.shots], before)
  s.configure({ pair: ['fork', 'fork'], power: 'unknown' })
  assert.deepEqual(s.runes, ['blast', 'fork'])
  assert.equal(s.power, 'run')
})

test('immortality preserves perfect dodges and can be switched off for a mortal fight', () => {
  const s = new Sandbox({ immortal: true })
  const p = s.player
  s.hurt('brute', 'charge')
  assert.equal(p.hp, p.maxHp)
  assert.equal(p.ward, 1)
  s.step(dt, { dash: true, x: 1 })
  s.hurt('brute', 'charge')
  assert.equal(s.perfects, 1)
  s.configure({ immortal: false })
  p.invuln = p.ward = 0
  p.hp = 1
  s.hurt('brute', 'charge')
  s.step(dt)
  assert.equal(s.status, 'dead')
  assert.deepEqual(s.lastHit, { source: 'brute', attack: 'charge' })
  assert.equal(s.fireNova(), false)
})

test('Nova fires only on command, in two offset twelve-bolt rings 0.2 seconds apart', () => {
  const s = new Sandbox({ arena: 'final' })
  s.schedule = [] // Leave the arena empty so the flight paths remain measurable.
  for (let i = 0; i < 60; i++) s.step(dt)
  assert.equal(s.nova, 0)
  assert.equal(s.shots.length, 0)
  assert.equal(s.fireNova(), true)
  assert.equal(s.nova, 8)
  assert.equal(s.fireNova(), false)
  assert.equal(s.events.filter((e) => e.type === 'nova').length, 1)
  for (let i = 0; i < 11; i++) s.step(dt, { x: 1 })
  assert.equal(s.shots.length, 12)
  s.step(dt, { x: 1 })
  assert.equal(s.shots.length, 24)
  const headings = new Set()
  for (const ring of [s.shots.slice(0, 12), s.shots.slice(12)]) {
    assert.deepEqual(new Set(ring.map((shot) => shot.runes[0])), new Set(keys))
    for (const shot of ring) {
      assert.equal(shot.kind, 'bolt')
      assert.equal(shot.runes.length, 2)
      assert.notEqual(shot.runes[0], shot.runes[1])
      assert.ok(keys.includes(shot.runes[1]))
      const angle = Math.atan2(shot.vy, shot.vx)
      headings.add((24 + Math.round((angle * 12) / Math.PI)) % 24)
    }
  }
  assert.equal(headings.size, 24)
  for (let i = 12; i < 479; i++) s.step(dt)
  assert.equal(s.fireNova(), false)
  s.step(dt)
  assert.equal(s.nova, 0)
  assert.equal(s.shots.length, 0)
  assert.equal(s.fireNova(), true)
})

test('Final uses the real ninth wave, including its King, and ends after the clear', () => {
  const reference = new Run(2041)
  reference.wave = 8
  reference.startWave()
  const s = new Sandbox({ arena: 'final', seed: 2041, power: 'run', immortal: true })
  assert.equal(s.duration, reference.duration)
  assert.deepEqual(s.schedule, reference.schedule)
  assert.equal(s.schedule.filter((e) => e.type === 'king').length, 1)
  for (let i = 0; i < 90 * 60 && s.status === 'playing'; i++) s.step(dt)
  assert.equal(s.status, 'won')
  assert.equal(s.bosses, 1)
  assert.ok(s.kills >= reference.schedule.length)
  assert.equal(s.fireNova(), false)
  assert.equal(s.snapshot(), null)
})

test('Classic Training stays bounded, launches distinct volleys and cycles both bosses', (t) => {
  for (const arena of ['horde', 'boss']) {
    const s = new Sandbox({ arena, pair: ['fork', 'orbit'], threat: 'training', immortal: true })
    const bosses = []
    let totalShots = 0,
      peakShots = 0,
      peakEnemies = 0,
      volleys = 0,
      mirrors = 0
    for (let i = 0; i < 1800; i++) {
      if (i % 480 === 0) assert.ok(s.fireNova())
      const x = 640 + 407 * Math.cos(i * 0.008) - s.player.x
      const y = 365 + 215 * Math.sin(i * 0.008) - s.player.y
      const d = Math.hypot(x, y) || 1
      s.step(dt, { x: x / d, y: y / d, dash: i % 79 === 0 })
      const angles = []
      for (const ev of s.events.splice(0)) {
        if (ev.type === 'boss') bosses.push(ev.enemy)
        if (ev.type !== 'cast') continue
        assert.ok(Number.isFinite(ev.angle))
        assert.ok(angles.every((a) => Math.cos(a - ev.angle) <= 0.95))
        angles.push(ev.angle)
        if (ev.rune === 'orbit' && ev.second === 'fork') mirrors++
      }
      if (angles.length > 1) volleys++
      totalShots += s.shots.length
      peakShots = Math.max(peakShots, s.shots.length)
      peakEnemies = Math.max(peakEnemies, s.enemies.length)
      assert.ok(s.drops.length <= 8)
      assert.ok(s.shots.every((shot) => shot.life > 0 && Number.isFinite(shot.x + shot.y)))
    }
    assert.equal(s.status, 'playing')
    assert.ok(peakEnemies <= (arena === 'boss' ? 32 : 68))
    assert.ok(peakShots < 160 && peakShots > 40)
    assert.ok(volleys > 50 && mirrors > 50)
    assert.deepEqual(bosses.slice(0, 2), arena === 'boss' ? ['king', 'knight'] : ['knight', 'king'])
    t.diagnostic(
      arena +
        ' over 30s, ' +
        s.kills +
        ' kills, ' +
        s.bosses +
        ' bosses, ' +
        peakEnemies +
        ' peak enemies, ' +
        (totalShots / 1800).toFixed(1) +
        ' mean shots, ' +
        peakShots +
        ' peak shots',
    )
  }
})

test('threat scales reinforcements and bosses in distinct capped tiers', () => {
  for (const threat of ['training', 'onslaught', 'cataclysm']) {
    const s = new Sandbox({ threat })
    const span = threat === 'cataclysm' ? 9 : 12
    const timed = threat !== 'training'
    assert.equal(s.pressure, 1)
    assert.equal(s.enemies.length, { training: 35, onslaught: 66, cataclysm: 78 }[threat])
    assert.ok(s.enemies.every((e) => Math.hypot(e.x - s.player.x, e.y - s.player.y) > 175))
    assert.equal(
      s.enemies.some((e) => !!e.elite),
      timed,
    )
    s.time = span - 1 / 60
    assert.equal(s.pressure, 1)
    s.time += 1 / 60
    assert.equal(s.pressure, timed ? 2 : 1)
    s.time = 10_000
    assert.equal(s.pressure, timed ? 5 : 1)
    const final = new Sandbox({ threat, arena: 'final' })
    final.time = 100
    assert.equal(final.pressure, 1)
  }
  const king = (threat) => new Sandbox({ arena: 'boss', threat }).boss
  assert.ok(king('training').hp < king('onslaught').hp)
  assert.ok(king('onslaught').hp < king('cataclysm').hp)
  const opening = (power) => new Sandbox({ power })
  assert.ok(opening('run').enemies.length < opening('max').enemies.length)
  assert.ok(opening('max').enemies.length < opening('chaos').enemies.length)
})

test('editing threat during combat changes only future reinforcements', () => {
  const s = new Sandbox({ threat: 'training', immortal: true })
  const before = structuredClone(s.enemies)
  s.configure({ threat: 'cataclysm' })
  assert.equal(s.threat, 'cataclysm')
  assert.deepEqual(s.enemies, before)
  s.configure({ threat: 'invalid' })
  assert.equal(s.threat, 'cataclysm')
  for (let i = 0; i < 60; i++) s.step(dt)
  assert.ok(s.enemies.some((e) => e.elite))
  s.configure({ threat: 'training' })
  assert.equal(s.pressure, 1)
  assert.ok(s.enemies.some((e) => e.elite))
})

test('Cataclysm spaces new hearts from five to nine seconds without deleting earlier drops', () => {
  const drop = (kind, life = 9) => ({ kind, life, x: 100, y: 120 })
  for (const arena of ['horde', 'boss']) {
    for (const threat of ['onslaught', 'cataclysm']) {
      const s = new Sandbox({ arena, threat })
      for (let tier = 1; tier <= 5; tier++) {
        s.time = (tier - 1) * (threat === 'cataclysm' ? 9 : 12)
        const delay = threat === 'cataclysm' ? tier + 4 : 2.4
        s.drops = [drop('heart', 3), drop('heart'), drop('heart'), drop('haste')]
        s.moveDrops(dt)
        assert.deepEqual(
          s.drops.map((d) => d.kind),
          ['heart', 'heart', 'haste'],
        )
        assert.equal(s.nextHeart, s.time + delay)
        s.time = s.nextHeart - dt
        s.drops = [drop('heart')]
        s.moveDrops(dt)
        assert.equal(s.drops.length, 0)
      }
    }
  }
})

// Keep a live boss in the arena without other attacks competing for hits.
function fissureArena(arena = 'boss', threat = 'cataclysm') {
  const s = new Sandbox({ arena, threat })
  const boss = s.boss || s.spawn('king', 100, 130)
  s.enemies = [boss]
  boss.speed = 0
  boss.attackCD = s.nextPack = s.nextBoss = s.cast = Infinity
  s.schedule = []
  s.player.ward = 0
  s.time = 1.7 - dt
  return s
}
const fissures = (s) => s.warnings.filter((w) => w.source === 'fissure')

test('Boss Rush fissures lock across the running path and deal one hit at the end of the warning', () => {
  const s = fissureArena()
  const p = s.player
  s.step(dt, { x: 1 })
  const row = fissures(s)
  assert.equal(row.length, 3)
  assert.ok(row.every((w) => w.kind === 'circle' && w.r === 81 && w.progress < 1e-8))
  assert.deepEqual(
    row.map((w) => w.x),
    Array(3).fill(p.x + 220),
  )
  assert.deepEqual(
    row.map((w) => w.y),
    [p.y - 114, p.y, p.y + 114],
  )
  for (let i = 0; i < 53; i++) s.step(dt, { x: 1 })
  assert.equal(s.waveHits, 0)
  assert.ok(fissures(s).every((w) => w.progress > 0.97 && w.x === row[1].x))
  p.y += 57 // Halfway between two overlapping circles.
  s.step(dt, { x: 1 })
  assert.equal(s.waveHits, 1)
  assert.deepEqual(s.lastHit, { source: 'fissure', attack: 'circle' })
  assert.deepEqual(fissures(s), [])
  const impacts = s.events.filter((e) => e.type === 'fissure')
  assert.deepEqual(
    impacts,
    row.map(({ x, y, r }) => ({ type: 'fissure', x, y, r, color: '#ff9c57' })),
  )
  for (let i = 0; i < 134; i++) s.step(dt)
  assert.deepEqual(fissures(s), [])
  s.step(dt)
  assert.equal(fissures(s).length, 3)
})

test('stopping or turning avoids a fissure, while a last-moment dash earns a perfect dodge', () => {
  for (const x of [0, -1, 1]) {
    const s = fissureArena()
    s.step(dt, { x: 1 })
    for (let i = 0; i < 54; i++) s.step(dt, { x, dash: x === 1 && i === 51 })
    assert.equal(s.waveHits, 0)
    assert.equal(s.perfects, x === 1 ? 1 : 0)
    assert.equal(s.events.filter((e) => e.type === 'fissure').length, 3)
  }
})

test('fissures require a live boss and respect the arena and pressure setting', () => {
  for (const [arena, threat] of [
    ['final', 'cataclysm'],
    ['boss', 'training'],
    ['horde', 'onslaught'],
  ]) {
    const s = fissureArena(arena, threat)
    s.time = 50
    s.step(dt)
    assert.deepEqual(fissures(s), [])
  }
  const rush = fissureArena('boss', 'onslaught')
  rush.time = 36 - 2 * dt
  rush.step(dt)
  assert.deepEqual(fissures(rush), [])
  rush.step(dt)
  assert.equal(fissures(rush).length, 3)
  const s = fissureArena('horde')
  s.step(dt)
  assert.equal(fissures(s).length, 3)
  s.damage(s.boss, 1e6, '#ffffff')
  assert.deepEqual(fissures(s), [])
  for (let i = 0; i < 90; i++) s.step(dt)
  assert.ok(!s.events.some((e) => e.type === 'fissure'))
  assert.deepEqual(fissures(s), [])
})

test('elite traits grant speed, armor with counterplay, or a single delayed brood', () => {
  const s = new Sandbox()
  const elite = (name) => s.enemies.find((e) => e.elite === name)
  const normal = new Run()
  normal.wave = 9
  assert.equal(elite('swift').speed, normal.spawn(elite('swift').type, 0, 0).speed * 1.4)
  const iron = elite('iron')
  s.enemies = [iron]
  const hp = iron.hp
  s.damage(iron, 4, '#ffffff')
  assert.equal(iron.hp, hp - 6)
  iron.slow = 1
  s.damage(iron, 4, '#ffffff')
  assert.equal(iron.hp, hp - 16)

  const horde = new Sandbox()
  const brood = horde.enemies.find((e) => e.elite === 'brood')
  horde.enemies = [brood]
  horde.damage(brood, 10000, '#ffffff')
  horde.damage(brood, 10000, '#ffffff')
  assert.equal(horde.enemies.length, 1)
  horde.step(dt)
  assert.equal(horde.enemies.length, 2)
  assert.ok(horde.enemies.every((e) => e.type === 'wisp' && !e.elite && e.age < 0.5))
})

test('separate projectile limits retain full Nova rings and intact hostile fans', () => {
  const s = new Sandbox({ arena: 'final' })
  s.schedule = []
  const fill = () => s.projectile('bolt', 640, 365, 0, ['prism', 'orbit'])
  for (let i = 0; i < 108; i++) assert.ok(fill())
  assert.equal(fill(), undefined)
  s.trigger(['orbit'], 640, 365, 0)
  assert.equal(s.shots.length, 108)
  assert.ok(s.fireNova())
  for (let i = 0; i < 12; i++) s.step(dt)
  assert.equal(s.shots.length, 132)
  const gunner = s.spawn('gunner', 400, 350)
  for (let i = 0; i < 24; i++) {
    gunner.attackCD = 0
    gunner.state = 'move'
    s.pursue(gunner, dt)
    s.release(gunner)
  }
  assert.equal(s.shots.filter((p) => p.hostile).length, 48)
  assert.equal(s.shots.filter((p) => !p.hostile).length, 132)
  assert.ok(s.shots.slice(-3).every((p) => p.source === 'gunner'))
})

test('Cataclysm keeps crowds, effects and projectiles bounded under a branching load', () => {
  const s = new Sandbox({ threat: 'cataclysm', pair: ['ricochet', 'prism'], immortal: true })
  s.time = 60
  for (let frame = 0; frame < 600; frame++) {
    if (frame === 300) s.configure(['prism', 'orbit'])
    if (!s.skill) s.useSkill()
    if (!s.nova) s.fireNova()
    s.step(dt)
    assert.ok(s.enemies.length <= 96)
    assert.ok(s.shots.length <= 180)
    assert.ok(s.pools.length <= 12)
    assert.ok(s.drops.length <= 8)
    assert.ok(s.shots.every((p) => Number.isFinite(p.x + p.y)))
    s.events.length = 0
  }
  assert.ok(s.kills > 50)
  assert.equal(s.status, 'playing')
})
