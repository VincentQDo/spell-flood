# Spell Engineer 1.6.0 performance

## Goal and how to measure it

The target is a 1920 × 1080 battlefield, at least 2,000 living enemies inside the camera and 60 FPS with full effects. One frame at 60 Hz takes about 16.67 ms. The browser and operating system can affect presentation, so measure on the intended hardware.

1. Use the production build. For the Windows edition, extract the entire folder and open **Spell Engineer.exe**. F11 or Alt+Enter requests fullscreen.
2. In **Settings → Graphics** select **Auto** or **GPU** and leave Reduced motion off. Enter **Legion 2K**. Look for **WebGL 2 · 1080p** below the minimap. **Software GL** identifies known CPU drivers such as SwiftShader. Canvas uses a different resolution.
3. Press **B** or click **Benchmark** and keep the window in focus. Run the test several times. Record the CPU, GPU, OS, driver, refresh rate and browser or desktop build. Try a cold start as well as repeat runs.
4. Check that the minimum in view meets the goal. Compare average FPS, 95th percentile frame time and frames over 33 ms. On a 60 Hz display, a steady result should be close to 60 FPS and 16.7 ms with very few long frames.

The test runs a separate Orin expedition at 37.5% zoom, rounded to 38% in the UI. It uses the Lightstorm preset, Chaos, Cataclysm and invincibility. A per-tick input script circles the center, dashes and uses Starfall and Nova. The original expedition resumes when the report closes. The benchmark samples completed game frames after a 1.5 s warm-up for 20 seconds of wall time. Durations include long frame intervals. The 60 Hz fixed-step loop limits catch-up to 100 ms per frame, so very slow renderers simulate fewer seconds of combat. The enemy count uses living enemy centers inside the view rectangle. The display HUD updates more slowly than the benchmark samples.

## Local verification

The Linux environment provided an Intel Xeon Platinum 8573C and four CPU cores of quota. Headless Chromium 156 exposed the SwiftShader software driver. **Physical GPU performance and Windows execution remain unverified.** The browser viewport was 1920 × 1080. The output column refers to the game framebuffer before display scaling.

| Output | Avg FPS | P95 frame | >33 ms | Enemies in view, min / avg / peak |
| --- | ---: | ---: | ---: | ---: |
| Auto, Canvas 960 × 540 | 57.1 | 23.2 ms | 24 | 2,461 / 2,991 / 3,238 |
| Forced WebGL 2, SwiftShader 1920 × 1080 | 4.6 | 342.8 ms | 92 | 2,462 / 2,951 / 3,111 |

These two release runs were taken consecutively without other automated tests running. The benchmark recorded 1,142 and 92 frames respectively. The WebGL test averaged 1.0 instanced draw calls per battlefield frame. Under concurrent test and packaging work earlier runs measured 51.8 FPS in Auto and 3.7 FPS in forced software GL. Treat the software results as coverage of the code paths. The 1080p 60 FPS target requires a separate physical GPU run.

WebGL 2 uses a custom instanced renderer alongside Phaser 3.90. Terrain, sprites, transparent spells, additive glows, trails and geometry share an ordered display list. The game uploads each cached image into a texture array as needed. It streams instance data to the GPU with a capacity of 24,576 quads per draw call. The full map is a separate texture. The DOM HUD and minimap are separate from these WebGL draw counts. Auto detects common software drivers and selects adaptive Canvas on them.

The simulation is independent of graphics quality. The automated camera test in `src/benchmark.test.js` checks each of 1,290 combat ticks, including the warm-up. The separate WebGL integration test checks initial fallback, renderer switching, a forced context loss and restore, continued combat, visible pixels and downloaded photo sizes.

## Reproduce from source

Run `npm ci`, `npm run bundle` and `npm run preview -- --port 3000`. In another terminal use the following commands. Set `PREVIEW` if the server URL differs. Set `CHROMIUM` to your installed browser executable where necessary.

```sh
npm test
npm run test:webgl
HEADED=1 GRAPHICS=gpu npm run test:legion
GRAPHICS=auto npm run test:legion
SOFTWARE=1 GRAPHICS=gpu npm run test:legion
```

Only the last command forces SwiftShader. The performance script checks the workload and render path. It does not set an FPS pass threshold on unknown devices. For desktop packaging and its platform-specific checks see [the desktop guide](../desktop/README.md).
