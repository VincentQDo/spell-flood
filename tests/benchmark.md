# Spell Engineer 1.1.0 at 1280 × 720

Measured on 27 December 2026 UTC using the local Vite development server on port 5173.

## Reproduce the test

Install the locked dependencies with `npm ci`, then run `npm run dev -- --host localhost --port 5173 --strictPort`. In a second terminal at the project root, run `node tests/benchmark.mjs`. The script accepts `BENCH_URL` and `CHROMIUM` overrides. The default Chromium path is `/usr/bin/chromium`. Allow about one minute per pass.

## Measurement conditions

- The cloud VM reported an Intel Xeon Platinum 8573C, five virtual CPUs with a four-CPU quota, 16 GiB of container memory, KVM and Debian 13 x86-64. Shared host load can affect the results.
- Node 24.22.3, Playwright 1.66.1 and headless Chromium 156.0.8078.79 ran Phaser 3.90.0 with its Canvas renderer, a 1280 × 720 viewport and device pixel ratio 1. The browser launched with `--disable-gpu`. Older integrated graphics, mobile hardware and physical display latency remain untested.
- The harness imports the game's real engine and simulation through Vite. Phaser draws the arena, actors, charge warnings, spells, drops, damage numbers, impact streaks and sprite fragments with full motion enabled. The isolated page excludes HUD updates, the spell target marker, audio and menus.
- Each row starts a fresh wave-nine simulation on Adept, seed 777. A repeating mix of three imps, two archers, one bat, one mage and one brute spawns in a deterministic spiral. Immediate replacements keep the crowd size constant. The hero has 100 hearts for the test, moves with a rotating direction and attempts to dash whenever available.
- The harness forces four Quickdraw upgrades and keeps the Quickcast pickup active for a nominal 0.34-second cast cooldown. The 60 Hz simulation rounds this up to 21 ticks. Twin Star, Slipstream, Mirror Cast and one Windstep upgrade fill the remaining slots. Mirror Cast adds an opposite-order shot every fourth regular cast in both cases.
- After two seconds of warm-up, the script measures eight seconds of simulated play per case. Frame times are the elapsed wall-clock intervals between consecutive Phaser `postrender` callbacks. The table uses nearest-rank percentiles. Average FPS is the number of intervals divided by total measured wall time. Peak projectile counts are independent maxima sampled every simulation tick. Total includes enemy fire. Dash peak counts all projectiles while a dash was active.

## Recorded pass

| Enemies | Primary order | Intervals | Player peak | Total peak | Dash peak | Median ms | P95 ms | Mean FPS | Over 25 ms |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 24 | Fork → Recall | 479 | 22 | 30 | 30 | 16.7 | 17.3 | 60.0 | 0 |
| 24 | Recall → Fork | 478 | 17 | 24 | 23 | 16.7 | 17.5 | 59.8 | 4 |
| 64 | Fork → Recall | 479 | 23 | 41 | 41 | 16.7 | 17.6 | 60.0 | 1 |
| 64 | Recall → Fork | 479 | 16 | 36 | 29 | 16.7 | 18.5 | 60.0 | 0 |
| 128 | Fork → Recall | 465 | 21 | 55 | 55 | 16.7 | 20.7 | 58.1 | 12 |
| 128 | Recall → Fork | 476 | 11 | 50 | 44 | 16.7 | 18.5 | 59.6 | 2 |

All six cases had a median interval of 16.7 ms, close to the 16.67 ms budget for 60 FPS. Each 95th percentile exceeded that budget. Of 2,856 intervals, 19 lasted over 25 ms. The 128-enemy Fork → Recall case accounted for 12 of those intervals and averaged 58.1 FPS.

Each case recorded 41 spell casts and six dashes. With 128 enemies on screen, a scripted dash was active during the busiest burst of 55 simultaneous shots. A human playtest is still needed to assess warning readability and dodge timing.
