import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { PNG } from 'pngjs'
import { Campaign } from './campaign.js'
import { bosses } from './encounterPoses.js'
import { clipMeta } from './moonwell.js'
import {
  bossBoltRadius,
  bossImpact,
  bossMask,
  currentBossMask,
  fillBossMask,
  hitBossMask,
  shotTargets,
} from './bossHits.js'
import { castCraft } from './spellcraft.js'
import { setModifiers } from './progression.js'
import { drawRegionalActor } from './regionalArt.js'
import { describeSpell } from './spellFusion.js'
import { spellPixels } from './spellPixels.js'
import { boltRadius } from './weapons.js'
import { maxRanks } from './modifiers.js'
import { knightScale, kingScale } from './bossSize.js'

const dt = 1 / 60
const types = ['knight', 'king']
const scales = { knight: knightScale, king: kingScale }
const clips = ['arrival', 'movement', 'windup', 'primary', 'secondary', 'change', 'recovery']
const hits = (run) => run.events.filter((e) => e.type === 'hit')
const fire = (run, frames = 60) => {
  for (let i = 0; i < frames; i++) {
    run.time += dt
    run.moveShots(dt)
  }
}

test('every painted hit row is solid art, across both faces and all 392 live frames', () => {
  for (const type of types)
    for (const clip of clips) {
      const key = bosses[type][clip]
      const { w, h, n } = clipMeta(key)
      const image = PNG.sync.read(
        readFileSync(new URL('../art/motion/' + key + '.png', import.meta.url)),
      )
      assert.equal(image.width, w * n)
      for (let i = 0; i < n; i++) {
        const m = bossMask(type, key, i, 0, 0)
        let count = 0
        fillBossMask(
          {
            save() {},
            restore() {},
            translate() {},
            scale() {},
            fillRect(x, y, size) {
              for (let j = x; j < x + size; j++) {
                if (image.data[(y * image.width + i * w + j) * 4 + 3] < 128)
                  assert.fail('target outside sprite at ' + [key, i, j, y].join('/'))
                count++
              }
            },
          },
          m,
        )
        if (clip !== 'arrival') assert.ok(count > 1000)
        if (clip === 'arrival' && !i) assert.equal(count, 0, 'portal cannot be hit')
        assert.equal(m.sy, bosses[type].size / h)
        assert.equal(m.oy, bosses[type].shift - bosses[type].size / 2)
        const flipped = bossMask(type, key, i, 0, 0, true)
        assert.equal(flipped.sx, -m.sx)
        assert.ok(Math.abs(flipped.left + m.right) < 1e-8)
        assert.ok(Math.abs(flipped.right + m.left) < 1e-8)
      }
    }
})

test('rod collision radius reaches the leading tip of each painted head, excluding glow', () => {
  const run = new Campaign()
  for (const mods of [{}, { pierce: 1 }, { blast: 1, ember: 1 }, maxRanks]) {
    setModifiers(run, mods)
    const data = spellPixels(describeSpell(run))
    for (let f = 0; f < 4; f++) {
      assert.ok(data[(16 * 128 + f * 32 + 31) * 4 + 3])
    }
    for (const parry of [true, false]) {
      const r = boltRadius(run, parry)
      assert.equal(bossBoltRadius(r), Math.round(Math.min(88, 18 + 2.32 * r)) / 2)
    }
  }
})

test('fast shots, tangencies and transparent gaps agree with the editor at all scale presets', () => {
  for (const type of types)
    for (const flipped of [true, false])
      for (const size of [0.5, 1, 1.75]) {
        const mask = bossMask(
          type,
          bosses[type].movement,
          9,
          320,
          240,
          flipped,
          size / scales[type],
        )
        const r = 25
        const y = mask.top - r
        const t = bossImpact(mask, -320, y, 960, y, r)
        assert.ok(t > 0 && t < 1)
        assert.equal(bossImpact(mask, -320, y - 0.01, 960, y - 0.01, r), Infinity)
        const corner = mask.left - r * 0.9
        assert.equal(bossImpact(mask, corner, y + 1, corner, y + 1, r), Infinity)
        assert.equal(bossImpact(mask, 320, 240, 320, 240, r), 0)
      }
  const m = bossMask('king', bosses.king.windup, 27, 0, 0)
  // The gauntlet hovers separately during windup. Test both sides of the air gap.
  const sample = (x, y) => {
    const u = m.ox + (x + 0.5) * m.sx
    const v = m.oy + (y + 0.5) * m.sy
    return bossImpact(m, u, v, u, v, 0)
  }
  assert.equal(sample(31, 46), 0)
  assert.equal(sample(46, 46), Infinity)
  assert.equal(sample(72, 46), 0)
})

