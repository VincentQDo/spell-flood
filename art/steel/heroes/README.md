# Spell Flood 2.7 · Heroes and equipment

These 29 review boards use the same pixel pieces, joints, grips and timing as the game. They stay outside the offline download. The boards use the project's original sprites, arena, Jersey 10 and Space Grotesk.

[Compare the original, 2.6 and 2.7](compare.png) · [Check phone sizes](phone.png) · [Review motion accents](accents.png) · [Attack and impact studies](../effects/)

![All fifteen equipped hero portraits](index.png)

## Reading the studies

Each **motion** board samples idle, walk, run, dash, skill, hurt, victory and defeat. Each **grip** board pairs carry and release in eight directions. Each weapon link shows the full 32-frame animation followed by a diagonal strike. The gold line marks the release frame, which follows a successful simulation event. At fast attack speeds, the game samples the sequence over a shorter interval.

| Hero | Movement and accents | Facing | Weapon sequences |
| --- | --- | --- | --- |
| Orin | [Slow hover with drifting stardust](orin-motion.png) | [Grips](orin-grips.png) | [Moonwell Rod](astrolabe.png) · [Noon Dial](sundial.png) · [Rift Quill](rift.png) |
| Briar | [Planted steps with leaves](briar-motion.png) | [Grips](briar-grips.png) | [Thistle Bow](longbow.png) · [Bramble Snare](briartrap.png) · [Hawk Talon](hawk.png) |
| Valka | [Heavy boots and embers](valka-motion.png) | [Grips](valka-grips.png) | [Dawn Maul](maul.png) · [Citadel](bulwark.png) · [Sun Glaive](glaive.png) |
| Yuzu | [Glide on shifting tails with petals](yuzu-motion.png) | [Grips](yuzu-grips.png) | [Blossom Fan](fan.png) · [Night Lantern](lantern.png) · [Dream Chime](bell.png) |
| Raik | [Springing steps and sparks](raik-motion.png) | [Grips](raik-grips.png) | [Storm Tonfa](tonfa.png) · [Thunder Drum](drum.png) · [Sky Needle](needle.png) |

The phone board projects the hero onto a 390 × 844 or 844 × 390 CSS viewport with the game's actual camera scale and minimum zoom compensation. View the PNG at its original size to judge readability. These are render studies. Check actual phone performance and touch feel separately. The grass and bats on the accents board provide a repeatable contrast check.

## Editing a loadout

1. Change the body pieces in [heroPieces.js](../../../src/heroPieces.js). They preserve the native pixel density of [hero.py](../../sprites/hero.py) and [heroes.py](../../sprites/heroes.py). The swatches live in [heroPixels.js](../../../src/heroPixels.js).
2. Draw the weapon relative to the grip in [heroEquipment.js](../../../src/heroEquipment.js). Update the matching accessory and arm placement in [heroRig.js](../../../src/heroRig.js). The animation timeline remains in [heroPose.js](../../../src/heroPose.js).
3. Check both the square UI portrait and the foot-anchored battle pose in [heroFrames.js](../../../src/heroFrames.js). The frame cache holds at most 144 tightly cropped tiles or 2 MiB of RGBA pixels. The game retains the previous motion metadata and skips the 20 superseded hero and loadout packs.
4. Run these commands from the repository root after installing the project's dependencies. The generator uses local Chromium or the browser selected by the CHROMIUM environment variable. It reads assets locally.

```sh
node --test src/heroPose.test.js src/heroRig.test.js src/moonwell.test.js
node art/steel/heroes/render.mjs
```

Use `HERO_SWEEP=1 node --test src/heroRig.test.js` to check clipping and grip occupancy in all 31,600 frames, including the second tonfa strike.

Append `--stress` to the generator command to cycle 12,000 cold equipment and pose changes through one WebGL context. This checks atlas reuse and the frame cache budget. It does not measure gameplay frame rate.
