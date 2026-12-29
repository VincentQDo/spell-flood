# Spell Engineer 1.4 performance

## Frame pacing

Run `npm run dev -- --port 5173 --strictPort` and then `node tests/chaos.mjs` in a second terminal. This test ran in headless Chromium 156.0.8078.79 using software Canvas at 1280 × 720 on an Intel Xeon Platinum 8573C. Each build ran for one warm-up second followed by six seconds of measured combat.

The runs use Orin, seed 777, Chaos power, Onslaught threat, invincibility, a moving player, dash on cooldown, full effects, damage numbers and one Nova. The benchmark includes Phaser, combat simulation and the main arena pass. It excludes menus, the DOM HUD, audio and the hero skill. Enemy and shot peaks in the table are within the measured window. The opening pack spawns before that window.

| Rune order | Peak enemies | Peak shots | Average FPS | Median ms | 95th percentile ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fork → Chain | 50 | 60 | 56.8 | 16.7 | 22.4 |
| Orbit → Blast | 68 | 110 | 57.3 | 16.8 | 22.9 |
| Frost → Vortex | 44 | 58 | 55.3 | 16.9 | 23.9 |
| Fork → Orbit | 84 | 116 | 57.9 | 16.7 | 21.5 |
| Ricochet → Ember | 54 | 73 | 58.3 | 16.7 | 20.1 |
| Prism → Chain | 46 | 84 | 56.2 | 16.7 | 25.2 |
| Prism → Orbit | 82 | 120 | 56.2 | 16.7 | 24.2 |
| Toxin → Blast | 55 | 40 | 59.0 | 16.7 | 20.2 |
| Frost → Ember | 55 | 51 | 59.3 | 16.7 | 19.0 |

During the Prism → Chain run, 17 out of 338 frames took more than 25 ms. Device performance, effects settings and other activity can change these results. The earlier 1.3 benchmark used different enemies, spell combinations and Nova patterns.

## Maximum pressure

Run `node tests/stress.mjs` to exercise all 132 rune orders for five simulated seconds each. This separate check uses Cataclysm at pressure 5, Chaos power, invincibility, Starfall and Nova. It validates position, velocity, lifetime and health values, checks population and projectile limits, and verifies that every build deals damage. It measures simulation bounds without rendering frames.

This run peaked at 96 enemies, 119 total projectiles and 12 pools. The limits allow up to 96 enemies, 108 ordinary friendly shots plus a 24-shot Nova reserve, 48 hostile shots and 12 active Ember pools. Each player shot can carry only the remaining runes in its original cast. Reactions launch projectiles with no runes attached. Enemy attack warnings use a separate rendering path so spell effect limits cannot hide them.
