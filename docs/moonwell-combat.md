# Moonwell combat art

## Playback

Hero motion samples the simulation's **actual displacement** only on frames with at least one physics tick. The renderer keeps its own walk cycle, direction, hurt timer and attack timer. The unscaled world position comes from HeroMotion. A camera zoom adjustment keeps the foot pivot on the dash meter. On a tight diagonal turn the previous direction holds through a five-degree margin. Dash uses the physical 160 ms window. Terminal poses hold on the last frame while the results panel is open.

The main cast event carries `primary`, `facing`, launch angle and origin after a successful reservation. Only this event jumps to the weapon's release drawing. Reflections, skill volleys and echoes can still light up their launch positions. Moving rapidly through sustained volleys keeps the run cycle visible. The renderer samples actual skill time, fixed Thorn Rain marks, real spirit positions and cleared hostile arrows. The combined two-spirit sheet remains a reference.

Each 120 × 48 bolt cell has a fixed-power head at x=80..111. On first decode, the compositor reads x=0..79 for the wake and extends the join under the transparent edges of the current head. Eight cells share one 960 × 48 canvas. Battle and the practice range reuse up to two such canvases, 360 KiB total, plus the existing 1.5 MiB head cache. Straight volleys use one sprite per shot. Turns retain a thin history line. Horizon and reduced motion crop from the left so the pivot stays at (96,24). Before decode the game uses the original head and ribbon. A failed head composition falls back to the weapon row.

## Event strips

All positions below are center anchors. Each active effect samples its full strip by normalized lifetime. The five hero dash wakes rotate with the dash angle and start at the departure point. A separate aura follows the caster during the skill. The [Afterglow viewer](../art/motion/README.md) lists every pose and duration. The original effect, label or world object remains available during decode. Reduced motion holds a single pose for animated contacts and hides afterimages. Particle banks contain eight variants each and sample six frames per pooled spark. Fast mode trims decorative sparks and draws the remaining ones as small squares.

| ID | Trigger and anchor | Lifetime in seconds | Layer and fallback |
| --- | --- | --- | --- |
| 11–15 | Steam, shatter, conduct, flashover and spectrum at the struck target | 0.42 | Element field, reaction tile |
| 16 | Ricochet at the wall contact | 0.28 | Element field, ricochet tile |
| 21 | Ember at the spreading fire origin | 0.28 | Element field, fire tile |
| 22 | Frost at the nova origin | 0.62 | Spell field, ice burst |
| 23 | Vortex at the pull center | 0.56 | Spell field, gravity loop |
| 24 | Thunder at the discharge origin | 0.36 | Spell field, ring |
| 25 | Lightning strike at its target | 0.32 | Skill field, procedural bolt |
| 26 | Toxin at a field center | 0.28 | Element field, acid tile |
| 31 | Perfect dodge at player position | 0.30 | Spell field, ring and label |
| 32 | Silkstep | Reserved | Reference only |
| 33 | Dash departure along its heading | 0.30 | Spell field, portal |
| 34 | Block at player position | 0.42 | Spell field, block label |
| 35 | Phoenix Feather recovery at player position | 0.53 | Spell field, heal label and burst |
| 36 | Recall where the bolt turns | 0.25 | Spell field, return gate |
| 41–46 | Sampled regional defeats at the actor center. Briar Guard and Charging Treant, Sporecap, Glimmerfen creatures, Cinder Scar creatures, Lantern Moth, Snapbloom and Bloom Spirit respectively | Up to 0.615 | Above terrain, death ring |
| 51, 54, 56 | Oathbreaker, Ash King and regional elite defeats | Trimmed by the defeat animation | Above terrain, death ring |
| 52, 53, 55 | Eclipse Moth, Thunder Wyrm and Crownroot Hart | Rehearsal | No live encounter |
| 61 | Site pulse at the player | 0.57 | Spell field, expanding world pulse |
| 62 | Shrine activation at the shrine | 0.62 | Spell field, shrine spark burst |
| 63 | Blood offering at next wave start | 0.45 | Spell field, reward status |
| 64, 65 | Rare and Unique rank gains at the player | 0.54 | Spell field, acquisition notice |
| 66 | Wave ten start at the player | 0.62 | Spell field, wave announcement |
| 71 | Blast at the detonation center | 0.49 | Spell field, arcane blast |
| 72, 73 | Ordinary or chilled hit at the target | 0.135 | Above projectiles, impact spark |
| 74 | Spore burst at the target | 0.36 | Element field, toxin tile |
| 75 | Singularity at the pull center | 0.56 | Spell field, gravity loop |
| 76 | Prism at the split point | 0.28 | Element field, glass tile |

The field layers are below live actors. Friendly impact sparks render before hostile warnings, the hero and incoming ammunition. Damage text retains its separate visibility setting. All cue selection is local to the renderer. Timing, hit tests, cooldowns and damage remain under simulation control.

## Verification

Run `node --test src/heroPose.test.js src/combatFx.test.js src/spellFusion.test.js src/heroes.test.js src/weapons.test.js src/motion.test.js src/spellcraft.test.js`. The tests cover atlas keys and pivots, successful and failed primary attacks, movement at four display rates, identical seeded checkpoints, pulse timing, one-blit projectile composition and fallback exclusions.
