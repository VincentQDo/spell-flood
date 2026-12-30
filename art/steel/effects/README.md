# Spell Flood 2.7 • Combat studies

Use **[the paired strike sheet](melee-pair.png)** and **[the paired wake sheet](ranged-pair.png)** first. Each tile compares Canvas 2D on the left and WebGL 2 on the right. The strike pairs sample 0%, 44% and 76% of the cosmetic lifetime. The flight pairs show signature, awakened at full ranks and reduced motion. The script rejects an empty GL tile, unbalanced transforms or a GL error. Check the contour by eye as the two renderers antialias differently.

| Hero | Attack study | 390 × 844 study |
| --- | --- | --- |
| Orin | [Moonwell Rod](astrolabe.png) | [Scene](phone-astrolabe.png) |
| Orin | [Noon Dial](sundial.png) | [Scene](phone-sundial.png) |
| Orin | [Rift Quill](rift.png) | [Scene](phone-rift.png) |
| Briar | [Thistle Bow](longbow.png) | [Scene](phone-longbow.png) |
| Briar | [Bramble Snare](briartrap.png) | [Scene](phone-briartrap.png) |
| Briar | [Hawk Talon](hawk.png) | [Scene](phone-hawk.png) |
| Valka | [Dawn Maul](maul.png) | [Scene](phone-maul.png) |
| Valka | [Citadel](bulwark.png) | [Scene](phone-bulwark.png) |
| Valka | [Sun Glaive](glaive.png) | [Scene](phone-glaive.png) |
| Yuzu | [Blossom Fan](fan.png) | [Scene](phone-fan.png) |
| Yuzu | [Night Lantern](lantern.png) | [Scene](phone-lantern.png) |
| Yuzu | [Dream Chime](bell.png) | [Scene](phone-bell.png) |
| Raik | [Storm Tonfa](tonfa.png) | [Scene](phone-tonfa.png) |
| Raik | [Thunder Drum](drum.png) | [Scene](phone-drum.png) |
| Raik | [Sky Needle](needle.png) | [Scene](phone-needle.png) |

## Reading the plates

- Each ranged study samples release at 0%, 28%, 56% and 84% of 130 ms, all eight flight frames, four full-rank frames and four contact frames across 180 ms. The loaded impact strip is included. [All 144 combinations](elements.png) and [grayscale at 37.5% and 75%](grayscale.png) isolate the head and trail treatment.
- Each close-range study shows the base shape in three detail modes. Teal dashes trace the collision volume around the hero pivot. Damage resolves at contact. Twelve frames sample the awakened finisher as it fades. The last row compares reverse Fork, Frostfire, bright ground and a crowded Fast view.
- [Eight directions](directions.png) covers 48 combinations of stance and footprint. [Pressure and timing](pressure.png) compares first and second beats, awakening, a charged dash or Counterstrike and a staged Ash King warning.
- [Layering a strike](combinations.png) isolates ten combinations from the real training simulation, over quiet and crowded backgrounds. The Phantom Trail rings mark the delayed areas. Frame selection and annotations are in the script.
- Phone scenes use a 0.48 scale, a real first strike or eighth simulation tick of an awakened volley, one equipped pose and 100 static background sprites. The ground, warning and crowd arrangements are staged to compare readability across weapons. Measure device performance separately in Sandbox.

## Reproduce

Run `npm ci` once, install a Playwright Chromium browser if needed, then run `node scripts/steel-effects.mjs` at the repository root. Set `CHROMIUM` to override the browser path. WebGL 2 is required. Browser requests are fulfilled from local files. Run `node --test src/weaponFx.test.js src/spellFusion.test.js src/combatFeel.test.js src/combatFx.test.js` for the associated checks.

These original studies use Spell Flood’s character rig, arena, sprites and Moonwell atlas, with Jersey 10 and Space Grotesk from the project's Fontsource dependencies. The reference PNGs and script live outside the shipped offline game.
