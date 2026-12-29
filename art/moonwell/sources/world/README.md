# World art

Run `python3 -B lands.py` with Python 3.11+, Pillow and NumPy. DejaVu Sans is used when present for reference captions. All sprites are authored from primitive shapes and deterministic fields. The default destination is `../../atlas/world`.

- Use `catalog.json` as the file index. File names are relative to its own directory.
- Sprites use straight alpha. `anchor` is the ground contact in source pixels from the top left. For Phaser, use `setOrigin(anchor[0] / frameWidth, anchor[1] / frameHeight)`. World art follows the game's terrain scale of four world units per source pixel.
- Shrine and encounter effects are eight-frame horizontal sheets at 10 fps. Use the same origin as `overlayFor`. Leave the base below the transparent effect. Hide the effect for reduced motion.
- Each 64 × 64 terrain tile repeats on both axes. Tile palettes match the illustrated clearings.
- Regional scenes are enlarged three times from 448 × 256 hand-composed references. Large edge objects are scenic framing. Keep live battle lanes open.
- The two illustrated map references share the 2.3 shrine centers. On the 1536 × 1152 render, the four outlying markers are centered on (384,288), (1152,288), (384,864), (1152,864). The Moonwell center is (768,576). The bridges, pathways and rivers represent art proposals.
