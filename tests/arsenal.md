# Campaign weapon regression

Run these commands from the repository root with Node.js 24. They exercise the headless game simulation directly and leave browser saves alone. The third command deliberately removes movement and dashing to test how much the builds depend on positioning.

```sh
node tests/arsenal.mjs
node tests/arsenal.mjs --hard --seed 45 sundial hawk fan drum
node tests/arsenal.mjs --idle
```

The default command, also available as `npm run test:arsenal`, runs every weapon on Normal with seed 777. Pass weapon IDs from [the catalog](../src/weapons.js) to narrow a run, for example `node tests/arsenal.mjs tonfa`. Evasive runs must clear nine waves. Stationary deaths are recorded as outcomes. A timeout, invalid choice or checkpoint mismatch fails either test.

## What the player does

- Each campaign starts with a fresh, untempered weapon and the hero’s two default side spells. Crosswind, Royal Guard, Cold Iron and Drought are all active. Together they add 140% enemy health, 24% enemy movement speed and 50% kill XP and points, subject to the health cap and integer rounding.
- The test advances in 1/60 second steps. The moving player follows an ellipse around the Moonwell, steers away from nearby enemies and dashes to avoid contact, warnings and missiles. Both players use their hero skill whenever ready with enemies present.
- Upgrades come from actual level and boss offers. The bot prioritizes Pierce, Fork, Blast and Recall, then the remaining preferences in [the script](arsenal.mjs), a Unique or the first card. It never rerolls.
- Every 217 steps and whenever an offer or wave reward appears, the simulation serializes a JSON checkpoint and continues from the restored campaign. It checks the equipment, timers, pact rewards and pending offer, then compares the entire serialized checkpoint after loading. A clear requires an awakened weapon, both side spells fired and three boss chests.

## Observations from Spell Flood 2.2.0

| Player | Difficulty | Seed | Full clears | Selections | Successful reloads |
| --- | --- | ---: | ---: | ---: | ---: |
| Evasive | Normal | 777 | 15 of 15 | 885 | 2,138 |
| Evasive | Hard | 45 | 4 of 4 | 236 | 571 |
| Stationary | Normal | 777 | 3 of 15 | 239 | 588 |

All 19 moving runs reached level 57, opened three boss chests and defeated 1,077 enemies each. Normal runs took zero to three hits. Sun Glaive and Storm Tonfa finished without losing a heart to damage. The four Hard runs used Noon Dial, Hawk Talon, Blossom Fan and Thunder Drum. Each took one to three hits.

With movement and dashing disabled, nine weapons failed during wave one, two during wave two and one during wave three. The three full clears came from Yuzu. Blossom Fan took seven hits, Night Lantern took twelve and Dream Chime took nine.

Seed 777 was unusually favorable to stationary Yuzu. A separate simulation without checkpoint reloads tried all three of her weapons across ten Normal seeds and cleared six of 30 runs. The following Bash loop repeats those scenarios with checkpoint checks enabled.

```sh
for seed in 777 45 5923 303 121 51 280 276 71 15
do
  node tests/arsenal.mjs --idle --seed "$seed" fan lantern bell
done
```

The bot follows one upgrade policy and reacts every simulation step. These results show which loadouts can finish on the sampled seeds. They cannot separate the effects of hero skills, default side spells, starting modifiers and weapons. Human clear rates, touch controls and frame pacing require separate playtests.
