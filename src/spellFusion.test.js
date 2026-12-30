import test from 'node:test'
import assert from 'node:assert/strict'
import { WEAPONS } from './weapons.js'
import { createSpellCache, describeSpell, fullBolt, spellName } from './spellFusion.js'
import { spellPixels } from './spellPixels.js'
import { drawShot, addTrails, fusionForShot, HorizonArt, horizonBolt } from './spellArt.js'
import { Campaign } from './campaign.js'
import { snapshot, restore } from './saves.js'
import { setModifiers } from './progression.js'
import { createSpellDemo } from './spellPreview.js'
import { maxRanks, maxMelee, meleeHero } from './modifiers.js'
import { castCraft, compactShots, tickCraft } from './spellcraft.js'

const ranks = (mask) =>
  Object.fromEntries(
    ['ember', 'frost', 'chain', 'toxin'].map((id, index) => [id, (mask >> index) & 1]),
  )
const weapons = Object.values(WEAPONS)
const save = (run) => JSON.parse(JSON.stringify(snapshot(run)))
const dt = 1 / 60

test('all four ingredient bits, all 15 outlines and their awakenings have original pixel frames', () => {
  const masks = new Set()
  const outlines = new Set()
  for (let mask = 0; mask < 16; mask++) {
    const mods = ranks(mask)
    const style = describeSpell({ mods })
    const reordered = Object.fromEntries(
      Object.entries(mods)
        .reverse()
        .map(([id, n]) => [id, n * 5]),
    )
    assert.deepEqual(style, describeSpell({ mods: reordered }))
    assert.equal(mask, style.mask)
    masks.add(Buffer.from(spellPixels(style)).toString('base64'))
  }
  for (const w of weapons) {
    const source = { weapon: w.id, hero: w.hero }
    const before = spellPixels(describeSpell(source))
    const after = spellPixels(describeSpell({ ...source, awakened: true }))
    assert.equal(before.byteLength, 128 * 32 * 4)
    assert.notDeepEqual(after, before)
    const silhouette = before.filter((_, i) => i % 4 === 3).map((a) => Number(a > 0))
    outlines.add(Buffer.from(silhouette).toString('base64'))
    for (let i = 0; i < 4; i++)
      assert.ok(silhouette.some((a, j) => a && Math.floor((j % 128) / 32) === i))
  }
  assert.equal(outlines.size, 15)
  assert.equal(masks.size, 16)
})

test('cosmetic names ignore acquisition order, random seeds, surge and awakening', () => {
  const mods = { recall: 1, frost: 1, ember: 1, pierce: 1 }
  assert.equal(spellName({ mods }), 'Returning Frostfire')
  assert.equal(
    spellName({
      mods: { pierce: 1, ember: 2, recall: 1, frost: 2, echo: 1 },
      wave: 1,
      surgeWave: 1,
      seed: 37,
      awakened: true,
    }),
    'Returning Frostfire',
  )
  assert.equal(spellName({}), 'Moonwell Rod')
  assert.equal(spellName({ hero: 'ranger', weapon: 'longbow', mods: {} }), 'Thistle Bow')
  assert.equal(spellName({ mods: maxRanks }), 'Returning Prismatic Chaos')
})

test('a 100-build rotation reuses immutable sheets, bounds memory and invalidates visible bands only', () => {
  const cache = createSpellCache((style) => ({ key: style.key }))
  const run = { hero: 'hero', weapon: 'astrolabe', mods: {}, wave: 1 }
  const first = cache.resolve(run)
  for (let i = 0; i < 100; i++) {
    const w = weapons[i % weapons.length]
    Object.assign(run, { hero: w.hero, weapon: w.id, mods: ranks(i % 16) })
    const style = cache.resolve(run)
    assert.equal(style.key, style.sheet.key)
    assert.equal(style, cache.resolve(run))
    assert.ok(cache.stats.bytes <= 2 * 1024 * 1024)
  }
  assert.equal(cache.stats.compositions, 100)
  assert.ok(cache.stats.evictions > 0)
  Object.assign(run, { hero: 'hero', weapon: 'astrolabe', mods: {} })
  assert.notEqual(cache.resolve(run).sheet, first.sheet)
  const style = cache.resolve(run)
  run.mods = { power: 2, blast: 1 }
  assert.equal(cache.resolve(run), style)
  run.mods = { power: 3 }
  assert.notEqual(cache.resolve(run), style)
  run.mods = { echo: 1 }
  const crown = cache.resolve(run)
  run.mods = { mirror: 1, echo: 1 }
  assert.equal(cache.resolve(run), crown)
  run.surgeWave = 1
  assert.ok(cache.resolve(run).surge)
  run.wave = 6
  assert.equal(cache.resolve(run), crown)
  cache.clear()
  assert.equal(cache.stats.bytes, 0)
})

