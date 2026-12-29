# Wings over the Moonwell · 2.4.0 playtest

## What to try

In Settings turn **Show FPS** on and leave graphics on **Auto**. Open **Sandbox → Presets**, select **200**, **Phantom Tide**, **Chaos** and **Cataclysm**, then **Restart & play**. Move in a circle for a minute, dash through a gap, fire the hero skill and trigger Nova. Repeat with **All 34 max**, then 100 and 500. Check the actual **in view** and **shots** counters together. Live reinforcements cross the edge of the screen. Kills, camera motion and zoom change the count. Restart to seed a fresh group.

The priority is sustained 60 FPS with 100–200 enemies and active projectiles. 500 is the stretch target. 2K remains a separate extreme Sandbox option. **Physical phone and hardware GPU results are pending.** Do not treat an isolated simulation rate or software WebGL result as proof of hardware performance.

## Build under test

- Baseline gameplay at `71a6e12`, merged by #21. Art at `d336bc6`, merged by #22. The parent of the implementation branch is `65ea669`.
- Node 24.22.3, Chromium 156.0.8078.79 on Debian, four shared CPU cores. The host has no hardware graphics device. The Canvas workload used 390 × 844 CSS pixels, touch emulation, DPR 2, 50% zoom and Auto graphics. WebGL compatibility uses SwiftShader.
- The [combat guide](../docs/moonwell-combat.md) maps casts, pose priority, impacts and fallbacks. The [encounter guide](../docs/moonwell-encounters.md) covers region selection, shrine placement, the two live boss fights and the standalone [rehearsal](../art/moonwell/rehearsal.html). The rehearsal holds proposed attacks, champions and bosses out of live play. The Campaign director, item probabilities, contact rules and XP schedule are unchanged.
- The 2.3 and 2.4 pressure runs use Orin, the starter weapon, standard frame, 75% zoom, no pacts, rarity-first picks, defense rewards, seeds 777/45/5923 and idle/orbit/evade. Compare the complete `details` arrays, since the revision field is expected to change. This measures wave outcomes and pressure. It does not compare every simulation event.

## Integration review

| Area | Evidence from this branch |
| --- | --- |
| Unit and server checks | All 273 checks passed, including frame timing, short and wide strips, pack eviction, saved crowd choices, byte ranges and local hosting. |
| Combat | All nine pressure traces matched 2.3. All 45 Campaign simulations completed across three seeds, five heroes and three difficulty settings. The density trace for the separate 2K option matched 2.3 for all 360 simulation ticks. The crowd was at or above 2,000 in 98.61% of those ticks. That is a population measurement only. |
| Mobile and offline | Portrait, landscape, simulated cutouts, simultaneous inputs, safe areas, device storage warnings, cache repair, a cold offline browser restart, audio and legacy offers passed. The 2.3 → 2.4 → 2.3 worker test retained the pending chest and restored the original export. |
| Rendering | Canvas, SwiftShader, WebGL context loss and recovery, 1080p and 720p photos, pinch zoom and renderer overrides passed. Physical hardware remains untested. |
| Menus | Weapon and pact persistence, both victory exits, Sandbox isolation, the 34-modifier build and the 100/200/500 controls passed. |
| Proposed fights | The separate rehearsal passed its browser checks at 390 × 844, 844 × 390 and 1280 × 900. The fixture leaves game saves untouched. |

[Portrait play](moonwell/portrait.png) · [200-enemy preset](moonwell/crowd.png) · [Full build](moonwell/build.png) · [Proposed fight](moonwell/rehearsal.png)

## Asset budget and fallback

| Build | Total bytes on disk | Files including worker |
| --- | ---: | ---: |
| 2.3.0 | 17,891,375 | 68 |
| 2.4.0 | 32,024,741 | 307 |

`node scripts/moonwell.mjs --report` writes a deterministic disposition for each PNG to `release/moonwell-selection.json`. All 1,293 inputs remain in the repository. 865 gameplay sprites are grouped in 42 independently cached packs. The UI uses 197 individually addressed strips. 36 images belong to rehearsal and 195 to source material, including terrain baked into the map. No galleries, movies, proof sheets or Python files enter the offline cache.

