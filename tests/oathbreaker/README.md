# Oathbreaker · wave 3 size comparison

Choose **2.5× Orin** for the first phone playtest. At 430 pixels wide the Knight gains 23 pixels of travel height. Its sword and cape separate from the surrounding brutes. At 2.8× the cape covers more of the adjacent pack and the phase change can occupy almost 179 pixels vertically. The larger candidate gains just 11.5 more pixels in the walk cycle. Neither trial changes the 32-unit contact ring.

| Phone frame | 2.11.1 | 2.5× chosen | 2.8× trial |
| --- | --- | --- | --- |
| 430 × 932 Auto | ![Original](430-auto-0.png) | ![Selected](430-auto-1.png) | ![Trial](430-auto-2.png) |
| 430 × 932 Fast | ![Original](430-fast-0.png) | ![Selected](430-fast-1.png) | ![Trial](430-fast-2.png) |
| 390 × 844 Fast | ![Original](390-fast-0.png) | ![Selected](390-fast-1.png) | ![Trial](390-fast-2.png) |
| 932 × 430 Auto | ![Original](932-auto-0.png) | ![Selected](932-auto-1.png) | ![Trial](932-auto-2.png) |

Each row freezes a single game frame in touch Chromium. Tap a screenshot to inspect it at full size. For this visual stress test only, stage seed 2104 at wave 3, place the Knight 155 left and 150 above Orin, lock its first lunge and sidestep left with automatic Starfall. Freeze about 38% into the warning and surround the Knight with extra brutes, archers, bats and wisps on walkable ground. Draw the same frame three times, changing only the body and strip registration. The practice links use the ordinary encounter with no extra mobs.

### Oathbreaker silhouette at 430 × 932

Projected height in CSS pixels, median (minimum–maximum) per strip. Each column gives the draw size and nominal body height in world units.

| Pose | 410 / 148 baseline | 540 / 195 selected | 604 / 218 trial |
| --- | ---: | ---: | ---: |
| Arrival | 76.1 (29.6–101.5) | 100.2 (39.0–133.7) | 112.1 (43.6–149.5) |
| Movement | 73.3 (67.7–77.5) | 96.5 (89.1–102.1) | 108.0 (99.7–114.2) |
| Windup | 78.2 (67.7–84.6) | 103.0 (89.1–111.4) | 115.2 (99.7–124.6) |
| Sundering Arc | 79.6 (64.8–101.5) | 104.9 (85.4–133.7) | 117.3 (95.5–149.5) |
| Shield Flare | 78.9 (67.7–101.5) | 104.0 (89.1–133.7) | 116.3 (99.7–149.5) |
| Phase change | 92.3 (67.7–121.2) | 121.6 (89.1–159.7) | 136.0 (99.7–178.6) |
| Recovery | 69.1 (64.8–73.3) | 91.0 (85.4–96.5) | 101.7 (95.5–108.0) |
| Defeat | 67.7 (7.0–104.3) | 89.1 (9.3–137.4) | 99.7 (10.4–153.7) |

Measured all 224 motion frames using #125’s largest eight-connected alpha ≥128 component, including connected gear. Detached particles, the separate crest and finish effects are excluded. Hit flash reuses the current pose. Heights use the 0.75× camera and 1,412-pixel logical frame height. Orin’s median idle height is 38.6 CSS px.

The moving strip has 52 connected source pixels of median height in a 144-pixel frame. The 540-unit cell needs a +11 pivot offset. The fallback has 47.5 in 56 pixels and uses 230 with +3. Shadows, hit masks and defeat frames follow those registrations. The crest extends 267 units from center. Draw with 272 units of clearance while keeping the original 420-unit approach margin, which safely covers the smaller arrival pose.

## Combat control

Run `node scripts/measure-bodies.mjs` and `node --test src/knightScale.test.js src/arrivals.test.js src/bossPatterns.test.js`. For the comparison, run the [#125 diagnostic](https://git.bitsrate.com/vinceqdo/spell-flood/pulls/153) against both source trees with `TRACE=trace.json node tests/knight-visibility.mjs`. Neither branch depends on the other to play.

Twelve Adept seeds (2100–2111) in both orientations, same policy and drafts. The recorded positions, HP, hit events, target eligibility, warning paths, charge endpoints and kill times agreed throughout. Only the silhouette measurements changed. Fully offscreen active ticks fell from 6,436 to 5,928 of 20,967 in portrait (30.7% → 28.3%) and from 1,343 to 1,246 of 17,032 in landscape (7.9% → 7.3%). This paint change leaves pursuit and occlusion by the HUD as separate questions.

On the phone, compare the two preview links in the PR. Drag sideways, find the Knight and trace the warning to its end. Refresh to repeat, then rotate. Check that the smaller contact ring makes sense when the cape touches Orin. Recognition time and iOS frame pacing still need a physical test.
