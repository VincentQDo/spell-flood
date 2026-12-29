import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run } from './sim.js'
import { CombatLog } from './report.js'

test('DPS totals ignore overkill, count elites once and bin exact second boundaries', () => {
  const r = new Run()
  r.log = new CombatLog()
  const e = r.spawn('wisp', 200, 300)
  e.hp = 20
  e.elite = 'swift'
  r.elapsed = 1
  r.damage(e, 8, '#fff')
  r.elapsed = 1 + 1 / 60
  r.damage(e, 800, '#fff')
  r.damage(e, 20, '#fff')
  assert.equal(r.log.damage, 20)
  assert.equal(r.log.elites, 1)
  assert.deepEqual(r.log.last(2, 'damage'), [8, 12])
  assert.deepEqual(r.log.last(2, 'kills'), [0, 1])
})
test('combat report bounds history and leaves empty seconds at zero', () => {
  const log = new CombatLog()
  for (let i = 0; i < 140; i += 2) log.hit(i + 0.5, 10, { hp: 1 })
  assert.equal(log.samples.length, 20)
  assert.deepEqual(
    log.last(141, 'damage'),
    Array.from({ length: 20 }, (_, i) => (i % 2 && i < 19 ? 10 : 0)),
  )
  assert.equal(log.damage, 700)
})
