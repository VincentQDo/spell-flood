# Encounter tuning and verification

## From schedule to combat

`src/sim.js` owns the seeded wave plan. It fixes the enemy types, order and times. `formationFor(seed, wave)` in `src/formations.js` supplies the same name and hint to the preview and Campaign. The Flood opens every run. Encirclement, Pincer and Stampede unlock on wave two, Hunting Party on three, Arrow Rain on four and The Swarm on six. Later waves cycle through the seven patterns without consecutive repeats. Legacy checkpoints retain their original bearings until the next wave.

`src/viewport.js` projects the logical frame at the selected zoom into the 8192 × 6144 world. `src/worldArt.js` supplies the frame on startup and resize. Headless runs default to 1280 × 720. `src/arrivals.js` computes spawn geometry at simulation rate, independently of drawing resolution and camera shake. A 192-unit movement allowance and type-specific sprite padding protect the edge. Revisit that allowance if dash speed or the camera spring changes.

- Campaign resolves leader, flank and pact escorts before assigning any IDs. Blocked lanes reflect or rotate. A failed group keeps its schedule slot and retries next tick.
- While `e.approaching` is true, an enemy occupies space and counts toward population limits. Combat queries, wards, attacks, status effects and damage exclude it. The first crossing starts a fresh half-second contact grace period. Later camera changes never clear combat state. Any new code iterating `run.enemies` directly must check this flag.
- Keep boss and attack cues in `src/arrivalArt.js` compatible with both Canvas and `GLPaint`. Summoned wisps use the two locked marks. Burrowing moves the existing enemy. Brood marks two hatch points for 0.4 simulation seconds. These cues remain readable with sound and cosmetic effects disabled.

## Sandbox density

`Wildlands.direct(true)` seeds a separated crowd before the first frame or a restored expedition. Live refills sample hidden edge strips, reserve boss capacity and include incoming fighters in the budget. Avoid recycling locked warnings or bosses. The Legion opening has 2,440 combatants and the cap is 3,400. Ordinary enemies spend about 0.36 seconds approaching, and bosses get a 0.55-second cue. Regular Legion reinforcements use two to three hidden simulation ticks, then cross the boundary under normal pursuit with the full contact grace. A longer offscreen queue can occupy half the available population during a chain reaction. Large clears can briefly thin the crowd. Track the dip and recovery even when the peak exceeds 2,000.

## Reproduce

Run from the repository root with Node 24. Use identical policies and seeds for all comparisons.

```sh
node --test src/arrivals.test.js src/viewport.test.js src/campaign.test.js src/pacts.test.js src/mobs.test.js src/spatial.test.js src/wildlands.test.js src/saves.test.js src/sites.test.js src/battleSave.test.js
export SEEDS=777,45,5923,1255,9871,259,619,991,17,41
export STYLES=idle,orbit,evade DRAFT=rarity REWARDS=defense
for z in 38 75 100 38,100
do
  ZOOM="$z" TRACE="pressure-$z.json" npm run test:pressure
done
FRAME=390x844 ZOOM=75 TRACE=pressure-phone.json npm run test:pressure
```

Compare time to first danger, hits, clear rates, boss exposure and cleanup. Review median shifts above one second or clear-rate differences above ten percentage points. The alternating zoom test switches every 120 simulation ticks.

For a repeatable density check, use `node tests/legion-sim.mjs`. Supply another checkout’s root as its optional argument for a matched comparison. `SEED=45 TRACE=legion-45.json node tests/legion-sim.mjs` records every count. The test warms up for 72 ticks and samples 360 fixed steps. It measures population independently of display speed.

Run `npm start` in one terminal and `HEADED=1 npm run test:legion` in another on a GPU-equipped desktop. For software-path checks use `SOFTWARE=1 npm run test:legion` and label the renderer. The six-second 1080p test exercises Cataclysm with All 34 max, 38% zoom, Nova, skill, movement and dash. It samples the rendered living count before the HUD’s 8 Hz refresh. Report `percentAt2KAnd60`, visible minimum, mean and peak, longest dip, p95 and p99 frame times. The target is at least 90% of measured frame intervals with 2,000 visible enemies and a frame time at or below 16.67 ms. Check simulated seconds as well. A stalled software renderer can show a dense opening without exercising a full burst.
