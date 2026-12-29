# Campaign weapon regression

Run these commands from the repository root with Node.js 24. They exercise the headless game simulation directly and leave browser saves alone. The third command deliberately removes movement and dashing to test how much the builds depend on positioning.

```sh
node tests/arsenal.mjs
node tests/arsenal.mjs --hard --seed 45 sundial hawk fan drum
node tests/arsenal.mjs --idle
node tests/arsenal.mjs --base
```

The default command, also available as `npm run test:arsenal`, runs every weapon on Normal with seed 777. Pass weapon IDs from [the catalog](../src/weapons.js) to narrow a run, for example `node tests/arsenal.mjs tonfa`. On the reference seed the all-pact test expects both wins and losses. The base test requires at least ten of the fifteen weapons to clear on the first seed, and each remaining weapon to clear on seed 45 or 5923. Other seeds, stationary play and Hard mode record deaths as outcomes. A timeout, invalid choice or checkpoint mismatch always fails the test.

## What the player does

- Each campaign starts with a fresh, untempered weapon and the hero’s two default side spells. By default Crosswind, Royal Guard, Cold Iron and Drought are all active. Pass `--base` for a run with no pacts. Together they add 140% enemy health, 24% enemy movement speed and 50% kill XP and points, subject to the health cap and integer rounding.
- The test advances in 1/60 second steps. The moving player follows an ellipse around the Moonwell, steers away from nearby enemies and dashes to avoid contact, warnings and missiles. Both players use their hero skill whenever ready with enemies present.
- Upgrades come from actual level offers. The bot prioritizes Pierce, Fork, Blast and Recall, then the remaining preferences in [the script](arsenal.mjs), a Unique or the first card. It never rerolls.
- Every 217 steps and whenever an offer or wave reward appears, the simulation serializes a JSON checkpoint and continues from the restored campaign. It checks the equipment, timers, pact rewards and pending offer, then compares the entire serialized checkpoint after loading. A clear requires an awakened weapon, both side spells fired and two Relics before choosing Finish on wave nine. The earlier 2.2.1 data below uses the old three-chest rules. See the [2.3.0 report](spell-fusion.md).

## Campaign results in 2.2.1

| Adept, seed 777 | Clears | Card selections | Successful live reloads |
| --- | ---: | ---: | ---: |
| No pacts | 12 of 15 | 327 | 1,634 |
| All four pacts | 3 of 15 | 296 | 1,217 |

Moonwell Rod, Night Lantern and Storm Tonfa fell during the last wave without pacts. All three cleared on both retry seeds. The table covers seed 777 only. Across the separate three-seed campaign suite with default weapons, five heroes cleared 15 of 15 on Apprentice, 13 of 15 on Adept and 2 of 15 on Master.

### What changed when picking every high-tier reward

The following run prioritizes the first Rare or Unique on each screen, then the combo preferences above. It uses Orin and the starting weapon on Adept, with auto skill, no pacts and no rerolls. The same script ran against the 2.1.3 and 2.2.1 simulation modules. Orbit walks the same ellipse throughout and never dashes. Evade also reacts to immediate threats.

```sh
SEEDS=777,45,5923,1255,9871,259,619,991,17,41 STYLES=orbit,evade DRAFT=rarity npm run test:pressure
```

| Metric | 2.1.3 | 2.2.1 |
| --- | ---: | ---: |
| Orbit clears | 10/10 | 2/10 |
| Evade clears | 10/10 | 10/10 |
| Evade hits per run | 0.2 | 5.0 |
| Evade final level | 39 | 20 |
| Evade Rare picks, including chests | 25.0 | 6.3 |
| Evade Unique picks | 9.2 | 2.5 |
| Evade Ash King time alive | 3.31 s | 19.38 s |

Each played seed contributes once to the averages. Picks exclude starting equipment. The values describe a player who deliberately favors rare cards. A different selection strategy gives different results. In the three default seeds with combo preferences, standing still with automatic skills lost all three runs by wave two, while evasive play cleared two.

During a 390 × 844 Chromium playtest using scripted touch movement and manually chosen cards and dashes, an early tuning pass reached wave eight with 720 defeats. A separate wave-nine checkpoint on seed 159 used a build earned by the evasive simulation through wave eight. It had 14 bolts, seven Rares and Mirror Universe. Playing the last wave with that build took six hits, including a close finish with one heart before the clear heal. This checks control and UI behavior under load. It does not measure physical device frame rate or a human win rate.

## Historical results from Spell Flood 2.2.0

| Player | Difficulty | Seed | Full clears | Selections | Successful reloads |
| --- | --- | ---: | ---: | ---: | ---: |
| Evasive | Normal | 777 | 15 of 15 | 885 | 2,138 |
| Evasive | Hard | 45 | 4 of 4 | 236 | 571 |
| Stationary | Normal | 777 | 3 of 15 | 239 | 588 |

All 19 moving runs reached level 57, opened three boss chests and defeated 1,077 enemies each. Normal runs took zero to three hits. Sun Glaive and Storm Tonfa finished without losing a heart to damage. The four Hard runs used Noon Dial, Hawk Talon, Blossom Fan and Thunder Drum. Each took one to three hits.

With movement and dashing disabled, nine weapons failed during wave one, two during wave two and one during wave three. The three full clears came from Yuzu. Blossom Fan took seven hits, Night Lantern took twelve and Dream Chime took nine.

Seed 777 was unusually favorable to stationary Yuzu. A separate simulation without checkpoint reloads tried all three of her weapons across ten Normal seeds and cleared six of 30 runs. The following Bash loop repeats those scenarios with checkpoint checks enabled when run on the 2.2.0 tag.

```sh
for seed in 777 45 5923 303 121 51 280 276 71 15
do
  node tests/arsenal.mjs --idle --seed "$seed" fan lantern bell
done
```

The bot follows one upgrade policy and reacts every simulation step. These results show which loadouts can finish on the sampled seeds. They cannot separate the effects of hero skills, default side spells, starting modifiers and weapons. Human clear rates, touch controls and frame pacing require separate playtests.
