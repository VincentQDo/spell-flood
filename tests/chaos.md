# Spell Engineer 1.2.0 sandbox performance

Run `npm run dev -- --host localhost --port 5173 --strictPort`, then run `node tests/chaos.mjs` from the project directory. Set `BENCH_URL` to change the Vite origin or `CHROMIUM` to change the browser. Set `CHAOS_SECONDS=16` for a two-Nova pass.

The four runs used seed 777, Chaos power, a moving player, regular dashes and one Nova each. The game drew damage numbers, the target marker, sprite fragments, spells and trails. Phaser ran at 1280 × 720 in headless Chromium 156.0.8078.79 with GPU acceleration disabled on a Xeon Platinum 8573C. Each run measured six seconds after a one-second warmup. Audio, DOM menus and the HUD were excluded.

| Spell | Frames | Peak enemies | Peak shots | Median ms | P95 ms | Average FPS | Frames over 25 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fork → Chain | 352 | 31 | 54 | 16.6 | 20.1 | 58.5 | 7 |
| Orbit → Blast | 360 | 45 | 86 | 16.7 | 17.6 | 59.8 | 2 |
| Frost → Vortex | 349 | 34 | 40 | 16.7 | 22.0 | 57.9 | 9 |
| Fork → Orbit | 354 | 50 | 107 | 16.7 | 20.0 | 58.8 | 4 |

Frost → Vortex had the longest 95th percentile frame time. Across the four runs, 22 of 1,415 intervals exceeded 25 ms. These measurements describe one environment. Physical phones and older graphics hardware remain untested.
