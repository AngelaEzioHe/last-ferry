<p align="center"><a href="README.md" lang="zh-CN">简体中文</a>　·　<strong>English</strong></p>

<h1 align="center">Last Ferry</h1>

<p align="center">
  <strong>If you hear your name, don’t answer.</strong><br>
  A first-person 3D survival game. Restore power and catch the last ferry.
</p>

<p align="center">
  <a href="https://angelaeziohe.github.io/last-ferry/"><strong>▶ Play&nbsp;online</strong></a>&ensp;·&ensp;<a href="https://github.com/AngelaEzioHe/last-ferry/releases/latest/download/Last-Ferry.html" title="Download Last-Ferry.html"><strong>↓&nbsp;Offline</strong></a>&ensp;·&ensp;<a href="#controls">Controls</a>
</p>

[![Port Meridian at 2 AM. An infected dockworker in a yellow raincoat stands between you and the ferry. Click to play online.](docs/images/last-ferry.jpg)](https://angelaeziohe.github.io/last-ferry/)

<p align="center">
  Single player · Desktop · WebGL 2<br>
  <a href="#run-from-source">Build locally</a> · <a href="#how-it-works">Three.js, Blender &amp; Codex</a>
</p>

## Controls

1. Use a keyboard and mouse. Click **ENGLISH** at the top right, then **New game → Story → Begin crossing**. Leave the seed blank or enter `650` for the opening shown below.
2. Use **WASD** to walk down the center aisle of the terminal. Just before the overhead **04** sign, turn left toward the desk under the warm light.
3. Face the desk. When you see **Read · Last dispatch**, **hold E** until the document opens. It tells you how to get into the staff office across the hall.

| Action | Input |
| --- | --- |
| Move and look around | WASD and mouse. Drag or use the arrow keys if pointer lock is unavailable |
| Sprint or sneak | Hold Shift to sprint, press C to toggle crouch |
| Read, search, talk or hide | Hold E |
| Cycle flashlight or send a light pulse | F for the flashlight, left click or Space for a pulse |
| Use first aid or a battery | 1 or 2 |
| Pack, map and journal | I or Tab, M and J |
| Pause, save and settings | Esc or P |

**Offline play**  Download `Last-Ferry.html` under Assets on the [Releases page](https://github.com/AngelaEzioHe/last-ferry/releases). Open it in desktop Chrome. The file includes all models and sound generators. GitHub’s **Source code (zip)** is for development. Follow the [setup instructions](#run-from-source) to run it.

**Saves**  The game saves automatically. You can also pause and select **Save and resume**. Starting a new game replaces the current run. Your browser may keep separate saves for the web and offline editions.

**Flashing lights**  The game features lightning and light pulses. Settings include **Reduce flashes** and **Reduce motion**.

## Port Meridian

<p align="center">
  <a href="docs/images/start-en.jpg"><img width="49%" src="docs/images/start-en.jpg" alt="Story mode at the start of the center aisle beneath the Pier 04 sign"></a>
  <a href="screenshots/06-Lighthouse.png"><img width="49%" src="docs/images/white-reef.jpg" alt="The lighthouse beam cuts through the rain over the docks"></a>
  <br><sub>Passenger terminal &nbsp; / &nbsp; White Reef lighthouse</sub>
</p>

- **Can you spare a detour?** You have 18 minutes on Story, 15 on Survival and 12 on Nightmare. Repair both pumps in either order and restore contact at White Reef lighthouse. The clock stops while you read the map or talk to someone.
- **How much light can you afford?** Each pulse buys you time but draws other infected to the noise. It also drains the battery you need for your flashlight.
- **How do you shake a pursuit?** A Deckhand checks the pump when it starts, giving you time to slip away. A Listener checks where it heard your footfall, so crouch behind cover and leave the last noisy spot. Bloom searches where it last saw you. Dim the light, turn a corner and take another exit or hide in a locker. Tracking sounds have captions.
- **When should you dodge?** When a Sprinter coils, move sideways and let it rush past. In West Warehouse, a Rigger raises its arms before shoving the marked movable barricade. Go around either side of the yellow marks, or interrupt it with a light pulse when you have a clear line of sight.
- **Who gets aboard?** Ten documents lie scattered across seven districts. The people you help and the evidence you bring to Pier 04 shape four possible endings.

[Browse the full gallery, map and pack](screenshots/README.md) · [Player guide with optional spoiler walkthrough](docs/PLAY.md)

## Run from source

Use **Node.js 24** and a desktop browser with WebGL 2. The repository includes all 75 GLB models. You can play and develop without installing Blender.

```sh
git clone https://github.com/AngelaEzioHe/last-ferry.git
cd last-ferry
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). If you downloaded the source archive, start with `npm ci` in the folder containing `package.json`. The source `index.html` needs the development server.

| Task | Command |
| --- | --- |
| Validate models, check types and build both editions | `npm run build` → `dist/index.html` and `dist/Last-Ferry.html` |
| Preview the web build or test the single file offline in Chrome | After building, run `npm run preview` or `npm run test:offline` |
| Check progression, endings and run seeds | Keep the dev server running and run `npm test` and `npm run test:seeds` in another terminal |

## How it works

[main.ts](src/main.ts) creates the Three.js renderer, loads the models and passes each frame’s elapsed time to [Game.frame](src/gameplay/game.ts). The game uses TypeScript and builds with Vite.

| To change | Start here |
| --- | --- |
| Objectives, infected, inventory, saves and endings | [gameplay](src/gameplay) · [Quest dependencies](src/gameplay/quest.ts) |
| Layout, collision, navigation and interactions | [world](src/world) · [District assembly](src/world/districts.ts) |
| Rain, fog, lights, reflections and GLSL shaders | [graphics](src/graphics) · [Renderer](src/graphics/render.ts) |
| Bilingual menus, the map and synthesized audio | [ui](src/ui) · [Web Audio](src/audio/audio.ts) |

**Procedural modeling · Building the ferry**  The [Blender Python script](blender/build.py) builds the hull from cross sections, adds decks, railings and windows in loops, then exports [Meridian.glb](public/models/Meridian.glb). The [loader](src/graphics/models.ts) reads the model. The [harbor scene](src/world/districts.ts) places it with `hull.model('Meridian', [2, -0.28, -82])` and adds the warm glow and boarding point.

**Building with Codex**  Codex helped write game logic and procedural modeling scripts. To review a change to the ferry windows, for example, [verify the material colors](tools/verify.mjs), inspect the ship from the [fixed Pier 04 camera](tests/areas.mjs) and check the boarding sequence in [Playwright](tests/play.mjs).

[Harbor.blend](blender/Harbor.blend) is the editable model library. **Save manual edits separately. Running `npm run assets` replaces the library, manifest and GLBs.** See [Development and testing](docs/DEVELOPMENT.md).

## Releases and roadmap

- **Web edition**  Play directly on [GitHub Pages](https://angelaeziohe.github.io/last-ferry/). Web deployments and offline downloads ship separately.
- **[v2.3.0 · The Infected](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.3.0)**  Five redesigned infected use distinct movements and pursuit tactics. Watch for captioned warnings to sidestep a rush or interrupt a barricade shove with a light pulse.
- **[v2.2.0 · Living Harbor](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.2.0)**  Updated scenery, materials and bilingual signs across the harbor. Waypoints follow interaction points on screen and show a direction arrow at the edge when you look away.
- **[v2.1.0 · Immersion Update](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.1.0)**  Added first-person arms, a handheld flashlight and a development overlay. Rebuilt [Tide Mart](docs/TIDE-MART.md).
- **[v2.0.0](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.0.0) · December 13, 2026**  First public release, with two languages, seven districts, five infected types, four endings and single-file offline play.

## Contributing and license

[Feedback and contributions](CONTRIBUTING.md) are welcome. The original code, modeling scripts, models, screenshots and cover art are available under the [MIT License](LICENSE). Keep the copyright and license notices when redistributing. Bundled Three.js code carries its [own notice](THIRD_PARTY_LICENSES.txt).
