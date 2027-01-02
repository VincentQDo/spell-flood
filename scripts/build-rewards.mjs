// Build the optional reward trial separately so the portable game keeps its
// single script and stylesheet. Reuse public art and fonts in the game output.
import { build } from 'vite'

await build({
  configFile: false,
  base: './',
  build: {
    emptyOutDir: false,
    copyPublicDir: false,
    rollupOptions: { input: 'rewards.html' },
  },
})
