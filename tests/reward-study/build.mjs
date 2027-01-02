// From the repo root, after npm run build has prepared the shared art.
// Keep the study in a separate output tree with no imports from the game entry.
import { build } from 'vite'
import { resolve } from 'node:path'

await build({
  configFile: false,
  root: 'tests/reward-study',
  publicDir: resolve('public'),
  base: './',
  build: { outDir: resolve('release/reward-study') },
})
