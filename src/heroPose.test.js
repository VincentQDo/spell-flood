import test from 'node:test'
import assert from 'node:assert/strict'
import { HEROES, TIMING } from './heroes.js'
import { HeroPose, facing } from './heroPose.js'
import { HeroMotion } from './motion.js'
import { Campaign } from './campaign.js'
import { Run } from './sim.js'
import { snapshot } from './saves.js'
import { clipMeta } from './moonwell.js'
import { scales } from './viewport.js'
import { WEAPONS } from './weapons.js'
import { enableProgress } from './progression.js'
import { castCraft, tickCraft } from './spellcraft.js'
import legacy from '../art/moonwell/runtime.json' with { type: 'json' }
import { paintHero, stride } from './heroRig.js'
import { cropPose } from './heroFrames.js'
import { FOOT_X, FOOT_Y } from './heroPixels.js'
import { isMelee } from './melee.js'

const dt = 1 / 60
const elapsed = (clip, end = clip.n) => clip.ms.slice(0, end).reduce((sum, ms) => sum + ms, 0)

test('all 360 hero clips and 120 technique strips share a foot anchor at 48,75', () => {
  const bodies = new Set()
  const techniques = new Set()
  for (const { hero, id } of Object.values(WEAPONS)) {
    const run = new Run(41, 'normal', hero)
    run.weapon = id
    const pose = new HeroPose(run)
    for (let dir = 0; dir < 8; dir++) {
      for (const action of [
        'Idle',
        'Walk',
        'Run',
        'Dash',
        'Hurt',
        'Attack',
        'Skill',
        'Victory',
        'Kneel',
        'Technique',
      ]) {
        const key = pose.path(action, dir)
        const meta = clipMeta(key)
        assert.ok(meta, key)
        assert.deepEqual(meta.origin, [48 / 96, 75 / 96])
        assert.equal(meta.w, 96)
        assert.equal(meta.h, 96)
        const original = legacy[key]
        assert.equal(meta.n, original.n * 2, key)
        assert.equal(meta.ms.length, meta.n, key)
        assert.equal(meta.loop, original.loop, key)
        assert.ok(Math.abs(elapsed(original) - elapsed(meta)) < 1e-6, key)
        assert.equal(meta.grip.length, 2 * meta.n, key)
        assert.ok(
          meta.grip.every((x) => Number.isInteger(x) && x > 0 && x < 96),
          key,
        )
        if (action === 'Technique') {
          assert.equal(meta.n, 32)
          assert.ok(meta.releaseFrame >= 0 && meta.releaseFrame < meta.n)
          assert.ok(
            Math.abs(elapsed(meta, meta.releaseFrame) - elapsed(original, original.releaseFrame)) <
              1e-6,
            key,
          )
          techniques.add(key)
        } else bodies.add(key)
      }
    }
  }
  assert.equal(bodies.size, 360)
  assert.equal(techniques.size, 120)
})

test('the boot plants, pushes off and returns without skipping at either contact', () => {
  for (const run of [true, false]) {
    const contact = run ? 0.34 : 0.54
    const reach = run ? 9.5 : 5.5
    assert.equal(stride(0, run).reach, reach)
    assert.equal(stride(contact, run).reach, -reach)
    assert.equal(stride(contact / 2, run).lift, 0)
    assert.ok(stride((1 + contact) / 2, run).lift > 5)
    for (const t of [0, contact]) {
      const dt = 1e-6
      const before = stride(t - dt, run)
      const after = stride(t + dt, run)
      const velocity = (after.reach - before.reach) / (2 * dt)
      assert.ok(Math.abs(velocity + (2 * reach) / contact) < 0.001)
      for (const p of ['lift', 'toe', 'heel']) assert.ok(Math.abs(before[p] - after[p]) < 0.001)
    }
  }
})

test('thumb pressure controls stride cadence and running uses all the in-between poses', () => {
  const run = new Campaign()
  const pose = new HeroPose(run)
  const move = (x) => {
    run.moveHero(dt, { x })
    run.time += dt
    pose.advance(run, dt)
    return pose.strideRate
  }
  const creep = move(0.1)
  const walk = move(0.52)
  const jog = move(0.72)
  const sprint = move(1)
  assert.ok(creep < walk && walk < jog && jog < sprint)
  const frames = new Set()
  for (let i = 0; i < 40; i++) {
    move(1)
    frames.add(pose.frame)
  }
  assert.equal(pose.action, 'Run')
  assert.equal(frames.size, clipMeta(pose.key).n)
})

