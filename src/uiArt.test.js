import { test } from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../art/moonwell/atlas/icons/catalog.json' with { type: 'json' }
import { MODS, modIds } from './modifiers.js'
import { WEAPONS } from './weapons.js'
import { HEROES } from './heroes.js'
import { selection } from './moonwellSelection.js'
import { clipMeta } from './moonwell.js'
import { rankKey, strip, weaponIcon, rewardFrame } from './uiArt.js'
import { bindCooldown, heartArt, abilityArt, meterFrame, stickFrame, sigils } from './hudArt.js'
import { stickVector } from './stick.js'

test('Moonwell icons match IDs and live rank strips reflect the new cap and rarity', () => {
  const rows = new Map(catalog.map((item) => [item.file, item]))
  let count = 0
  for (const [size, side] of [
    ['menu', 64],
    ['hud', 48],
  ]) {
    for (const [category, items] of [
      ['modifiers', modIds.map((id) => MODS[id])],
      ['weapons', WEAPONS],
    ]) {
      for (const item of Object.values(items)) {
        const path = `${size}/${category}/${item.id}`
        const row = rows.get(path + '.png')
        const meta = clipMeta('icons/' + path)
        assert.ok(row && meta, path)
        assert.equal(selection('icons/' + path), 'interface')
        assert.equal(meta.n, 8)
        assert.equal(meta.w, side)
        assert.equal(meta.h, side)
        assert.equal(meta.ms[0], 1000 / 16)
        if (category === 'modifiers') {
          assert.equal(row.modifierId, item.id)
          // Source artwork predates the 2.8 economy. The animated border
          // and pip count follow MODS, never the old atlas metadata.
          if (item.id !== 'fork') {
            assert.equal(row.rarity, item.rarity)
            assert.equal(row.maxRank, item.max)
          }
          assert.equal(clipMeta(rankKey(item)).n, item.max + 1)
        } else {
          assert.equal(row.weaponId, item.id)
          assert.equal(row.actor, HEROES[item.hero].name)
          assert.ok(weaponIcon(item.id, size).includes('icons/' + path))
        }
        count++
      }
    }
  }
  assert.equal(count, 70)
  assert.equal(selection('icons/menu/weapons/sundial'), 'reference')
})

test('rank strips cover zero, offer and owned values for every cap', () => {
  for (const mod of modIds.map((id) => MODS[id])) {
    const key = rankKey(mod)
    for (let rank = 0; rank <= mod.max; rank++) {
      assert.ok(
        strip(key, 'mw-rank', rank).includes(
          'background-position-x:' + (100 * rank) / mod.max + '%',
        ),
      )
    }
  }
  for (const type of ['normal', 'rare', 'unique', 'treasure', 'relic']) {
    assert.ok(rewardFrame(type).includes(type + '-card'))
    assert.ok(rewardFrame(type).includes(type + '-row'))
  }
  assert.equal(strip('ui/unknown'), '')
  assert.doesNotMatch(weaponIcon('unknown'), /mw-strip/)
})

test('every live skill uses tap poses and a ring, frame 15 is reserved for completion', () => {
  for (const id of ['hero', 'dash', 'nova']) {
    const [skill, theme] = sigils[id]
    assert.equal(selection('ui/sigils/' + skill), 'interface')
    assert.equal(selection('ui/cooldown/' + theme + '/ring'), 'interface')
    const meta = clipMeta('ui/sigils/' + skill)
    assert.equal(meta.mode, 'tap')
    assert.equal(meta.press, 5)
    assert.equal(meta.release, 7)
    assert.equal(clipMeta('ui/cooldown/' + theme + '/ring').n, 16)
    const markup = abilityArt(id, 'fallback')
    assert.match(markup, /aria-hidden="true"/)
    assert.ok(markup.includes('fallback'))
    assert.ok(markup.includes('ui/sigils/' + skill))
  }
  for (const name of ['thorn-rain', 'foxfire', 'sunward', 'tempest'])
    assert.equal(selection('ui/sigils/' + name), 'reference')
  assert.deepEqual([-1, 0, 0.1, 0.5, 0.99, 1, 2].map(meterFrame), [0, 0, 1, 7, 14, 15, 15])
})

test('damage and recovery run on changed hearts only, never during restore', () => {
  const player = { hp: 2, maxHp: 5 }
  const restored = heartArt(player)
  assert.equal(restored.match(/<svg/g).length, 5)
  assert.doesNotMatch(restored, /mw-change/)
  assert.equal(heartArt(player, 4).match(/mw-change/g).length, 2)
  assert.equal(heartArt(player, 1).match(/ui\/status\/heal/g).length, 1)
  assert.match(heartArt({ ...player, hp: 1 }), /mw-pulse/)
})

test('pad art is at rest inside the dead zone and clockwise from east outside it', () => {
  const rest = stickVector(2, 3, 50, true)
  assert.equal(stickFrame(rest.x, rest.y), 0)
  assert.equal(clipMeta('ui/touch/stick').n, 13)
  for (let index = 0; index < 12; index++) {
    const angle = (index * Math.PI) / 6
    const v = stickVector(50 * Math.cos(angle), 50 * Math.sin(angle), 50, true)
    assert.equal(stickFrame(v.x, v.y), index + 1)
  }
})

test('cooldowns skip unchanged leaves and only flash on a live completion', () => {
  const positions = []
  let flashes = 0
  let canceled = 0
  const ring = {
    style: {
      set backgroundPositionX(value) {
        positions.push(value)
      },
    },
  }
  const flash = {
    classList: { contains: () => true },
    animate() {
      flashes++
      return {
        cancel() {
          canceled++
        },
      }
    },
  }
  const button = { querySelector: (name) => (name === '.mw-ring' ? ring : flash) }
  const update = bindCooldown(button)
  update(0)
  update(0)
  assert.equal(flashes, 0)
  update(100)
  update(99)
  update(97)
  update(1)
  update(0)
  update(0)
  assert.equal(flashes, 1)
  assert.equal(positions.length, 4)
  assert.deepEqual(positions.slice(0, 2), ['100%', '0%'])
  assert.ok(parseFloat(positions[2]) < 100)
  assert.equal(positions[3], '100%')
  update(100)
  assert.equal(canceled, 1)
  update(0, true)
  bindCooldown(button)(0)
  assert.equal(flashes, 1)
})
