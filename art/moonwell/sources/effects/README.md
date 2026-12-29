# Spell Flood • Effects

The 16 boards under `atlas/effects/sheets` show the silhouettes, timing and intended uses. The 101 transparent PNG strips under `strips` and `particles` supply 806 frames for a game prototype. All artwork comes from geometric drawing routines in `forge.py`. The generator uses no input images, external fonts or network resources.

## Rebuild

Use Python 3.10 or later with Pillow. Run these commands in this folder.

```sh
python3 -m pip install Pillow==13.0.0
python3 -B forge.py
```

The default output is `../../atlas/effects`. Pass another directory as the first argument to keep the prior export. The generator decodes each PNG, checks dimensions and verifies a transparent one-pixel border and nonempty content on every frame.

## Read the strips

Every effect and hero clip uses 128 × 128 cells. Every particle uses 24 × 24 cells. Read a single horizontal row from left to right, with no margins or gaps. Use a centered origin, nearest-neighbor sampling, straight alpha and normal blending. Each `catalog.json` animation gives its recommended `fps`, `durationMs`, `loop` and zero-based `previewFrame`. The boards number the first drawing 01. An outlined card on an effect sequence indicates the preview frame. A highlighted hero card marks a skill pulse.

For Phaser 3, pass the desired catalog record and your scene into these helpers. Adjust the base URL to match your asset folder.

```js
function preloadEffect(scene, clip, base = 'atlas/effects/') {
  const { id, file, frameWidth, frameHeight } = clip
  scene.load.spritesheet(id, base + file, { frameWidth, frameHeight })
}

function playEffect(scene, clip, x, y) {
  const { id, frames, fps, loop } = clip
  if (!scene.anims.exists(id)) {
    scene.anims.create({
      key: id,
      frames: scene.anims.generateFrameNumbers(id, { start: 0, end: frames - 1 }),
      frameRate: fps,
      repeat: loop ? -1 : 0
    })
  }
  const sprite = scene.add.sprite(x, y, id).setOrigin(...clip.anchor)
  if (!loop) sprite.once('animationcomplete', () => sprite.destroy())
  return sprite.play(id)
}
```

Call the first function during preload and the second after loading. The caller controls the lifetime of looping fields and particles. Pool frequently reused effects in a busy scene.

## Hero timing

The skill overlays are separate from the character animation. Use `placement` and the matching gameplay events to attach each layer. The full skill can span several passes of one strip.

| Hero | Strip timing | Placement |
| --- | --- | --- |
| Orin | 15 frames at 20 fps | Start Starfall at the caster. Its three pulses land at 0, 250 and 500 ms. A separate star core marks an impact. |
| Briar | 16 frames at 20 fps | Place one Thorn Rain layer at each of the five marks. The bow opens over the caster and thorns break at 550 ms. |
| Valka | 16 frames at 16 fps | Repeat Sunward once per second for three pulses. Trigger the separate flash at a cleared hostile shot. |
| Yuzu | 16 frames at 16 fps | Use the individual spirits at their moving positions for four one-second passes. The two-spirit orbit study shows one second of motion. Restarting that study each second would reset the orbit angle. |
| Raik | 20 frames at 20 fps | Match the three volleys at 0, 350 and 700 ms. The contact strip groups strikes in frames 0–6, 7–13 and 14–19. |

These are standalone art assets. The sample integration leaves damage, positioning and skill logic in the game.
