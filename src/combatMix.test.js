import assert from 'node:assert/strict'
import test from 'node:test'
import { CombatMix, audition } from './combatMix.js'
import { bank } from './soundBank.js'
import { Sound } from './sound.js'
import { Run, RUNES } from './sim.js'
import { HEROES, TIMING, tickSkill } from './heroes.js'
import { Wildlands } from './wildlands.js'
import { enableProgress, setModifiers } from './progression.js'
import { equip } from './armory.js'
import { WEAPONS } from './weapons.js'
import { evolutionIds } from './evolutionCatalog.js'
import { maxRanks } from './modifiers.js'
import { hitPriority, isStrongHit } from './hitFeedback.js'
import { Campaign } from './campaign.js'
import { Sandbox } from './sandbox.js'
import { castCraft, tickCraft } from './spellcraft.js'

function monitor() {
  const played = [],
    focus = []
  const mix = new CombatMix({
    voice(key, gain, rate, pan, priority, delay = 0, group, travel) {
      assert.ok(Object.hasOwn(bank, key), key + ' missing')
      assert.ok(gain > 0 && rate > 0 && Math.abs(pan) <= 1 && delay >= 0)
      played.push({ key, gain, priority, pan, rate, delay, travel })
    },
    focus(hold, depth) {
      focus.push({ hold, depth })
    },
  })
  function frame(run, t) {
    mix.frame(run, t)
    run.events.length = 0
  }
  return { mix, played, focus, frame, keys: () => played.map((c) => c.key) }
}
test('sound bank ranges have guard intervals and every spell can be auditioned', () => {
  let end = 0
  for (const take of Object.values(bank).flat()) {
    assert.ok(take[0] > end + 0.04 && take[1] > 0.06)
    end = take[0] + take[1]
  }
  for (const key of [...Object.keys(RUNES), ...Object.keys(HEROES), 'nova']) {
    const clips = []
    audition(key, (id) => clips.push(id))
    assert.equal(clips[0], key)
    for (const id of clips) assert.ok(bank[id])
    if (RUNES[key]) assert.equal(bank[key].length, 3)
  }
})
test('modifying the build does not relabel a projectile in flight', () => {
  const r = new Run(777)
  r.spawn('brute', 890, 366)
  enableProgress(r, { fork: 1 })
  r.castSpell()
  setModifiers(r, { chain: 1 })
  for (let i = 0; i < 30; i++) r.moveShots(1 / 60)
  assert.equal(r.events.find((e) => e.type === 'hit').impactRune, 'fork')
  r.castSpell()
  assert.equal(r.events.at(-1).rune, 'chain')
})
test('hit groups favor reflected shots, cap distance, and expire without repeating', () => {
  const r = new Run(),
    { mix, played } = monitor()
  const hit = { type: 'hit', x: 320, y: 300, damage: 4 }
  r.events = [{ ...hit, x: 9000, damage: 1000 }]
  mix.frame(r, 0)
  assert.equal(played.length, 0)
  r.events = [hit, { ...hit, impactRune: 'frost', damage: 30 }]
  mix.frame(r, 0.2)
  assert.equal(played[0].key, 'ice')
  assert.ok(played[0].pan < 0)
  r.events = [{ ...hit, reflected: true, x: 800 }, hit]
  mix.frame(r, 0.205)
  r.events = []
  mix.frame(r, 0.29)
  mix.frame(r, 1)
  assert.equal(played.length, 2)
  assert.equal(played[1].key, 'heavy')
  assert.ok(played[1].pan > 0)
})
test('Nova and player damage stay audible when thousands of overlapping events arrive', () => {
  const r = new Run(),
    { mix, played, focus } = monitor()
  r.power = 'chaos'
  const x = 620,
    y = 320
  r.events = Array.from({ length: 1000 }, () => [
    { type: 'hit', x, y, impactRune: 'ember', damage: 54 },
    { type: 'death', x, y, enemy: 'bat' },
    { type: 'arc', x, y },
    { type: 'reaction', x, y, reaction: 'conduct' },
    { type: 'cast', x, y, rune: 'prism', second: 'chain', angle: 0.4 },
  ]).flat()
  r.events.push({ type: 'hurt', x, y }, { type: 'nova', x, y })
  mix.frame(r, 0)
  assert.deepEqual(
    played.filter((c) => c.priority >= 3).map((c) => c.key),
    ['hurt', 'nova'],
  )
  assert.equal(played.filter((c) => c.key === 'prism').length, 1)
  assert.ok(played.length <= 6)
  assert.ok(focus.some((f) => f.depth < 0.1))
})
test('bounded active mix always reserves foreground slots and fades stolen voices', () => {
  const sound = Object.create(Sound.prototype)
  const stopped = []
  const param = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    cancelScheduledValues() {},
    setTargetAtTime() {},
  }
  sound.active = new Set()
  sound.ctx = {
    currentTime: 2,
    createBufferSource() {
      return {
        playbackRate: {},
        connect() {},
        start() {},
        stop(t) {
          stopped.push(t)
        },
      }
    },
    createGain() {
      return { gain: param, connect() {} }
    },
  }
  for (let i = 0; i < 60; i++) sound.start({}, 0, 0.23, 0.5, 1, 0, 0, 0, 'combat')
  assert.equal(sound.active.size, 12)
  for (let i = 0; i < 4; i++) sound.start({}, 0, 0.6, 1, 1, 0, 3, 0, 'combat')
  assert.equal(sound.active.size, 16)
  sound.start({}, 0, 0.3, 1, 1, 0, 0, 0, 'combat')
  assert.equal([...sound.active].filter((v) => v.priority === 3).length, 4)
  assert.ok(stopped.some((t) => t < 2.02))
})
test('Legion audio covers the live combat events within a bounded voice rate', () => {
  const r = new Wildlands({
    hero: 'hero',
    legion: true,
    immortal: true,
    threat: 'cataclysm',
    pair: ['prism', 'chain'],
  })
  const { mix, played } = monitor()
  let total = 0
  for (let tick = 0; tick < 240; tick++) {
    if (tick === 40) r.fireNova()
    if (tick === 140) r.useSkill()
    r.step(1 / 60, { x: 1, y: 0, dash: tick === 105 })
    total += r.events.length
    mix.frame(r, tick / 60)
    r.events.length = 0
  }
  assert.ok(played.length < 125 && played.length < total / 10)
  assert.ok(played.some((c) => c.key === 'surge'))
  assert.ok(played.some((c) => c.key === 'nova'))
  assert.equal(played.filter((c) => c.key === 'hero').length, 3)
})

