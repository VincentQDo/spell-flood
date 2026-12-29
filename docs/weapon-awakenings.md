# Spell Flood 2.2.1 · Weapon Awakenings

## Play the new content

**Quickest demonstration.** Open Sandbox → Presets → Briar → Armory → Hawk Talon → Load Crossfire build → Apply & play. Strafe across the front of a pack. Watch the attack origin alternate left and right, then watch Recall pull the crossing shots toward your new position. Try Thorn Rain on a packed flank. Open Build → Armory to check which side spells are firing.

**Fresh campaign.** Open Heroes & gear, pick a hero, and tap their weapon bar. Choose a weapon, two side spells and any optional pacts. Equip the hero. Use New run if there is an existing checkpoint. Continuing or restarting an attempt keeps that attempt’s equipment. Backing out of the Armory discards the proposed changes.

**Scale.** Five heroes have three weapons each. Each of the 15 weapons has its own attack and awakening. Six side spells fit into two ordered slots, yielding 30 pairs per weapon and 450 starting combinations. Four independently switchable pacts give 16 Campaign difficulty combinations including an empty selection. All weapons and all six side spells are available immediately. Temper changes the timing of a weapon’s awakening.

## Design brief and evidence

The question behind this update was whether two heroes holding identical modifier ranks could make a player move in different ways. The design keeps the two existing modes, the moving camera and the 8192 × 6144 world. Hero skills, simultaneous modifier ranks, local saves and the ability to jump straight to an endgame build remain central.

