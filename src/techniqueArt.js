// Original 16-pixel symbols stay legible at HUD and card sizes.
import { rankKey, strip } from './uiArt.js'
export const techniqueGlyphs = {
  reach: ['#65efff', 'M1 7h9V4h-2V2h5V0h3v7h-2V5h-2v4H1zM1 11h7v2H1zM1 14h4v2H1z'],
  heavy: ['#f9ad57', 'M2 3h12v6h-4v5H6V9H2zM0 4h1v4H0zM15 4h1v4h-1zM0 14h4v2H0zM12 14h4v2h-4z'],
  execute: ['#ff758e', 'M2 2h12v8h-2v2h-1v3H9v-2H7v2H5v-3H4v-2H2zM4 5v3h3V6H6V5zM12 5h-2v1H9v2h3z'],
  counter: ['#ffda7c', 'M1 6l6-6v4h6v2h2v7h-2v2H8v-3h4V7H7v4zM1 13h5v2H1z'],
  bloodlust: ['#ff537e', 'M7 0h2v3h2v2h2v3h1v5h-2v2H4v-2H2V8h1V5h2V3h2zM4 9v3h2v1h2v-2H6V9z'],
  fissure: ['#ff9847', 'M0 3h6L4 7h3l-4 6H0zM10 3h6v10H7l5-7H9zM0 14h3v2H0zM12 14h4v2h-4z'],
  arms: ['#e2a1ff', 'M7 0h2v9H7zM0 3h3l3 6H4L0 6zM16 3h-3l-3 6h2l4-3zM1 10h14v2H9v4H7v-4H1z'],
  unstoppable: [
    '#ffc959',
    'M1 1h14v9h-2v2h-2v2H9v2H7v-2H5v-2H3v-2H1zM4 4v5h2v2h1V4zM9 4v7h1V9h2V4z',
  ],
  storm: ['#6ffce3', 'M0 3h3V1h10v2h3v2H0zM2 7h13v2H2zM4 11h9v2H4zM6 14h4v2H6z'],
}

// Animated strips exist only for the caps used in the Moonwell atlas.
// Other caps use the same individually lit pips without a bitmap overlay.
export function rankBar(mod, rank) {
  const pips = Array.from(
    { length: mod.max },
    (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`,
  ).join('')
  return `<span class="mod-pips" aria-hidden="true">${strip(rankKey(mod), 'mw-rank', rank)}${pips}</span>`
}