test('the Moonwell Rod retains one launch through palette changes, echoes and parries', () => {
  const unique = new Set()
  for (const weapon of [WEAPONS.astrolabe]) {
    const r = new Campaign(117, 'normal', weapon.hero)
    const { frame, played, keys } = monitor()
    equip(r, { weapon: weapon.id })
    const id = 'weapon_' + weapon.id
    const preview = []
    audition(id, (key) => preview.push(key))
    assert.equal(preview[0], id)
    assert.ok(preview.every((key) => bank[key]))
    assert.equal(bank[id].length, 4)
    r.spawn('king', r.player.x + 230, r.player.y)
    for (const [i, rune] of ['fork', 'chain', 'frost'].entries()) {
      setModifiers(r, { [rune]: 1 })
      assert.ok(r.castSpell())
      const event = r.events.find((e) => e.type === 'cast' && e.primary === weapon.id)
      assert.equal(event.rune, rune)
      const extra = { type: 'cast', rune: 'prism', angle: 1 }
      r.events.unshift(extra)
      r.events.push(extra, { ...extra, charged: true })
      const before = JSON.stringify(r.saveCampaign())
      frame(r, i * 0.25)
      assert.equal(JSON.stringify(r.saveCampaign()), before)
      assert.equal(played.filter((c) => c.key === id).at(-1).travel, true)
    }
    assert.equal(keys().filter((k) => k === id).length, 3)
    assert.equal(played.filter((c) => c.travel === true).length, 3)
    unique.add(keys().find((key) => key.startsWith('weapon_')))
  }
  assert.equal(unique.size, 1)
})

