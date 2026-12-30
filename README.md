# Spell Flood 2.7.0 · Steel & Sorcery

Choose a hero and explore the Moonwell in **Campaign** or **Sandbox**. Both use the same 8192 × 6144 map. The camera follows your hero. The game runs locally in a web browser using Phaser 3.90, WebGL 2 and Canvas.

## New in 2.7.0

- **Close the gap.** Valka and Raik strike automatically when an enemy enters reach. Drag to circle or retreat. You keep steering while the hero turns toward the nearest enemy in reach. No enemy nearby? The next swing stays ready.
- **See what you equipped.** All five heroes carry their selected weapon between attacks. Orin hovers, Yuzu glides, Briar runs, Valka plants her feet and Raik takes quick steps. Compare all three weapons in **Heroes & gear → Armory**. Equip affects the next run. Continue still uses the saved hero and weapon.
- **Try the attack.** Open **Build → Test strike** for five swings against practice targets. In **Sandbox → Presets**, pick Raik, then **Armory → Storm Tonfa → Load Live Wire build**. Dash alongside a group. The moving punches build speed, spectral arms hit nearby targets and kills start Bloodlust. Try Valka’s Sun Wheel for mirrored coverage on the awakened heavy sweep.
- **Keep building.** All 34 shared modifiers work on melee. Nine extra [melee techniques](#melee-techniques) appear for Valka and Raik. The other heroes keep their original upgrade pool and milestone odds.

[2.7 test results](tests/steel.md) · [29 equipped hero boards](art/steel/heroes/README.md) · [37 effect boards](art/steel/effects/README.md) · [Forgejo roadmap](https://git.bitsrate.com/vinceqdo/spell-flood/issues/69)

## New in 2.6.0

- **Hear your build grow.** Each of the 15 weapons keeps its own attack as you add modifiers. Power deepens the shot, Fork spreads it out and Recall sweeps back toward the center. Try the same Moonwell Rod at zero and ten Power in Sandbox.
- **Read danger through the crowd.** Charge lanes, arrow fans and meteor circles have different sounds and outlines. Watch the bright edges as the attack approaches. Two little wings on the cyan ring at your feet mean you can dash.
- **Tune it on your phone.** Open **Settings → Sound test**. Try a warning and tap another mix to play it again. Mobile emphasizes the attack on small speakers. Balanced suits headphones. Cinematic leaves more space for bass and big hits. Vibration is optional and off by default.

[Hear a 16-second sample](tests/resonance/soundcheck.mp3) · [Combat captures and test results](tests/resonance.md) · [Sound sources and editing guide](art/resonance/README.md)

## New in 2.5.0

- **Move and cast.** Each hero and weapon has twice as many poses, with smoother turns, more continuous strides and a glow that follows the casting hand. Each hero has a distinct dash trail and skill aura.
- **Watch the bosses.** Oathbreaker and Ash King use 28 poses per action. Watch the shield and crown at half health. Existing warning windows, hit rules and save data are unchanged.
- **Inspect the art.** The [Afterglow viewer](art/motion/README.md) compares both revisions in slow motion, exports transparent strips and includes 207 printable sheets. The two additional bosses are available in rehearsal. The game download excludes this reference collection.

[Afterglow playtest and performance notes](tests/afterglow.md)

## New in 2.4.0

- **Follow your hero.** All five heroes have eight-way walking, running, dashing and casting poses, with a distinct technique for each of the 15 weapons. The trail on every returning shot follows its current weapon and elements.
- **Read the battlefield.** Twelve regional enemy appearances, new shrine art, telegraphs and two animated boss fights use the existing damage and attack rules. Look for the Oathbreaker's windup and move out of the charge lane.
- **Try a crowd size.** Open Sandbox → Presets and pick 100, 200 or 500, then Restart & play. Turn on Settings → Show FPS to see active shots, drawing speed and the renderer alongside the in-view count. Try Phantom Tide, then All 34 max. Auto keeps the usual director and the optional 2K crowd is still available.
- **Test on a phone.** Auto adjusts the drawing resolution and secondary effects under load. Visible enemies depend on zoom, movement and kills. The art update targets 60 FPS with 100–200 enemies. Physical phone and GPU verification is still open.

[Performance and release checks](tests/moonwell.md) · [Hero and spell timing](docs/moonwell-combat.md) · [Encounters and developer rehearsal](docs/moonwell-encounters.md)

## New in 2.3.0

- **Inspect your spell** in Build → Test spell. See your weapon's pattern against training targets. Watch Fork and Recall together, then add Ember and Frost in Sandbox to make Returning Frostfire. The preview copies your ranks and leaves the live run paused.
- **Read the next attack.** Regular enemies and escorts cross the camera edge already moving. Seven formations reshape the same waves. A crown or shield points to an arriving boss. Summons, Brood hatches and burrow exits have distinct warnings. [Encounter notes](docs/encounters.md)
- **Choose a reward.** Take one treasure from three after an ordinary wave. Bosses award run-long Relics. See your next formation and its enemies before you tap, then move to start. [Treasure and Relic guide](#treasures-and-relics)
- **Resume safely.** The current wave of a pre-2.3 save keeps its old rewards. A pending chest is still yours. The next fresh wave uses the new rules. Export a backup before updating or changing origin, especially if you might return to 2.2.1.

All 15 weapons have a stable silhouette. A shot's ingredients determine its look, regardless of the order you found them. A moving or reflected fan keeps the same elemental combination. Some effects only appear when they trigger, including freeze and Overcharge. Names and colors add no extra damage.

[See the spell art sheet](docs/spell-fusions.png) · [Playtest notes](tests/spell-fusion.md)

## Starting a campaign

A fresh Campaign starts with two Normal ranks. Expect to reach about level 20 by the end of wave nine without pacts. A Unique grants its permanent ability and a [five-wave damage surge](#five-wave-surge). The first guaranteed Rare arrives at level 5, and the first guaranteed Unique arrives at level 10.

On Adept and Master, expect tougher late packs, fewer dropped hearts as the horde grows, and attacks aimed ahead of you. Wait for the warning to lock, then turn or dash across it. Ranged enemies can fire while chasing you. Sunpetal Vale in the southeast offers steady healing.

## Weapon Awakenings

**Heroes & gear → Armory** lets you choose one of three weapons per hero, two automatic side spells and up to four Campaign pacts. Level 3 activates the first side spell. Level 7 activates the second. Three combined ranks in a spell’s linked modifiers unlock its enhanced effect. Each weapon awakens at level 10, or earlier after you earn permanent marks at the three Campaign boss waves.

**Try a full build immediately.** In Sandbox, tap Presets → Raik → Armory → Storm Tonfa → Load Live Wire build → Apply & play. Dash close before the next punch. To try a different style, choose Yuzu and load Night Lantern’s Blue Flame build. Sandbox starts awakened and lets you turn the effect off for comparison. Build → Armory shows your equipment and link progress during play.

- [Complete field notes, weapon data, research and future design plan](docs/weapon-awakenings.md)
- [Campaign balance and checkpoint results](tests/arsenal.md)

## Play on your phone or computer

Install [Node.js 24](https://nodejs.org/). From the source folder run `npm ci` once, then choose a command.

| Play where? | Command |
| --- | --- |
| On this computer with the default settings | `npm start` |
| On your home network | `npm run lan` |
| On your network using port 4000 | `npm run lan -- --port 4000` |

On your phone, join the same Wi-Fi and open the printed **Phone** address. Leave the terminal open. Press **Ctrl+C** to stop.

**Using the ready-to-play Local ZIP?** Extract it and double-click **Play on LAN.cmd** on Windows or run `node server.mjs --lan` in that folder. No npm install needed.

### Set your own defaults

Edit [server.config.json](server.config.json) to choose a port and allow LAN play every time. For example, use the following settings.

```json
{
  "port": 4000,
  "lan": true
}
```

Save and restart with `npm start`, or run `node server.mjs` if already built. The shipped defaults are port 3000 and local access only. Use LAN mode only on a trusted network. **Export your save before changing the address or port.** Each browser origin has separate storage.

[Hosting guide, connection troubleshooting and save transfers](HOSTING.md)

## Local hosting in 2.1.3

The play server reads [server.config.json](server.config.json) at startup. Run `node server.mjs --help` for one-time overrides. The server prints a phone address for each IPv4 adapter in LAN mode and suggests an alternative port when the selected port is busy.

## What's new in 2.1.2

Spell Engineer is now **Spell Flood**. Existing saves on the same origin still work. You can import earlier backup files under Settings → Saves. This version adds a dependency-free local server for the production build.

## Movement in 2.1.1

The hero and camera now move together between simulation ticks. Combat still runs at 60 ticks per second. On touch screens, a small dead zone filters thumb tremor. Keep your movement thumb down while you dash, pinch to zoom, or resize the screen.

## Try the Boomerang build

1. Open **Sandbox**. New sessions start with Fork, Recall, Blast and Pierce. To switch back from a saved build, tap **Presets → Boomerang → Apply & play**.
2. Valka and Raik open a three-strike fan, trigger explosions on contact and sweep back from their new position. With a ranged hero, each cast fires three bolts immediately. Every bolt explodes on enemies it passes through. When it turns back, move sideways to sweep a different path through the crowd. Enemies can take another hit on the way back.
3. Tap **Build** to pause, see all ranks and inspect any active effect. Tap your hero’s emblem inside the panel for their skill and passive. Try **Edit modifiers**, remove Pierce and compare how deep a swing cuts or how soon a bolt turns around.
4. Try **Presets → All 43 max** on melee heroes or **All 34 max** on ranged heroes, cast your hero skill and tap **Nova**. To see the entire crowd, pinch inward to 38%. The optional **2K crowd** setting demands more from your device.

Each upgrade stays active for the whole run. Hero spells, spirit volleys, dash attacks, reflections and Nova all use the current build. Bolt art cycles through your effects automatically.

## Install and play on a phone

Open the hosted game over HTTPS. On the title screen, **Offline ready** means the service worker has verified the game files. Open the installed copy while connected at least once and wait for that status before disconnecting.

- **iPhone and iPad** — In Safari, use **Share → Add to Home Screen**. Enable **Open as Web App** if offered.
- **Android** — In Chrome, use **Install app** or **Add to Home screen**. The game also offers **Settings → Saves → Install game** when the browser supplies an installation prompt.
- **Fullscreen** — The battlefield adapts to the available phone viewport in portrait and landscape. The mobile camera follows your hero, and controls account for cutouts and the home indicator. Use the fullscreen button where supported. Launching the installed app from the home screen also removes the browser toolbar. The operating system controls any remaining system bars.
- **Touch** — Drag anywhere away from buttons with one thumb. Use the other to dash or cast your skill. Switching apps pauses combat.
- **Offline repairs and updates** — If a download is incomplete, tap the status below the title menu and choose **Retry download** while connected. To upgrade, stay online until the badge says **Update ready**. Close every Spell Flood tab and the installed copy. Reopen the game and check for **v2.5.0** and **Offline ready**. If the old version still appears, let the download finish before closing and reopening again.

The service worker caches the code, art, fonts, music and sound effects in Cache Storage. Saves use localStorage. Some phones give the installed app a separate storage area. Before installing, export a backup in **Settings → Saves**, then import it from the installed game's title screen if needed.

## Controls

| Action | Keyboard | Pointer or touch |
| --- | --- | --- |
| Move and auto-aim | WASD or arrows | Drag away from buttons |
| Dash in your facing direction | Space or Shift | Tap Dash |
| Open or close My build | Q | Tap Build or Back |
| Use your hero skill | Z | Tap the skill emblem |
| Pick a level-up card | 1, 2 or 3 on the current page | Tap a card |
| Inspect modifiers | Tab to the XP bar and press Enter | Tap the XP bar |
| Open Sandbox or set up a build | F2 | Choose Sandbox or tap Presets |
| Select a Sandbox preset | 1–9, 0 | Tap a preset |
| Cast Nova in Sandbox | Enter | Tap Nova |
| Take a Sandbox photo | C, then Save PNG | Tap the camera, then Save PNG |
| Open or close the world map | G | Tap the minimap or Resume |
| Change zoom | − or + | Pinch, scroll or tap − / + |
| Pause or resume | Esc or P | Tap pause or Resume |
| Restart a campaign | R, then confirm | Pause, then Restart |
| Mute or toggle fullscreen | M or F | Title screen icons |

**Settings → Controls** lets you reassign movement, dash, build, skill and pause. Choosing an assigned key exchanges the bindings. Arrow keys, Shift and Escape always work. **Settings → Auto skill** casts when the skill is ready and enemies are present. Nova remains manual.

## Treasures and Relics

Waves 1, 2, 4, 5, 7 and 8 offer one of three treasures in place of the automatic heal. Tap a card or use 1–3. You can inspect your build or pause without changing the choices. On desktop, Tab to a card and press Enter to take it. Moving or dashing begins the next wave.

| Treasure | What you get |
| --- | --- |
| Healing Chalice | Recover up to two hearts now. Absent at full health and under Drought. |
| Spectral Shield | Block one hit next wave, before spending a ward. |
| Bottled Thunder | Cast the primary weapon 20% faster for a wave. |
| Fate Crystal | Recover a spent reroll, up to three held. |
| Golden Compass | Double pickup range and find an unlit shrine next wave. |
| Berserker’s Blood | Spend one heart now for +25% damage next wave. |
| Hourglass | Recharge the hero skill 40% faster next wave. |
| Crystal Lens | Reserve the named Normal modifier for your next eligible offer. A reroll spends the reservation. |

Boss waves 3 and 6 give one Relic each. At wave 9, Finish ends the run. Continue offers a third Relic and unlocks the next wave of Endless. Both choices count one victory. Boss waves 3, 6 and 9 heal one heart unless Drought is active. Further Endless clears grant ordinary treasure only. Relics last until the run ends. Open **Build** to inspect their effects and **Grimoire → Loot** to browse the catalog.

| Relic | What you get |
| --- | --- |
| Glass Heart | +50% damage while at exactly one heart. |
| Phoenix Feather | Survive a lethal hit once with two hearts and 1.5 seconds of protection. |
| Thunder Boots | Dash through up to six enemies for 25 base damage each. |
| Void Lantern | Every 50 kills, pull up to 12 nearby moving enemies toward the last kill. |
| Eternal Winter | Frost or Absolute Zero lets frozen kills chill up to six nearby enemies for a second. |
| Gambler’s Dice | With a critical-hit source, the first direct weapon crit per volley has a 15% chance to repeat the fan at 40% power. One-second cooldown. |
| Blood Crown | Give up two maximum hearts for +25% damage. Requires at least four maximum hearts. |
| Cursed Grimoire | Deal 20% more damage. Enemies move 10% faster. |

## Levels, gems and guaranteed rewards

In Campaign, defeated enemies drop XP gems. Get close to draw them in, or keep dodging and the gems will come to you. Clearing a wave collects the remaining gems. Ordinary gems give 1 XP, tougher enemies worth at least 40 points give 2, and bosses give 6. Collect any level-ups first, then choose your wave reward.

Start at level 1. The next level costs **14 + 4 × your current level** XP, capped at 94 XP. Combat pauses for the choice. Pick one card to equip it immediately. Each run starts with **three rerolls** for level offers. A reroll preserves every card’s rarity and favors different cards when possible. The special pick-any and take-all rewards skip rerolls.

Open **Grimoire → Odds** or tap the book on any level-up screen to see the odds and milestones. The next milestone appears beside the XP bar.

### Odds per regular offer

The first card rolls for rarity once. The other two cards are Normal while available. Each milestone replaces the random roll with a guarantee. Reroll to change the options within their tiers.

| Level reached | Normal | Rare | Unique |
| --- | ---: | ---: | ---: |
| 2–10 | 90% | 9% | 1% |
| 11–25 | 86% | 12% | 2% |
| 26–50 | 81% | 16% | 3% |
| 51–75 | 75% | 20% | 5% |
| 76+ | 70% | 23% | 7% |

### Milestones

When milestones overlap, use the last matching row.

| Level reached | Guaranteed reward |
| --- | --- |
| Levels ending in 5 | One Rare option |
| Multiples of 10 | One Unique option |
| Multiples of 50 | Choose any remaining Unique |
| Multiples of 100 | Equip all remaining Uniques |

Each offer uses distinct cards. Maxed ranks and collected Uniques leave the pool. If a tier runs out, the game fills open slots from available tiers. You may see fewer than three cards near completion. After you max every rank, XP continues to count without interrupting combat for empty rewards.

### Five-wave surge

Choosing a Unique keeps its ability for the rest of the run. It also boosts all damage by **50%, 40%, 30%, 20% and 10%** over five successive waves, counting the current wave. A reward claimed after a clear starts the surge next wave. Another Unique refreshes the bonus to 50%. Open **Build** to check the current bonus. Saved runs keep their existing ranks and any cards already offered. Only newly learned Uniques start a surge.

## Melee techniques

| Weapon | Rhythm | Awakening |
| --- | --- | --- |
| Dawn Maul | Strike a disk ahead. Every second slam hits a wider area. | Slam farther and push ordinary enemies back. |
| Citadel | Bash in a fan. Every third bash clears nearby arrows. | Absorbed arrows power the bash. |
| Sun Glaive | Sweep in front, alternating direction and reach. | The second sweep also hits behind. |
| Storm Tonfa | Alternate hands, then land a wide electric punch. | Finish harder during dash cooldown. |
| Thunder Drum | Two short pulses lead into a broad thunderclap. | The clap refunds half a second of dash cooldown. |
| Sky Needle | Pierce a narrow line. Every third thrust conducts lightning. | Jump farther and reach up to four neighbors. |

Raik gains Momentum by striking while moving. The five marks above Build show his speed bonus. They turn gold when his next hit is primed by a dash. The bonus fades if you stop connecting. Valka’s Auto skill waits until a threat is close. Magical skills, side spells, shards and reflected attacks can still travel beyond the weapon’s reach.

| Tier | Technique | Effect |
| --- | --- | --- |
| Normal | Long Reach | Up to three ranks, +12% reach per rank. |
| Normal | Heavy Hands | Up to three ranks, extra spacing against ordinary enemies. |
| Rare | Executioner | Finish non-boss enemies below 15% after a hit. |
| Rare | Counterstrike | A perfect dodge triggers one close attack if a target is in reach. |
| Rare | Bloodlust | Kills during a strike give +18% speed for two seconds. Further kills refresh it. |
| Unique | Earthsplitter | Three delayed ground impacts along the swing direction. |
| Unique | Thousand Arms | Two extra strikes favor fresh enemies. A lone boss takes smaller follow-ups. |
| Unique | Unstoppable | Heavy beats briefly guard against contact. Arrows, charges and ground attacks stay dangerous. |
| Unique | Blade Storm | Every fifth primary swing deals damage around you. |

### How shared modifiers behave in melee

Fork adds lanes, Mirror adds rear coverage and Pierce increases the number of enemies you can cleave. Overlapping blades share one direct hit per enemy per pass. Recall sends a reverse strike 0.16 seconds later and Temporal Echo repeats at 60% power after 0.3 seconds. An echo can return once. Blast and Chain trigger on contact. Homing extends reach and helps steer the follow-up. Ricochet redirects hits, Velocity shortens recovery, Magnify extends the strike and Phantom Trail leaves delayed damage. Event Horizon adds a short orbit after the return. Visuals group overlapping stars by direction. The simulation tracks each star independently.

## All 34 shared modifiers

Open the XP bar to inspect ranks during a run, or see the catalog in the Grimoire. Normal upgrades raise stats. Rares change how your spells travel or hit. Every Unique has one rank and can coexist with every other Unique.

### Normal

| Modifier | Max rank | Effect |
| --- | ---: | --- |
| Fork | 10 | Fire three bolts at rank 1, then one extra per rank, up to 12. |
| Power | 10 | +15% damage per rank. |
| Haste | 8 | +10% cast rate per rank. |
| Velocity | 5 | +15% bolt speed per rank. |
| Magnify | 5 | +15% bolt size per rank. |
| Critical Strike | 10 | +5 percentage points of critical chance per rank. |
| Precision | 5 | Add 0.25× damage per rank to the base 2× critical multiplier. |
| Vitality | 5 | Gain a maximum heart and heal one heart per rank. |
| Agility | 5 | +10% movement speed per rank. |
| Quickstep | 5 | −10% dash cooldown per rank. |

### Rare

| Modifier | Max rank | Effect |
| --- | ---: | --- |
| Recall | 1 | Turn back toward the moving hero after a hit or at the edge of a flight. |
| Pierce | 1 | Pass through enemies and strike each once per leg. |
| Blast | 5 | Explode on impact. Ranks widen the blast. In Campaign, overlapping explosions on the same foe deal 25% splash damage for 0.15 seconds after the first. |
| Chain | 5 | Jump to one additional nearby enemy per rank. |
| Ricochet | 5 | Bounce off a wall once per rank before returning or fading. |
| Homing | 3 | Steer toward enemies. Chain lightning that jumps to a marked enemy splits into three rays. |
| Frost | 5 | Chilled foes take 20% more damage in Campaign and 50% more in Sandbox. Each rank adds 12 percentage points of freeze chance. |
| Ember | 5 | Ignite targets. Burn damage increases with rank. |
| Poison | 5 | Stack up to three doses of venom. Higher ranks strengthen each dose. |
| Fragmentation | 3 | Release two short-lived shards per rank when a bolt breaks. |
| Orbit | 5 | Add one star per rank circling your hero. |
| Knockback | 3 | Push moving enemies farther with each rank. Bosses resist displacement. |

### Unique

| Modifier | Effect |
| --- | --- |
| Mirror Universe | Fire a matching volley behind you. |
| Temporal Echo | Repeat the volley after 0.3 seconds at 60% power. |
| Singularity | Pull nearby enemies toward explosions. |
| Corpse Detonation | Defeated enemies damage their neighbors. |
| Absolute Zero | Frozen enemies shatter into five ice shards on death. |
| Inferno | Spread fire from burning enemies. |
| Overcharge | Every fifth volley deals triple damage. |
| Vampirism | Heal one heart per 600 actual damage while wounded, with an eight-second cooldown in Campaign and three seconds in Sandbox. |
| Phantom Trail | Leave damaging afterimages along the flight path. |
| Celestial Rain | Critical hits call down a strike from above. |
| Chain Reaction | Enemies killed by explosions trigger a secondary blast. |
| Event Horizon | Bolts that return to your hands circle you once before fading. |

Some modifiers give a smaller version of their setup effect when taken alone. Precision and Celestial Rain give 5% critical chance without Critical Strike. Singularity and Chain Reaction provide a small blast without Blast. Absolute Zero gives a 20% freeze chance without Frost. Inferno can ignite one hit in three without Ember. Event Horizon can recall one bolt in three without Recall.

Max Fork, Mirror Universe and Temporal Echo produce **48 bolts per cast** across both volleys. At the projectile limit, auto-fire waits until a complete fan fits. Large radial skills can combine adjacent rays to preserve their total damage budget. Fragments cannot split again, and secondary death blasts stop after one generation. The 2K crowd setting tightens some area effects to account for dense formations.

## Heroes and mastery

All five heroes are available from the start. Clear the Campaign with a hero to earn their celestial crown. Continuing an existing save keeps its original hero.

| Hero | Campaign starting modifiers | Passive | Skill and base cooldown |
| --- | --- | --- | --- |
| Orin | Fork + Velocity | Perfect dodges cut 2 seconds from skill recharge. | **Starfall** · 10s. Fire three rotating rings. |
| Briar | Fork + Critical Strike | Deal 25% more damage beyond 240 units. | **Thorn Rain** · 9s. Strike five areas with slowing arrows and volleys. |
| Valka | Power + Magnify | Gain one extra heart. | **Sunward** · 13s. Block damage for 3 seconds and clear arrows with three pulses. |
| Yuzu | Fork + Haste | Dash recharges 20% sooner. | **Foxfire** · 12s. Summon two spirits that cast your spell for 4 seconds. |
| Raik | Power + Haste | Move 15% faster. Build Momentum while moving and dash to prime a hit. | **Tempest** · 10s. Refresh dash, fire three volleys and chain lightning through up to eight foes. |

## Campaign

Defeat the Ash King in wave nine. Apprentice, Adept and Master affect new campaigns. You can move between regions, level up and collect blessings throughout a run. At victory, choose **Finish** for your results or **Continue** to keep the same hero, position and upgrades against increasingly strong waves. Both choices credit the victory.

## Sandbox

Start a new Sandbox or resume your saved session. Invincibility starts on. Tap **Presets** to choose from ten builds, select a hero and tune cast power, enemy threat, invincibility and crowd size. Training holds enemy pressure at level one. Onslaught raises it every 12 seconds and Cataclysm every nine seconds, up to level five.

- **Apply & play** updates the build in place. Changing hero, threat or crowd size restarts the fight. The button changes to **Restart & play** to make this clear.
- **Edit build** on the bottom bar opens the rank editor. **Save** stores one custom preset on the device. **Load** brings back its ranks. Apply to keep changes. If you came from Presets, confirm the draft there too.
- **Nova** fires the current spell in rings. The clock toggles 0.35× speed. **Pause → Report** shows recent damage, defeats, reactions and reflections. The camera button freezes a frame for stepping or export.
- **Crowd** sets the initial group and replenishment target for the selected threat. Changing this setting restarts Sandbox and saves your selection. Live reinforcements enter beyond the camera. A small reserve for pursuit and bosses can take the count above the target.
- **2K crowd** increases the target population. The number in view depends on zoom, phone shape, your position and how fast the build clears enemies. The counter counts living enemy centers in the viewport.

## Map and navigation

The default zoom in both modes is 75%. **Settings → Zoom** and the in-game controls share the same saved setting. The available steps display as 38%, 50%, 63%, 75%, 88% and 100%. The minimap rectangle shows your view. Tap the map and select a shrine to guide your hero toward it.

Visit all four outer shrines, then return to the Moonwell. Each outer shrine heals up to two hearts, refreshes your skill and any Nova cooldown, grants 1.5 seconds of protection and releases a damaging pulse. Blessings last for the run.

| Shrine | Direction from the Moonwell | Blessing |
| --- | --- | --- |
| Thornveil Wood | Northwest | Walk 20% faster. |
| Glimmerfen | Northeast | Recharge your hero skill 50% faster. |
| Cinder Scar | Southwest | Deal 20% more damage. |
| Sunpetal Vale | Southeast | Recover one heart every eight seconds. |
| Moonwell Crossroads | Center, after all four | Fully heal, release a large pulse and gain another star pulse every 15 seconds. |

## Graphics and sound

Use **Auto** for adaptive quality on phones. The renderer tries hardware WebGL 2 and falls back to Canvas. On mobile it fits the screen and targets 60 FPS with a variable pixel budget. **GPU** requests WebGL 2 with a 1080p pixel budget. **Full** uses full-detail Canvas and **Fast** favors lower power consumption. **Show FPS** displays the active renderer and frame rate. Performance varies by device and extreme builds can drop frames.

**Settings → Sound test** has 36 pads across Weapons, Spells, Skills and Warnings. Touch devices start on Mobile, other devices on Balanced. Music and effects have separate levels. Your mix and vibration choice are stored locally and included in save exports. The vibration switch only appears on touch devices with a vibration API. Device settings can block it. All cues remain playable without vibration.

## Checkpoints and migration

Before updating, use **Settings → Saves → Export**. Keep the same origin, including port, so the browser can see the same local saves. 2.7 reads 2.6 Campaign and Sandbox files, including pending choices and old projectiles. An active Campaign restores melee beats, short buffs and queued hits. Sandbox rebuilds its crowd and clears transient attacks and buffs while retaining your loadout, ranks, weapon counter, timers and progress. Use the original export if you return to 2.6. The older game cannot read new techniques.

Campaign and Sandbox have separate device-local saves. The game saves on a timer during play and at key transitions, including pause, backgrounding and upgrade choices. Campaign preserves the running battle. Sandbox keeps your position, build, hero, stats, cooldowns, active boss health and shrine progress. The surrounding crowd reforms when you resume.

Older campaign checkpoints move onto the large map. Older two-slot spell combinations become starting modifier ranks if a saved build is absent. An old custom action binding carries over to Build. When no Sandbox slot exists, the game looks for the previous Wildlands save first and the previous Legion save second. Retired challenge modes have no launch or resume route. Older local entries remain on the original device.

Use **Settings → Saves → Export save** before changing devices or clearing site data. The backup covers both playable saves, your custom build, settings, records and hero progress. Import from the title screen. Restoring replaces the current saves. Browser storage belongs to a particular site and browser profile. Private browsing, blocked storage or clearing site data can remove progress.

## Build from source

Use Node.js 22.12+ or 24 and npm. Run these commands in the project directory.

```sh
npm ci
npm run dev
```

Use `npm run dev` for live code changes. Vite uses its own port for development and preview. Use `npm start` or `npm run lan` to play with your saved server settings.

- `npm run build` creates the static site in `dist/`. Serve that folder as the site root. Relative paths also support a subdirectory. Use HTTPS or localhost for the PWA. Serve `sw.js` as JavaScript with revalidation and `manifest.webmanifest` as `application/manifest+json`. Publish the whole directory together. Use a stable origin to keep saves accessible. The Vite development server deliberately skips worker registration.
- `npm run package:local` prepares the ready-to-play folder in `release/Spell-Flood-Local/`. Each new package starts with LAN sharing off.
- `npm run bundle` creates both the site and `release/Spell-Flood.html`.
- `npm run preview` runs a local server for the site after a build.

### Testing

- `npm run test:mix` decodes and checks every combat cue, compares the three profiles in Chromium and tests interruption and resume. Set `REEL=demo.wav` to save the Mobile pass.
- `npm run test:audio` checks the production site, portable build, touch and keyboard navigation and reward cues. Run `npm run bundle` first and start the server. Use `PREVIEW` for a custom address.

- `npm run test:armory` drives hero selection, linked spells, pacts, equipment and Sandbox showcases with emulated touch. Start the play server first.
- `npm run test:arsenal` simulates all 15 weapons with every pact on. The [test report](tests/arsenal.md) includes options for other seeds, difficulties and stationary play.
- `npm run guide:armory` renders the illustrated weapon guide in `release/` using local Chromium and the game data.

- `npm run test:local` checks the production build with the Node server after `npm run build`.
- `npm test` runs the automated simulation, save, progression, viewport and gameplay tests.
- `node --test src/spellcraft.test.js` checks the immediate fan, return collisions, stacked effects, save round trips and maximum-rank Sandbox gameplay.
- `npm run test:pressure` compares stationary play, constant circling and reactive dodges. Set `DRAFT=rarity` to prioritize Rare and Unique cards. Use `npm run test:arsenal -- --base` to check all weapons without pacts.
- `npm run test:treasures` covers wave choices, mobile layouts, multi-step victory, migration and Test spell. Serve the production build as for the other browser suites.
- `node scripts/spell-guide.mjs` redraws the spell art sheet using the same code as the game.
- `npm run test:campaign` simulates all five heroes on all three difficulties and round-trips saves throughout each run.
- `npm run test:progression` checks the Grimoire, milestone offers, rerolls, post-victory waves and saved Sandbox builds against the web preview. Set `PREVIEW` to override the configured game server URL.
- `npm run test:browser` plays the standalone HTML in desktop and touch layouts with external requests blocked.
- `node scripts/moonwell.mjs --report` validates runtime grids, generates the art packs and writes an inventory to `release/moonwell-selection.json`. Vite prepares the packs automatically on startup.
- `PHONE=1 PRESET=8 npm run test:motion` runs a reproducible Phantom Tide workload. Omit `PRESET` for the full build. See [test conditions and results](tests/moonwell.md).
- `node tests/upgrade-pwa.mjs /path/to/2.5.0/dist` verifies a real same-origin update and rollback with a pending chest. Build both versions first.
- `npm run test:mobile` exercises the production PWA in Chromium. Device emulation cannot measure performance on a physical phone.
- `node tests/movement.mjs` plays a steady touch drag against the built preview with uneven frame times. It checks camera stability, hero speed and skipped frames. Set `PREVIEW` to override the configured game server URL.
- `node tests/layout.mjs` checks menu tap targets across five phone and tablet sizes. `node tests/mobile-render.mjs` covers orientation and quality changes on both rendering paths.
- `npm run test:webgl` and `npm run test:legion` use the configured game server port or the URL in `PREVIEW`. Start the server with `npm start`. Set `CHROMIUM` to your browser executable if needed.

The portable HTML includes the artwork, audio, fonts and third-party notices. See the [desktop build notes](desktop/README.md) for the Windows Electron package. The desktop version uses its own save location.

## Project map

| Path | Contents |
| --- | --- |
| `server.config.json` | Saved port and LAN access |
| `server.mjs` | Server startup, connection addresses and troubleshooting messages |
| `server/settings.mjs` | Options, validation and network binding |
| `server/static-site.mjs` | Static build files, MIME types and audio range requests |
| `scripts/package-local.mjs` | Ready-to-play folder and Windows shortcuts |
| `src/weapons.js`, `src/sideSpells.js`, `src/showcases.js` | Weapon sequences, linked attacks and showcase builds |
| `src/armory.js`, `src/armoryUI.js`, `src/armory.css` | Loadouts, progression, save validation and touch controls |
| `src/pacts.js` | Optional Campaign threats and extra rewards |
| `src/campaign.js` | Scrolling campaign, pursuit, waves and old checkpoint migration |
| `src/buildUI.js`, `src/buildUI.css`, `src/openWorld.css` | Build inspector and responsive controls |
| `src/sim.js` | Seeded spawns, combat, enemy behavior, campaign waves and scaling |
| `src/spellcraft.js` | Stacked volleys, outbound and return collisions, echoes, elemental effects and Unique interactions |
| `src/modifiers.js`, `src/progression.js` | Modifier catalog, rank caps, XP, rarity odds, guaranteed rewards and rerolls |
| `src/rewards.js`, `src/relicCombat.js`, `src/victory.js` | Wave decisions, one-run effects and recovery of victory credit |
| `src/waveUI.js`, `src/treasureArt.js` | Treasure cards, forecast, bestiary and original pixel icons |
| `src/arrivals.js`, `src/formations.js`, `src/arrivalArt.js` | Camera geometry, entry patterns and attack warnings |
| `src/spellFusion.js`, `src/spellPixels.js`, `src/spellPreview.js` | Cached projectile artwork and isolated Test spell view |
| `src/modUI.js`, `src/modUI.css` | Reward cards, rank inspector and Sandbox editor |
| `src/viewport.js` | Shared zoom, map size and phone viewport sizing |
| `src/saves.js`, `src/battleSave.js`, `src/expeditionSave.js` | Local save slots, backups and checkpoint validation |
| `src/elements.js`, `src/elementArt.js` | Element interactions, ongoing damage, reactions, visual effects and enemy markings |
| `src/report.js` | Effective damage, rolling history and end-of-fight report |
| `src/mobs.js` | Specialist enemy behavior, elite traits and shield damage reduction |
| `src/heroes.js`, `src/heroArt.js` | Hero definitions, skills and their visual effects |
| `src/roster.js`, `src/roster.css` | Hero selection and mastery display |
| `src/sandbox.js` | Power presets, threat progression and Nova |
| `src/wildlands.js` | Roaming hordes, pursuit, boss spawns and dash attacks |
| `src/sites.js` | Shrine guidance, pulses and blessings |
| `src/spatial.js` | Uniform grid for nearby enemies, crowd separation, projectile hits and area effects |
| `src/motion.js`, `src/stick.js` | Fixed simulation ticks, interpolated hero position and touch stick filtering |
| `src/worldArt.js` | Scrolling camera, terrain, crowd rendering and shrine effects |
| `src/glBatch.js`, `src/glPaint.js` | WebGL 2 instanced drawing, texture arrays, geometry and glyphs |
| `desktop/` | Electron desktop shell, Windows x64 packaging script and smoke test |
| `src/framePacing.js`, `src/crowd.js` | Adaptive graphics, FPS sampling and the software sprite renderer |
| `src/cartography.js`, `src/wildlands.css` | Minimap, world map and navigation controls |
| `src/workshop.js`, `src/workshop.css`, `src/onslaught.css` | Sandbox editor, build presets, shot previews and extra HUD controls |
| `src/spellArt.js`, `src/sorcery.js` | Shot animation, projectile trails, sky effects, Nova, ice, fire, lightning and vortices |
| `src/engine.js`, `src/impact.js` | Phaser scene, adaptive Canvas rendering, animated characters, impact effects and particles |
| `src/controls.js`, `src/controls.css` | Key remapping, defaults and conflict resolution |
| `src/main.js` | Input, menus, Grimoire, progression, saves and fixed 60 Hz simulation loop |
| `src/logo.js`, `src/icons.js`, `src/style.css` | Custom pixel lettering, icons and responsive interface |
| `src/sound.js`, `src/combatMix.js` | Music playback, priority mixing, stereo placement and combat feedback |
| `src/soundBank.js`, `public/sfx/arsenal.mp3` | Cue offsets, take lengths and the mono effects bank |
| `src/encounterMix.js`, `src/hitFeedback.js`, `src/combatFeel.js` | Attack timing, contact ranking and directional feedback |
| `src/audioPreferences.js`, `src/mixProfiles.js` | Listening profiles, defaults and optional haptic cues |
| `src/soundTest.js`, `src/soundTest.css` | Sound test and volume controls |
| `public/` | All runtime assets and third-party notices |
| `art/` | Editable generators for characters, six fixed arenas, the Wildlands map, spell art, skill emblems and perk icons |
| `scripts/portable.mjs` | Standalone HTML packager |

The PNGs are checked in. To regenerate the programmatic artwork, use Python 3 with Pillow and NumPy and run these commands from the project root.

```sh
python3 -B art/sprites/build.py
python3 -B art/sprites/moth.py
python3 -B art/sprites/heroes.py
python3 -B art/sprites/dragon.py
python3 -B art/sprites/depths.py
python3 -B art/sprites/wildlings.py
python3 -B art/skills/emblems.py
python3 -B art/weapons/build.py
python3 -B art/bolts/build.py
python3 -B art/arena/paint.py
python3 -B art/arena/observatory.py
python3 -B art/arena/sanctuaries.py
python3 -B art/arena/wildlands.py
python3 -B art/perks/paint.py
```

The Wildlands map is a 2048 × 1536 PNG. Each pixel spans four world units on each axis. The four animated Wildlands variants use the base wisp and bat sheets from `art/sprites/build.py`. Two new looks for each enemy keep its original collision radius. Use `python3 -B art/sprites/wildlings.py --proof /tmp/wildlings.png` to generate a comparison sheet.

## Credits and licenses

The game develops the Boomerang concept from the supplied Spell Engineer proposal. OpenAI image generation produced the original night and dawn illustrations. The editable Python art sources above draw the pixel sprites, arenas, spell atlas, perk icons and skill emblems. The interface lettering, icons and combat effects are drawn in the source modules.

**Music** — Sound created four original instrumental tracks for the title (`moon.mp3`), campaign (`fight.mp3`), Sandbox (`eclipse.mp3`) and post-victory waves (`rift.mp3`).

**Effects** — The [Resonance bank](art/resonance/README.md) layers three new original Sound recordings with material from the earlier two Sound recordings. Its 297 playable variations use custom edits, filtering, mixing and in-game stereo placement. The book and recruitment sounds use three samples from Kenney.nl’s [50 RPG Sound Effects](https://opengameart.org/content/50-rpg-sound-effects) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Phaser and EventEmitter3 use the MIT license. Jersey 10, Silkscreen and Space Grotesk use the SIL Open Font License 1.1. See [third-party notices](public/NOTICES.txt) for the complete license texts and individual sample names.
