import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Wildlands } from './wildlands.js'
import { Campaign } from './campaign.js'
import { phoneFrame } from './viewport.js'
import { destination, tickSites, regionAt } from './sites.js'
import { camera, scales, inView } from './worldArt.js'

test('camera follows smoothly, clamps all four corners at every zoom and keeps the player in view', () => {
  const run = new Wildlands()
  const p = run.player,
    v = camera(run)
  assert.equal(v.zoom, 0.75)
  assert.deepEqual([v.x + v.w / 2, v.y + v.h / 2, v.w, v.h], [4096, 3072, 1280 / 0.75, 960])
  const x = v.x
  p.x += 140
  camera(run, 1 / 60)
  assert.ok(v.x > x && v.x < x + 140)
  camera(run, 1 / 60, true)
  assert.equal(v.x, x + 140)
  for (let i = 0; i < scales.length; i++) {
    run.zoomIndex = i
    for (p.x of [96, 8096])
      for (p.y of [96, 6048]) {
        camera(run)
        assert.ok(inView(v, p.x, p.y))
        assert.ok(v.x >= 0 && v.y >= 0 && v.x + v.w <= 8192 && v.y + v.h <= 6144)
      }
  }
})
test('portrait and landscape phones have the same world framing across both modes and crowd sizes', () => {
  const games = [new Campaign(), new Wildlands(), new Wildlands({ legion: true })]
  for (const frame of [phoneFrame(393, 852), phoneFrame(852, 393)]) {
    for (const [zoomIndex, scale] of scales.entries()) {
      const views = games.map((game) => {
        game.zoomIndex = zoomIndex
        return camera(game, 0, true, frame)
      })
      assert.deepEqual(views[0], views[1])
      assert.deepEqual(views[0], views[2])
      assert.equal(views[0].w, frame.width / scale)
      assert.equal(views[0].h, frame.height / scale)
    }
  }
})
test('each shrine activates once, grants its boon and the center requires all four', () => {
  const run = new Wildlands({ threat: 'training' })
  const visit = (i) => {
    const { x, y } = run.sites[i]
    run.player.x = x
    run.player.y = y
    tickSites(run, 1 / 60)
    assert.equal(regionAt(x, y), i)
  }
  visit(4)
  assert.equal(run.homecoming, false)
  run.beacon = 2
  assert.equal(destination(run), run.sites[2])
  const base = run.walkSpeed
  visit(0)
  assert.equal(run.walkSpeed, base * 1.2)
  visit(1)
  run.skill = 2
  tickSites(run, 1)
  assert.equal(run.skill, 1.5)
  visit(2)
  assert.equal(run.sitePower, true)
  assert.equal(run.beacon, -1)
  assert.equal(destination(run), run.sites[3])
  visit(4)
  assert.equal(run.homecoming, false)
  visit(3)
  assert.equal(run.litSites, 4)
  assert.equal(destination(run), run.sites[4])
  run.player.hp--
  run.time = run.nextBloom
  tickSites(run, 1 / 60)
  assert.equal(run.player.hp, run.player.maxHp)
  visit(4)
  visit(4)
  assert.equal(destination(run), null)
  assert.equal(run.homecoming, true)
  assert.equal(run.nextPulse, run.time + 15)
  assert.equal(run.events.filter((e) => e.type === 'shrine').length, 5)
  assert.ok(run.sites.every((s) => s.active))
})
test('Moonwell wave passes through every radius just once and expires', () => {
  const run = new Wildlands({ threat: 'training' })
  run.enemies.length = 0
  run.reindex()
  const { x, y } = run.player
  const enemy = run.spawn('brute', x + 600, y)
  enemy.hp = enemy.maxHp = 10000
  run.litSites = 4
  for (const s of run.sites.slice(0, 4)) s.active = true
  for (let i = 0; i < 60; i++) tickSites(run, 1 / 60)
  assert.equal(run.pulse, null)
  assert.equal(run.events.filter((e) => e.type === 'hit' && e.id === enemy.id).length, 1)
})
