// Keep the movement and card policy identical across the three campaign drivers.
import assert from 'node:assert/strict'
import { MODS } from '../src/modifiers.js'
import { claimReward, rewardOffer } from '../src/rewards.js'

const combos = (
  'pierce fork blast recall homing echo corpse mirror vampirism power haste vitality ' +
  'overcharge frost orbit magnify toxin phantom chain quickstep crit'
).split(' ')
export function choose({ kind, choices }, rarity = false) {
  if (kind === 'all') return 'all'
  return (
    (rarity && choices.find((k) => MODS[k].rarity !== 'normal')) ||
    combos.find((k) => choices.includes(k)) ||
    choices.find((k) => MODS[k].rarity === 'unique') ||
    choices[0]
  )
}

// The defense and offense policies choose from the same hand. Give each of
// the six boss items an explicit priority and always accept a legal fallback.
const defense =
  'vitality quickstep agility path halo light gate crown comet haste power magnify velocity'.split(
    ' ',
  )
const offense =
  'haste power crit precision comet gate crown light path halo magnify velocity'.split(' ')

export function settle(run, policy = 'defense', endless = false, route) {
  const decisions = []
  const previous = run.wave
  while (run.status === 'reward') {
    assert.ok(decisions.length < 2, 'Unexpected reward loop')
    const offer = rewardOffer(run)
    assert.ok(offer && offer.kind !== 'legacy', 'Fresh campaign must have a real reward')
    const { kind, choices, wave } = offer
    assert.equal(wave, previous)
    const list = kind === 'route' ? [route] : policy === 'defense' ? defense : offense
    const id =
      kind === 'victory'
        ? endless
          ? 'continue'
          : 'finish'
        : (list.find((k) => choices.includes(k)) ?? choices[0])
    assert.ok(id && claimReward(run, id, wave), 'Rejected reward ' + JSON.stringify(offer))
    decisions.push({ kind, choices: [...choices], id })
  }
  assert.equal(run.status, previous === run.finalWave && !endless ? 'won' : 'playing')
  return decisions
}

export function input(run, style) {
  if (style === 'idle') return {}
  const p = run.player
  const t = run.time * 0.45
  let x = run.world.width / 2 + 650 * Math.cos(t) - p.x
  let y = run.world.height / 2 + 360 * Math.sin(t) - p.y
  const len = Math.hypot(x, y) || 1
  x /= len
  y /= len
  if (style === 'orbit') return { x, y } // One thumb, no dash or aim adjustments.
  if (style !== 'evade') throw Error('Unknown style ' + style)

  let dash = false
  for (const e of run.enemies) {
    if (e.approaching) continue
    const d = Math.hypot(e.x - p.x, e.y - p.y) || 1
    if (d < e.r + 58 && e.age > 0.5) dash = true
    if (d < e.r + 150) {
      const weight = (1.7 * (1 - d / (e.r + 150))) / d
      x += (p.x - e.x) * weight
      y += (p.y - e.y) * weight
    }
  }
  for (const w of run.warnings) {
    if (w.progress < 0.78 || w.kind === 'arrow') continue
    const dx = w.tx - w.x,
      dy = w.ty - w.y
    const projection = ((p.x - w.x) * dx + (p.y - w.y) * dy) / (dx * dx + dy * dy || 1)
    const k = Math.max(0, Math.min(1, projection))
    if (Math.hypot(p.x - w.x - dx * k, p.y - w.y - dy * k) < 34 + w.r) dash = true
  }
  for (const s of run.shots) {
    if (s.hostile && Math.hypot(p.x - s.x, p.y - s.y) < 70) dash = true
  }
  return { x, y, dash }
}