const atlas = {}
function head(s, style) {
  let source
  const noop = () => {}
  const canvas = {
    drawImage: (sheet, x, y) => {
      source = { sheet, x, y }
    },
    beginPath: noop,
    arc: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
  }
  drawShot(canvas, s, atlas, 2, true, null, style)
  return source
}

test('ten primary casts per weapon and awakening, parry fans, skill rings and echoes share one source', () => {
  const mods = { ...ranks(7), echo: 1, fork: 1, mirror: 1, recall: 1, pierce: 1, overcharge: 1 }
  const cache = createSpellCache(() => ({}))
  for (const w of weapons)
    for (const awakened of [false, true]) {
      const { run } = createSpellDemo({ hero: w.hero, weapon: w.id, mods, awakened })
      const style = cache.resolve(run)
      const melee = meleeHero(w.hero)
      const traces = new Set()
      const points = run.enemies.map(({ x, y }) => ({ x, y }))
      for (let i = 0; i < 10; i++) {
        if (melee) {
          for (const [j, enemy] of run.enemies.entries()) Object.assign(enemy, points[j])
          run.reindex()
        }
        assert.ok(run.castSpell(run.runes))
        tickCraft(run, 0.3)
        if (melee) {
          assert.equal(run.shots.some(fullBolt), false)
          assert.ok(run.events.some((e) => e.type === 'melee' && e.weapon === w.id))
          tickCraft(run, 0.2)
          continue
        }
        assert.equal(run.shots.length, 12)
        for (const s of run.shots) {
          traces.add(s.art)
          assert.equal(head(s, style).sheet, style.sheet)
        }
        for (const s of run.shots) s.life = 0
        compactShots(run)
      }
      if (melee) {
        assert.equal(run.weaponCasts, 10)
        assert.equal(run.craftState.echoes.length, 0)
      } else assert.ok(traces.size > 1)
      assert.equal(run.events.filter((e) => e.type === 'cast' && e.primary && e.charged).length, 2)
      castCraft(run, 0, run.player, 1, true)
      castCraft(run, 0, run.player, 6)
      tickCraft(run, 0.3)
      assert.ok(run.shots.some((s) => s.parry))
      assert.ok(run.shots.every((s) => fullBolt(s) && head(s, style).sheet === style.sheet))
    }
})

test('live rank changes recolor existing trails and returns without affecting fallback, orbit stars or enemies', () => {
  const { run } = createSpellDemo({ mods: { recall: 1, ember: 1 } })
  const cache = createSpellCache(() => ({}))
  const trails = new Map()
  run.castSpell(run.runes)
  const s = run.shots[0]
  const red = cache.resolve(run)
  addTrails(trails, run.shots, dt, false, false, red)
  setModifiers(run, { ...run.mods, frost: 1 })
  const fusion = cache.resolve(run)
  for (let i = 0; i < 20 && s.craft.phase === 'out'; i++) run.moveShots(dt)
  assert.equal(s.craft.phase, 'back')
  assert.notEqual(fusion.sheet, red.sheet)
  addTrails(trails, run.shots, dt, false, false, fusion)
  assert.equal(trails.get(s.id).color, fusion.color)
  assert.equal(head(s, fusion).sheet, fusion.sheet)
  for (const other of [
    { hostile: true },
    { craft: null },
    { craft: { phase: 'star' } },
    { kind: 'pierce' },
  ])
    assert.equal(head({ ...s, ...other }, fusion).sheet, atlas)
  const failed = createSpellCache(() => {
    throw new Error('No canvas context')
  })
  assert.equal(head(s, failed.resolve(run)).sheet, atlas)
  assert.equal(failed.stats.failures, 1)
})

