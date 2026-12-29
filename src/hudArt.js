import { icon } from './icons.js'
import { strip } from './uiArt.js'

export const sigils = {
  hero: ['starfall', 'aether'],
  ranger: ['thorn-rain', 'forest'],
  knightess: ['sunward', 'sun'],
  kitsune: ['foxfire', 'rose'],
  tempest: ['tempest', 'river'],
  dash: ['dash', 'river'],
  nova: ['nova', 'sun'],
}

export function abilityArt(id, fallback) {
  const [name, color] = sigils[id]
  const size = id === 'dash' || id === 'nova' ? 'icon' : 'emblem'
  return `<span class="${size} mw-ability" aria-hidden="true">
    ${fallback}
    ${strip('ui/sigils/' + name, 'mw-tap')}
    ${strip('ui/cooldown/' + color + '/ring', 'mw-ring')}
    ${strip('ui/status/ready-flash', 'mw-flash')}
  </span>`
}

export function meterFrame(progress) {
  return Math.max(0, Math.min(15, Math.floor(15 * progress)))
}

// Each cached binding only mutates a leaf style at a sprite boundary. In
// particular, HUD rebuilds after pause and restore never signal "ready".
function meter(el, last = 15) {
  let previous
  return (frame) => {
    if (!el || frame === previous) return
    previous = frame
    el.style.backgroundPositionX = (100 * frame) / last + '%'
  }
}

export function bindCooldown(button) {
  const set = meter(button.querySelector('.mw-ring'))
  const flash = button.querySelector('.mw-flash')
  let charging = false
  let blink
  return (remaining, reduced) => {
    set(meterFrame((100 - remaining) / 100))
    if (remaining && !charging) blink?.cancel()
    if (!remaining && charging && !reduced && flash?.animate && flash.classList.contains('mw-on')) {
      blink = flash.animate(
        { backgroundPositionX: ['0%', '100%'], opacity: [1, 1] },
        { duration: 500, easing: 'steps(11)' },
      )
    }
    charging = remaining > 0
  }
}

// Vectors have already passed through stickVector's dead zone. Only quantize
// the picture. Simulation and the fallback thumb always use full precision.
export function stickFrame(x, y) {
  if (!x && !y) return 0
  return 1 + ((12 + Math.round((Math.atan2(y, x) * 6) / Math.PI)) % 12)
}

function attach(parent, key, name) {
  if (!parent.querySelector('.' + name)) parent.insertAdjacentHTML('beforeend', strip(key, name))
  return parent.querySelector('.' + name)
}

export function bindHudArt(sandbox, touch) {
  const stick = document.getElementById('stick')
  const xp = document.getElementById('xpTrack')
  const boss = document.querySelector('#boss > div')
  if (touch) attach(document.getElementById('battle'), 'ui/touch/drag-resume', 'mw-hint')
  return {
    stick: meter(attach(stick, 'ui/touch/stick', 'mw-pad'), 12),
    xp: meter(attach(xp, 'ui/meters/progress', 'mw-progress')),
    boss: meter(attach(boss, 'ui/meters/boss', 'mw-boss')),
    skill: bindCooldown(document.getElementById('skill')),
    dash: bindCooldown(document.getElementById('dash')),
    nova: sandbox && bindCooldown(document.getElementById('nova')),
  }
}

export function heartArt(player, previous = player.hp) {
  const { hp, maxHp } = player
  return Array.from({ length: maxHp }, (_, i) => {
    const full = i < hp
    const wasFull = i < previous
    const changed = full !== wasFull
    const key = full ? (changed ? 'heal' : 'heart') : 'hurt'
    const effect = changed ? 'mw-change' : full && hp === 1 ? 'mw-pulse' : ''
    const frame = !full || changed ? 11 : 0
    return `<span class="icon mw-heart${full ? '' : ' empty'}">${icon('heart')}${strip('ui/status/' + key, effect, frame)}${i === 0 ? strip('ui/status/guard', 'mw-guard') : ''}</span>`
  }).join('')
}

export function updateBuffs(cache, ward, haste) {
  // Preserve the ward loop when the separate Quickcast countdown ticks.
  if (cache.ward !== ward) {
    const buff = document.getElementById('buff')
    if (ward) {
      buff.insertAdjacentHTML(
        'afterbegin',
        `<span class="mw-ward">${strip('ui/status/ward', 'mw-pulse')}Ward</span>`,
      )
    } else if (cache.ward) {
      buff.querySelector('.mw-ward')?.remove()
      const art = document.querySelector('#health .mw-guard')
      if (art?.animate && !document.body.classList.contains('reduced')) {
        art.animate(
          { backgroundPositionX: ['0%', '100%'], opacity: [1, 0] },
          { duration: 500, easing: 'steps(11)' },
        )
      }
    }
    cache.ward = ward
  }
  if (cache.haste !== haste) {
    if (haste && !cache.quickness) {
      cache.quickness = document.getElementById('buff').appendChild(document.createElement('span'))
      cache.quickness.className = 'haste'
    }
    if (haste) cache.quickness.textContent = `Quickcast ${haste}s`
    else if (cache.quickness) {
      cache.quickness.remove()
      cache.quickness = null
    }
    cache.haste = haste
  }
}
