# Wildlands performance in Spell Engineer 1.5.0

## The game in a browser

These measurements used the production web build in headless Chromium 156.0.8078.79 on a Linux cloud machine with an Intel Xeon Platinum 8573C CPU and a quota of four CPU cores. Chromium ran with GPU acceleration disabled at 1280 × 720. The game used its normal interface, sound, spells and effects.

| Threat | Build | Zoom | Mean in view | Peak in view | Mean FPS | Median frame (ms) | 95th percentile (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Onslaught | Wildfire | 50% | 869 | 1,223 | 47.1 | 18.6 | 38.3 |
| Cataclysm | Lightstorm | 38% | 1,608 | 1,847 | 43.0 | 21.9 | 32.7 |
| Cataclysm | Venom Bloom | 50% | 650 | 1,457 | 49.7 | 18.0 | 32.0 |

Each row covers six seconds after 800 ms of movement. Orin starts a fresh expedition with Chaos power, invincibility and the default Sandbox seed of 777. The test steers east, southeast and south. It also triggers Nova, a hero skill and two dashes. The timer measures intervals between browser animation callbacks. The 95th percentile shows how long the slower frames took. These short samples capture the opening fight and exclude loading, menus and later bosses. Performance varies with the device, browser, other applications and spell combinations. No physical phone was benchmarked.

The in-view counter includes living enemies whose centers lie inside the camera, including enemies behind interface elements. It refreshes about eight times per second of combat. The benchmark samples the displayed value on each frame. The figures change with kills, reinforcements and movement. The widest zoom is 37.5%, displayed as 38%. Cataclysm starts with 1,480 enemies at 50% zoom and allows up to 1,924 active enemies including pursuers outside the camera.

The 32-second showcase used a separate scripted run with invincibility. It was rendered frame by frame. The count peaked at 1,918 inside the camera on that route. Use the browser table above for real-time frame rates.

## Simulation cost

A separate Chromium run measured 600 fixed simulation steps after 60 warmup steps. Each step advances the game by 1/60 second. These numbers include offscreen enemies. Drawing, the interface, audio and synthetic refill work are excluded.

| Scenario | Mean active enemies | Mean friendly shots | Peak friendly shots | Median step (ms) | 95th percentile (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Synthetic load | 1,397 | 219 | 224 | 0.4 | 0.8 |
| Ricochet → Ember | 1,766 | 25 | 87 | 1.6 | 3.6 |
| Prism → Orbit | 1,889 | 127 | 182 | 1.5 | 3.4 |
| Fork → Chain | 1,877 | 29 | 186 | 1.3 | 2.4 |

The synthetic scenario refills the field to 1,400 enemies and 225 friendly shots before each step. Counts are sampled after hits, kills and projectile expiration. The other scenarios use the Cataclysm director with continuous movement, dashes and skills.

## What keeps large crowds playable

- A spatial grid limits nearby collision and targeting checks. Each enemy retains its own movement, attacks, health and hit detection.
- The renderer skips offscreen sprites and caches shadowed animation frames for both facings. It draws only the section of the world beneath the camera.
- Dense explosions have limits on cosmetic effects. Every hit still applies damage. A dash hits each enemy once.
- The game stops animating the title backdrop behind full-screen combat. The minimap and counter update less frequently than the camera.

## Reproduce

After `npm ci`, run the production preview in one terminal.

```sh
npm run bundle
npm run preview -- --host 127.0.0.1 --port 3000 --strictPort
```

Run the measurements separately in a second terminal. Set `CHROMIUM` if the executable is outside `/usr/bin/chromium`.

```sh
PREVIEW=http://127.0.0.1:3000/ node tests/world-perf.mjs
node tests/spatial.mjs
```

For regression checks, run `npm test`, `PREVIEW=http://127.0.0.1:3000/ node tests/wildlands-browser.mjs` and `node tests/wildlands-browser.mjs --portable`. The portable test serves only the HTML through Playwright and blocks requests for any other files.