test('active Power changes weight in Chaos, Fork widens, a fifth volley charges and Recall sweeps back', () => {
  const r = new Run()
  const { frame, played, keys } = monitor()
  r.spawn('brute', 980, r.player.y)
  enableProgress(r, { overcharge: 1 })
  r.power = 'chaos'
  for (let i = 0; i < 5; i++) {
    if (i === 1) setModifiers(r, { power: 10, overcharge: 1 })
    if (i === 2) setModifiers(r, { power: 10, fork: 10, overcharge: 1 })
    assert.ok(r.castSpell())
    frame(r, i * 0.1)
  }
  const launches = played.filter((c) => c.travel === true)
  assert.equal(launches.length, 5)
  assert.ok(launches[1].rate < launches[0].rate && launches[1].gain > launches[0].gain)
  assert.ok(launches[2].pan > launches[1].pan)
  assert.ok(launches[4].rate < launches[3].rate)
  assert.equal(keys().filter((k) => k === 'charged').length, 1)
  r.events = Array(50).fill({ type: 'gate', rune: 'recall', x: 930, y: 310 })
  frame(r, 0.52)
  assert.equal(keys().filter((k) => k === 'recall').length, 1)
  assert.equal(played.at(-1).travel, 'return')
  assert.ok(played.at(-1).pan > 0)
})

test('a lone echo or parry never spends the next release, and a rapid overcharge still lands', () => {
  const r = new Run()
  const { frame, keys } = monitor()
  enableProgress(r, { echo: 1, overcharge: 1 })
  r.spawn('brute', 900, r.player.y)
  assert.ok(r.castSpell())
  frame(r, 0)
  tickCraft(r, 0.3)
  assert.ok(r.events.some((e) => e.type === 'cast' && !e.primary))
  frame(r, 0.3)
  assert.ok(castCraft(r, 0, r.player, 1, true))
  frame(r, 0.31)
  assert.ok(r.castSpell())
  frame(r, 0.32)
  assert.ok(r.castSpell())
  frame(r, 0.36)
  assert.ok(r.castSpell())
  frame(r, 0.38)
  assert.deepEqual(keys(), ['weapon_astrolabe', 'weapon_astrolabe', 'charged'])
})

test('shared hit ranking retains reflected and empowered contacts and their material', () => {
  const r = new Run()
  const v = (r.view = { x: 440, y: 250, w: 400, h: 300 })
  const contact = { type: 'hit', x: 650, y: 300, damage: 8, impactRune: 'fork' }
  const boosted = { ...contact, x: 540, boosted: true, impactRune: 'ember' }
  const parry = { ...contact, x: 825, reflected: true, impactRune: 'frost' }
  assert.ok(hitPriority(boosted, v) > hitPriority({ ...contact, damage: 9999 }, v))
  assert.ok(hitPriority(parry, v) > hitPriority({ ...boosted, lethal: true, critical: true }, v))
  assert.equal(hitPriority({ ...parry, x: 841 }, v), -Infinity)
  for (const order of [
    [boosted, contact, parry],
    [parry, contact, boosted],
  ]) {
    const { frame, keys, played } = monitor()
    r.events = order
    frame(r, 0)
    assert.deepEqual(keys(), ['ice', 'heavy'])
    assert.ok(played.every((c) => c.pan > 0))
    r.events = [boosted]
    frame(r, 0.01)
    frame(r, 0.09)
    assert.equal(keys().at(-1), 'cinder')
    assert.ok(played.at(-1).pan < 0)
    r.events = [boosted]
    frame(r, 0.1)
    frame(r, 0.31)
    assert.equal(played.length, 3)
  }
  const { frame, keys } = monitor()
  for (const [index, impactRune] of ['fork', 'toxin', 'chain', 'pierce'].entries()) {
    r.events = [{ ...contact, impactRune }]
    frame(r, 0.12 * index)
  }
  assert.deepEqual(keys(), ['break', 'acid', 'spark', 'armor'])
})

test('critical and incoming direction are explicit event data with unchanged damage', () => {
  const r = new Run(2)
  enableProgress(r, { velocity: 4, magnify: 2, power: 5, crit: 10, precision: 5 })
  const enemy = r.spawn('brute', 805, r.player.y)
  enemy.hp = enemy.maxHp = 2000
  r.castSpell()
  for (let i = 0; i < 10; i++) r.moveShots(1 / 60)
  const hit = r.events.find((e) => e.type === 'hit')
  assert.equal(hit.critical, true)
  assert.ok(isStrongHit(hit))
  assert.equal(hit.vx, 1040)
  assert.equal(hit.vy, 0)
  assert.equal(enemy.hp, 2000 - 104)
})

