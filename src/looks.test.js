import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { paintHero } from './heroRig.js'
import { spellPixels } from './spellPixels.js'
import { describeSpell, createSpellCache } from './spellFusion.js'
import { setModifiers } from './progression.js'
import { FEATS } from './profileCatalog.js'

const looks = Object.fromEntries(Object.keys(FEATS).map((id) => [id, true]))
test('All looks keep the grip, ground anchor and frame boundaries', () => {
  for (const action of ['Idle', 'Run', 'Dash', 'Technique', 'Skill', 'Victory'])
    for (let face = 0; face < 8; face++)
      for (const phase of [0, 0.35, 0.5, 0.85, 1]) {
        const paint = (appearance) =>
          paintHero('hero', 'astrolabe', action, face, phase, 0.5, 1, false, appearance)
        const a = paint(),
          b = paint(looks)
        assert.equal(b.clipped, false, action + ' ' + face + ' ' + phase)
        assert.deepEqual(a.grip, b.grip)
        assert.equal(a.ground, b.ground)
        assert.notDeepEqual(a.rgba, b.rgba)
      }
})

test('Switching appearance refreshes a composed spell even without a rank change', () => {
  const run = new Campaign(119)
  const cache = createSpellCache(spellPixels)
  const a = cache.resolve(run)
  run.looks = looks
  const b = cache.resolve(run)
  assert.notEqual(a.key, b.key)
  assert.notDeepEqual(a.sheet, b.sheet)
  assert.equal(b.color, a.color)
  assert.equal(b.mask, a.mask)
  assert.equal(b.golden, true)
  assert.equal(cache.resolve(run), b)
  run.looks = {}
  assert.equal(cache.resolve(run), a)
})

test('Cosmetics have no effect on seeded combat or checkpoints', () => {
  const plain = new Campaign(218)
  const dressed = Campaign.loadCampaign(plain.saveCampaign())
  dressed.looks = looks
  dressed.ascended = true
  for (const run of [plain, dressed]) {
    setModifiers(run, { fork: 5, pierce: 1, blast: 4, recall: 1, frost: 3, chain: 3, echo: 1 })
    for (let i = 0; i < 1500; i++) {
      if (i === 120) run.useSkill()
      run.step(1 / 60, { x: Math.sin(i / 70), y: Math.cos(i / 70), dash: i % 160 === 0 })
      run.events.length = 0
    }
    assert.ok(run.weaponCasts > 0)
  }
  assert.deepEqual(
    JSON.parse(JSON.stringify(plain.saveCampaign())),
    JSON.parse(JSON.stringify(dressed.saveCampaign())),
  )
  assert.notEqual(describeSpell(plain).key, describeSpell(dressed).key)
})
