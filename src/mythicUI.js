import { MYTHICS, mythicPower } from './mythics.js'
import { treasureIcon } from './treasureArt.js'
import { heroPortrait } from './heroFrames.js'
import './mythicUI.css'

export function mythicPanel(ids, { btn, close }) {
  const rows = Object.values(MYTHICS).map((item) => {
    const picked = ids.includes(item.id)
    return `<button class="mythic-choice" style="--jewel:${item.color}" data-do="mythic-${item.id}" aria-pressed="${picked}">
      ${treasureIcon(item)}<span><b>${item.name} ${picked ? '✓' : ''}</b>${item.desc}</span></button>`
  })
  return `${close}<h2>Mythics · ${ids.length}/3</h2><p>Try up to three boss powers in Sandbox.</p>
    <div class="mythic-grid">${rows.join('')}</div>${btn('back', 'Back to presets', 'check', 'gold')}`
}

// This miniature is presentation-only. A stopped frame is also the reduced-motion preview.
export function mythicPreview(id, rank = 1) {
  const item = MYTHICS[id]
  if (!item) return ''
  const fan = id === 'gate' || id === 'light'
  const radial = id === 'halo' || id === 'crown'
  const rays = Array.from({ length: radial ? 12 : fan ? 3 : 1 }, (_, i) => {
    const angle = radial ? i * 30 : fan ? (i - 1) * 18 : id === 'comet' ? 112 : 0
    return `<i style="--angle:${angle}deg"></i>`
  }).join('')
  return `<div class="mythic-demo demo-${id}" style="--jewel:${item.color}" role="img" aria-label="${item.name} · ${item.describe(mythicPower(id, rank))}">
    <img alt="" src="${heroPortrait('hero', 'astrolabe')}"><span>${rays}</span>
    <strong>${item.name}${rank > 1 ? ' · ' + rank : ''}</strong></div>`
}

// Browsing the offered and owned powers uses no combat objects or clocks.
export function mythicGallery(ids, ranks, selected, close) {
  const id = ids.includes(selected) ? selected : ids[0]
  const m = MYTHICS[id]
  const rank = ranks[id] || 1
  return `${close}<h2>Mythic preview</h2>
    <div class="gallery-tabs">${ids.map((key) => `<button aria-pressed="${id === key}" data-do="gallery-${key}" class="prize-tool">${MYTHICS[key].name}<small>${ranks[key] ? 'Owned · ' + ranks[key] : 'Offered'}</small></button>`).join('')}</div>
    ${mythicPreview(id, rank)}
    <div class="gallery-desc">${m.describe(mythicPower(id, rank))}</div>
    <button class="prize-tool" data-do="back">Back</button>`
}