test('the preview runs five real weapon beats and drains echoes deterministically across six builds', () => {
  for (const source of [
    { mods: {} },
    { mods: { fork: 1, recall: 1 } },
    { mods: { fork: 1, pierce: 1, blast: 1, recall: 1, chain: 1 } },
    { mods: { mirror: 1, echo: 1 } },
    { hero: 'tempest', weapon: 'drum', mods: { haste: 5 }, awakened: true },
    { hero: 'kitsune', weapon: 'fan', mods: maxRanks, awakened: true },
  ]) {
    const demo = createSpellDemo(source)
    const production = createSpellDemo(source).run
    const events = []
    let steps = 0
    while (!demo.ended) {
      demo.step()
      if (production.casts < 5) {
        production.step(dt)
        assert.equal(demo.run.casts, production.casts)
        assert.equal(demo.run.weaponCasts, production.weaponCasts)
        assert.equal(demo.run.craftState.echoes.length, production.craftState.echoes.length)
      }
      events.push(...demo.run.events.map((e) => e.type))
      assert.ok(++steps < 720)
    }
    assert.equal(demo.run.casts, 5)
    assert.equal(demo.run.weaponCasts, 5)
    assert.equal(demo.run.craftState.echoes.length, 0)
    assert.equal(events.filter((t) => t === 'cast').length, source.mods.echo ? 10 : 5)
    if (source.mods.chain) assert.ok(events.includes('arc'))
    if (source.mods.blast) assert.ok(events.includes('burst'))
    if (source.mods.recall) assert.ok(events.includes('gate'))
  }
})

test('ten isolated replays leave the campaign save and future combat identical', () => {
  const source = new Campaign(722)
  setModifiers(source, { fork: 1, recall: 1, pierce: 1, ember: 1, echo: 1 })
  for (let i = 0; i < 75; i++) source.step(dt)
  const before = save(source)
  const control = restore('save', before)
  assert.deepEqual(describeSpell(source), describeSpell(control))
  let signature
  for (let i = 0; i < 10; i++) {
    const demo = createSpellDemo(source)
    while (!demo.ended) demo.step()
    const trace = demo.run.enemies.map((e) => e.hp)
    signature ??= trace
    assert.deepEqual(trace, signature)
    assert.notEqual(demo.run.mods, source.mods)
  }
  assert.deepEqual(save(source), before)
  for (let i = 0; i < 140; i++)
    for (const r of [source, control]) r.step(dt, { x: 1, dash: i === 30 })
  assert.deepEqual(save(source), save(control))
})

test('a resumed return keeps the same skin when its legacy school says Recall', () => {
  const source = new Campaign(402)
  setModifiers(source, { recall: 1, ember: 1, frost: 1 })
  const p = source.player
  source.spawn('brute', p.x + 210, p.y)
  assert.ok(source.castSpell(source.runes))
  for (let i = 0; i < 22 && source.shots[0].craft.phase === 'out'; i++) source.moveShots(dt)
  const data = save(source)
  assert.equal(data.battle.shots[0].art, 'recall')
  assert.equal(data.battle.shots[0].craft.phase, 'back')
  const resumed = restore('save', data)
  const cache = createSpellCache(() => ({}))
  const expected = cache.resolve(source).sheet
  assert.equal(head(resumed.shots[0], cache.resolve(resumed)).sheet, expected)
  assert.deepEqual(save(resumed), data)
})

