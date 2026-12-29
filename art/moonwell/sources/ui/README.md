# Spell Flood • Pixel interface kit

This reference pack contains 99 transparent sprite strips, seven labeled design boards and three portrait layouts. The layouts illustrate possible mobile controls. They do not demonstrate features in a running build.

## Rebuild

Use Python 3.11+, Pillow 10+ and NumPy. Run `python3 -B hud.py` from this folder. Leave the sibling `world/lands.py` in place. It generates the terrain for the phone studies. The generator draws all art directly from code. It reads no images. The board and layout labels use DejaVu Sans when available. Each game sprite is free of baked lettering.

## Load a strip

Read `atlas/ui/catalog.json` and resolve each `file` relative to its folder. The entries with `kind: "sprite"` store a single horizontal row of RGBA poses. Leave the transparent padding intact. Start at frame 0, with no spacing, and sample at integer coordinates with nearest filtering. The crop origin is `frameIndex * frameWidth, 0`. If present, `inset` gives the safe text margins in left, top, right, bottom order.

| Mode | Behavior |
| --- | --- |
| tap | Frame 0 rests. Animate to `press` on touch, hold, then play from `release`. Cancel to frame 0. Move a button label down three pixels while pressed. |
| loop | Play at the catalog frame rate while active. Hold frame 0 when motion is reduced. |
| once | Trigger once and remove or transition to the persistent state. Hold Heart Lost frame 11 for a missing heart. |
| meter | Select by value. Use `fps` for previews only. |
| direction | Movement pad frame 0 rests. Frames 1–12 run clockwise from right in 30° increments on a screen with positive Y downward. |
| hint | Play the drag demo while combat is paused. End immediately on an actual touch. |

## Drive the meters

- **Experience and cooldowns** use frames 0–15 from empty to full. Keep frame 15 for ready. Align the idle 52 × 52 skill two native screen pixels below its ring at 2× scale. Show the separate ready flash once.
- **Boss health and surge** run from full to empty. Use `round(15 * (1 - healthFraction))` for health or `3 * (5 - wavesLeft)` for the five-wave bonus. Clamp to 0–15.
- **Ranks** use one frame for each count from 0 through `rankCap`. Match the modifier and its cap. Normal supports 5, 8 or 10. Rare supports 1, 3 or 5. Unique supports 1.
- **Reward frames** pair one, two or three diamonds with mint, violet or gold. Treasure and Boss Relic carry a chest and jewel. Give each card a readable live label. Include a numeric rank and keep the color-independent marks visible.

Preview `sheets/mobile.png` for compact layouts. The three native 420 × 822 studies sit in `mobile/`. Use the device safe area and a minimum 44 CSS pixel target when adapting these studies to the game. Keep movement and ability targets separate and mirror the controls together.
