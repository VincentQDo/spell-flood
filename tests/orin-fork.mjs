// Isolated, deterministic comparison. Pass the directory of any compatible
// checkout as an argument, e.g. node tests/orin-fork.mjs /tmp/spell-flood-27.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const root = process.argv.slice(2).find((arg) => !arg.startsWith('--')) || '.'
const source = (name) => pathToFileURL(resolve(root, 'src', name))
const { Campaign } = await import(source('campaign.js'))
const { setModifiers } = await import(source('progression.js'))
const seconds = 60,
  hz = 60,
  dt = 1 / hz
const rows = []

function probe(scene, ranks, range = 450) {
  const run = new Campaign(54)
  const p = run.player
  // The central pillars block a crossing lane. Compare all loadouts in a
  // clear stretch where the widest row of dummies fits without hitting ruins.
  Object.assign(p, { x: 5300, y: 2900 })
  setModifiers(run, { velocity: 1, ...ranks })
  function dummy(type, x, y) {
    const foe = run.spawn(type, p.x + x, p.y + y)
    foe.hp = foe.maxHp = 1e8
    return foe
  }
  if (scene === 'wall') {
    for (let i = -11; i <= 11; i++) dummy('brute', range, 50 * i)
  } else if (scene === 'staggered') {
    for (let i = 0; i < 3; i++)
      for (let j = -4; j <= 4; j++) dummy('brute', 300 + i * 145, j * 100 + (i % 2) * 50)
  } else
    dummy(
      scene === 'brute' ? 'brute' : 'king',
      scene === 'near' ? 125 : scene === 'far' ? 750 : 450,
      0,
    )
  let attempted = 0,
    direct = 0,
    total = 0,
    peak = 0
  const cast = run.castSpell
  run.castSpell = function (...args) {
    attempted++
    return cast.apply(this, args)
  }
  const hurt = run.damage
  run.damage = function (enemy, power, color, shot, ...rest) {
    const before = enemy.hp
    hurt.call(this, enemy, power, color, shot, ...rest)
    if (shot?.craft && before > enemy.hp) direct++
    total += before - enemy.hp
  }
  for (let tick = 0; tick < seconds * hz; tick++) {
    const t = tick * dt
    run.time = run.elapsed = t
    if (scene === 'moving') {
      const target = run.enemies[0]
      target.y = p.y + 210 * Math.sin(t)
      target.vy = 210 * Math.cos(t)
      run.grid.move(target)
    }
    run.moveHero(dt, {})
    run.moveShots(dt)
    peak = Math.max(peak, run.shots.length)
    run.events.length = 0
  }
  assert.equal(
    run.enemies.every((e) => e.hp > 0),
    true,
  )
  const casts = run.weaponCasts
  return {
    casts,
    dropped: attempted - casts,
    direct,
    hitsPerCast: +(direct / casts).toFixed(2),
    total,
    dps: +(total / seconds).toFixed(2),
    peak,
  }
}

if (process.argv.includes('--wall')) {
  for (let distance = 250; distance <= 750; distance += 50) {
    for (const haste of [0, 1]) {
      const ranks = { fork: 4, recall: 1, pierce: 1, blast: 1, haste }
      rows.push({ distance, haste, ...probe('wall', ranks, distance) })
    }
  }
} else
  for (const scene of ['brute', 'king', 'near', 'far', 'wall', 'moving', 'staggered']) {
    for (const fork of [1, 4]) {
      for (const combo of [false, true]) {
        const shared = combo ? { recall: 1, pierce: 1, blast: 1 } : {}
        for (const pick of ['base', 'fork', 'haste', 'power']) {
          const ranks = { ...shared, fork }
          if (pick !== 'base') ranks[pick] = (ranks[pick] || 0) + 1
          rows.push({ scene, fork, combo, pick, ...probe(scene, ranks) })
        }
      }
    }
  }

if (process.env.JSON_REPORT) console.log(JSON.stringify(rows, null, 2))
else console.table(rows)
