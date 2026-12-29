# Spell Engineer 1.3 performance

## Rendering work

I replayed the same four Chaos scenarios against the source packages for 1.2.0 and 1.3.0, with Orin, seed 777, regular dashes, a single Nova and no active hero skill. After 60 warm-up frames, the test counted the next 360 frames of each scenario. All four kill totals matched.

| Runes | Kills per version | Draws in 1.2 | Draws in 1.3 | Reduction | Peak draws per frame, 1.2 → 1.3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fork → Chain | 356 | 587,034 | 513,059 | 12.6% | 2,528 → 2,790 |
| Orbit → Blast | 250 | 671,959 | 499,881 | 25.6% | 2,723 → 2,918 |
| Frost → Vortex | 334 | 454,014 | 408,025 | 10.1% | 2,104 → 2,314 |
| Fork → Orbit | 187 | 679,777 | 508,154 | 25.2% | 3,397 → 3,134 |
| **Total** | **1,127** | **2,392,784** | **1,929,119** | **19.4%** | |

These are calls to fill, stroke, fillRect, strokeRect, fillText, strokeText and drawImage in the main arena pass. The count excludes offscreen caches, background, HUD, audio and menu work. Peak calls rose in three scenarios. The 19.4% overall reduction measures the number of operations, and each operation can have a different runtime cost.

To reproduce, start Vite on localhost port 5173. Use `node tests/paint.mjs` to test this version, or `COMPARE_SRC=/path/to/1.2.0/src node tests/paint.mjs` to run both versions. For this test the first twelve rows of the projectile sheet and the original arenas and sprites are shared.

## Frame pacing

I ran `node tests/chaos.mjs` on a Xeon Platinum 8573C with software Canvas rendering in headless Chromium 156 at 1280 × 720. This measures six seconds of live gameplay per build after a one-second warm-up, excluding audio and DOM elements. The timer and renderer run in real time, so frame timing and event batching vary between samples.

| Pair | Peak shots | 1.2 FPS before changes | 1.3 FPS | 1.3 median ms | 1.3 P95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fork → Chain | 54 | 55.9 | 56.3 | 16.9 | 23.8 |
| Orbit → Blast | 86 | 59.8 | 58.1 | 16.7 | 19.7 |
| Frost → Vortex | 40 | 59.2 | 57.0 | 16.7 | 22.8 |
| Fork → Orbit | 107 | 59.3 | 58.7 | 16.7 | 18.5 |

Average frame rates were mixed. Fork → Chain improved slightly and the other three runs were slower. Physical devices and other browsers may behave differently.

## Changes

- Dense fights share a glow pass, sample fewer points along projectile trails, and consolidate overlapping spell bursts and lightning links. The simulation still calculates each hit.
- Damage labels use a small raster cache and an enemy ID lookup. Particle arrays compact in place.
- The arena stops rendering behind menus and on pause. Photo mode wakes for individual steps and resumes from the captured frame. A browser check confirmed that the Phaser loop was asleep on pause.

