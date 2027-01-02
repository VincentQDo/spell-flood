import sizes from './bossSizes.json' with { type: 'json' }

// Each value is a percentage of the original drawing. The editor exports
// this same two-field file. The public game reads only the committed values.
export const knightScale = sizes.knight / 100
export const kingScale = sizes.king / 100
