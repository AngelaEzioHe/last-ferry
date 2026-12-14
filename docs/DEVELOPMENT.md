# Development

[简体中文](../README.md) · [English home](../README.en.md) · [Player guide](PLAY.md)

Tested with Node.js 24.15, Blender 5.3 and Chrome on Apple Silicon. The generated assets are included. From the project root, run the following commands for development.

```sh
npm ci
npm run dev
```

Open [the local preview](http://127.0.0.1:5173/). Free port 5173 before starting Vite. The automated tests expect port 5173. Node dependencies are needed to develop and rebuild. The game uses no external model, texture or audio downloads.

```sh
npm run verify
npm run build
```

The build checks model files, colors and joints, type-checks TypeScript, builds the Vite site and inlines a standalone copy. For the web edition, [the Pages workflow](../.github/workflows/build.yml) stages `index.html`, `assets/`, `models/` and `LICENSE.txt` from `dist/`. For offline play, share **dist/Last-Ferry.html** alone. Vite reports a large JavaScript chunk because the standalone packager uses a single bundle. The development test hook is excluded from production.

### Development overlay

During play, press F3 or Backquote for live frame statistics. Shift with either key toggles a frozen free camera. Drag to look, use WASD to fly, Q/E to descend or ascend and the wheel to change speed. Press F3 to close. Alt+C copies a report and Alt+H collapses the panel. See the [Chinese walkthrough](DEBUG.md). The overlay only loads on the development server. It does not require the test hook.

After building, keep the development server running and run `npm run test:debug` to test controls, frozen state, rendering totals and isolation in both production editions. Local evidence goes to `tests/results/f3/`.

### Blender workshop

[Harbor.blend](../blender/Harbor.blend) is an editable model library with 73 collections and 147 mesh datablocks. The town is assembled in TypeScript. The library contains 55 environment and prop exports, 12 handheld items and six articulated characters. The five infected share a joint scheme with distinct clothing, proportions, movement and behavior. Select a collection in the Outliner and frame it to inspect the smaller models.

**Save manual edits separately before regeneration.** Running `npm run assets` replaces the generated blend, manifest and GLBs in a separate background Blender process. The launcher uses the macOS application path or an executable named blender on PATH. Set the BLENDER environment variable to override it. Run `npm run build` again to include regenerated assets in the release.

- [build.py](../blender/build.py) defines modelling helpers, core harbor assets, materials, export and the workshop entry point. Its modules share those definitions.
- [districts.py](../blender/districts.py) generates the town kit. [equipment.py](../blender/equipment.py) creates the inspection models. [humans.py](../blender/humans.py) and [costumes.py](../blender/costumes.py) produce local joint hierarchies, faces and clothing.
- Preserve model and joint names. Export individual assets with the root at the origin, Y up and fronts toward positive Z. The Python helpers convert from game coordinates. Material names end in six hexadecimal color digits. L marks emission and P marks repaintable surfaces.
- [manifest.json](../public/models/manifest.json) lists every exported model. The game adds procedural surface wear, wetness and lighting at runtime.

### First-person arms

The 74th asset, [FirstPerson.glb](../public/models/FirstPerson.glb), has its own [Blender project](../blender/FirstPerson.blend). The harbor generator leaves this pair alone. To generate a separate candidate from [first_person.py](../blender/first_person.py), run the following in the repository root with Blender on PATH.

```sh
blender -b --factory-startup --python-exit-code 1 -P blender/first_person.py -- tests/results/arms-workshop
```

Back up edits before copying the reviewed blend and GLB into `blender/` and `public/models/`. Keep the grip at the origin and the barrel pointing down camera-space −Z. Each arm needs its own skinned mesh, contact colors and named material slots. [The material](../src/graphics/gloveMaterial.ts) combines the slots into one draw per visible hand. [The pose controller](../src/graphics/firstPerson.ts) reads movement, light level and interaction progress. It estimates reach from the target footprint and shoulder position. Fingers do not use per-triangle collision.

With the development server running, use `node tests/first-person.mjs` for the bilingual setting, draw isolation, beam direction, movement, interaction, cancellation and resets. Screenshots go to `tests/results/first-person/`.

### Tide Mart

[TideMart.blend](../blender/TideMart.blend) is a separate editable shop assembly. The [generator](../blender/tide_mart.py) takes a destination directory and writes the blend and one linked-mesh GLB. The harbor generator keeps the manifest entry and leaves the pair in place. See the [environment art guide and budgets](TIDE-MART.md) for print UVs, material prefixes, collision and performance checks. Run `node tests/tide-mart.mjs after` after building with the development server running. To record a continuous walk and pickup, run `node tests/tide-walk.mjs` with ffmpeg installed.

### Code map

Start at [main.ts](../src/main.ts). The modules below live in `gameplay/`, `world/`, `graphics/`, `audio/` and `ui/` under `src/`.

| Module under src | Responsibility |
| --- | --- |
| main, game | Boot, controls, simulation, camera and session states |
| layout, path | Bounds, height, spatial collision grid, line of sight and navigation |
| world, districts, details, harbor | Scene assembly, interaction sites, dressing and the title harbor |
| models, lod | GLB loader, batching, joint conversion, item viewer and distant geometry |
| render, storm | GLSL materials, light scattering, shadows, reflections, clouds, fog, rain, smoke and debris |
| infected | Patrol, investigation, pursuit, separation, attacks, joint animation and two-link leg IK |
| quest, inventory, save | Seeds, objectives, consequences, resources, checkpoints and settings |
| audio | Web Audio synthesis, directional cues, weather, reverb and adaptive score |
| ui, map, lettering, style.css | Chinese and English interface, chart, journal, typography and HUD |

## Verification

Use Google Chrome (Playwright channel `chrome`). The screenshot command replaces tracked gallery images. Reports and temporary shots stay local. Run the offline test after building.

With the local development server running and desktop Chrome installed, run the following from a second terminal.

```sh
npm test
npm run test:seeds
npm run screenshots
npm run build
npm run test:offline
```

- The generated `tests/report.json` covers Chinese and English UI, inputs, map tracking, audio output via an analyser, all 12 inspectable items, full inventory, keypad rejection, doors, early boarding, hiding, pulse, upgrades, save and continue across reloads, damage, timeout, checkpoints, restart and all four endings. Navigation checked approaches to all 62 interaction sites with doors open and checked passage destinations. The progression runs separately exercised locks and required items.
- The generated `tests/seeds.json` checks 1,024 starting states for reproducibility, reserved supplies, dependency order and 22,528 patrol starts. It includes a full Nightmare run in Chinese. Sampling seeds and testing both pump orders do not exhaust every possible player action.
- Playwright drives the browser. The long routes run accelerated in the development build using fixed simulation ticks, steering, key states, actual collision, AI, interaction holds and menu choices. Short isolated tests also set up specific positions or times. These are automated routes. A timed human playtest is still useful for pacing.
- The offline check launches the production HTML with networking disabled, starts a game, moves, pulses, pauses and checks for network requests and console errors. The [gallery](../screenshots/README.md) explains the camera setup.
- The Blender file reopened in Blender 5.3 with 73 collections and 147 mesh datablocks. In a restricted environment Blender logged a failed thumbnail cache write outside the project. The source file and exports passed validation.

| Seed | Mode | Route | Simulated time |
| --- | --- | --- | --- |
| 13 | Story | Direct departure | 5m 06s |
| 144 | Survival | One survivor | 5m 48s |
| 213 | Story | Both survivors | 6m 01s |
| 650 | Story | Walking, both survivors, seven records, 1,402 m | 10m 23s |
| 4321 | Story | South exit, east pump first, ten records and a return to shore | 7m 36s |
| 13 | Nightmare | Direct departure, Chinese interface | 5m 06s |

### Frame timing

Reference sample from v2.0 development. Measured with headless Chrome reporting ANGLE Metal on Apple M5. Each preset used ten warm-up frames followed by 90 animation frames turning at the docks, 1360 × 800 viewport, adaptive scaling off. High and Ultra had the same drawing buffer at device pixel ratio 1 and different reflection resolutions. These are short frame delivery samples limited by display cadence. Larger displays, other hardware and busier viewpoints may behave differently.

| Preset | Drawing buffer | Mean FPS | 95th percentile frame interval |
| --- | --- | --- | --- |
| Low | 979 × 576 | 60.0 | 19.8 ms |
| Medium | 1251 × 736 | 60.0 | 19.9 ms |
| High | 1360 × 800 | 59.9 | 18.7 ms |
| Ultra | 1360 × 800 | 60.1 | 19.6 ms |

## Scope and remaining limitations

- This is a desktop keyboard-and-mouse game. Headless Chrome used the drag fallback. Native pointer capture, other browsers and touch controls were not verified. Touch and controller mappings are not included.
- The seven areas form one authored adventure. Some industrial structures and vehicles are scenery. The service tunnel, lantern gallery and ferry cabin use explicit transitions. Passengers you help reappear aboard. They do not walk the entire route beside you.
- The original geometry, surface shading, particles, light shafts and reflections aim for a cinematic look. Close-ups show faceted faces, segmented joints and repeated modular props. Collision uses simplified footprints. Limbs can intersect nearby scenery. Occlusion and lamp glow are approximations, and the flashlight casts depth shadows on Medium and above. All models load at startup.
- Web Audio generates the score, weather, breathing, infected calls, radio tones and other cues. Dialogue and transmissions use localized text. There are no recorded voice performances. In-world signs mix the two languages.
- Exact timings of lightning, audio noise and AI reactions can vary with frame timing, input and time spent in menus. The seed controls the initial scenario.
