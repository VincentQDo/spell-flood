# Spell Flood • Motion atlas

A visual development library for Wings over the Moonwell, based on the 2.3 game. The art and movement are proposals. The battle compositions use illustrative combat values. The live game, saves and balance are unchanged.

## Review the art in Forgejo

[Motion reel](motion.mp4) · [Heroes](atlas/heroes/plates/00-turnarounds.png) · [Weapons](atlas/loadouts/plates/00-release.png) · [Projectiles](atlas/bolts/plates/00-fusions.png) · [Effects](atlas/effects/sheets/00-vfx-collection.png) · [Interface](atlas/ui/sheets/mobile.png)

[World](atlas/world/scenes/world-map-labels.png) · [Enemies](atlas/mobs/plates/00-bestiary.png) · [Bosses](atlas/bosses/plates/00-encounters.png) · [Warnings](atlas/hazards/plates/00-telegraphs.png) · [Portrait encounters](atlas/encounters/00-escape-routes.png) · [Concept paintings](concepts/)

This directory can merge independently of [Spell Fusion #21](https://git.bitsrate.com/vinceqdo/spell-flood/pulls/21). That PR contains the game-side 2.3 APIs referenced by the implementation plans. Keep the source library outside `public/` so that reference art stays out of production builds and the offline cache.

Run `node art/moonwell/sources/verify.mjs` from the repository root to check PNG grids, catalog coverage, clip origins and playback timing. To generate standalone downloads from the tracked art, run `node art/moonwell/sources/compile.mjs` for the portable viewer or `python3 -B art/moonwell/sources/export_frames.py` with Pillow for the individual PNGs. These outputs live one level up in `art/`. The repository keeps the original strips to avoid duplicating their pixels as archives.

## Start here

From a checkout, open **art/moonwell/index.html** in your browser. If you downloaded a ZIP, extract its contents first. Use the collection tabs along the top. On a phone, swipe the tab row sideways. The viewer runs locally. Keep the folders together so image links resolve.

1. Open Heroes and select a character. Switch among eight directions with the compass. Switch to Skill to layer the matching magic behind the pose.
2. Open Loadouts to compare three weapon techniques for each hero. The release cue in the caption is counted from one.
3. Pause and drag the timeline, or tap a thumbnail. Onion skin shows the preceding pose. A grid and a light background help reveal alpha edges.
4. In Projectiles, choose a weapon and a recipe separately. Each shot holds one combined identity across its eight frames.
5. In Warnings, watch the phase indicator change from warning to active to safe. In Interface, scrub cooldowns, health, rank and touch controls. The viewer cycles through all values for inspection.
6. Boards brings the presentation sheets together. Concepts holds the original high-resolution paintings. Encounters puts the sprites together in five portrait battle studies.

Space toggles playback. The left and right arrow keys step through poses. The viewer loops clips for review, including one-shot attacks. Save a strip with **Strip PNG** or retrieve the original file from the corresponding folder. In browsers that restrict canvas export from local files, use the standalone Spell-Flood-Frame-Viewer.html for **Save frame**. Export returns the original cell, without onion skin, the preview background or other layers. The portable viewer omits the large boards and concept paintings. The separate loose-frame ZIP holds the same poses as individual files.

## What is in the pack

There are 1,293 PNGs including 1,100 transparent strips containing 11,851 animation cells, 93 labeled boards and 20 concept sheets. The other 80 PNGs include 50 world sprites, 15 terrain tiles and 15 scenes. Frame counts include held poses and repeated phases. The concepts are illustration references, with flexible spacing and details. The native sprites are drawn separately on fixed grids.

| Collection | Strips | Frames | Subject |
| --- | ---: | ---: | --- |
| heroes | 360 | 4,584 | Orin, Briar, Valka, Yuzu and Raik. Nine actions in eight directions per hero. |
| loadouts | 120 | 1,920 | Fifteen weapon-specific attacks, each with eight facings and a release cue. |
| bolts | 240 | 1,920 | Fifteen weapons × sixteen recipes. Signature, elemental and fused shots. |
| effects | 101 | 806 | 42 combat and environment cues, 11 skill layers and 48 six-frame particles. |
| mobs | 32 | 256 | Twelve pack creatures and four champions, with travel, attack and defeat poses. |
| bosses | 32 | 256 | Oathbreaker, Eclipse Moth, Thunder Wyrm and Ash King. Eight sequences each. |
| hazards | 8 | 64 | Two warnings per boss, with proposed geometry and hit windows. |
| world | 10 | 80 | Shrine and world event overlays. The five regions also have tiles, props and scenery. |
| ui | 99 | 1,181 | Touch feedback, health, gauges, rewards, sigils, controls and ranks. |
| icons | 98 | 784 | All 34 modifiers and 15 weapons at two display sizes. |
| Total | 1,100 | 11,851 | All strips are single-row RGBA PNG files. |

## Animation notes

Use the character's foot pivot at (48, 75) in each 96 × 96 cell. Keep the same untrimmed pivot through every stride, leap and recoil. Generic hero attacks are silhouette studies. Use a matching loadout strip for weapon-specific actions, especially Valka's maul, shield and glaive. The loadout clips use the same pivot. Use a separate gameplay collider. For projectiles, place the head pivot at (96, 24) in the 120 × 48 cell and rotate the sprite from its right-facing baseline. The trail does not enlarge the collision area.

The hero study uses 12 frames for idle, 12 for walk, 16 for run, 10 for dash, 12 for attack, 8 for hurt, 16 for victory and 12 for kneel. Skill lengths vary. Each weapon study has 16 frames. Frame indices below and in JSON start at zero.

| Skill | Cells and rate | Synchronization |
| --- | --- | --- |
| Orin • Starfall | 15 at 20 fps | Ring accents at 0, 5 and 10. Place the star core at impact. |
| Briar • Thorn Rain | 16 at 20 fps | The bow stays with Briar. The rain hits on 11 at the marks. |
| Valka • Sunward | 16 at 16 fps | Repeat three times. Spawn deflection at the intercepted shot. |
| Yuzu • Foxfire | 16 at 16 fps | Repeat four times. The combined orbit is a preview. Two spirits are provided separately. |
| Raik • Tempest | 20 at 20 fps | Accents at 0, 7 and 14. Put the contact layer on the target. |

Treat timing as presentation. Keep existing gameplay events authoritative. Move characters and the camera on every rendered frame, independently of the drawing cadence. Preserve normalized stride phase across direction changes. Use elapsed time for animation. Keep activation and damage independent of frame counters. Test phone readability, draw order and actual GPU memory before adopting the pack.

The selected frames in the loadout notes correspond to the main strike. Tonfa and drum include a first beat before the main strike. The strips demonstrate poses, timing and effects. Existing weapon rules still decide how many projectiles actually fire.

## Files for artists and developers

- **library.json** indexes the entire gallery. Paths are relative to this folder.
- **atlas/*/catalog.json** indexes each group relative to that group's folder. The per-group files include notes, timing, modes and applicable IDs. The mobs, bosses and hazards groups include **frames.json** with variable pose times. Hazards have proposed local geometry and active intervals.
- **runtime.json** contains only animation keys. It normalizes anchors to Phaser origins, and records per-cell time in milliseconds, dimensions and segment indices. Use this manifest to avoid mixing pixel pivots and normalized source anchors.
- **sources/phaser.mjs** provides a small optional Phaser 3 loader and elapsed-time player. No module imports the full gallery into the game.
- **sources/** holds the sprite generators and additional guides for effects, icons, world art, UI and the reel. **concepts/** holds the 20 original AI-generated visual studies. The illustrations are not used as sprite source art.

### Trying a clip in Phaser

Serve the atlas folder as a static asset directory, import the manifest in the project or fetch it before constructing the scene. The following Vite example assumes the helper and JSON are next to your scene module in the indicated relative paths, with the art root served at `/art/`. In a real build copy the selected PNGs only, preserving their paths.

```js
import clips from './runtime.json'
import { queueClip, makePreview } from './sources/phaser.mjs'

const key = 'heroes/Orin/Run-SE'

export class PosePreview extends Phaser.Scene {
  preload() {
    queueClip(this, clips, key, '/art/')
  }
  create() {
    this.run = makePreview(this, clips, key, 160, 180)
    this.startMs = this.time.now
  }
  update(time) {
    this.run.seek(time - this.startMs)
  }
}
```

For a pack creature, use the option `{ segment: 'travel', loop: true }` or `{ segment: 'attack', loop: false }` with makePreview. For UI meters use `image.setFrame(index)` driven by the current value. See **sources/ui/README.md**. Use nearest-neighbor texture filtering and keep the ability hit area stationary.

Load only the selected hero, equipped weapons, active biome and nearby enemies. Keep a small pool for impact cues. Do not preload every strip or add the concept boards to the mobile cache. This pack has no live device performance benchmark.

### Rebuild from the pack root

The included PNGs and HTML work without installing these tools. For regeneration use Node 22.15+ and Python 3.11+ with Pillow and NumPy. Sheet rendering uses Playwright with Chromium, DejaVu fonts, and FreeType with WOFF2 support. The optional silent reel uses FFmpeg with libx264. The scripts write to the atlas and replace matching generated files. Keep any hand edits elsewhere.

```sh
node sources/heroes/build.mjs
node sources/bolts/build.mjs
node sources/boards.cjs heroes loadouts bolts
python3 -B sources/mobs/field.py
python3 -B sources/bosses/rituals.py
python3 -B sources/hazards/signals.py
python3 -B sources/effects/forge.py
python3 -B sources/world/lands.py
python3 -B sources/ui/hud.py
python3 -B sources/icons/build.py
python3 -B sources/encounters/encounters.py
node sources/compile.mjs
node sources/runtime.mjs
python3 -B sources/export_frames.py
python3 -B sources/reel/motion.py
```

The compile script writes the local index, library and a standalone viewer beside the pack. The exporter writes a separate ZIP and verifies each decoded PNG against its source cell. The reel also goes beside the pack. The boards script uses Playwright's Chromium by default. Set CHROMIUM to an installed executable path if desired.

### Art and credits

The concept paintings were generated for Spell Flood using OpenAI image generation. The sprite studies and boards use original drawing code and the project's existing visual language. Projectile heads use the Spell Flood 2.3 fusion renderer. The upgrade paths and weapon shapes use the project's icons and armory drawings. See **sources/icons/README.md** for their in-project sources. No third-party game artwork or music is included.

Jersey 10 and Space Grotesk are supplied under the SIL Open Font License. The license texts are in **fonts/**. Some rendered reference labels also use DejaVu, available separately. No external requests are needed to use the viewer.
