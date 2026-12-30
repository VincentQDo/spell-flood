# Orin scale and load checks

[Silhouettes](silhouettes.png) shows the old and new draw sizes against Orin in the same pose. [Regions](regions.png) samples all twelve regional strips. [Bosses](bosses.png) shows six poses per boss and the safe opening as Crown Orbit sweeps. These are reference sheets rendered from the game assets. The Crown guides use a smaller scale to fit the timing row.

Run `node scripts/measure-bodies.mjs` for the occupied height calculations. Start Vite on port 4966 and run the following commands in another shell to reproduce the sheets and short checks.

```sh
export PREVIEW=http://127.0.0.1:4966/
node tests/orin-lineup.mjs
env PHONE=1 SECONDS=5 TRACE=/tmp/dense.json node tests/moonwell-performance.mjs
SAMPLE_SECONDS=6 TRACE=/tmp/live.json node tests/steel-crowd.mjs
SAMPLE_SECONDS=6 PRESET=heavy SAMPLES=200 ROTATE=1 TRACE=/tmp/heavy.json node tests/steel-crowd.mjs
```

## Rendering smoke test

Shared cloud CPU, Chromium 156 headless, software Canvas on Auto, 390 × 844 viewport, DPR 2, 489 × 1059 drawing surface. The heavy sample rotated into landscape and stayed at 0.75×. Performance varied under shared load. No physical phone or hardware GPU was measured. **The 60 FPS target remains unverified on phones and failed in this environment.**

| Fixture | Population setting | Mean active visible | FPS | p95 frame time |
| --- | ---: | ---: | ---: | ---: |
| [Dense](ori-dense.json) | 100 | 98.92 | 7.14 | 283.9 ms |
| Dense | 200 | 199.08 | 9.04 | 232.4 ms |
| Dense | 500 | 499.31 | 2.56 | 925.5 ms |
| [Live](ori-live.json) | 100 | 76.28 | 8.25 | 212.3 ms |
| Live | 200 | 153.51 | 7.45 | 317.5 ms |
| Live | 500 | 367.04 | 4.09 | 441.1 ms |
| [Live with three Mythics](ori-heavy.json) | 200 | 61.50 | 5.91 | 619.7 ms |

The dense fixture sustains targets through repeated impacts. Live combat uses the Sandbox controls, Cataclysm threat, audio and save writes. Kills, approaching reinforcements and movement reduce the active on-screen count. Only frames satisfying both the density and timing thresholds count towards the target. For longer checks set `SAMPLE_SECONDS=60 REPEATS=3 STRICT_FPS=1` in the live command. The 500 setting is a stress sample.
