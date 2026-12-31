# The Hunt · 2.10.0 playtest

## Try it on a phone

Start a **fresh Campaign**. Existing saves keep their original wave rules and pending cards. A checkpoint that places a body inside the new masonry moves it to open ground.

1. Walk straight north from spawn to the [Moonwell gate](hunt-gate.png). Dash straight into the gate, drag diagonally along its base, then walk around a corner. Orin should slide along the edge and stop cleanly on a head-on approach. The [world map](hunt-map.png) marks the stone. Plants, low debris and shrine centers remain open.
2. For a bank shot, use the Sandbox rank editor to combine **Pierce, Blast, Ricochet and Recall**. Keep an enemy between Orin and the gate. Watch the bolt pierce, explode against the stone, then hit the pack again on the rebound. A wall reflection preserves full power. An open-field redirect deals 65% damage.
3. In Campaign, clear 35 kills, then 55. On wave 3 the twelfth kill summons the Oathbreaker. Follow the [boss marker](hunt-tracker.png) and cross the 4 m threshold for [15% extra boss damage](hunt-close.png). Rotate to [landscape](hunt-landscape.png). Beat the boss and check that the chest opens once.
4. Pause beside a wall, close and reopen the game. Check the kill count, position, pending rewards and boss state.

The [production bundle test](../hunt-mobile.mjs) uses staged saves, Chromium touch events and pagehide saves at 390 × 844. It observed the reflected bolt and measured Orin's center at y = 2501.001 against the gate face at y = 2488, even after Dash. It also checked all 127 map markers and both boss HUD states. The [terrain tests](../../src/terrain.test.js) cover navigation, speed, targeting, blocked attacks and save recovery.

## Campaign pacing

The same controller played 80 Adept campaigns per version at 60 simulation steps per second using a 390 × 844 view. Seeds were 2100–2139 and 2200–2239. The [controller](../campaign-policy.mjs) steers around the center, evades threats, casts Starfall with a target and favors defensive wave rewards. It uses the starter loadout without pacts or rerolls. Times count combat only. The script stops a wave at 210 seconds to catch stalls.

| Result | 2.9.1 | 2.10.0 |
| --- | ---: | ---: |
| Campaign victories | 53/80 | 42/80 |
| Median combat time for victories | 13m 22s | 12m 03s |
| Level 5 by the end of wave 2 | 78/80 | 80/80 |
| Waves hitting the test limit | 0 | 0 |
| Wave 1 mean time without an available target | 13.5 s | 8.4 s |

| Wave | Cleared in 2.10 | Median clear time | Mean hits taken on clears |
| --- | ---: | ---: | ---: |
| 1 | 80 | 31.0 s | 0.1 |
| 2 | 80 | 35.3 s | 0.6 |
| 3 | 80 | 48.1 s | 1.0 |
| 6 | 80 | 52.2 s | 1.1 |
| 9 | 65 | 79.1 s | 4.2 |
| 12 | 53 | 58.3 s | 2.5 |
| 15 | 42 | 74.9 s | 3.5 |

The main difficulty spike was wave 9. Watch wave 2 during one-thumb play too. A separate touch run that circled without dashing died there. These scripted comparisons measure how one strategy fares. Human win rates and time spent choosing upgrades will differ. [Download the 2.10 wave records](campaign.jsonl.gz).

## Crowd performance

Chromium 156 on Linux used Canvas at 390 × 844 CSS pixels, device scale 2, with automatic resolution, HUD, audio and saves enabled. Each short sample ran for seven seconds in Cataclysm, preset 8, seed 777. The selected population controls the whole map. The visible count includes active enemies whose centers are inside the camera.

| Population setting | Mean in view | Peak in view | Mean friendly shots in play | Mean FPS | 95th percentile frame interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100 | 31 | 47 | 134 | 59.30 | 19.2 ms |
| 200 | 76 | 108 | 140 | 59.58 | 18.5 ms |
| 500 | 184 | 240 | 140 | 59.96 | 19.3 ms |

[Short sample data](crowd.json). All three fell short of the strict test for holding the selected population in view at the target frame rate. Hardware WebGL, sustained phone temperatures and battery use still need a device test.

The [60-second live test](long.json) at population 500 averaged 175.52 active enemies in view, peaked at 288 and averaged 58.12 FPS. The 95th percentile frame took 22.1 ms and the longest took 139.1 ms.

A [separate stress test](dense.json) kept durable targets in view for eight seconds per setting. The game still simulated hits, movement and effects. This excludes the live spawn director, frequent deaths and save writes.

| Mean enemies in view | Mean FPS | 95th percentile frame interval | 95th percentile simulation time |
| ---: | ---: | ---: | ---: |
| 97.73 | 59.40 | 20.4 ms | 1.1 ms |
| 195.97 | 58.37 | 21.5 ms | 1.4 ms |
| 492.19 | 58.84 | 20.3 ms | 1.7 ms |

The simulation-only benchmark runs 180 warmup steps followed by 1,200 measured steps per population with Ricochet, Pierce, Recall, Blast, Chain, Fork, Echo and Velocity. At 500 the median step increased from 0.59 ms in 2.9.1 to 1.05 ms in 2.10.0 on this host. Rendering and sound are excluded from this comparison.

## Reproduce

Use Node.js 24 and the project dependencies. The browser tests use Playwright and a Chromium executable. Set CHROMIUM if yours lives outside /usr/bin/chromium. With the production bundle served on port 4990, run these commands from the project root.

```sh
npm test
npm run test:local
node tests/hunt-balance.mjs 2100 40 > /tmp/hunt-a.jsonl
node tests/hunt-balance.mjs 2200 40 > /tmp/hunt-b.jsonl
node tests/hunt-simulation.mjs
env PHONE=1 SECONDS=8 TRACE=/tmp/dense.json node tests/moonwell-performance.mjs
export PREVIEW=http://127.0.0.1:4990/
node tests/hunt-mobile.mjs
SAMPLE_SECONDS=7 TRACE=/tmp/crowd.json node tests/steel-crowd.mjs
SAMPLES=500 SAMPLE_SECONDS=60 TRACE=/tmp/long.json node tests/steel-crowd.mjs
```
