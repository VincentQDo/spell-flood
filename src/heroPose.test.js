import test from 'node:test'
import assert from 'node:assert/strict'
import { HEROES, TIMING } from './heroes.js'
import { HeroPose, facing } from './heroPose.js'
import { HeroMotion } from './motion.js'
import { Campaign } from './campaign.js'
import { Run } from './sim.js'
import { snapshot } from './saves.js'
import { clipMeta } from './moonwell.js'
import { WEAPONS } from './weapons.js'
import { enableProgress } from './progression.js'
import { castCraft, tickCraft } from './spellcraft.js'

const dt = 1 / 60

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
        if (action === 'Technique') {
          assert.equal(meta.n, 16)
          assert.ok(meta.releaseFrame >= 0 && meta.releaseFrame < meta.n)
          techniques.add(key)
        } else bodies.add(key)
      }
    }
  }
  assert.equal(bodies.size, 360)
  assert.equal(techniques.size, 120)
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
  assert.equal(pose.frame, 11)
  run.status = 'won'
  pose.advance(run, dt, true)
  assert.equal(pose.action, 'Victory')
  assert.equal(pose.frame, 15)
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
      const target = run.spawn('brute', run.player.x + 140, run.player.y + 140)
      target.hp = 100000
      run.cast = 0.025
      pose.advance(run, dt)
      assert.equal(pose.action, 'Technique')
      const meta = clipMeta(pose.key)
      assert.ok(pose.frame < meta.releaseFrame)
      run.hasRoom = () => false
      assert.equal(run.castSpell(run.runes), false)
      run.cast = 0
      pose.advance(run, dt)
      assert.equal(pose.action, 'Idle')
      assert.equal(
        run.events.some((e) => e.primary),
        false,
      )
      run.hasRoom = () => true
      assert.ok(run.castSpell(run.runes))
      const first = run.shots[0]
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
    run.skillActive -= TIMING[hero].at[1] ?? TIMING[hero].at[0]
    pose.advance(run, dt)
    assert.equal(pose.action, 'Skill')
    assert.equal(pose.frame, { hero: 5, ranger: 11, knightess: 0, kitsune: 0, tempest: 7 }[hero])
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
