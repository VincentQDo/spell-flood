# Spell Engineer 1.5.1 performance

## Wildlands in the production game

The goal is one frame every 16.7 ms on a 60 Hz display. The results below measure how often the browser ran animation callbacks while playing. A high average can still include visible pauses. The 95th percentile gives the interval within which 95% of callbacks arrived. The last column counts intervals longer than two refreshes.

### Cataclysm with Lightstorm at 38% zoom

Each row covers a fresh 20-second run. The script moves in several directions, dashes, requests two Novas, uses the hero skill and continues into the first boss fight. The old and new games received the same controls at the same scheduled times. Their individual frames and enemy counts can differ with input timing.

| Version and mode | Mean FPS | Median ms | 95th percentile ms | Mean in view | Peak in view | Frames over 33.3 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.5.0 | 44.7 | 20.3 | 35.5 | 1,644 | 1,845 | 55 |
| 1.5.1 Auto | 59.2 | 16.7 | 21.1 | 1,647 | 1,835 | 9 |
| 1.5.1 Fast | 52.2 | 16.9 | 36.7 | 1,649 | 1,848 | 61 |

Auto gave the smoothest result in this comparison. Even with the lighter preset selected, a slow CPU or browser can miss frames. Fast uses the lower rendering resolution continuously. It was slower than Auto on this particular run, and one run per setting is insufficient to predict the order on another machine.

### Opening combat

Each row covers a six-second run. Wildfire uses Onslaught. Lightstorm and Venom Bloom use Cataclysm. Both 1.5.1 trials are included to show variability between launches. The comparison uses the 1.5.0 web build on the same machine during this round of testing. The measurements in [the original 1.5.0 report](performance-1.5.md) were collected at a different time.

| Version and mode | Mean FPS | Median ms | 95th percentile ms | Mean in view | Peak in view | Frames over 33.3 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Wildfire 50% · 1.5.0 | 33.4 | 24.5 | 55 | 875 | 1,224 | 41 |
| Wildfire 50% · 1.5.1 Auto A | 46.2 | 16.9 | 58.7 | 889 | 1,221 | 25 |
| Wildfire 50% · 1.5.1 Auto B | 57.4 | 16.6 | 24.6 | 832 | 1,233 | 3 |
| Lightstorm 38% · 1.5.0 | 34.7 | 27 | 41.8 | 1,611 | 1,822 | 43 |
| Lightstorm 38% · 1.5.1 Auto A | 51.1 | 18 | 30 | 1,598 | 1,830 | 11 |
| Lightstorm 38% · 1.5.1 Auto B | 58.7 | 16.5 | 21.8 | 1,630 | 1,853 | 4 |
| Venom Bloom 50% · 1.5.0 | 42.3 | 20.9 | 36.8 | 814 | 1,408 | 21 |
| Venom Bloom 50% · 1.5.1 Auto A | 55.1 | 17 | 27.2 | 748 | 1,344 | 7 |
| Venom Bloom 50% · 1.5.1 Auto B | 58.7 | 16.6 | 21.7 | 713 | 1,459 | 2 |

These samples include all game logic, rendering, interface updates and audio. They exclude page loading, menus and the first 800 ms of movement. They were collected in headless Chromium 156.0.8078.79 with GPU acceleration disabled, on a Linux cloud computer with an Intel Xeon Platinum 8573C and a four-core CPU quota. A hardware-accelerated browser or a physical phone can behave differently. The game targets 60 FPS, and the measurements still show missed frames.

## What changed

- Auto tracks the actual time between rendered frames. When the rate falls below 58 FPS over half a second, it simplifies particles and projectile trails and switches to a batched crowd renderer. If another interval falls below 54 FPS, combat renders at 960 × 540. A sustained recovery above 59 FPS restores resolution after eight seconds and detail after another 15 seconds.
- Full keeps detailed effects at 1280 × 720. Fast keeps the lighter effects and 960 × 540 rendering throughout combat. The HUD uses the same layout at both resolutions. Photo mode always redraws at 1280 × 720.
- The batched renderer caches visible spans of each walking pose in both directions. It combines map pixels, shadows, moving enemies and hit flashes in one upload. Bosses, warnings, elites, health bars and the hero still draw individually. The effect budget applies to cosmetics. Hostile projectiles, hit detection and damage stay active.
- All graphics modes simulate the same enemy population with a fixed step of 1/60 second. Cataclysm still starts with 1,480 enemies and allows 1,924 active at once. The in-view counter tracks living enemies with centers in the camera and updates about eight times per second of combat.
- Combat reuses arrays and keeps a consistent set of fields on Wildlands enemies. The HUD updates only changed values. The minimap caches the scaled terrain. Lightning tips and hit particles reuse small animation frames.

## Reproduce

Run the following from the source directory with dependencies installed. Keep the web server running.

```sh
npm run bundle
npm run preview -- --host 127.0.0.1 --port 3000 --strictPort
```

In a second terminal, run each measurement separately. The scripts default to Chromium at `/usr/bin/chromium`. Set `CHROMIUM` to use a different executable. To compare an archived release, point `PREVIEW` at a server hosting that release and keep using this version's benchmark script.

```sh
node tests/world-perf.mjs
ONLY_LIGHTSTORM=1 SECONDS_PER_RUN=20 node tests/world-perf.mjs
GRAPHICS=fast ONLY_LIGHTSTORM=1 SECONDS_PER_RUN=20 node tests/world-perf.mjs
```

The benchmark uses Orin with invincibility, Chaos power, the default Sandbox seed of 777 and a 1280 × 720 viewport. The live FPS display is optional and off by default. The script measures frame intervals independently and samples the visible enemy counter. For a separate CPU-only check without rendering, run `node tests/spatial.mjs`.