| Group | Images | PNG bytes | Full RGBA bytes if decoded together |
| --- | ---: | ---: | ---: |
| Heroes | 360 | 2,905,128 | 168,984,576 |
| Weapon techniques | 120 | 1,307,674 | 70,778,880 |
| Projectiles | 240 | 5,161,279 | 44,236,800 |
| Impact, skill and particle effects | 96 | 1,993,497 | 31,465,472 |
| Monsters | 24 | 107,098 | 1,446,912 |
| Bosses | 14 | 308,813 | 9,289,728 |
| Charge lane | 1 | 6,245 | 1,179,648 |
| Shrines | 10 | 57,783 | 1,935,360 |
| HUD, controls and rewards | 99 | 337,507 | 17,318,752 |
| Icons | 98 | 906,828 | 10,035,200 |

The decoded combat strip cache has a 32 MiB limit. Its estimate includes double space for the long strips split into pages. The budget excludes compressed blobs, CSS, the map, browser storage, derived draw caches and the existing three 2048² WebGL pages. No more than four strips decode concurrently. A run change clears the queue and invalidates late results. Fallback art draws immediately until a usable strip arrives. Missing overlays leave the original cue in place. Isolate a faulty game strip by changing its disposition in `src/moonwellSelection.js` to `reference`, rebuilding and retesting its original fallback.

## Production Sandbox sample

[Phone-sized playtest](moonwell/playtest.png) · [HUD readings](moonwell/hud-samples.json)

The final packaged build used Auto on software Canvas, 390 × 844 at DPR 2, 63% zoom, Cataclysm, the 200 crowd target, invincibility, the starter hero and muted audio. The test toggled slow motion on and back off. After 2.5 seconds of warmup, the script sampled the displayed one-second FPS, shots and enemy counters ten times about one second apart. It triggered the skill and Nova. This includes the live director and HUD. The figures below are arithmetic means of HUD readings, which are refreshed at different rates. They are separate from the fixed-load samples below.

| Build | Visible range | Mean in view | Mean shots | Mean HUD FPS | HUD FPS range |
| --- | ---: | ---: | ---: | ---: | ---: |
| Phantom Tide | 137–247 | 207.6 | 157.3 | 31.2 | 18–41 |
| All 34 max | 30–190 | 81.8 | 153.6 | 25.2 | 18–32 |

The max build cleared many enemies before replacements could cross the view. The crowd target cannot guarantee simultaneous visibility in live play. The separate fixed-load scenario below keeps replenishing the cohort for that reason.

## Performance method

`npm run test:motion` starts a local Vite server and runs the Phaser renderer, movement, combat, camera and effects in a disposable tab. The scripted input includes movement, Nova, a hero skill and a dash. This isolates gameplay from audio, menu, HUD and storage work. The same harness accepts a second checkout as its last argument. It reports actual post-render intervals and the number in view. It also reports synchronous work from the start of the game tick through draw submission. The latter cannot measure asynchronous compositing or presentation.

The fixture replaces the director with immediate on-screen replenishment. Sustained mode gives the targets 500,000 HP to keep them moving through volleys. **CHURN=1** preserves regular HP and can cause thousands of immediate kills per second. Neither behavior occurs in the live director. Each short sample starts after 1.3 simulated seconds and lasts six wall-clock seconds. **PRESET=8** selects Phantom Tide. The default enables every modifier at its maximum rank. Neither fixture suppresses shots to achieve a number.

```sh
PHONE=1 PRESET=8 TRACE=release/volley.json npm run test:motion
PHONE=1 CHURN=1 TRACE=release/burst.json npm run test:motion
PHONE=1 CHURN=1 npm run test:motion -- /path/to/baseline
HEADED=1 GRAPHICS=gpu COUNTS=100,200 SECONDS=60 STRICT_FPS=1 npm run test:motion
```

The optional strict run fails for any selected size below 59 average FPS, above 18.5 ms p95 or below 95% joint coverage. The latter measures frames with at least 95% of the requested crowd and less than 18.5 ms between renders. These tolerances allow display refresh rounding. Inspect p99 and missed frames as well. Use `PROFILE=/tmp/arena-` for separate CPU profiles. Profiling itself changes frame timing.

