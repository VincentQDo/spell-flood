# Boss workshop

Use the editor on the computer running the source project. For phone play, open [Oathbreaker](https://spell-flood.vercel.app/?boss=knight) or [The Ash King](https://spell-flood.vercel.app/?boss=king) directly. Those practice fights use the published sizes.

### Start on your computer

From the project folder, use Node 24. Run `npm ci` the first time, then `npm run editor`. Once the address prints, paste `http://127.0.0.1:4174/admin` into that computer’s browser. If the port is busy, use `npm run editor -- --port 4175` and change the port in the address to match. Stop with Ctrl+C.

The editor runs in its own local process. It accepts direct loopback requests only, rejects proxy headers and never registers the offline worker. No editor page or editor settings ship with the game, the LAN server or the offline app. Keep this process off tunnels and reverse proxies.

### Test a boss in one minute

1. Pick a boss and map region. Use **Game view** for the normal 1280 × 720 camera scale or **Inspect** for a close look. Drag Orin or the boss to move them.
2. Try **150%**. Toggle **Shot hitbox** to compare the mint target with the sprite. The gold circles show where Orin and the boss touch. Changing the drawing leaves contact damage distances alone.
3. Pick a windup or attack, pause and step through the frames. Turn **Face left** off to see the other direction. Click the map to aim a bolt from Orin. A hit freezes the frame and marks the bolt’s first contact. **Fire test bolt** aims straight at the boss. Try grazing a helmet, firing into open air, and putting a pillar between them.
4. Select **Fight at this size**. A separate tab starts an invincible solo fight at the saved size in the central plaza. Move, dash, switch bosses or edit the build in Presets. The solo fight uses normal combat animations. The editor’s map, placement and frozen pose stay in its tab.

### Keep or share sizes

The two percentages are saved separately in this browser on this local address. **Reset size** restores the selected boss. Open a new fight after changing the sliders. **Export sizes** downloads both values as `bossSizes.json`. To propose these sizes for everyone, replace [src/bossSizes.json](../src/bossSizes.json) with that file, run `npm run ci` and submit the change for review. Exporting never writes to the source or deploys a build.

### How the hit test works

Each pose has its own set of solid pixel rows. The shot head sweeps from the last position to the next one. The first solid contact counts, including equipment, a cape or a raised hand. Transparent holes, the portal, detached spell effects and the fading shot trail cannot score hits. Walls still block shots. The same data drives the overlay, the test bolt and combat. The small contact circles keep dodging independent of the new target area.

Run `npm run test:bosses` for combat checks. Run `npm run test:editor` with a Chromium browser available at `/usr/bin/chromium` or set `CHROMIUM` to its path. When the boss drawings change, regenerate the rows with `python3 scripts/boss-masks.py` using Python 3.10+ and Pillow. Changes to size alone need no regeneration.