test('a neighboring-cell hit lands at the visible edge, without raising contact damage', () => {
  for (const type of types)
    for (const parry of [true, false]) {
      const run = new Campaign()
      setModifiers(run, {})
      const e = run.spawn(type, run.player.x + 430, run.player.y)
      e.age = 1
      const m = currentBossMask(e)
      const r = bossBoltRadius(boltRadius(run, parry))
      const y = m.top - r + 1
      const x = run.player.x
      const t = bossImpact(m, x, y, e.x + 450, y, r)
      const impact = x + (e.x + 450 - x) * t
      assert.ok(Number.isFinite(impact))
      assert.ok(shotTargets(run, impact, y, r).includes(e))
      assert.ok(castCraft(run, 0, { x, y }, 1, parry))
      fire(run)
      const contacts = hits(run)
      assert.equal(contacts.length, 1)
      assert.equal(contacts[0].reflected, parry)
      assert.ok(Math.abs(contacts[0].x - impact) < 1e-7)
      assert.equal(contacts[0].y, y)
      assert.equal(e.r, type === 'knight' ? 32 : 44)
    }
})

test('return, echo, pierce, splash and fragments hit the same boss without duplicate contacts', () => {
  for (const [mods, count] of [
    [{ recall: 1 }, 1],
    [{ echo: 1, recall: 1 }, 2],
    [{ pierce: 1, recall: 1 }, 2],
    [{ blast: 1, pierce: 1, recall: 1 }, 4],
  ]) {
    const run = new Campaign()
    setModifiers(run, mods)
    const e = run.spawn('knight', run.player.x + 410, run.player.y)
    e.age = 1
    assert.ok(castCraft(run, 0))
    fire(run, 200)
    assert.equal(hits(run).length, count)
    assert.equal(run.shots.length, 0)
  }
  const run = new Campaign()
  const e = run.spawn('king', run.player.x + 430, run.player.y)
  e.age = 1
  const m = currentBossMask(e)
  const s = run.projectile('fork', run.player.x, m.top - 5, 0, [])
  s.vx = 60000
  run.moveShots(dt)
  assert.equal(hits(run).length, 1)
  assert.ok(hits(run)[0].x < e.x)
})

test('a cape protruding through a pillar cannot be hit from the other side', () => {
  const run = new Campaign()
  const e = run.spawn('knight', 3777, 2588)
  e.dx = 1
  const m = bossMask('knight', bosses.knight.movement, 8, e.x, e.y, false, 1 / knightScale)
  const x = 3662,
    y = 2642
  assert.equal(bossImpact(m, x, y, x, y, 25), 0)
  assert.equal(hitBossMask(m, e, x, y, x, y, 25), Infinity)
})

test('one pose clock survives save and reload, skipped draws and a cold art cache', () => {
  for (const type of types) {
    const run = new Campaign()
    const e = run.spawn(type, run.player.x - 330, run.player.y)
    e.age = 1
    run.telegraph(e, type === 'knight' ? 'charge' : 'circle')
    for (let i = 0; i < 12; i++) run.moveEnemies(dt)
    const checkpoint = structuredClone(run.saveCampaign())
    const restored = Campaign.loadCampaign(checkpoint)
    const scene = { bossTracks: new WeakMap() }
    const c = { save() {}, restore() {}, translate() {}, scale() {}, fillRect() {} }
    for (let i = 0; i < 140; i++) {
      run.moveEnemies(dt)
      restored.moveEnemies(dt)
      const a = currentBossMask(e),
        b = currentBossMask(restored.boss)
      if (i % 5 === 0) {
        assert.ok(drawRegionalActor(scene, c, e))
        assert.equal(scene.bossTracks.get(e), a)
      }
      assert.deepEqual([a.key, a.frame, a.ox, a.oy], [b.key, b.frame, b.ox, b.oy])
    }
    const clock = checkpoint.battle.enemies[0].bossClock
    assert.equal(clock.state, 'aim')
    clock.start = 'bad'
    assert.throws(() => Campaign.loadCampaign(checkpoint))
    delete checkpoint.battle.enemies[0].bossClock
    assert.doesNotThrow(() => Campaign.loadCampaign(checkpoint))
  }
})