test('a live equipment change preserves bolts in flight and their current elemental palette', () => {
  const cache = createSpellCache((s) => ({ id: s.weapon.id }))
  const run = { hero: 'hero', weapon: 'astrolabe', mods: {} }
  const old = cache.resolve(run)
  const shot = {
    kind: 'bolt', id: 1, r: 15, x: 4, y: 10, vx: 5, vy: 5, runes: ['ember'],
    craft: { phase: 'back', primary: run.weapon },
  }
  run.weapon = 'sundial'
  const current = cache.resolve(run)
  assert.equal(head(shot, current).sheet, old.sheet)
  const fresh = { ...shot, craft: { ...shot.craft, primary: 'sundial' } }
  assert.equal(head(fresh, current).sheet, current.sheet)
  run.mods = ranks(3)
  const fusion = cache.resolve(run)
  const recolored = fusionForShot(shot, fusion)
  assert.equal(recolored.weapon.id, 'astrolabe')
  assert.equal(recolored.color, fusion.color)
  assert.equal(recolored.wakeKey, 'bolts/astrolabe/03-frostfire')
  const trails = new Map()
  addTrails(trails, [shot], dt, false, true, fusion, run.mods)
  assert.equal(trails.get(shot.id).key, recolored.key)
  for (let i = 0; i < 500; i++) assert.equal(head(shot, fusion).sheet, recolored.sheet)
  assert.equal(cache.stats.compositions, 4)
})

test('each melee preview performs five real strikes, including its full talent build', () => {
  for (const w of weapons.filter((w) => meleeHero(w.hero))) {
    for (const mods of [{}, maxMelee]) {
      const demo = createSpellDemo({ hero: w.hero, weapon: w.id, mods, awakened: true })
      assert.equal(demo.run.mods.reach, mods.reach ?? 0)
      let contacts = 0
      while (!demo.ended) {
        demo.step()
        contacts += demo.run.events.filter((e) => e.type === 'melee' && e.targets > 0).length
      }
      assert.equal(demo.run.casts, 5)
      assert.equal(demo.run.weaponCasts, 5)
      assert.ok(contacts >= 5)
      assert.equal(demo.run.craftState.echoes.length, 0)
    }
  }
})

test('Event Horizon draws at most twelve actual stars and leaves normal bolts and permanent stars intact', () => {
  const horizon = new HorizonArt()
  const player = { x: 72, y: 60 }
  const star = (i) => {
    const angle = i * Math.PI / 60
    return Object.freeze({
      id: i, x: player.x + 66 * Math.cos(angle), y: player.y + 66 * Math.sin(angle),
      vx: -Math.sin(angle), vy: Math.cos(angle), r: 20, kind: 'bolt',
      craft: { phase: 'horizon' }, runes: [],
    })
  }
  const shots = Array.from({ length: 240 }, (_, i) => star(i))
  const rest = ['star', 'out', 'back'].map((phase, i) => ({
    ...star(i + 240), art: 'orbit', craft: { phase },
  }))
  rest.push({ ...star(243), hostile: true, art: 'archer' })
  for (const s of shots) {
    assert.ok(horizonBolt(s))
    horizon.collect(s)
  }
  assert.ok(rest.every((s) => !horizonBolt(s)))
  assert.equal(horizon.count, 12)
  const style = describeSpell({ mods: maxRanks })
  const trails = new Map()
  addTrails(trails, [...shots, ...rest], dt, false, true, style, maxRanks)
  assert.deepEqual([...trails.keys()], rest.map(s => s.id))
  const positions = []
  let rings = 0
  const noop = () => {}
  const c = {
    translate: (x, y) => positions.push([x, y]),
    arc(x, y, r) {
      assert.deepEqual([x, y, r], [player.x, player.y, 66])
      rings++
    },
    save: noop, restore: noop, moveTo: noop, lineTo: noop, beginPath: noop,
    rotate: noop, closePath: noop, fill: noop, stroke: noop,
  }
  horizon.draw(c, player, style, false)
  assert.equal(horizon.count, 0)
  assert.equal(positions.length, 12)
  assert.ok(positions.every(([x, y]) => shots.some(s => s.x === x && s.y === y)))
  horizon.collect(star(1))
  horizon.collect(star(2))
  horizon.draw(c, player, style, true)
  assert.equal(rings, 1)
  assert.equal(positions.length, 13)
})