## Software rendering results

This workstation missed the 60 FPS goal. The phone-sized test used the 489 × 1059 adaptive output. The following are single samples and include variation from a shared host. The [recorded measurements](moonwell-samples.json) also include low points, actual crowd coverage, draw timing, 99th percentiles and shots. Older runs predate the extra timing fields.

| Workload | Target | Mean in view | Mean shots | Peak shots | FPS | p95 interval (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.4 Phantom Tide | 100 | 99.61 | 171.39 | 251 | 51.83 | 29.5 |
| 2.4 Phantom Tide | 200 | 199.98 | 180.26 | 258 | 49.57 | 31.1 |
| 2.4 Phantom Tide | 500 | 500 | 200.03 | 281 | 39.34 | 38 |
| 2.4 All 34, immediate refill | 100 | 100 | 173.91 | 227 | 33.28 | 49.9 |
| 2.4 All 34, immediate refill | 200 | 200 | 173.05 | 228 | 36.76 | 46.9 |
| 2.4 All 34, immediate refill | 500 | 500 | 179.13 | 231 | 27.15 | 69.5 |
| 2.3 All 34, durable targets | 100 | 98.04 | 170.46 | 221 | 27.52 | 63.8 |
| 2.3 All 34, durable targets | 200 | 171.9 | 171.92 | 222 | 21.93 | 132 |
| 2.3 All 34, durable targets | 500 | 454.32 | 172.6 | 221 | 12.43 | 171.8 |
| 2.4 first integration, durable targets | 100 | 91.11 | 168.87 | 221 | 27.6 | 65.3 |
| 2.4 first integration, durable targets | 200 | 180.07 | 172.92 | 222 | 27.27 | 68.8 |
| 2.4 first integration, durable targets | 500 | 468.26 | 172.57 | 221 | 16.57 | 108.8 |

The two durable full-build samples were taken before the final Sandbox hit-event and spatial-query optimizations. They compare the initial integration with 2.3. The Phantom Tide and immediate refill samples include those optimizations. The earliest exploratory 2.3 refill test used a wider spawn ring and is excluded from the comparison. The current harness also applies the production pixelated CSS scaling rule.

With 200 targets in Phantom Tide, the synchronous game work took 6.4 ms at the median and 11.5 ms at p95, but the browser delivered a frame every 18.7 ms at the median. In the 500-enemy, full-modifier refill case, simulation plus event handling alone reached 16.7 ms at p95. The corresponding 104,347 kills include warmup and illustrate why this is an extreme test. Movement, attacks, collisions, status, kills, drops and warnings must still run normally under pressure.

Hardware follow-up is tracked in #39 and #40. Capture three runs per workload on a physical Android phone, an iPhone and a 1080p desktop GPU where available. Include a ten-minute warm-device run, browser and OS, panel refresh, graphics setting, resolution switches, visibility, active shots, worst stalls and any loss of touch responsiveness. The default graphics path should be tested separately from manual settings.

## Verification and rollback

Run `npm ci`, `npm run bundle`, `npm test` and `npm run test:local`. Start `node server.mjs --local` after the build. Restart the server whenever asset names change. Run the following from another shell with the same port or set `PREVIEW` to the server URL.

```sh
node art/moonwell/sources/verify.mjs
node tests/rehearsal.mjs
DRAFT=rarity TRACE=release/pressure.json npm run test:pressure
npm run test:campaign
npm run test:armory
npm run test:treasures
npm run test:webgl
node tests/mobile-render.mjs
npm run test:browser
npm run test:mobile
node tests/upgrade-pwa.mjs /path/to/2.3.0/dist
```

For a rollback, use the game's device menu to export the pre-update save first. Preserve a copy of the 2.3 build. Replace the entire deployed directory with a clean build from `65ea669` on the same origin. Restart the server, close all old game windows so the worker can activate, reopen online and check the version and Offline ready badge. Import the pre-update export if needed. The upgrade test carries a pending chest across an offline claim and restores exactly the 2.3 export on rollback. A selected Sandbox crowd size is a 2.4 feature.
