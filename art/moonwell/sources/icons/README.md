# Spell Flood • Icons

Each upgrade and weapon has a 64 × 64 menu seal and a 48 × 48 transparent glyph for compact layouts. The 98 horizontal strips under `atlas/icons` contain 784 individual frames. The eight labeled sheets show the rank limits, owner, appearance and timing of each choice.

## Choose the right strip

The `menu` and `hud` folders both contain `modifiers` and `weapons` directories. Filenames match the game IDs, for example `menu/modifiers/fork.png`, `hud/modifiers/toxin.png` and `menu/weapons/astrolabe.png`. The catalog maps each ID to its display name. The 34 modifier pairs specify `rarity` and `maxRank`. The 15 weapon pairs identify their owning hero through `actor`.

| Border | Meaning |
| --- | --- |
| Cut corners in sea glass | Normal upgrade |
| Four purple points | Rare upgrade |
| Gold wings and a crown | Unique upgrade |
| Silver octagon with colored stones | Weapon in the matching hero’s armory |

The menu shows tier with outline and color together. Rank caps and current ranks stay separate so the same drawing works on cards, in the build panel and in the pause menu.

## Play the cue

The first cell is a quiet icon. On selection or rank gain, play cells 0 through 7 once at 16 fps and return to cell 0. Each step lasts 62.5 ms. The reflected light peaks on cell 4, at 250 ms. Keep the pointer target fixed throughout the lift. For reduced motion, hold the first cell and mark selection with a persistent outline or check.

For a browser UI, use the strip as a background on a decorative element inside a labeled button. Add the `chosen` class on selection and clear it on `animationend`.

```css
.spell-icon {
  --size: 64px;
  display: inline-block;
  width: var(--size);
  height: var(--size);
  background: var(--strip) 0 0 / 800% 100% no-repeat;
  image-rendering: pixelated;
}
.spell-icon.compact { --size: 48px; }
@media (prefers-reduced-motion: no-preference) {
  .spell-icon.chosen { animation: spell-shine 500ms steps(8, end); }
}
@keyframes spell-shine {
  to { background-position-x: calc(-8 * var(--size)); }
}
```

```html
<button type="button">
  <span aria-hidden="true" class="spell-icon"
        style="--strip:url('atlas/icons/menu/modifiers/fork.png')"></span>
  Fork
</button>
```

## Rebuild

Run these commands from this directory in a Python 3.10+ environment.

```sh
python3 -m pip install Pillow==13.0.0
python3 -B build.py
```

The generator writes `../../atlas/icons`, decodes the results, checks dimensions and verifies all eight frames differ and have transparent margins. It requires no network connection or installed font files once Pillow is available.

The supplied `symbols.json` snapshots Spell Flood’s own paths and upgrade data from `src/icons.js`, `src/modUI.js`, `src/modifiers.js` and `src/weapons.js`. The Python weapon drawings in `armory.py` come from the game’s `art/weapons/build.py`. This pack adds cut metal borders, gemstone shading, hand-positioned details in `detail.py` and selection animation. To refresh the data from a checkout with the same game catalog, run `python3 -B sync.py /path/to/spell-engineer` before building. The sync script updates this folder’s snapshot only.
