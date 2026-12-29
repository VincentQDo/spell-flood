import assert from 'node:assert/strict'
import { Campaign } from '../src/campaign.js'
import { HEROES } from '../src/heroes.js'
import { collectXP, learn } from '../src/progression.js'
import { MODS } from '../src/modifiers.js'
const dt = 1 / 60
function input(run, style) {
  if (style === 'Idle') return {}
  const p = run.player
  const t = run.time * 0.45
  let x = run.world.width / 2 + 650 * Math.cos(t) - p.x
  let y = run.world.height / 2 + 360 * Math.sin(t) - p.y
  const len = Math.hypot(x, y) || 1
  x /= len
  y /= len
  if (style === 'Orbit') return { x, y }

  let dash = false
  for (const e of run.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y) || 1
    if (d < e.r + 58 && e.age > 0.5) dash = true
    if (style === 'Evade' && d < e.r + 150) {
      const weight = (1.7 * (1 - d / (e.r + 150))) / d
      x += (p.x - e.x) * weight
      y += (p.y - e.y) * weight
    }
  }
  // React to visible danger. Do not inspect the spawn plan or future attacks.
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
// Run the campaign using only normal actions and the actual rewards offered.
const preferred = [
  'pierce',
  'fork',
  'blast',
  'recall',
  'homing',
  'echo',
  'corpse',
  'mirror',
  'vampirism',
  'power',
  'haste',
  'vitality',
  'overcharge',
  'frost',
  'orbit',
  'magnify',
  'toxin',
  'phantom',
  'chain',
  'quickstep',
  'crit',
]
function play(hero, mode, seed) {
  let run = new Campaign(seed, mode, hero)
  let hits = 0,
    chests = 0
  for (let tick = 0; tick < 60 * 900; tick++) {
    if (!run.skill && run.enemies.length) run.useSkill()
    run.step(dt, input(run, 'Evade'))
    collectXP(run, dt)
    run.events.length = 0
    if (run.status === 'dead') return [run.wave - 1, run.level, hits + run.waveHits, chests]
    if (tick % 351 === 0 || run.offer) {
      const save = JSON.parse(JSON.stringify(run.saveCampaign()))
      run = Campaign.loadCampaign(save)
    }
    while (run.offer) {
      if (run.offer.kind === 'chest') chests++
      const id =
        preferred.find((id) => run.offer.choices.includes(id)) ||
        run.offer.choices.find((id) => MODS[id].rarity === 'unique') ||
        run.offer.choices[0]
      assert.ok(learn(run, run.offer.kind === 'all' ? 'all' : id))
    }
    if (run.status === 'reward') {
      hits += run.waveHits
      if (run.wave === 9) {
        assert.equal(chests, 3)
        return [9, run.level, hits, chests]
      }
      run.startWave()
    }
  }
  throw Error('Timeout for ' + hero + ' on ' + mode + ' seed ' + seed)
}
for (const mode of ['normal', 'relaxed', 'hard'])
  for (const hero of Object.keys(HEROES)) {
    const results = [777, 45, 5923].map((seed) => play(hero, mode, seed))
    console.log(mode, hero, '[waves cleared, level, hits, boss chests]', JSON.stringify(results))
  }