test('at every zoom the glow stays on the grip and a cold turn draws the requested frame offline', (t) => {
  const pose = new HeroPose(new Campaign())
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw Error('offline')
  })
  const old = globalThis.document
  globalThis.document = {
    createElement: () => ({
      getContext() {
        return {
          createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: ({ data }) => {
            this.pixels = new Uint32Array(data.buffer)
          },
        }
      },
    }),
  }
  t.after(() => {
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  })
  let sprite, light
  const c = { drawImage: (...args) => (sprite = args) }
  const glow = (_, x, y) => (light = [x, y])
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6)
  for (const [action, face, frame] of [
    ['Run', 2, 17],
    ['Run', 3, 18],
    ['Dash', 3, 1],
  ]) {
    pose.clip(action, face, frame)
    const n = pose.meta.loop ? pose.meta.n : pose.meta.n - 1
    const { rgba, grip } = paintHero(pose.hero, pose.weapon, action, face, frame / n)
    const { left, top, w, h } = cropPose(rgba)
    const unit = 1.18 * 2
    for (const zoom of scales) {
      const focus = Math.max(1, 0.72 / zoom)
      assert.ok(pose.draw(c, 180, 220, zoom, 1.18, glow))
      const [img, x, y, width, height] = sprite
      assert.deepEqual([img.width, img.height, width, height], [w, h, w * unit, h * unit])
      assert.ok(img.pixels[(grip[1] - top) * w + grip[0] - left])
      near((x + (FOOT_X - left) * unit - 180) * focus, 0)
      near((y + (FOOT_Y - top) * unit - 220) * focus, 27)
      near(light[0], x + (grip[0] - left) * unit)
      near(light[1], y + (grip[1] - top) * unit)
    }
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('thumb hysteresis, stride continuity, diagonal turns, wall clamps and foot planting', () => {
  assert.equal(facing((25 * Math.PI) / 180, 0), 0)
  assert.equal(facing((32 * Math.PI) / 180, 0), 1)
  assert.equal(facing(-(25 * Math.PI) / 180, 0), 0)
  const run = new Campaign()
  const pose = new HeroPose(run)
  const move = (input) => {
    run.moveHero(dt, input)
    run.time += dt
    pose.advance(run, dt)
  }
  move({ x: 0.25 })
  assert.equal(pose.action, 'Walk')
  const phase = pose.phase
  move({ x: 1, y: -1 })
  assert.ok(pose.phase > phase)
  assert.equal(pose.action, 'Run')
  assert.equal(pose.face, 7)
  move({})
  assert.equal(pose.action, 'Idle')
  assert.equal(pose.face, 7)
  run.player.x = run.bounds.px2
  move({ x: 1 })
  move({ x: 1 })
  assert.equal(pose.action, 'Idle')
  move({ x: -1, dash: true })
  assert.equal(pose.action, 'Dash')
  assert.equal(pose.face, 4)
  assert.equal(pose.frame, 0)
  pose.event({ type: 'hurt' })
  move({ y: -1 })
  assert.equal(pose.action, 'Dash')
  assert.equal(pose.face, 4)
  run.player.dash = 0
  run.skillActive = 0.4
  move({})
  assert.equal(pose.action, 'Hurt')
  pose.hurt = -Infinity
  move({})
  assert.equal(pose.action, 'Skill')
  run.status = 'dead'
  move({})
  assert.equal(pose.action, 'Kneel')
  for (let i = 0; i < 20; i++) pose.advance(run, dt)
  assert.equal(pose.frame, 23)
  run.status = 'won'
  pose.advance(run, dt, true)
  assert.equal(pose.action, 'Victory')
  assert.equal(pose.frame, 31)
})

test('30, 60, 90 and 120 Hz playback advances no simulation ticks and changes no save fields', () => {
  const control = new Campaign(960)
  const step = (run, delta) =>
    run.step(delta, { x: 1, y: run.time < 1 ? 0 : 1, dash: run.time === 0 })
  for (let i = 0; i < 120; i++) step(control, dt)
  for (const hz of [30, 60, 90, 120]) {
    const run = new Campaign(960)
    // Victory receipts identify attempts independently of the gameplay seed.
    run.rewards.receipt = control.rewards.receipt
    const motion = new HeroMotion()
    motion.reset(run.player)
    const pose = new HeroPose(run)
    for (let i = 0; i < hz * 2; i++) {
      motion.advance(run.player, 1 / hz, (delta) => step(run, delta))
      for (const event of run.events) pose.event(event)
      run.events.length = 0
      pose.advance(run, 1 / hz)
      if (run.time > 0.5) assert.equal(pose.travel, 'Run')
      if (i === hz) {
        const { phase, frame } = pose
        // A paused render may repaint more than once without advancing.
        pose.draw({}, 0, 0, 1)
        pose.draw({}, 0, 0, 0.5)
        assert.equal(pose.phase, phase)
        assert.equal(pose.frame, frame)
      }
    }
    assert.deepEqual(snapshot(run), snapshot(control), String(hz))
  }
})

test('only successful primary volleys release the correct technique, even when time skips', () => {
  for (const { hero, id } of Object.values(WEAPONS)) {
    for (const awakened of [false, true]) {
      const run = new Run(122, 'normal', hero)
      enableProgress(run, { echo: 1, fork: 1, haste: 8 })
      Object.assign(run, { weapon: id, awakened })
      const pose = new HeroPose(run)
      const melee = isMelee(id)
      const d = melee ? 60 : 140
      const target = run.spawn('brute', run.player.x + d, run.player.y + d)
      target.hp = 100000
      run.cast = 0.025
      pose.advance(run, dt)
      assert.equal(pose.action, 'Technique')
      const meta = clipMeta(pose.key)
      assert.ok(pose.frame < meta.releaseFrame)
      if (melee) target.x += 400
      run.hasRoom = () => false
      assert.equal(run.castSpell(run.runes), false)
      run.cast = 0
      pose.advance(run, dt)
      assert.equal(pose.action, 'Idle')
      assert.equal(
        run.events.some((e) => e.primary),
        false,
      )
      if (melee) target.x -= 400
      run.hasRoom = () => !melee
      assert.ok(run.castSpell(run.runes), id)
      const first = melee ? run.player : run.shots[0]
      tickCraft(run, 0.3)
      castCraft(run, 0, run.player, 1, true)
      run.useSkill()
      const cues = run.events.filter((e) => e.primary)
      assert.equal(cues.length, 1)
      const [cue] = cues
      assert.equal(cue.primary, id)
      assert.equal(cue.facing, Math.PI / 4)
      assert.equal(cue.x, first.x)
      assert.equal(cue.y, first.y)
      for (const e of run.events) pose.event(e)
      run.skillActive = 0
      pose.advance(run, 0.095)
      assert.equal(pose.key, 'loadouts/' + id + '/SE')
      assert.equal(pose.frame, meta.releaseFrame)
    }
  }
})

test('sustained skills follow the simulation clock, and Sunward samples only cleared shots', () => {
  for (const hero of Object.keys(HEROES)) {
    const run = new Run(14, 'normal', hero)
    const pose = new HeroPose(run)
    run.skillActive = TIMING[hero].duration
    pose.advance(run, dt)
    assert.equal(pose.frame, 0)
    const frames = {
      hero: [0, 10, 20],
      ranger: [22],
      knightess: [0, 0, 0],
      kitsune: [0, 0, 0, 0],
      tempest: [0, 14, 28],
    }
    for (const [i, cue] of TIMING[hero].at.entries()) {
      run.skillActive = TIMING[hero].duration - cue
      pose.advance(run, dt)
      assert.equal(pose.action, 'Skill')
      assert.equal(pose.frame, frames[hero][i], hero)
    }
  }
  const run = new Run(44, 'normal', 'knightess')
  const shot = { x: run.player.x, y: run.player.y, r: 1, hostile: true }
  const ally = { ...shot, hostile: false }
  const far = { ...shot, x: shot.x + 500 }
  run.shots = [ally, far, ...Array(10).fill(shot)]
  run.useSkill()
  assert.deepEqual(run.shots, [ally, far])
  assert.equal(run.events.filter((e) => e.type === 'deflect').length, 4)
})