test('real hero skills follow accepted pulses once per beat, including twins and five marks', () => {
  const followup = {
    hero: 'hero',
    ranger: 'scatter',
    knightess: 'block',
    kitsune: 'ember',
    tempest: 'conduct',
  }
  for (const hero of Object.keys(HEROES)) {
    const r = new Run(2, 'normal', hero)
    const { frame, keys } = monitor()
    r.spawn('brute', 800, r.player.y).hp = 10000
    assert.ok(r.useSkill())
    assert.equal(r.useSkill(), false)
    frame(r, 0)
    let previous = 0
    for (const t of TIMING[hero].at) {
      tickSkill(r, t - previous)
      frame(r, t)
      previous = t
    }
    r.emit('skillPulse', r.player, { hero: 'ranger' }) // Weapon art only.
    frame(r, 5)
    const count = TIMING[hero].at.filter((t) => t > 0).length
    const family = keys().filter((k) => k === hero || k === followup[hero])
    assert.deepEqual(family, [hero, ...Array(count).fill(followup[hero])])
  }
})

test('boss fan, rush and meteor have one lock, one live imminent cue and one hostile release', () => {
  for (const kind of ['arrow', 'charge', 'circle']) {
    const { frame, played, keys } = monitor()
    const r = new Run()
    const boss = r.spawn('king', 245, r.player.y)
    boss.hp = boss.maxHp / 3
    r.view = { x: 500, y: 190, w: 300, h: 350 }
    r.telegraph(boss, kind)
    assert.equal(r.events.filter((e) => e.type === 'warn').length, 1)
    if (kind === 'arrow') assert.equal(boss.aim.length, 11)
    if (kind === 'circle') assert.ok(boss.aim.length > 1)
    frame(r, 0)
    boss.frozen = 1
    boss.timer = boss.windup * 0.27
    frame(r, 1.2)
    assert.ok(!keys().includes('imminent'))
    boss.frozen = 0
    frame(r, 1.3)
    frame(r, 1.45)
    r.release(boss)
    frame(r, 1.6)
    frame(r, 2.6)
    const preview = []
    audition('warn_' + kind, (k) => preview.push(k))
    assert.deepEqual(preview, ['warn_' + kind, 'imminent', 'enemy_' + kind])
    assert.deepEqual(
      keys().filter((k) => preview.includes(k)),
      preview,
    )
    assert.ok(!keys().includes('dash'))
    assert.ok(played.find((c) => c.key === preview[0]).pan < 0)
  }
})

test('interruption, moving clear and pause discard pending feedback', () => {
  const r = new Run()
  const { frame, keys, mix } = monitor()
  const gunner = r.spawn('gunner', 380, r.player.y)
  gunner.attackCD = 0
  r.pursue(gunner, 0)
  assert.equal(gunner.aim.length, 3)
  frame(r, 0)
  gunner.hp = 0
  gunner.timer = 0.01
  frame(r, 1)
  const mage = r.spawn('mage', 420, r.player.y)
  r.telegraph(mage, 'circle')
  frame(r, 1.1)
  r.player.y += 160
  mage.timer = 0.03
  frame(r, 2)
  mix.reset()
  r.release(mage)
  frame(r, 3)
  assert.deepEqual(keys(), ['warn_arrow', 'warn_circle'])
})

test('resuming an imminent aim suppresses repeated tells but preserves the actual release', () => {
  const r = new Run()
  const { frame, keys, mix } = monitor()
  const guard = r.spawn('brute', 380, r.player.y)
  r.telegraph(guard, 'charge')
  frame(r, 0)
  guard.timer = 0.15
  frame(r, 0.57)
  mix.reset()
  frame(r, 4)
  r.release(guard)
  frame(r, 4.15)
  assert.deepEqual(keys(), ['warn_charge', 'imminent', 'enemy_charge'])
})

test('fissures group their three impacts and never anticipate a cancelled blast', () => {
  for (const cancel of [true, false]) {
    const r = new Sandbox({ arena: 'boss', threat: 'cataclysm' })
    const { frame, keys } = monitor()
    r.nextFissure = 0
    r.enemies = [r.boss]
    r.boss.attackCD = 3
    r.moveEnemies(0)
    frame(r, 0)
    assert.equal(r.fissure.marks.length, 3)
    if (cancel) r.damage(r.boss, 999999, '#fff')
    r.time = 0.72
    frame(r, r.time)
    r.time = 1
    r.moveEnemies(0)
    frame(r, r.time)
    const field = keys().filter((k) => k === 'imminent' || k.endsWith('_circle'))
    assert.deepEqual(field, cancel ? ['warn_circle'] : ['warn_circle', 'imminent', 'enemy_circle'])
  }
})

