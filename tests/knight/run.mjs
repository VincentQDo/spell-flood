// Fixed-step control for the first hunt. Keep the draft and movement shared
// with hunt-balance.mjs. No renderer flags or diagnostics in the game bundle.
import assert from 'node:assert/strict'
import { Campaign } from '../../src/campaign.js'
import { encounterView, margin } from '../../src/arrivals.js'
import { detour } from '../../src/navigation.js'
import { HeroMotion } from '../../src/motion.js'
import { chooseEvolution, collectXP, learn } from '../../src/progression.js'
import { wallHit } from '../../src/terrain.js'
import { phoneFrame } from '../../src/viewport.js'
import { boltRange, boltRadius } from '../../src/weapons.js'
import { camera, inView } from '../../src/worldArt.js'
import { input, choose, settle } from '../campaign-policy.mjs'
import { visibleBody } from './body.mjs'

const dt = 1 / 60
const tick = (run) => Math.round(run.time * 60)
const build = (run) => Object.fromEntries(Object.entries(run.mods).filter(([, rank]) => rank))
const point = ({ x, y }) => [x, y].map(Math.round)

// The centerline must actually cross the viewport. Endpoints alone miss
// charges sweeping from one edge to the other. Ignore edge indicators.
export function crosses(view, { x, y, tx, ty }) {
  let lo = 0,
    hi = 1
  for (const [a, b, min, size] of [
    [x, tx, view.x, view.w],
    [y, ty, view.y, view.h],
  ]) {
    if (a === b) {
      if (a < min || a > min + size) return false
      continue
    }
    const first = (min - a) / (b - a),
      last = (min + size - a) / (b - a)
    lo = Math.max(lo, Math.min(first, last))
    hi = Math.min(hi, Math.max(first, last))
  }
  return lo <= hi
}

export function step(run, replay) {
  const skill = !run.skill && !!run.weaponTarget()
  if (skill) run.useSkill()
  const move = input(run, 'evade')
  run.step(dt, move)
  const pause = collectXP(run, dt)
  run.events.length = 0
  const picks = []
  while (run.offer || run.evolutionPending) {
    if (run.evolutionPending) {
      picks.push('starcaller')
      chooseEvolution(run, 'starcaller')
    } else {
      const pick = choose(run.offer)
      picks.push(pick)
      learn(run, pick)
    }
  }
  replay?.push({ move, skill, picks })
  return !pause && run.status === 'playing'
}

function phaseOf(boss, lastAttack, detouring) {
  if (boss.approaching) return 'approach'
  if (boss.pattern === 'change') return 'change'
  if (boss.state === 'aim') return lastAttack + 'Tell'
  if (boss.state === 'charge') return 'lunge'
  if (boss.state === 'rest') return lastAttack + 'Recovery'
  return detouring ? 'detour' : 'chase'
}

export function hunt(seed, width, height, replay) {
  const run = new Campaign(seed, 'normal')
  run.frame = phoneFrame(width, height)
  for (let wave = 1; wave <= 2; wave++) {
    while (run.status === 'playing' && run.time < 210) step(run)
    assert.equal(run.status, 'reward', 'Did not reach wave 3 on seed ' + seed)
    settle(run, 'defense')
  }
  const row = {
    seed,
    width,
    height,
    frame: run.frame,
    margin: margin('knight'),
    start: build(run),
    charges: [],
    losses: [],
    hits: [],
    picks: [],
  }
  if (replay) {
    replay.start = structuredClone(run.saveCampaign())
    replay.inputs = []
  }
  const frames = []
  const motion = new HeroMotion()
  motion.reset(run.player)
  camera(run, 0, false, run.frame)
  const track = {}
  let lastAttack, charge, detouring
  // Use the actual combat log, including lethal hits and hits culled from FX.
  const hit = run.log.hit.bind(run.log)
  run.log.hit = (time, damage, enemy) => {
    hit(time, damage, enemy)
    if (enemy.type === 'knight' && damage > 0) row.hits.push({ tick: tick(run), damage })
  }
  const hurt = run.hurt.bind(run)
  run.hurt = (source, attack, parried) => {
    const hp = run.player.hp,
      before = run.waveHits
    hurt(source, attack, parried)
    if (run.waveHits > before)
      row.losses.push({ tick: tick(run), source, attack, hearts: hp - run.player.hp })
  }
  const pursue = run.pursue.bind(run)
  run.pursue = (e, seconds) => {
    if (e.type === 'knight') detouring = detour({ ...e }, run.player, 890)
    pursue(e, seconds)
  }
  while (run.status === 'playing' && run.time < 210) {
    detouring = false
    const before = run.boss
    const previous = before?.state
    const level = run.level
    motion.advance(run.player, dt, () => step(run, replay?.inputs))
    const v = camera(run, dt, false, run.frame, motion)
    const t = tick(run)
    if (run.level !== level) row.picks.push({ tick: t, level: run.level, mods: build(run) })
    const e = run.boss
    if (!e) {
      if (before && before.hp === 0) row.kill = t
      continue
    }
    if (!before) {
      row.spawn = t
      row.spawnPosition = point(e)
      row.hp = e.maxHp
      row.spawnBuild = build(run)
    }
    const center = inView(v, e.x, e.y)
    const body = visibleBody(v, e, track)
    if (body) row.firstBody ??= t
    if (center) row.firstCenter ??= t
    if (!e.approaching) row.entry ??= t
    if (e.state === 'aim' && previous !== 'aim') {
      const a = e.aim[0]
      lastAttack = a.kind
      if (a.kind === 'charge') {
        charge = { lock: t, from: point(e), to: point({ x: a.tx, y: a.ty }) }
        row.charges.push(charge)
      }
    }
    if (e.state === 'charge' && previous === 'aim') charge.release = t
    if (e.state === 'rest' && previous === 'charge') {
      Object.assign(charge, { land: t, at: point(e), center, body })
    }
    const phase = phaseOf(e, lastAttack, detouring)
    const p = run.player
    const range = Math.hypot(p.x - e.x, p.y - e.y) <= boltRange(run)
    const proxy = inView(encounterView(run), e.x, e.y)
    const clear = (r) => !wallHit(p.x, p.y, e.x, e.y, r)
    const eligible = !e.approaching && range && proxy && (clear(boltRadius(run)) || clear(6))
    const selected = run.weaponTarget() === e
    assert(!selected || eligible)
    const warnings = run.warnings.filter((w) => w.source === 'knight')
    const adds = run.enemies.filter(
      (a) => a !== e && a.hp > 0 && !a.approaching && inView(v, a.x, a.y),
    ).length
    frames.push({
      t,
      phase,
      center,
      body,
      proxy,
      range,
      eligible,
      selected,
      adds,
      lanes: warnings.length,
      visibleLanes: warnings.filter((w) => crosses(v, w)).length,
      x: e.x,
      y: e.y,
      viewX: v.x,
      viewY: v.y,
      hp: e.hp,
    })
  }
  row.outcome = run.status
  assert.equal(row.losses.length, run.waveHits)
  if (row.kill)
    assert.equal(
      row.hits.reduce((s, h) => s + h.damage, 0),
      row.hp,
    )
  return { row, frames }
}
