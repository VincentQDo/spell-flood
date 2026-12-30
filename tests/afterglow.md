# Spell Flood 2.5.0 · Afterglow

[18-second motion reel](afterglow/reel.mp4) · [Frame viewer and drawings](../art/motion/README.md) · [Recorded samples](afterglow-samples.json)

## Visual checks

| Scenario | What to watch |
| --- | --- |
| [Yuzu and the Ash King](afterglow/rose.png) | Watch the two familiars cross the aura. The player’s shadow and hand must stay aligned through the cast. |
| [Foxfire with 38 shots](afterglow/foxfire.png) | The crown, hands and raised orbs remain visible through player projectiles. Enemy markers and warning lanes can still cover the body. |
| [Silkstep with 41 shots](afterglow/silkstep.png) | Look for a trail anchored at departure and ghosts matching the direction of the dash. |
| [Orin with 30 shots](afterglow/starfall.png) | The Oathbreaker winds up through the lightning. The red lanes remain on top of the knight. |

The captures use the actual Phaser arena, a scripted encounter and a hidden HUD. The Yuzu shots use Canvas. Orin uses WebGL 2 through SwiftShader. In the first pass, impacts and projectile sprites could hide the boss. Both paths now draw visible bosses once above friendly projectiles and below hostile cues. A softer boss hit flash preserves detail during sustained damage. The reel uses the source strips in an arranged sequence at 60 encoded frames per second. Its frame rate says nothing about live combat performance.

## Automated coverage

- 281 game and asset tests plus four server tests passed. Assertions include mirrored crops and white masks, release timing, planted feet through zoom changes, all 32 running poses, boss visibility ordering, defeat tails, reduced motion, and a hard ceiling on resident strip bytes.
- A simulated phone installed the cache, repaired missing assets and resumed a saved wave cold and offline. Checks covered touch controls, Nova, saved ranks, treasure payment, old rewards and storage denial. A separate 2.4.0 → 2.5.0 → 2.4.0 worker test paid a saved chest offline, started wave four and restored the exact pre-upgrade export after rollback.
- The package contains 308 files totaling 40,300,560 bytes including the service worker. Out of the 627 new or replaced strips, 602 are selected for play (15,806 frames). 23 are for rehearsal and two remain studies. No reference sheet, concept image or previous strip with the same key is copied to the game cache.
- On a combined basis across the hero, weapon, effect and boss packs, trimming takes decoded pixels from roughly 582 MiB to 301 MiB. These are sums across all packs, not simultaneous RAM use. Only requested strips decode. The 32 MiB budget is for the game's decoded strip cache. Eviction and reset close packed ImageBitmaps.

## Combat samples

Chromium on Linux with four shared CPU cores, emulated touch and a 390 × 844 viewport at DPR 2. Auto chose software Canvas with an adaptive 489 × 1059 surface at 50% zoom. Each sample used six measured seconds of active movement, attacks and spells. The first three runs keep enemies alive under volleys. The other three replace killed enemies immediately at ordinary health with all 34 modifiers maximized. This is a stress fixture with a controlled crowd, separate from the live wave director.

| Build | Mean enemies in view | Mean shots | Peak shots | FPS | p95 interval (ms) | Resident strips (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Phantom Tide | 99.59 | 170.20 | 251 | 38.65 | 43.9 | 25.92 |
| Phantom Tide | 199.97 | 180.36 | 258 | 40.12 | 41.5 | 25.81 |
| Phantom Tide | 500 | 197.66 | 281 | 31.57 | 52.3 | 26.51 |
| Instant replacement | 100 | 171.19 | 221 | 26.94 | 62.0 | 31.99 |
| Instant replacement | 200 | 176.88 | 232 | 23.05 | 76.5 | 31.49 |
| Instant replacement | 500 | 179.26 | 228 | 23.92 | 79.6 | 31.68 |

All six runs stayed within the cache limit with zero decode failures. These measurements preceded the final adjustment to boss layering and immediate bitmap cleanup. There were no bosses in the stress fixture. Software results missed the 60 FPS goal, and the shared host ran slower than the earlier [2.4 samples](moonwell.md). A physical phone and a hardware GPU remain unverified.

```sh
PHONE=1 PRESET=8 TRACE=/tmp/phantom.json npm run test:motion
PHONE=1 CHURN=1 TRACE=/tmp/replacement.json npm run test:motion
```

For a device check enable **Settings → Show FPS**, then **Sandbox → Presets → 200 → Phantom Tide → Restart & play**. Circle the pack, cast, and dash across the projectiles. Compare the actual in-view and shot counters. Repeat with 100 and 500. Test reduced motion separately, particularly around the boss's half-health phase change.
