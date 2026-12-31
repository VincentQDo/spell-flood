# Moonwell Rod contact sheets

Run `node scripts/evolution-guide.mjs` from the repository root with Chromium available at `/usr/bin/chromium` or the `CHROMIUM` environment path. This starts a temporary loopback Vite server and renders the game with a fixed seed and 60 Hz clock. The sheets stay outside the game download.

The original star at 117 ms is the left-hand control. The other columns show the selected evolution at 17, 117 and 317 ms. Each panel is a 320 × 226 crop from a 320 × 568 game frame at native scale. The first row uses the opening ranks and cast four. The other rows use 200 enemies on cast twenty with Fork, Echo, Chain, Recall, Blast, Velocity, Moon Gate, Twin Comet, Crown and a cosmetic. The last row holds motion steady and fades the mark.

The arrow aims from upper left to lower right. The charge starts from the right and crosses the center, while the Corruption pool covers the lower left. Move up out of the intersection and keep away from the pool. These are staged cues for readability checks. No touch input or survival rate is measured here.

| Sheet | Shape to track |
| --- | --- |
| [Starcaller](starcaller.png) | Descending diamond and radial rays |
| [Stormweaver](stormweaver.png) | Connected zigzag strokes ending on the last valid body |
| [Voidbinder](voidbinder.png) | Inward chevrons with open center |
| [Pyromancer](pyromancer.png) | Coals at the fire patch |
| [Frostkeeper](frostkeeper.png) | Six broken spokes of a snowflake |

The effect drawings in `src/evolutionArt.js`, scene direction and sheet layout are original Spell Flood work under the repository's terms. The renderer uses the game's existing terrain, sprites and fonts under their existing licenses. See the project credits and [audio notes](../../resonance/README.md). No new third-party source art or samples were imported for these effects.
