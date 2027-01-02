import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { PNG } from 'pngjs'
import { margin } from './arrivals.js'
import { bodyHalf, drawMargin, fallback } from './bodyScale.js'
import { Campaign } from './campaign.js'
import { knightScale, kingScale } from './bossSize.js'
import { bosses } from './encounterPoses.js'
import { clipMeta } from './moonwell.js'
import { Wildlands } from './wildlands.js'

test('Knight culling covers the larger body, weapons and phase crest in every live frame', () => {
  const { size, shift, ...clips } = bosses.knight
  assert.equal(bodyHalf({ type: 'knight' }) * 2, 195 * knightScale)
  assert.deepEqual([size, shift], [540 * knightScale, 11 * knightScale])
  assert.deepEqual(fallback.knight, { size: 230 * knightScale, shift: 3 * knightScale })
  const limit = drawMargin('knight')
  assert.ok(fallback.knight.size / 2 + Math.abs(fallback.knight.shift) <= limit)
  for (const [pose, key] of Object.entries(clips)) {
    if (pose === 'defeat' || pose === 'finish') continue // Separately culled death snapshots.
    const { w, h, origin } = clipMeta(key)
    const path = new URL('../art/motion/' + key + '.png', import.meta.url)
    const { width, data } = PNG.sync.read(readFileSync(path))
    const scale = size / h
    const offset = pose === 'crest' ? -4 : shift
    let reach = 0
    for (let i = 0; i < data.length / 4; i++) {
      if (!data[i * 4 + 3]) continue
      // Include both edges of each nontransparent pixel in the horizontal strip.
      const x = (((i % width) % w) + 0.5 - origin[0] * w) * scale
      const y = (Math.floor(i / width) + 0.5 - origin[1] * h) * scale + offset
      reach = Math.max(reach, Math.abs(x), Math.abs(y))
    }
    assert.ok(reach + scale / 2 <= limit, pose + ' extends past the culling margin')
  }
})

test('Knight approach distance and contact radius stay unchanged across modes', () => {
  assert.equal(margin('knight'), 192 + 228 * knightScale)
  for (const wave of [3, 6, 12]) {
    const run = new Campaign(433)
    run.wave = wave - 1
    run.startWave()
    run.spawnScheduled(
      run.leaders.find((e) => e.type === 'knight'),
      true,
    )
    assert.equal(run.enemies.find((e) => e.type === 'knight')?.r, 32, 'wave ' + wave)
  }
  const sandbox = new Wildlands({ resuming: true })
  sandbox.summon()
  assert.equal(sandbox.boss.r, 32)
})

test('Both boss sizes stay within the supported editor range', () => {
  for (const scale of [knightScale, kingScale]) assert.ok(scale >= 0.5 && scale <= 1.75)
})
