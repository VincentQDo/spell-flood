import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import {
  regionalSkin,
  packSkins,
  bosses,
  bossPose,
  travelPose,
  travelTick,
} from './encounterPoses.js'
import { actionFrame, shrineArt } from './regionalArt.js'
import { clipMeta, frameAt } from './moonwell.js'
import { selection } from './moonwellSelection.js'

test('regional art binds twelve ordinary skins, leaving champions out of combat', () => {
  const visited = new Set()
  for (const role of ['bat', 'wisp', 'brute', 'mage']) {
    for (let id = 1; id <= 64; id++) {
      for (let region = 0; region < 5; region++) {
        const skin = regionalSkin(role, id, region)
        if (skin) visited.add(skin.action)
      }
    }
  }
  assert.equal(visited.size, 12)
  assert.deepEqual(visited, new Set(packSkins.map((s) => s.action)))
  for (const skin of packSkins) {
    for (const key of [skin.action, skin.defeat, skin.finish]) {
      assert.equal(selection(key), 'game')
      assert.equal(clipMeta(key).n, key === skin.finish ? 24 : 8)
    }
    assert.doesNotMatch(skin.action, /M(04|08|12|16)-/)
    assert.deepEqual(clipMeta(skin.action).ms.slice(0, 4), [120, 120, 120, 120])
  }
  for (const role of ['burrower', 'gunner', 'summoner', 'archer', 'warder'])
    assert.equal(regionalSkin(role, 1, 0), null)
})

test('the same movement frame is used for individual actors and both crowd paths', () => {
  for (const skin of packSkins) {
    for (let id = 0; id < 4; id++) {
      const actor = { id, state: 'move' }
      for (const t of [0, 0.119, 0.12, 0.31, 0.48, 26.47]) {
        const pose = travelPose(actor, travelTick(t))
        assert.equal(actionFrame(actor, skin, t), pose)
        assert.equal(pose, (frameAt(skin.action, t, true, 'travel') + id) % 4)
      }
      actor.state = 'aim'
      actor.windup = 0.72
      const frames = [0.72, 0.5, 0.3, 0.01].map((timer) =>
        actionFrame({ ...actor, timer }, skin, 12),
      )
      assert.deepEqual(frames, [4, 5, 6, 7])
    }
  }
})

test('a traveler keeps its birthplace on save, migration and a trip across the map', () => {
  const run = new Campaign(917, 'normal', 'hero')
  run.step(1 / 60)
  const actor = run.spawn('wisp', 2048, 1536)
  assert.equal(actor.homeland, 0)
  actor.x = 6210
  actor.y = 4700
  const save = JSON.parse(JSON.stringify(run.saveCampaign()))
  const find = (enemies) => enemies.find((e) => e.id === actor.id)
  const skin = (e) => regionalSkin(e.type, e.id, e.homeland)
  const savedActor = find(save.battle.enemies)
  assert.equal(savedActor.homeland, 0)
  assert.equal(skin(find(Campaign.loadCampaign(save).enemies)), skin(actor))
  savedActor.homeland = 5
  assert.throws(() => Campaign.loadCampaign(save))
  delete savedActor.homeland
  assert.equal(skin(find(Campaign.loadCampaign(save).enemies)), null)
})

test('boss commitment survives the half-health transition and restore skips phase replay', () => {
  const king = { type: 'king', state: 'move', age: 4, hp: 100, maxHp: 100 }
  const track = {}
  const pose = () => bossPose(king, track)
  assert.equal(pose().clip, 'movement')
  Object.assign(king, {
    state: 'aim',
    hp: 49,
    timer: 0.27,
    windup: 1.08,
    aim: [{ kind: 'circle' }],
  })
  assert.deepEqual(pose(), { clip: 'windup', progress: 0.75 })
  Object.assign(king, { state: 'rest', timer: 0.5, aim: [] })
  assert.equal(pose().clip, 'primary')
  king.state = 'move'
  assert.equal(pose().clip, 'change')
  assert.equal(bossPose(king, {}).clip, 'movement')
  king.age += 0.8
  assert.equal(pose().clip, 'movement')
  king.state = 'charge'
  assert.equal(pose().clip, 'windup')
  assert.equal(bossPose({ ...king, type: 'knight' }, {}).clip, 'primary')
  for (const [type, boss] of Object.entries(bosses)) {
    for (const [pose, key] of Object.entries(boss)) {
      if (pose === 'size' || pose === 'shift') continue
      assert.ok(clipMeta(key))
      if (pose === 'secondary')
        assert.equal(selection(key), ['king', 'knight'].includes(type) ? 'game' : 'rehearsal', type)
    }
  }
})

test('only the live attack clock controls warning boundaries and owner cancellation', () => {
  for (const difficulty of ['relaxed', 'normal', 'hard']) {
    const run = new Campaign(887, difficulty, 'hero')
    const boss = run.spawn('knight', run.player.x - 280, run.player.y)
    run.telegraph(boss, 'charge')
    const [w] = run.warnings
    assert.equal(w.progress, 0)
    assert.equal(w.source, 'knight')
    run.moveEnemies(boss.windup - 0.001)
    assert.ok(run.warnings[0].progress > 0.99)
    const beforeRelease = boss.timer
    run.moveEnemies(beforeRelease)
    assert.equal(boss.state, 'charge')
    assert.equal(run.warnings.length, 0)
    run.telegraph(boss, 'arrow')
    assert.equal(run.warnings.length, 5)
    boss.hp = 0
    assert.equal(run.warnings.length, 0)
  }
})

