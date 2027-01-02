import { prepareMoonwell } from './scripts/moonwell.mjs'
import { defineConfig } from 'vite'
prepareMoonwell()
export default defineConfig({
  base: './',
  // The private entry is served only by the loopback editor process.
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/editor/**', '**/server/editor.mjs'],
    },
  },
  // The source galleries and rehearsal have no game dependencies.
  optimizeDeps: { entries: ['index.html'] },
  // Keep Phaser with the game so the same bundle can ship as an offline file.
  build: { chunkSizeWarningLimit: 1500 },
})
