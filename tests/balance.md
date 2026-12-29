# Spell Engineer 1.1.0 campaign balance checks

All four tables were verified in version 1.1.0 with the nine-wave campaign simulation. **Orbit** in the tables describes a movement pattern. These runs exclude the Orbit and Vortex runes and the separate Eclipse Trial.

## Findings

- On Adept, both opening rune orders survived all 48 opening trials even when stationary. Evasive steering and dashing cut mean incoming hits from 2.40 to 0.67 with Fork first and from 1.94 to 0.63 with Recall first.
- On Master, 5 of 48 orbiting runs died in the opening 30 seconds with Fork first, compared with 22 with Recall first. Adding a reactive dash to the same route gave mixed results. Steering away from threats while dashing brought opening deaths to zero for both orders.
- Across the full Adept campaign, evasive movement won 11 of 12 runs with either starting order. Orbiting without a dash won zero with Fork first and one with Recall first. Switching to Blast → Fork and then Frost → Chain raised orbiting wins to 11 of 12.
- Master rewards changing the loadout. The evasive script won zero of 12 Master runs using Fork → Recall throughout and two using Recall → Fork. Changing runes won all 12. The small sample and fixed strategy limit how far these results generalize.

## Reproduce

Run `node tests/balance.mjs` from the project root. Node 24.22.3 completed the recorded pass in 17 seconds. The script prints the four tables below using the actual simulation at 60 ticks per second. The tests use seeds `777 + 20537 × i`, with `i` starting at zero. Each run uses standard stats, cooldowns, schedules, drops and reward choices.

All input is scripted. The harness bypasses the menu and starts the simulation immediately, allowing the idle control to stay still from tick one. It does not assess whether people discover a combo, read a warning or enjoy the difficulty.

## First 30 seconds

Each input uses 48 seeds in each tier and both orders. The harness checks that each pair has identical spawn coordinates, types and times. The opening contains 37 imps and two brutes, with the brutes entering at six and 20 seconds. Each replay stops at tick 1,800 or death. Survivors may still have enemies to clear after the measurement ends.

- **Idle** stays in the center.
- **Orbit** follows a moving target on an ellipse around the arena center, without dashing.
- **Orbit + dash** follows the same target and requests a dash on close contact, nearby enemy fire or a late charge or blast warning.
- **Evade** also steers away from nearby enemies. It uses the same dash rules. Both reactive scripts can take different paths between rune orders as the enemies change.

Paired columns show **A / B**, where **A** is Fork → Recall and **B** is Recall → Fork. Hits count damaging contacts before healing. Deaths count runs. The last column groups pairs by which order took fewer hits. Death can shorten exposure, so read the hit counts alongside deaths and kills.

| Tier | Input | Mean hits | Mean kills | Deaths | Mean dashes | Fewer hits A / tie / B |
| --- | --- | --- | --- | --- | --- | --- |
| Apprentice | Idle | 1.88 / 0.88 | 38.19 / 37.71 | 0 / 0 | 0.00 / 0.00 | 1 / 12 / 35 |
| Apprentice | Orbit | 0.88 / 0.54 | 38.23 / 36.90 | 0 / 0 | 0.00 / 0.00 | 5 / 24 / 19 |
| Apprentice | Orbit + dash | 0.69 / 0.50 | 38.21 / 37.15 | 0 / 0 | 2.31 / 2.25 | 5 / 29 / 14 |
| Apprentice | Evade | 0.46 / 0.29 | 38.25 / 37.17 | 0 / 0 | 1.77 / 1.83 | 7 / 27 / 14 |
| Adept | Idle | 2.40 / 1.94 | 38.44 / 37.96 | 0 / 0 | 0.00 / 0.00 | 8 / 15 / 25 |
| Adept | Orbit | 1.40 / 1.15 | 37.77 / 37.10 | 0 / 0 | 0.00 / 0.00 | 9 / 22 / 17 |
| Adept | Orbit + dash | 1.21 / 1.04 | 37.90 / 37.06 | 0 / 0 | 3.06 / 2.98 | 14 / 13 / 21 |
| Adept | Evade | 0.67 / 0.63 | 37.88 / 36.98 | 0 / 0 | 2.56 / 2.21 | 9 / 28 / 11 |
| Master | Idle | 3.06 / 4.00 | 35.13 / 27.48 | 16 / 40 | 0.00 / 0.00 | 29 / 18 / 1 |
| Master | Orbit | 2.21 / 3.27 | 36.17 / 30.35 | 5 / 22 | 0.00 / 0.00 | 32 / 12 / 4 |
| Master | Orbit + dash | 2.19 / 2.88 | 35.79 / 31.35 | 7 / 16 | 5.17 / 6.04 | 28 / 10 / 10 |
| Master | Evade | 1.04 / 0.96 | 36.31 / 33.33 | 0 / 0 | 4.38 / 5.52 | 14 / 19 / 15 |