test('every shrine overlay shares the base dimensions and authored pivot', () => {
  assert.equal(shrineArt.length, 5)
  for (const key of shrineArt) {
    const base = clipMeta(key)
    const aura = clipMeta(key + '-aura')
    assert.equal(base.n, 1)
    assert.equal(aura.n, 8)
    assert.deepEqual([base.w, base.h, base.origin], [aura.w, aura.h, aura.origin])
  }
})

test('all boss actions keep their pivots, authored durations and one-shot boundaries', () => {
  const times = {
    arrival: 720,
    movement: 960,
    windup: 790,
    primary: 605,
    secondary: 680,
    change: 735,
    recovery: 735,
    defeat: 870,
    crest: 735,
    finish: 870,
  }
  for (const [type, skin] of Object.entries(bosses)) {
    for (const [action, duration] of Object.entries(times)) {
      const key = skin[action]
      const meta = clipMeta(key)
      const rehearsal = type === 'moth' || type === 'dragon'
      assert.equal(selection(key), rehearsal ? 'rehearsal' : 'game', key)
      assert.equal(meta.n, action === 'finish' ? 32 : 28, key)
      assert.equal(meta.ms.length, meta.n, key)
      assert.equal(
        meta.ms.reduce((a, b) => a + b),
        duration,
        key,
      )
      assert.deepEqual(meta.origin, [0.5, 0.5], key)
      assert.equal(frameAt(key, duration / 1000), action === 'movement' ? 0 : meta.n - 1, key)
    }
  }
})

test('a shortened charge follows the actual dash and freezes with it, then recovers', () => {
  const actor = {
    type: 'knight',
    state: 'aim',
    age: 3,
    hp: 80,
    maxHp: 100,
    timer: 0.1,
    windup: 0.72,
    aim: [{ kind: 'charge', x: 5, y: 5, tx: 125, ty: 5 }],
  }
  const track = {}
  const pose = () => bossPose(actor, track)
  assert.equal(pose().clip, 'windup')
  Object.assign(actor, { state: 'charge', x: 65, y: 5, endX: 125, endY: 5, aim: [] })
  assert.deepEqual(pose(), { clip: 'primary', progress: 0.5 })
  actor.age += 0.9
  assert.deepEqual(pose(), { clip: 'primary', progress: 0.5 })
  Object.assign(actor, { state: 'rest', timer: 0.68 })
  assert.deepEqual(pose(), { clip: 'recovery', progress: 0 })
  actor.timer = 0.17
  assert.deepEqual(pose(), { clip: 'recovery', progress: 0.75 })
  Object.assign(actor, { state: 'move', timer: 0, age: 6 })
  assert.deepEqual(pose(), { clip: 'movement', seconds: 0 })
})

test('bosses settle after a volley without a phantom swing or meteor shower', () => {
  for (const type of ['knight', 'king']) {
    const actor = {
      type,
      hp: 80,
      maxHp: 100,
      age: 2,
      state: 'aim',
      aim: [{ kind: 'arrow' }],
      timer: 0.01,
      windup: 0.64,
    }
    const track = {}
    bossPose(actor, track)
    Object.assign(actor, { state: 'rest', timer: 0.5, aim: [] })
    assert.deepEqual(bossPose(actor, track), { clip: 'windup', progress: 1 })
    actor.timer = 0.125
    assert.deepEqual(bossPose(actor, track), { clip: 'windup', progress: 0.25 })
  }
})

test('arrival and meteor recovery lead into the start of the movement loop', () => {
  const actor = { type: 'king', hp: 80, maxHp: 100, state: 'move', age: 0.15 }
  const track = {}
  assert.equal(bossPose(actor, track).clip, 'arrival')
  actor.age = 0.72
  assert.deepEqual(bossPose(actor, track), { clip: 'movement', seconds: 0 })
  track.attack = 'circle'
  Object.assign(actor, { state: 'rest', timer: 0.1, age: 3 })
  assert.deepEqual(bossPose(actor, track), { clip: 'primary', progress: 0.8 })
  Object.assign(actor, { state: 'move', timer: 0, age: 3.1 })
  assert.deepEqual(bossPose(actor, track), { clip: 'recovery', progress: 0 })
  actor.age = 3.53
  const pose = bossPose(actor, track)
  assert.equal(pose.clip, 'movement')
  assert.ok(Math.abs(pose.seconds - 0.01) < 1e-9)
})

test('both boss bodies draw above player impacts without dropping hostile telegraphs', async () => {
  const { paintSpecials } = await import('./worldArt.js')
  const draws = []
  const scene = {
    specials: ['brute', 'knight', 'mage', 'king'].map((type) => ({ type })),
    frontBosses: [],
    actor(_c, e) {
      draws.push(e.type)
    },
  }
  paintSpecials(scene, {}, 0)
  assert.deepEqual(draws, ['brute', 'mage'])
  assert.deepEqual(
    scene.frontBosses.map((e) => e.type),
    ['knight', 'king'],
  )
  assert.equal(scene.specials.length, 4)
  scene.specials.length = 0
  paintSpecials(scene, {}, 1)
  assert.equal(scene.frontBosses.length, 0)
})
