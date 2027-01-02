# Wave 3 · Where the Oathbreaker goes

[Issue #125](https://git.bitsrate.com/vinceqdo/spell-flood/issues/125) · [2.11.1 control](https://git.bitsrate.com/vinceqdo/spell-flood/src/tag/2.11.1) · 68c179f

**Keep the 125-unit charge overshoot.** On portrait, pursuit accounted for 3,905 ticks and wall detours for 2,079 of the 6,436 ticks with no Knight body in view. Together that is 93%. Just two of 41 completed charges landed fully offscreen. Both cost the entire recovery window, on seeds 2103 and 2110. Keep those as regression cases. There is little support here for making every charge shorter.

For #123 compare recognition at fixed zoom. A larger body can reveal an edge earlier, but the targeting rectangle still uses the center. For #127 retain the existing charge, movement speeds and selected silhouette on both sides. Measure how often other targets get priority during recovery. Keep #126 parked. If the phone test confirms long absences, examine where pursuit routes around the center pillars before adjusting speed.

## Simulated campaigns

Twelve fresh Adept seeds 2100–2111 in each orientation. All cleared the first hunt. Same seed and decision policy across orientations. Spawns and available targets depend on the frame, so resulting fights can diverge. The evasion policy follows a wide, horizontally biased ellipse. It is particularly likely to leave enemies behind the short edge in portrait. The results apply to this specific route.

| Measure | Portrait 430 × 932 | Landscape 932 × 430 |
| --- | ---: | ---: |
| Logical frame at 0.75× | 652 × 1412 | 1412 × 652 |
| Median summon to first body overlap | 1.09 s | 2.12 s |
| Median summon to activation | 1.19 s | 2.89 s |
| Median activation to death | 29.85 s | 22.89 s |
| Active ticks at 60 Hz | 20,967 | 17,032 |
| Center outside player-centered rectangle | 39.3% | 15.6% |
| Center outside following camera | 38.6% | 14.4% |
| Entire animated body out of view | 30.7% | 7.9% |
| Longest continuous full absence | 7.13 s · 2110 | 6.60 s · 2101 |
| In range / eligible / preferred target | 100% / 51.9% / 28.6% | 100% / 66.8% / 35.1% |
| Active ordinary enemies in view, mean / peak | 3.40 / 16 | 3.94 / 14 |
| Warning ticks with a visible lane | 3,279 / 3,279 | 3,038 / 3,038 |
| Completed charges with body visible at landing | 39 / 41 | 35 / 39 |
| Recoveries with direct targeting possible / actual damage | 36 / 24 | 33 / 24 |
| Damage events against Knight / effective HP lost | 415 / 9,024 | 435 / 9,024 |
| Hearts lost to Knight / others during duel | 3 / 1 | 3 / 7 |

Each percentage pools active ticks across runs. The clock starts when the director clears the approach flag and ends before the death frame. Spawn, first body, first center, activation and death are independent times. The camera can trail a fast-moving hero enough to activate the boss before any body pixels arrive. The measured travel height is 148 world units, the culling margin 228 and the arrival margin 420 before the director's extra 2 units.

| Fully hidden ticks by state | Portrait | Landscape |
| --- | ---: | ---: |
| Direct pursuit | 3,905 | 764 |
| Wall detour | 2,079 | 290 |
| Charge warning / lunge / recovery | 1 / 58 / 189 | 7 / 32 / 250 |
| Arrow warning / recovery | 0 / 74 | 0 / 0 |
| Phase change | 130 | 0 |

The main connected alpha silhouette includes held gear but excludes floating sparks and padding. Any sliver counts. The edge arrow, health bar and shadow never count as the body. A visible warning means at least one wall-clipped lane centerline intersects the camera. Neither measure establishes readability through particles, the HUD or thumbs.

The targeting check requires an active center in the director view, Rod range and clearance for a full bolt or the six-unit fallback. Preference uses the actual nearest-target query. Damage includes delayed effects and secondary hits, with lethal damage credited to the last live pose. A targetable tick does not guarantee a cast. Two arrows and a charge cost three hearts in portrait. Two arrows and contact did so in landscape.

## Renderer cross-check

The browser replays the exact movement, Dash, Starfall and upgrade inputs for each seed and orientation from its wave 3 checkpoint. Phaser runs the real Canvas battle scene with a warmed animation cache, interpolated hero, recoil and effects. The diagnostic reads the rendered pose and camera each tick. It checks HP, position and outcome against the simulation. All 8,484 active ticks agreed on center and body classification in headless Chromium. This is a fixed-step replay without the DOM HUD or audio. It measures geometry only.

| Seed | Portrait hidden / active | Landscape hidden / active |
| --- | ---: | ---: |
| 2104 | 744 / 1,508 | 0 / 514 |
| 2110 | 784 / 1,890 | 123 / 1,240 |
| 2101 | 244 / 1,326 | 396 / 2,006 |

[Portrait charge](2104-430-822.png) · [Portrait pursuit](2104-430-1099.png) · [Landscape charge](2104-932-1304.png)

## Reproduce

From the repository root with Node 24 and installed dependencies, use the following commands. Set CHROMIUM if the local browser is elsewhere.

```sh
node scripts/measure-bodies.mjs
node --test tests/knight/check.test.mjs
TRACE=knight.json node tests/knight-visibility.mjs 2100 12
CAPTURE_DIR=release/knight-frames node tests/knight/render.mjs 2104 2110 2101
```

The first trace includes every build, phase, hurt source, lock, clipped endpoint, landing and recovery. The second command with a capture directory produces paired per-tick renderer traces and game-only stills. Keep generated traces out of the release. The shared campaign policy uses evade, combo-first XP, defensive rewards, automatic Starfall, Starcaller if offered, no pacts and no rerolls.

## Physical phone check remains open

The practice copy opens on seed 2104 at the first summon, wave time 11.50 s. It uses a synthetic checkpoint and in-memory saves. Refresh to repeat. The normal app and its storage stay separate. Use an isolated origin. The preview requires a network connection and does not install an offline worker.

```sh
npm run build
node tests/knight/stage.mjs release/knight-practice
node_modules/.bin/vite preview --outDir release/knight-practice/dist --host 127.0.0.1
```

Use a new destination for each staging run. On iPhone, start in portrait, drag sideways as the Knight enters and sidestep the first locked lane. Note when you lose the body, whether the arrow helps, whether you can fire back and what blocked your view. Refresh and repeat in landscape. This hands-on comparison starts from one shared checkpoint in both orientations. The independent full-campaign traces above start from wave 1.
