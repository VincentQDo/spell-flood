import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  // Keep Phaser with the game so the same bundle can ship as an offline file.
  build: { chunkSizeWarningLimit: 1500 },
})
