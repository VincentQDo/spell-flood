// Presentation only. Gameplay and old checkpoints still use school IDs for
// audio and impacts. A school, cast count or lane can never change this key.
import { MODS, allIds } from './modifiers.js'
import { surgePercent } from './progression.js'
import { WEAPONS, weaponFor } from './weapons.js'
import { drawFusionStrip } from './spellPixels.js'

const uniques = allIds.filter((id) => MODS[id].rarity === 'unique')

// Index bits are Ember, Frost, Chain and Poison. Each row has a core,
// bevel and wake. No random hue selection, including for three-way blends.
const recipes = [
  ['', '', '', ''],
  ['Ember', '#ff802c', '#f73c35', '#fff095'],
  ['Frost', '#affaff', '#3986ff', '#6cdfff'],
  ['Frostfire', '#ffb537', '#66dfff', '#ff7140'],
  ['Lightning', '#c087ff', '#7442ee', '#fbdaff'],
  ['Plasma', '#ff862f', '#e55455', '#ffe9fa'],
  ['Stormglass', '#8df5ff', '#638dff', '#bf84ff'],
  ['Cataclysm', '#ffc753', '#6edfff', '#c189ff'],
  ['Venom', '#bdfc41', '#5eae27', '#e5ff76'],
  ['Hellfire', '#f16924', '#a93e36', '#caf542'],
  ['Blightfrost', '#a5ffff', '#368ad9', '#c9fd52'],
  ['Plagueglass', '#ffca52', '#6bceff', '#a5ff45'],
  ['Voltaic Venom', '#c1ff50', '#669f51', '#90ff89'],
  ['Stormfire', '#ff9a30', '#f14a40', '#c3ff54'],
  ['Venomglass', '#9deeff', '#5b98ff', '#bbff67'],
  ['Prismatic Chaos', '#ffd762', '#60edff', '#e59eff'],
]

export function describeSpell(run) {
  const weapon = weaponFor(run.hero, run.weapon)
  const m = run.mods ?? {}
  const mask = (m.ember ? 1 : 0) | (m.frost ? 2 : 0) | (m.chain ? 4 : 0) | (m.toxin ? 8 : 0)
  const [name, core, rim, wake] = recipes[mask]
  const power = m.power >= 7 ? 2 : m.power >= 3 ? 1 : 0
  const pierced = !!m.pierce
  const awake = !!run.awakened
  const crown = uniques.some((id) => m[id] > 0)
  const surge = crown && surgePercent(run) > 0
  const flags = +pierced + 2 * awake + 4 * crown + 8 * surge
  const golden = !!run.looks?.golden
  const prismatic = !!run.looks?.prismatic
  return {
    golden,
    prismatic,
    key: [weapon.id, mask, power, flags + 16 * golden + 32 * prismatic].join('/'),
    wakeKey:
      'bolts/' +
      weapon.id +
      '/' +
      String(mask).padStart(2, '0') +
      '-' +
      (name || 'Signature').toLowerCase().replaceAll(' ', '-'),
    weapon,
    name,
    mask,
    power,
    pierced,
    awake,
    crown,
    surge,
    color: core || weapon.color,
    rim: rim || weapon.color,
    wake: wake || '#fffcef',
  }
}

export const fullBolt = (s) =>
  s.kind === 'bolt' && !!s.craft && s.craft.phase !== 'star' && !s.hostile

// Order matters. Names describe a build and stay put through temporary buffs.
const movementNames = [
  ['recall', 'Returning'],
  ['ricochet', 'Bouncing'],
  ['pierce', 'Piercing'],
  ['homing', 'Seeking'],
  ['fork', 'Forked'],
  ['mirror', 'Mirrored'],
  ['echo', 'Echoing'],
]
export function spellName(run) {
  const { name, weapon } = describeSpell(run)
  const prefix = movementNames.find(([id]) => run.mods?.[id])?.[1]
  return [prefix, name || weapon.name].filter(Boolean).join(' ')
}

// Each sheet is a fresh immutable 128 × 32 RGBA source. GLBatch can cache
// its region by identity and re-upload from this same source on atlas reset.
const stripBytes = 128 * 32 * 4
const limit = 96 // 1.5 MiB, leaving room for composition and a preview
export function createSpellCache(compose = drawFusionStrip) {
  const entries = new Map()
  let current, ranks, weapon, hero, awake, surge, wave
  const stats = { hits: 0, compositions: 0, failures: 0, evictions: 0, bytes: 0 }
  // A gear change can leave the previous weapon's bolts in flight.
  // Resolve the same rank palette with that weapon's own head. Share the
  // bounded cache rather than retaining canvases on simulation objects.
  function forWeapon(id) {
    const w = WEAPONS[id]
    if (w?.hero !== this.weapon.hero) return this
    const key = id + this.key.slice(this.weapon.id.length)
    const cached = entries.get(key)
    if (cached) return cached
    return resolveSheet({
      ...this,
      key,
      weapon: w,
      sheet: undefined,
      wakeKey: this.wakeKey.replace('/' + this.weapon.id + '/', '/' + id + '/'),
      color: this.mask ? this.color : w.color,
      rim: this.mask ? this.rim : w.color,
    })
  }

  function resolveSheet(style) {
    let result = entries.get(style.key)
    if (result) {
      entries.delete(style.key)
      stats.hits++
    } else {
      result = style
      result.forWeapon = forWeapon
      try {
        result.sheet = compose(style)
        stats.compositions++
      } catch {
        // Context creation can fail under memory pressure. drawShot can
        // still use the preloaded atlas row for the equipped weapon.
        stats.failures++
      }
      if (entries.size >= limit) {
        entries.delete(entries.keys().next().value)
        stats.evictions++
      }
    }
    entries.set(style.key, result)
    stats.bytes = entries.size * stripBytes
    return result
  }

  return {
    stats,
    resolve(run) {
      // setModifiers always replaces ranks. Don't scan modifiers or allocate
      // a key on every frame. A wave change can end a temporary surge.
      if (
        current &&
        current.golden === !!run.looks?.golden &&
        current.prismatic === !!run.looks?.prismatic &&
        ranks === run.mods &&
        weapon === run.weapon &&
        hero === run.hero &&
        awake === run.awakened &&
        surge === run.surgeWave &&
        wave === run.wave
      ) {
        stats.hits++
        return current
      }
      ranks = run.mods
      weapon = run.weapon
      hero = run.hero
      awake = run.awakened
      surge = run.surgeWave
      wave = run.wave
      const style = describeSpell(run)
      current = resolveSheet(style)
      return current
    },
    clear() {
      entries.clear()
      ranks = current = undefined
      stats.bytes = 0
    },
  }
}
