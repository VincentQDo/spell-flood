# Moonwell encounter art

## Production map and enemies

The 8,192 × 6,144 world still uses four combat units per ground pixel. The terrain generator calls the original Moonwell painters for all 15 periodic materials, with climate weights across borders. Six prop families per region use the existing placement mask or fixed sites. Shrines remain separate from the background. The combat map, Fast software batch and map UI all sample the same 2,048 × 1,536 PNG.

Run `OPENBLAS_NUM_THREADS=1 python3 -B art/arena/wildlands.py` from the repository root to redraw it. This needs the existing Python art tools, Pillow and NumPy. No terrain generation runs in the browser.

The shrine center remains the exact 185-unit activation circle. Bases and auras share the same pixel anchor. A broken ring and four progress diamonds mark a dormant Vesper Well. A complete ring marks an available reward. A check marks a claimed shrine. With reduced motion, the aura and pointers hold still.

| Region | Existing enemy role and visual | Rehearsal only |
|---|---|---|
| Thornveil | Bat → Briar Guard, brute → Charging Treant, wisp → Sporecap | Crownroot Hart |
| Glimmerfen | Bat → Glass Skater, mage → Fen Illusionist, wisp → Lightning Wisp | Opal Basilisk |
| Cinder | Bat or wisp → Coal Beetle, brute → Lava Golem or Firebound Knight | The Crucible |
| Sunpetal | Bat → Lantern Moth, brute → Snapbloom, wisp → Bloom Spirit | Sunpetal Matron |

Enemy identity and `homeland` determine the skin. The optional integer ranges from 0 through 4 and records the spawn region. The Moonwell uses a deterministic mix of visitors. Old campaign enemies without the field retain their legacy sprite. Sandbox continues to rebuild the transient packs when loading an expedition. Its boss entry and health are saved separately. Champion art never replaces an elite badge.

The hot loops in `worldArt.js` and `crowd.js` choose the same four 120 ms travel poses as individual actors. Full and WebGL reuse mirrored crowd sheets. The software renderer caches pixel spans per zoom and output size. Attacks use the remaining four cells with nonuniform holds. The detached defeat queue retains only position, facing, clip and time data. The normal cap is 36 and the dense or Fast cap is 12. Boss deaths can displace the oldest entry. Kill registration, rewards and victory are immediate.

## Existing boss timings

Afterglow uses 28 poses for each action. Charge progress uses distance to the locked endpoint. The Ash King lowers his hands as Meteor Rain ends. Transformation crests share the phase clock and are suppressed by reduced motion. The last sparks of a defeat can outlive the body. All damage, warnings and XP still follow the simulation.

| Actor | Live clips | Studies |
|---|---|---|
| Oathbreaker | Arrival, movement, shield windup, Sundering Arc during charge, phase change, recovery and defeat | Shield Flare |
| Ash King | Arrival, movement, windup, Meteor Rain on circle release, phase change, recovery and defeat | Crown Orbit |
| Eclipse Moth and Thunder Wyrm | None in the campaign or sandbox | All eight poses each |

For live charge lanes the exact H01 rectangle starts at (12,75) with width 168 and height 42. Only the warning cells decorate the locked path. The procedural rails, chevrons, projectile fans, impact circles, attack cues at the screen edge and special enemy markers remain authoritative. After launch only the charging body carries a solid contact boundary. A spent circle has a fading segmented outline after instant damage. The phase cue waits for a free movement state. Loading below half health does not trigger it again.

## Studying future fights

Open [the isolated rehearsal](../art/moonwell/rehearsal.html) in a browser or visit `/art/moonwell/rehearsal.html` on the Vite development server. This is a disposable study with a fixed local coordinate system. It uses the authored art and hit shapes and has no campaign or sandbox code. The arena position menu lets you inspect clipping at four corners. Drag the hero probe or walk with WASD. The arrow buttons step through pose boundaries. The two signature buttons jump to their windups.

Regenerate the local, server-free catalog with `node scripts/rehearsal-data.mjs` after changing the source clips or hit shapes. Exercise the simulation bindings with `node --test src/encounterPoses.test.js`. Run `node tests/rehearsal.mjs` to check the study at 390 × 844, 844 × 390 and 1,280 × 900. The browser test serves the study from memory, checks all eight patterns at 719, 720, 899 and 900 ms and checks that two storage sentinels survive the session.

### Candidate walking routes

For these studies only, the scale is 2.5 world units per local pixel. The hero radius is 5.2 local pixels. At 355 world units per second the hero can walk about 102 local pixels during the 720 ms warning. Coordinates below are local to the unrotated 192-pixel telegraph cell. Hero clearance includes both edges of a gap.

- **Eclipse Moth**. Follow the opening between the Lantern Moths. In H03 move along x = 96 from y = 100 toward y = 130. The narrower end has about 8.3 pixels of perpendicular clearance to either ray, leaving 3.1 pixels beyond the hero radius. Avoid the innermost tip, where the gap becomes too small. H04 turns the opening by 45 degrees. Move toward the new opening, then out through the annulus. A point 60 pixels down the center of the rotated opening sits about 42 pixels from either radial edge. Test whether the bright tips communicate the reduced clearance near the first apex before committing to a wave-five encounter.
- **Thunder Wyrm**. For H05 walk from (96,96) to (96,120). The centerline separation is 24 pixels, larger than the combined 14.2-pixel beam and hero radius. H06 leaves the space between the lower branches open at (96,125), about 35 pixels from each branch. Wait for the dashed recovery at 900 ms before doubling back across either branch. Both branches cease together in the current study. Decide if staggered release needs independent timing and art before designing that attack.

Corners can cut off the intended route. Before any fight becomes playable, select an inward opening and check the full walking corridor against the map edge, other enemies and other live hazards. The isolated routes establish geometric clearance only. Promotion would also require a spawn schedule, balance pass, edge markers, champion rules and save migration review in `campaign.js`, `sandbox.js`, `wildlands.js`, `arrivalArt.js`, `battleSave.js` and `expeditionSave.js`.
