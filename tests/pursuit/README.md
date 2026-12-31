# Room to Run · Spell Flood 2.9.1

[Shield active](crab-shield.png) · [Starfall through a crowd](crab-starfall.png) · [Player guide](../../README.md#escaping-a-pack)

## Movement and shields

Previously the spawn director tried to bring ordinary foes to the camera edge within 0.36 seconds. Campaign and Sandbox also increased movement speed with distance. Each enemy now uses its own walking speed on both sides of the camera edge. Slows, telegraphed attacks, optional pacts and Swift elites still matter.

The first Flood sends a scout ahead of a moving player so running away from the initial formation leaves something to fight. Any pursuers still alive when an ordinary wave ends flee without giving kills, points or XP. An escaped boss stays on the map with a gold direction marker. A boss kill is still required.

In a controlled Chromium touch encounter at 390 × 844, dragging for about three seconds moved Orin 1,065 world units and each of two crabs 262. One started on screen and the other was still arriving. Both remained offscreen when the game was saved. A second test placed a crab behind an Ironhorn and two imps. Tapping Starfall immediately removed its ring, and the save retained the remaining suppression time. The screenshots use this wave-seven setup with starter gear to make the effect easy to see.

## Campaign balance

The [2.9.0 baseline](../bounties/pressure-29.json.gz) and [2.9.1 run data](pressure-291.json.gz) use the same 40 seeds and movement and draft policy. Adept, 390 × 844, automatic Starfall, defensive rewards, no rerolls or pacts. The current agent waits for a visible target before using Starfall, matching the updated game. Time excludes menus and pauses.

| Measure | 2.9.0 | 2.9.1 |
| --- | ---: | ---: |
| Cleared wave 7 | 40/40 | 40/40 |
| Cleared wave 8 | 38/40 | 39/40 |
| Cleared wave 9 | 37/38 | 36/39 |
| Cleared wave 15 | 24/31 | 28/30 |
| Completed campaigns | 24/40 | 28/40 |
| Median winning combat time | 12:17 | 13:11 |
| Mean time fighting the first King on clears | 46.3s | 59.4s |

The results describe one automated strategy. Boss hunts take longer now that the bosses can be left behind. The first King remains the longest fight on average. High damage in Sandbox can briefly clear the visible field before reinforcements walk in. Physical phone frame rates and human difficulty need device testing.

## Reproduce

Run the simulation and unit checks from the repository root.

```sh
FRAME=390x844 STYLES=evade SEEDS=$(seq -s, 2100 2139) TRACE=/tmp/pursuit.json npm run test:pressure
npm test
npm run test:campaign
npm run bundle
npm run test:browser
npm run test:mobile
```

For the touch checks, start the built site with `node server.mjs`. In a second terminal, run `npm run test:pursuit` and `npm run test:treasures`. Set `PREVIEW` to test another server or `CAPTURE_DIR` to save screenshots.
