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
      assert.equal(clipMeta(key).n, 8)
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
      if (pose === 'size') continue
      assert.ok(clipMeta(key))
      if (pose === 'secondary') assert.equal(selection(key), 'rehearsal', type)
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
