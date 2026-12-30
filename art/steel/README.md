# Steel & Sorcery gallery

The 78 PNGs in these three folders are review material. They are excluded from the game download. See [the test notes](../../tests/steel.md) for reproducible runs and limitations.

## 01 · Character and grip

[All 29 hero boards](heroes/README.md) · [Old and new silhouettes](heroes/compare.png) · [Phone scale](heroes/phone.png) · [Motion accents](heroes/accents.png)

![Equipped portraits](heroes/index.png)

## 02 · Attacks and impacts

[All 37 effect boards](effects/README.md) · [Directional strikes](effects/directions.png) · [Stacked effects](effects/combinations.png) · [Ranged weapon cores](effects/ranged-pair.png)

![Paired views of the six close attacks](effects/melee-pair.png)

## 03 · Interface and play

These 12 screenshots come from unmodified game screens in touch-enabled Chromium. The roster, equipment and build comparisons were captured during development. The final three are from the offline portable build. The previous two sections contain staged reference studies.

| View | Roster | Armory | Build |
| --- | --- | --- | --- |
| 320 × 568 | | [Glaive](interface/armory-320.png) | [All ranks](interface/build-320.png) |
| 390 × 844 | [Valka](interface/roster-390.png) | [Glaive](interface/armory-390.png) | [All ranks](interface/build-390.png) |
| 844 × 390 | | [Glaive](interface/armory-844.png) | [All ranks](interface/build-844.png) |
| 1280 × 720 | | [Glaive](interface/armory-1280.png) | [All ranks](interface/build-1280.png) |

| Raik in Sandbox | Storm Tonfa preview | Blade Storm |
| --- | --- | --- |
| ![Raik in combat](interface/max-live.png) | ![Testing swings](interface/max-preview.png) | ![All 16 Unique techniques](interface/techniques.png) |

Run `CAPTURE_DIR=/tmp/steel node tests/steel-mobile.mjs` with a local build running. Run `CAPTURE_DIR=/tmp/steel node tests/steel-offline.mjs` after packaging the portable game to capture the final three views. Gameplay scenes will vary with the seed.