## Nine-wave campaigns

Each cell shows **wins out of 12 · mean waves fully cleared**. The campaign sample uses the first 12 seeds. Each run continues through the last enemy of every wave, including combat beyond the timer. A failed wave contributes zero to the count of waves cleared.

The first two loadouts keep the named order throughout. **Change runes** starts with Fork → Recall, equips Blast → Fork for waves two and three, then equips Frost → Chain for waves four through nine.

The scripts choose the first available upgrade from the ordered list of Overcharge, Quickdraw, Aegis, Twin Star, Mirror Cast, Wide Arc, Vital Spark, Cold Snap and Windstep. Evade places Slipstream ahead of every other upgrade. Idle and Orbit put it last because they never dash. Campaign comparisons therefore include both movement and build choices.

| Tier | Loadout | Idle | Orbit | Evade |
| --- | --- | --- | --- | --- |
| Apprentice | Fork → Recall | 0 · 2.83 | 7 · 7.08 | 12 · 9.00 |
| Apprentice | Recall → Fork | 0 · 3.00 | 9 · 8.25 | 12 · 9.00 |
| Apprentice | Change runes | 5 · 7.67 | 12 · 9.00 | 12 · 9.00 |
| Adept | Fork → Recall | 0 · 1.67 | 0 · 4.00 | 11 · 8.83 |
| Adept | Recall → Fork | 0 · 2.08 | 1 · 5.00 | 11 · 8.83 |
| Adept | Change runes | 0 · 4.00 | 11 · 8.92 | 12 · 9.00 |
| Master | Fork → Recall | 0 · 0.92 | 0 · 1.25 | 0 · 3.58 |
| Master | Recall → Fork | 0 · 0.17 | 0 · 0.75 | 2 · 5.25 |
| Master | Change runes | 0 · 1.67 | 4 · 6.75 | 12 · 9.00 |

## Changing only the late loadout

All five groups use the same starting order and Blast → Fork for waves two and three. From wave four, the named loadout stays equipped. The columns use the same **wins out of 12 · mean waves fully cleared** measure. Replacing Fork with Chain helped more than replacing Blast with Frost on the two orbiting tests.

| From wave 4 | Apprentice idle | Adept orbit | Master orbit | Master evade |
| --- | --- | --- | --- | --- |
| Blast → Fork | 0 · 4.75 | 8 · 8.08 | 2 · 5.00 | 8 · 8.17 |
| Frost → Fork | 1 · 5.58 | 8 · 7.75 | 1 · 3.75 | 12 · 9.00 |
| Blast → Chain | 5 · 7.42 | 12 · 9.00 | 6 · 6.92 | 12 · 9.00 |
| Frost → Chain | 5 · 7.67 | 11 · 8.92 | 4 · 6.75 | 12 · 9.00 |
| Chain → Frost | 5 · 7.33 | 11 · 8.75 | 5 · 6.67 | 12 · 9.00 |

## Chain adjustment

Chain still finds its first target within 300 world units and hits up to four foes. Subsequent jumps now reach 125 units, down from 165. Each strike deals 20 base damage, down from 23. The shorter jumps favor packs and give Wide Arc a larger role in connecting separated enemies.

To check the effect, the Master orbit test covers all 48 seeds for each of the three Chain builds above. Before the adjustment, Blast → Chain, Frost → Chain and Chain → Frost won 23, 23 and 13 runs respectively. The current results follow.

| From wave 4 | Master orbit wins in 48 | Mean waves cleared |
| --- | --- | --- |
| Blast → Chain | 14 | 5.79 |
| Frost → Chain | 10 | 5.29 |
| Chain → Frost | 11 | 5.27 |

A stationary Apprentice build can still win with favorable upgrades. Five of 12 idle campaigns won for each late Chain loadout. On Adept, none of the idle campaigns in the main comparison won.