I reviewed the [Steam listing](https://store.steampowered.com/app/2066020/Soulstone_Survivors/) and Game Smithing’s own public development posts. These are feature descriptions, not measurements of their combat formulas. The names, thresholds, art and rules below are original Spell Flood designs.

| Observation from Game Smithing | Decision for Spell Flood | How to evaluate it |
| --- | --- | --- |
| [The Last Arsenal](https://steamcommunity.com/games/2066020/announcements/detail/509605951634934053) describes additional character weapons and build combinations. | Three attacks per hero with different origins, rhythms and areas of control. | Run the same modifier preset with Hawk Talon, Thistle Bow and Bramble Snare. Compare where enemies collect and which lanes are safe. |
| [The 1.0 release](https://steamcommunity.com/games/2066020/announcements/detail/809072587205252562) connects upgraded equipment to powers that complement the character. | Each weapon adds a signature effect during play. Three permanent marks move that moment earlier. | An untempered weapon awakens at level 10. A fully tempered one does so at level 4. |
| [The Shaman and skill trees](https://steamcommunity.com/games/2066020/announcements/detail/530968874122740121) discusses expressing identity through a character-specific activity. | Range, dash timing, pack positioning and aiming from alternate origins change combat. | Raik benefits from fighting during dash recovery with Tonfa, or from accelerating the next dash with Drum. |
| [Reworked ascensions](https://steamcommunity.com/games/2066020/announcements/detail/508447074436513826) describes making changes in power visible. | Spell links have card hints, activation feedback and an inspection screen. Sandbox can turn the awakened state on and off. | Compare one weapon with the same ranks before and after awakening. |
| [Titan Hunt](https://steamcommunity.com/games/2066020/announcements/detail/530970142088102698) describes powerful enemies offering a path to new combinations. | The three existing boss waves are mastery milestones. Optional pacts give their encounters new escorts, armor or resource pressure. | Earn marks by clearing waves 3, 6 and 9. Inspect a later attempt to verify that the weapon awakens earlier. |
| [The performance update](https://steamcommunity.com/games/2066020/announcements/detail/595135124815742403) discusses projectile-heavy situations and readability. | Two independent ability timers, bounded direct targets, existing projectile budgets, pooled effects and no extra combat buttons. | Check sustained crowd play separately from synchronized skill and Nova bursts. |

## Arsenal field notes

The power column gives base damage per primary bolt before buffs, armor, critical hits or triggered damage. Attack interval is in campaign seconds before Haste. Speed multiplies normal bolt travel speed. A cooldown continues during movement. Only a successful automatic attack advances the weapon’s sequence. Skill casts, reflections, returning bolts, side spells and echoes do not consume beats.

| Hero and weapon | Power · interval · speed | How to play it | Awakening | Sandbox build |
| --- | --- | --- | --- | --- |
| Orin · Moonwell Rod | 20 · 1.00 · 1× | Use the classic fan. Step across the enemy line as the bolts return. | Every fourth cast drops a star on the target. | Star Loom |
| Orin · Noon Dial | 18 · 1.00 · 0.9× | Wide disks make space. A solar ring fires every third cast. | An additional ring erupts at the target. Stand close to overlap both. | High Noon |
| Orin · Rift Quill | 21 · 1.00 · 1× | A gate beyond nearby foes shoots back through them. Line up enemies between you and the gate. | Every third gate pulls nearby enemies into its path. | Ink River |
| Briar · Thistle Bow | 16 · 0.80 · 1.45× | Hold a long lane and exploit Briar’s damage bonus beyond 240 units. | Every third cast cuts a 540-unit line through the pack. | Far Sight |
| Briar · Bramble Snare | 19 · 1.00 · 0.94× | Every third cast slows a group. Turn along its edge and keep shooting the compacted pack. | Snared enemies carry spreading poison. | Greenwake |
| Briar · Hawk Talon | 20 · 1.00 · 1.22× | Alternate between flanks up to 124 units either side. The wings fold in at close range in Campaign. Cross the lane to redirect the return. | Even casts add a dive from the other flank. | Crossfire |
| Valka · Dawn Maul | 18 · 1.00 · 0.82× | Every second attack slams the ground ahead of you. Approach on the second beat. | Slams grow from 84 to 127 radius and knock enemies away. | Crater |
| Valka · Citadel | 20 · 1.00 · 1.05× | Every third shield clears nearby hostile projectiles. Move into a dense firing lane just before the pulse. | The pulse deals 10 damage plus 12 per shot blocked. | Ice Wall |
| Valka · Sun Glaive | 15 · 0.80 · 1.08× | Every second throw sweeps the half circle facing the target. Kite along curved paths. | Sweep the rear half too, covering pursuers. | Sun Wheel |
| Yuzu · Blossom Fan | 15 · 0.70 · 1× | With Fork, fans open to alternating sides. Turn through the gap as the next fan opens. | Every third flick chills a forward half circle. | Petal Gale |
| Yuzu · Night Lantern | 20 · 1.00 · 1.19× | A spirit fires from six successive positions around Yuzu. Draw packs around a tight curve. | Every fourth shot creates a fire pool at the target. | Blue Flame |
| Yuzu · Dream Chime | 17 · 0.86 · 1× | Every third note slows nearby enemies. Slip between groups just after the pulse. | Freeze ordinary enemies for 0.42 seconds. | Stillwater |
| Raik · Storm Tonfa | 14 · 0.74 · 1.13× | Alternate fists. Every second cast sparks if the target is close. Dash in before the even beat. | Spark damage triples from 12 to 36 during dash recovery. | Live Wire |
| Raik · Thunder Drum | 14 · 0.53 / 0.53 / 1.00 · 0.96× | Two quick beats lead to a thunderclap on the third. Keep a target in reach. | Each clap removes 0.5 seconds of dash cooldown. | Drumroll |
| Raik · Sky Needle | 18 · 1.00 · 1.5× | Fast spears cover long lanes. Every third cast arcs across two foes. | Lightning reaches farther and hits up to five foes. | Skylance |

Distances are base world units before reach scaling. Each hero keeps their passive, two Normal starting modifiers and on-demand skill across all three weapons. Valka retains the extra heart and Sunward with all three weapons. A player can switch weapons without relearning the defensive controls.

## Side spells and modifier links

The first slot comes online at level 3 and the second at level 7. Both work immediately in Sandbox after their short initial wind-up. Tap a slot and choose its spell. Picking the spell already in the other slot reverses the order. The spells cast automatically when they find a target. Their timers pause with the game and follow slow motion.

Each spell has three linked modifiers. **Any three ranks in total** turn on the extra effect. Three ranks of one stackable modifier work. Starting ranks count. A linked spell still waits for its level. Relevant level-up cards show the projected link count or a star for the completing choice. Editing Sandbox ranks recalculates the link on the next attack.

| Spell | Period | Any three ranks across | Base action | Linked effect |
| --- | --- | --- | --- | --- |
| Comet Well | 5 s | Blast, Ember, Power | Scorch up to four targets near a foe. | A wider crater hits up to eight. |
| Rime Halo | 6 s | Frost, Vitality, Magnify | Break nearby shots and freeze up to five regular enemies for half a second. | Reach farther and freeze for one second. Bosses resist the freeze. |
| Static Relay | 4 s | Chain, Haste, Critical Strike | Strike three different enemies. | Strike up to six with longer jumps. |
| Backdraft | 5 s | Recall, Pierce, Velocity | Cast your full volley from behind the target. | A second gate fires from the opposite side. |
| Briar Knot | 6 s | Poison, Fork, Agility | Slow up to six nearby foes for two seconds. | Pull movable enemies together and cast through them. |
| Ghost Wing | 5 s | Homing, Orbit, Quickstep | A flanking spirit aims at a second enemy when available. | Two flanking spirits fire from opposite sides. |

**Worked example.** With Fork I, Recall, Pierce, Velocity I and Blast, Backdraft is linked. Both gates fire a fan of three. A crossing bolt can explode on a pierced target, turn, and hit it again on the way home. Temporal Echo can repeat each fan. The casts share the ordinary projectile budget. A secondary explosion never creates an unbounded chain of new casts.

**Upgrade odds.** Side spells use their own milestones. Campaign has one rarity roll per offer. See [current odds and milestones](../README.md#levels-gems-and-guaranteed-rewards) for guarantees, rerolls, boss chests and surges. Choosing an ability does not consume an upgrade card. The current build shows spell cooldowns, link requirements, weapon effects and active pacts.

## Pacts and permanent mastery

Pacts apply only to new Campaigns. Select any subset. Each adds **35% enemy health and 6% movement speed** relative to the original enemy. Bonuses add together. Maximum health remains capped at 95,000. All four together produce 2.4× health, 1.24× movement speed and 1.5× kill XP and kill score.

| Pact | Bonus | Threat | Counterplay |
| --- | --- | --- | --- |
| Crosswind | +10% | A pair of swift Duskwings flanks scheduled Ironhorns. | Save a dash or use a rear-firing spell. |
| Royal Guard | +10% | Shield crabs escort the first scheduled Ironhorn per wave and each scheduled boss. | Chill the escorts, then funnel shots through the group. |
| Cold Iron | +15% | Ironhorns and Hollow bows resist 40% damage until slowed or chilled. | Open with Rime Halo or Bramble Snare. |
| Drought | +15% | No automatic heart at the end of a wave. | Route through healing shrines, save pickups and consider Vampirism. |

The ordinary XP gem remains collectible. Bonus XP is credited directly. Fractional rewards accumulate in the checkpoint so small enemies count and a reload never pays the bonus twice. Pact rewards apply to kills. Flawless-wave and dodge score bonuses stay at their existing values.

| Best qualifying clear with that weapon | Marks | Awakens on future runs |
| --- | ---: | ---: |
| No qualifying clear | 0 | Level 10 |
| Wave 3 | 1 | Level 8 |
| Wave 6 with at least one pact | 2 | Level 6 |
| Wave 9 with at least two pacts | 3 | Level 4 |

Every weapon records its own best mark. Marks never expire, never decrease and cannot be farmed by reloading a clear screen. A first attempt with two pacts can earn all three in one run. Sandbox cannot earn marks. The existing victory crown remains a separate hero achievement.

## Further playtests

1. **Crossfire.** With Briar, choose Hawk Talon and use the Crossfire showcase in Sandbox. On Training, watch the spirit wings hit a second target. Increase threat to Cataclysm. Pierce and Recall reward a long diagonal lane, while Homing steers the outer fan as the pack turns. Remove Recall in Edit ranks and compare how many enemies survive behind you.
2. **Live Wire.** Choose Raik, Storm Tonfa and the Live Wire showcase. Follow a large foe until you see the close spark. Dash through it before the next even beat. Compare the awakened and base variants. Quickstep makes dodging safer but shortens the window for triple sparks.
3. **Stillwater.** Pick Yuzu with Dream Chime and use Stillwater. Alternate between dense clusters and open ground. Rime Halo intercepts nearby arrows and Briar Knot gathers enemies for the next pulse. Lower Fork to II in the showcase to break the Briar Knot link and compare how fast the pack closes.
4. **Pact run.** Choose Valka with Citadel, put Rime Halo first and try Cold Iron plus Royal Guard. Build Frost against the escort while the shield clears arrows. Clear wave 6, then the Ash King. The next Campaign with Citadel starts with the level 4 awakening target.
5. **Low clutter.** Use Thistle Bow with Static Relay and Rime Halo, a narrow spread, and a high Haste rank. Compare enemy warning visibility between this build and a max-rank Sandbox. Check at the same camera zoom and enemy count.

## Implementation map

| File | Purpose |
| --- | --- |
| [weapons.js](../src/weapons.js) | Catalog, targeting origins, trigger conditions, attack geometry, cadence and awakening effects |
| [armory.js](../src/armory.js) | Loadouts, validation, mastery, equipment checkpoints and legacy fallback |
| [sideSpells.js](../src/sideSpells.js) | Independent timers, link tests, targeting and secondary casts |
| [showcases.js](../src/showcases.js) | The 15 curated Sandbox presets, keyed by weapon ID |
| [pacts.js](../src/pacts.js) | Pressure scaling, escort formations and fractional rewards |
| [armoryUI.js](../src/armoryUI.js) and [armory.css](../src/armory.css) | Hero selection, side-spell slots, Sandbox comparison, live inspection |
| [art/weapons/build.py](../art/weapons/build.py) | Source for original transparent pixel icons. Regenerate with `python3 -B art/weapons/build.py`. |
| [scripts/armory-guide.mjs](../scripts/armory-guide.mjs) | Rebuild the printable field guide with `npm run guide:armory`. |

Keep new effects in the fixed-step simulation. A weapon plans origin and aim, reserves a full fan, and only then advances its counter. Skill and side-spell hits call the same damage and modifier paths already used by the hero. Secondary areas are deliberately bounded. The transient target lists never enter local storage.

An equipment preference is saved per hero. The Campaign checkpoint owns its own gear, pact list, spell timers, sequence count, and starting mastery tier. Sandbox has a separate checkpoint. A 2.1.3 backup gains default gear on load. Unknown identifiers, wrong-hero weapons, duplicate spells or pacts, invalid ranks and out-of-range timers fail validation. Existing saves stay on their original browser origin. Export before changing host or port.

## Verification and release criteria

- Run `npm test` and `npm run build` followed by `npm run test:local`. Run `npm run bundle` before the portable test. Exercise `npm run test:mobile` and `npm run test:browser`.
- With the play server listening, run `npm run test:armory` and `npm run test:progression`. Check portrait, landscape, keyboard back, cancel, applying a draft, reloading a campaign and editing Sandbox without changing the Campaign slot.
- Run `npm run test:arsenal`. [The test report](../tests/arsenal.md) gives the deterministic selections, the stationary comparison and the limits of the sample. Test several seeds and equipment mixes before tuning a hero around one unusually favorable run.
- A physical phone is still needed to check sustained heat, battery, Safari installation and frame pacing. In a worst-case 2K Sandbox, a synchronized hero skill, Nova and delayed echoes can briefly exceed 400 projectiles. The ordinary auto-cast budget does not cap every skill. Measure those bursts explicitly. An emulated touch pass is insufficient evidence of 60 FPS at 1080p on a particular GPU.

## Proposed follow-up work

These are design proposals for future releases. The playable 2.2.0 feature set ends above. Keep both modes and the current save model.

### First priority · A reason to move between shrines

Add one optional encounter to each of the four existing outer shrines. One offer appears after wave 2 and another after wave 5. Place an icon on the minimap and let the player pin it. Start the encounter only after crossing the shrine boundary. Leaving the boundary pauses progress for three seconds, then cancels the event with no penalty. Never interrupt an upgrade offer or replace a Campaign boss.

| Encounter | Player decision | Reward for this attempt |
| --- | --- | --- |
| Lantern ferry | Escort a moving light for 20 seconds. Enemies crossing its beam become visible through spell effects. | The next three Ghost Wing or Backdraft activations repeat once. If neither is equipped, gain a bonus chest. |
| Glass orchard | Break three marked pods before a fourth sprouts. Breaking two at once calls an elite. | Pick a short-range defensive pulse or a distant piercing line for the next boss. |
| Quiet forge | Hold a small circle through three alternating warning patterns with safe corridors. | Advance the current awakening by two levels, or take an extra upgrade if already awakened. |
| Sunken dial | Follow the safe sector of a rotating ring for two revolutions. Dash through the shadow to change direction. | The next boss drops an additional Rare-or-better offer. |

**Acceptance tests.** Serialize progress mid-event, leave the event, resume it, and complete it exactly once. Check map edges, camera cutouts, simultaneous level-ups, no duplicate rewards and one active event at most. Sandbox should let a tester force each event without earning Campaign mastery.

### Second priority · Two additional heroes

| Working name | Passive and primary | Active skill | Two alternative weapons |
| --- | --- | --- | --- |
| Sera, a glassblower | Moving builds heat and standing still releases it. Glass Pipe fires a thin beam that fractures after crossing a marked enemy. | Anneal spends heat to create a reflective plane for 2.5 seconds. Only allied shots can split. | Bellows fires a short cone that pushes enemies into a rebound. Cinder Reel threads a line between the last two firing positions. |
| Pell, a tide cartographer | A perfect dodge leaves a buoy. Chart Needle targets the enemy farthest along the buoy line. | High Water reverses the line and pulls ordinary foes toward its midpoint. | Compass Wheel sweeps a pair of opposing arcs. Depth Bell lands after a delay at predicted pack positions. |

Before expanding the roster, test whether each hero’s mechanic is readable with one thumb, has a meaningful first-wave action and keeps Fork, Pierce, Blast and Recall behavior predictable. New branches cannot recursively trigger the same branch. Require original portraits, sprite sheets, skill emblems, three weapon icons, demo builds, collision tests and a legacy-save fixture for each.

### Third priority · Endgame and mobile performance

Give the player a choice after wave 9 between keeping the current endless rules and adding a visible boss condition to the next three waves. Build one condition first. The proposed condition sends two beacon guards to successive safe positions around the player. Removing either opens a boss vulnerability window. After a timeout the boss returns to ordinary behavior, preventing a low-damage build from getting stuck. Show time to next boss, damage taken and side-spell activations in the run report.

For performance, capture 60 seconds each with an ordinary Campaign, a fully linked showcase and an all-rank 2K burst. Compare frame-time percentiles, longest stalls, live projectiles and the proportion of time spent colliding, simulating and drawing. Try reducing cosmetic sparks first. Preserve hostile warnings and collision outcomes. Check identical kill counts on the same seed, and recheck touch latency after ten minutes of sustained play.
