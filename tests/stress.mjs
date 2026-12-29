// Standalone safety check at maximum Sandbox pressure. Run with node tests/stress.mjs.
// Advance the clock to exercise the director's highest threat setting immediately.
import assert from 'node:assert/strict'
import { Sandbox } from '../src/sandbox.js'
import { RUNES } from '../src/sim.js'
import { CombatLog } from '../src/report.js'

let pairs = 0,
  peakEnemies = 0,
  peakShots = 0,
  peakPools = 0
for (const a of Object.keys(RUNES))
  for (const b of Object.keys(RUNES)) {
    if (a === b) continue
    const run = new Sandbox({ pair: [a, b], power: 'chaos', threat: 'cataclysm', immortal: true })
    run.log = new CombatLog()
    run.elapsed = run.time = 36
    assert.equal(run.pressure, 5)
    assert.ok(run.fireNova())
    assert.ok(run.useSkill())
    for (let tick = 0; tick < 300; tick++) {
      const angle = tick / 75
      run.step(1 / 60, { x: Math.cos(angle), y: Math.sin(angle), dash: tick % 87 === 0 })
      let friendly = 0
      for (const s of run.shots) {
        if (!s.hostile) friendly++
        assert.ok(Number.isFinite(s.x + s.y + s.vx + s.vy + s.life))
      }
      assert.ok(friendly <= 132 && run.shots.length - friendly <= 48)
      assert.ok(run.enemies.length <= run.enemyLimit && run.pools.length <= 12)
      for (const e of run.enemies) assert.ok(Number.isFinite(e.x + e.y + e.hp))
      peakEnemies = Math.max(peakEnemies, run.enemies.length)
      peakShots = Math.max(peakShots, run.shots.length)
      peakPools = Math.max(peakPools, run.pools.length)
      run.events.length = 0
    }
    assert.ok(run.log.damage > 0 && run.kills > 0)
    pairs++
  }
assert.equal(pairs, 132)
console.log({ pairs, peakEnemies, peakShots, peakPools })
