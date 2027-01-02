// Replaces src/bossSize.js ONLY in the in-memory loopback build. In the
// editor itself the slider supplies the multiplier to both draw and hit.
import { loadSizes } from './settings.js'

const fight = new URLSearchParams(location.search).get('boss')
const sizes =
  location.pathname === '/' && ['knight', 'king'].includes(fight)
    ? loadSizes()
    : { knight: 100, king: 100 }
export const knightScale = sizes.knight / 100
export const kingScale = sizes.king / 100