test('both bosses finish approach and committed attacks before milestones, never replay on resume', () => {
  for (const type of ['king', 'knight']) {
    const { frame, keys, mix } = monitor()
    const r = new Run()
    const boss = r.spawn(type, 380, r.player.y)
    boss.approaching = true
    frame(r, 0)
    assert.deepEqual(keys(), [])
    boss.approaching = false
    frame(r, 1)
    assert.deepEqual(keys(), [type + '_entry'])
    boss.age = 1
    r.telegraph(boss, 'arrow')
    boss.hp = boss.maxHp / 2 - 1
    frame(r, 2)
    r.release(boss)
    frame(r, 2.8)
    assert.ok(!keys().includes(type + '_phase'))
    boss.state = 'move'
    frame(r, 3.5)
    mix.reset()
    frame(r, 4)
    r.damage(boss, 999999, '#fff')
    frame(r, 5)
    frame(r, 7)
    assert.deepEqual(
      keys().filter((k) => k.startsWith(type)),
      [type + '_entry', type + '_phase', type + '_fall'],
    )
  }
})

test('death textures, one group collapse, region dwell, shrine pulse and dash readiness', () => {
  const { frame, keys } = monitor()
  const run = new Run()
  run.region = 4
  for (let i = 0; i < 5; i++) {
    run.emit('death', run.player, { enemy: i === 4 ? 'warder' : 'bat', homeland: i })
    frame(run, i * 0.3)
  }
  for (let i = 0; i < 100; i++) run.emit('death', run.player, { enemy: 'mage' })
  frame(run, 2)
  assert.deepEqual(keys(), [
    'death_wood',
    'death_glass',
    'death_ash',
    'death_spirit',
    'death_stone',
    'crumble',
  ])
  run.region = 1
  run.player.cooldown = 0.4
  frame(run, 2.2)
  run.player.cooldown = 0
  frame(run, 2.6)
  frame(run, 2.8)
  run.region = 2
  frame(run, 3)
  frame(run, 4)
  run.emit('shrine', run.player, { site: 2 })
  run.emit('sitePulse', run.player)
  frame(run, 5)
  run.emit('sitePulse', run.player)
  frame(run, 20)
  assert.deepEqual(keys().slice(6), ['dash_ready', 'site_1', 'site_2', 'site_4'])
})

test('fully upgraded Chaos preserves incoming boss alerts alongside player danger and Nova', () => {
  const r = new Wildlands({ resuming: true, power: 'chaos', immortal: true })
  enableProgress(r, maxRanks)
  const { frame, played } = monitor()
  const { x, y } = r.player
  const king = r.spawn('king', x - 420, y)
  const mage = r.spawn('mage', x + 150, y)
  r.telegraph(mage, 'circle')
  r.telegraph(king, 'arrow')
  assert.ok(r.castSpell())
  r.events.push(...Array(400).fill({ type: 'death', enemy: 'bat', x, y }))
  for (const kind of ['nova', 'hurt', 'pickup']) r.emit(kind, r.player)
  frame(r, 0)
  assert.deepEqual(
    played.filter((c) => c.priority >= 3).map((c) => c.key),
    ['nova', 'hurt', 'warn_arrow'],
  )
  assert.ok(played.length <= 8)
})

test('one fourth-cast accent per evolution, with priority ceded to boss warnings', () => {
  for (const evolution of evolutionIds) {
    const r = new Wildlands({ resuming: true, power: 'chaos', immortal: true })
    enableProgress(r, maxRanks)
    equip(r, { evolution })
    const { frame, played, mix } = monitor()
    const { x, y } = r.player
    const king = r.spawn('king', x - 180, y)
    r.telegraph(king, 'arrow')
    r.weaponCasts = 3
    assert.ok(r.castSpell())
    r.events.push(...Array(400).fill({ type: 'death', enemy: 'bat', x, y }))
    const state = r.weaponCasts
    frame(r, 0)
    mix.reset()
    frame(r, 1)
    assert.equal(r.weaponCasts, state)
    assert.deepEqual(
      played.filter((c) => evolutionIds.includes(c.key)).map((c) => c.key),
      [evolution],
    )
    assert.ok(
      played.find((c) => c.key === 'warn_arrow').priority >
        played.find((c) => c.key === evolution).priority,
    )
    assert.ok(played.length <= 8)
  }
})
