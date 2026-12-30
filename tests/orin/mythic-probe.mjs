// Run from the game root with node tests/orin/mythic-probe.mjs
import assert from 'node:assert/strict'
import { Campaign } from '../../src/campaign.js'
import { MYTHICS } from '../../src/mythics.js'
import { campaignRanks, maxRanks } from '../../src/modifiers.js'
import { setModifiers } from '../../src/progression.js'

const profiles = {
  Starter: { level: 1, mods: campaignRanks() },
  Return: {
    level: 10,
    mods: { fork: 2, velocity: 1, recall: 1, pierce: 1, blast: 2, power: 3, haste: 2 },
  },
  Maximum: { level: 30, mods: maxRanks },
}

const ticks = 12 * 60
const health = 10_000_000
const fans = new Set(['gate', 'light', 'crown'])
const ids = [null, ...Object.keys(MYTHICS)]

function measure(pack, { level, mods }, id) {
  const run = new Campaign(54)
  run.wave = 8
  run.startWave()
  run.schedule = []
  run.level = level
  run.awakened = level >= 10
  if (id) {
    run.rewards.relics = [id]
    run.rewards.ranks = { [id]: 1 }
  }
  setModifiers(run, mods)
  const { x, y } = run.player
  // The 190-unit dash crosses a centered body. The other bodies have
  // enough separation to stay still when the spatial grid resolves contact.
  const positions = [[95, 0]]
  if (pack) positions.push([95, 85], [95, -85], [15, 80], [15, -80], [175, 80], [175, -80])
  for (const [dx, dy] of positions) {
    const e = run.spawn('king', x + dx, y + dy)
    Object.assign(e, { hp: health, maxHp: health, state: 'rest', timer: 99 })
  }

  // Read direct contacts before and after the real damage path. A tagged
  // hit can also cause secondary damage that is absent from this subtotal.
  const damage = run.damage.bind(run)
  let triggers = 0,
    tagged = 0,
    contacts = 0,
    releases = 0
  let lastTrigger = -Infinity
  let tick = 0
  run.damage = (e, power, color, shot, critical) => {
    const before = e.hp
    damage(e, power, color, shot, critical)
    if (!id || shot?.craft?.mythic !== id || e.hp === before) return
    tagged += before - e.hp
    contacts++
    if (!fans.has(id) && tick !== lastTrigger) {
      triggers++
      lastTrigger = tick
    }
  }

  let dashes = 0,
    stars = 0,
    peak = 0,
    primary = 0
  for (; tick < ticks; tick++) {
    if (tick % 600 === 0) assert.ok(run.useSkill())
    const dash = tick % 120 === 60
    run.step(1 / 60, dash ? { x: tick % 240 === 60 ? 1 : -1, dash } : {})
    for (const e of run.events) {
      if (e.type === 'skill') stars++
      if (e.type === 'dash') dashes++
      if (e.type === 'cast' && e.primary) primary++
      if (!id || e.type !== 'cast' || e.mythic !== id) continue
      releases++
      // These fixtures separate successive activations by at least 120
      // ticks. An accepted Echo is a second release 18 ticks later.
      if (tick - lastTrigger > 18) {
        triggers++
        lastTrigger = tick
      }
    }
    peak = Math.max(peak, run.shots.length)
    run.events.length = 0
  }
  assert.equal(run.kills, 0)
  assert.equal(run.weaponCasts, primary)
  assert.equal(stars, 2)
  assert.equal(dashes, 6)
  assert.equal(run.perfects, dashes)
  assert.equal(run.waveHits, 0)
  for (const [i, e] of run.enemies.entries()) {
    assert.deepEqual([e.x - x, e.y - y], positions[i])
  }
  const total = run.enemies.reduce((sum, e) => sum + health - e.hp, 0)
  return {
    primary,
    stars,
    dashes,
    perfect: run.perfects,
    triggers,
    releases,
    contacts,
    tagged,
    total,
    peak,
  }
}

const full = process.argv.includes('--full')
const repeat = process.argv.includes('--repeat')
const rows = []
for (const pack of [false, true]) {
  for (const [build, profile] of Object.entries(profiles)) {
    if (!full && build === 'Maximum') continue
    const control = measure(pack, profile, null)
    for (const id of ids) {
      const row = id ? measure(pack, profile, id) : control
      if (repeat) assert.deepEqual(row, measure(pack, profile, id))
      if (id && build !== 'Maximum') assert.ok(row.triggers && row.contacts, id)
      rows.push({
        fixture: pack ? 'Cluster' : 'Single',
        build,
        mythic: id ? MYTHICS[id].name : 'Control',
        ...row,
        delta: row.total - control.total,
      })
    }
  }
}
if (process.argv.includes('--json')) console.log(JSON.stringify(rows))
else console.table(rows)
