# 《末班渡轮》开发指南

适用于整个仓库。游戏以 TypeScript、Three.js 和 Vite 构建，同时交付网页与单文件离线版。

## 开工前

- 在根目录运行 `git status -sb -uall`、`git diff`、`git diff --cached`，确认分支、暂存区和未跟踪文件。保留已有修改，只改任务涉及的内容，避免整文件还原或清理工作区。
- 先读 [中文首页](README.md)、[英文首页](README.en.md)、[贡献指南](CONTRIBUTING.md)、[脚本](package.json) 和相关源码。详见 [开发与测试](docs/DEVELOPMENT.md)、[玩家指南](docs/PLAY.md)。实现与说明有出入时，按当前源码和工作流核实。
- 沿用 [TypeScript 严格模式](tsconfig.json) 和 [Prettier 配置](.prettierrc)（单引号、无分号、行宽 110），避免顺手格式化无关文件。
- 默认只在本地工作。未经本轮明确授权，不推送、部署、公开文件、改 GitHub 设置或替换已发布的标签和附件。原仓库 `main` 分支的推送或手动运行 [构建工作流](.github/workflows/build.yml) 可触发 Pages 部署，PR 只构建，离线 Release 附件另行发布。

## 运行与构建

推荐 Node.js 24（与 CI 一致）和支持 WebGL 2 的桌面浏览器。仓库已带 GLB，启动和构建无需 Blender。先查 5173 端口的进程和工作目录，能复用本项目的 Vite 服务就复用。开发服务启用 `--strictPort`，测试固定访问 `http://127.0.0.1:5173/`。

```sh
npm ci       # 在仓库根目录安装锁定的依赖
npm run dev  # 端口空闲时启动
```

| 入口 | 用法与边界 |
| --- | --- |
| 开发 | 根目录 [index.html](index.html) 由 Vite 提供。仅 `import.meta.env.DEV` 且查询串恰为 `?test` 时，`http://127.0.0.1:5173/?test` 才在 `window` 暴露 `game`、`e`、`w`、`layout`、`path`。开发工具和测试接口不得进入生产包。 |
| 网页 | `npm run build` 依次校验模型、执行 `tsc --noEmit`、`vite build --base=./` 和单文件打包。用 `npm run preview` 按终端地址预览 `dist/index.html`。Pages 取 `dist/` 下的 `index.html`、`assets/`、`models/`、`LICENSE.txt`，资源路径须适配 `/last-ferry/` 子路径。 |
| 离线 | [tools/standalone.mjs](tools/standalone.mjs) 将 JS、CSS、GLB 和许可内联至 `dist/Last-Ferry.html`。单独复制该文件即可断网打开。新增资源或拆分构建产物时，同步核对打包脚本能否完整嵌入。 |

## 代码入口

[src/main.ts](src/main.ts) 的 `main()` 创建 `Engine`，等待 `loadModels()`，再创建 `Game`。构造时组装标题场景、城镇、感染者、天气和 UI，绑定输入并进入菜单。`draw()` 通过 `requestAnimationFrame` 循环，把帧间隔限制在 0～0.25 秒后交给 `Game.frame()`。

正常游玩时，`Game.frame()` 把帧间隔拆成最多 1/60 秒的子步。`Game.tick()` 仅在 `running` 时推进倒计时、移动、交互、AI 和定时存档。随后更新相机、天气、场景、环境音和 HUD，按设置调整渲染分辨率。暂停仍调用 `Engine.render()`。`game.shot` 跳过模拟、常规相机、HUD 更新和自适应缩放，场景时间与天气效果仍可变化。

| 想改什么 | 先读哪里 | 关联模块 |
| --- | --- | --- |
| gameplay · 输入、状态、进度 | [Game](src/gameplay/game.ts) | [任务与结局](src/gameplay/quest.ts)、[背包](src/gameplay/inventory.ts)、[存档](src/gameplay/save.ts)、[感染者](src/gameplay/infected.ts) |
| world · 城镇、碰撞、交互 | [buildTown](src/world/districts.ts)、[World](src/world/world.ts) | [空间与站点](src/world/layout.ts)、[寻路](src/world/path.ts)、[装饰](src/world/details.ts)、[标题港口](src/world/harbor.ts) |
| graphics · 光照、阴影、雨雾 | [Engine 与 GLSL](src/graphics/render.ts) | [天气](src/graphics/storm.ts)、[远景简化](src/graphics/lod.ts) |
| ui · 菜单与 HUD | [UI](src/ui/ui.ts) | [地图](src/ui/map.ts)、[标题字](src/ui/lettering.ts)、[样式](src/ui/style.css) |
| audio · 实时合成 | [Sound](src/audio/audio.ts) | `Game.resume()` 调用 `Sound.init()`，帧循环调用 `Sound.ambient()` |
| 模型与物品预览 | [建模入口](blender/build.py)、[加载与预览](src/graphics/models.ts) | [清单](public/models/manifest.json)、[校验](tools/verify.mjs) |
| 自动化测试 | [主流程](tests/play.mjs)、[种子](tests/crossings.mjs) | [共用路线](tests/walk.mjs)、[离线检查](tests/offline.mjs) |

### 调整手电亮度

1. `Game.inputs()` 处理 `KeyF`。运行中未躲藏且有电时，`s.torch` 在 0 关、1 微光、2 强光间循环。`Game.tick()` 按档耗电，电量耗尽关灯。
2. `Game.camera()` 将档位映射为 `[0, 0.84, 1.55]`，写入 `e.uniforms.torch.value`。`render.ts` 的 GLSL `illuminate()` 用 `torch` 计算光斑，与独立的 `pulse` 叠加。`Engine.render()` 在城镇开灯且非低画质时生成手电阴影贴图。
3. 只调视觉亮度时优先看映射和着色器。档位还影响 `Worker.update()` 的感知和 HUD，脉冲共用电池。按下表跑输入与画面验证，实测三档、耗尽、脉冲和低／中画质阴影差异。

### 精修潮汐便利店

1. `buildTown()` → `street()` 在 `(x, z) = (46, 48)` 组装便利店，与药房共用循环。看 `w.room()`、`w.sign()`、`w.lamp()` 和 `w.prop()`，门面 `ShopFront`、货架 `Gondola` 等来自 [blender/districts.py](blender/districts.py)，墙面细节另见 `details()`。只改本店时留意共享模型和另一家店。
2. `World.room()` 通过 `wall()` 注册墙体。`World.prop()` 仅在启用碰撞且 `sizes` 有对应尺寸时调用 `layout.ts` 的 `solid()`。GLB 外形变化不会自动更新碰撞。用 `blocked()` 查通道、`clear()` 查视线、`path()` 查可达性。
3. `street()` 在 `(49, 43)` 放置 `Cabinet` 并用 `w.site()` 注册传动带。两者共用 ID `belt`，让 `Game.nearby()` 检查视线时忽略柜体自身。移动柜体时同步点位，保留 ID。`quest.ts` 的 `locked()` 要求玩家持有 `card` 和 `belt` 才能修东泵。按下表验证模型与玩法，进店长按 E 取带、离店修东泵，复查药房和补给可达。

## 防止覆盖资产

- **只检查现有模型用 `npm run verify`**。它核对清单与 GLB 集合、文件头与长度、网格、材质色值和六个角色的关节名。它无法证明手工工程与导出一致或游戏内碰撞正确。
- **`npm run assets` 会覆盖 [blender/Harbor.blend](blender/Harbor.blend)、`public/models/` 下同名 GLB 和 `manifest.json`**。先将手工工程及对应导出另存到仓库外，确认可恢复。生成器从空场景开始，关闭版本备份，不会合并手调。手工改模时单独导出对应集合，保持工程、GLB 和清单同步。
- [tools/blender.mjs](tools/blender.mjs) 用后台 Blender（可用 `BLENDER` 指定可执行文件）运行 `blender/build.py`，调用场景套件、[道具](blender/equipment.py)、[角色](blender/humans.py)和[服装](blender/costumes.py)脚本。`finish()` 按集合导出 GLB，最后生成清单、保存工程，再由 npm 脚本校验。网页的 `loadModels()` 读取相对路径清单，离线版从 `window.harborAssets` 取名称和数据，两者都用 `GLTFLoader`。更新资产后重新构建。
- 保持模型名、根节点、关节层级与大小写（如 `Head`、`Spine`、`ThighL`），供 `rig()` 和动画查找。导出根置原点，米制，+Y 朝上、+Z 朝前。材质名末六位为十六进制 RGB，与基础色匹配，保留发光前缀 `L` 和可换色前缀 `P`。
- **`npm run screenshots` 会改写 14 张已跟踪的 PNG**。需 Chrome 和开发服务。[areas.mjs](tests/areas.mjs) 写入 `screenshots/` 下编号 01～10 的图片，[check.mjs](tests/check.mjs) 写入 `00-Menu.png`、`Play.png`、`Map.png`、`Pack.png`。仅在更新[图库](screenshots/README.md)时运行，事先保存原图。日常对比另存至 `tests/results/`。

## 保持兼容

- 默认简体中文，保留英文切换。界面文案按 `UI.tr()` 的 `中文|English` 格式书写，检查两种语言的布局和交互。
- 保留 `last-ferry.v2.` 下的 `prefs`、`auto`、`checkpoint` 及存储失败时的内存回退。改 `Run` 时兼容已有版本 2 存档，验证刷新续玩、`Game.load(true)` 的生命、电量和时间补偿，以及胜利后清除续玩。新游戏会覆盖进度，所有试玩用独立浏览器上下文。
- 保留 `ending()` 的独自离岸、余灯、同舟、静默航线四条分支。未明确要求时不改剧情条件、物品数值和难度。`createRun()` 按站点顺序为补给抽样，新增或重排补给可能改变同一种子的开局。装饰使用独立随机序列。种子复现初始条件，不保证逐帧一致。
- 使用原创或来源及授权明确的素材，记录第三方来源和许可。分发保留 [MIT 声明](LICENSE) 和 [第三方声明](THIRD_PARTY_LICENSES.txt)。

## 按改动选择验证

改代码前记录复现步骤与基线。浏览器测试使用 Playwright 的 `chrome` 通道，需安装桌面 Google Chrome。

**所有代码改动**都要构建并验证离线版。离线测试无需开发服务，会断网打开单文件，检查启动、移动、脉冲、暂停、报错和 HTTP 请求。

```sh
npm run build && npm run test:offline
```

**路线测试**需保持开发服务运行，在另一终端执行以下命令。

```sh
npm test
npm run test:seeds
```

| 改动 | 验证与证据 |
| --- | --- |
| 纯文档 | 逐项核对路径、脚本名、关键符号、锚点、图片与公开链接。直接读未跟踪文件，无需构建。 |
| 玩法、输入、相机、存档或测试入口 | 跑路线测试。`npm test` 覆盖双语、交互、续玩、检查点、可达性和四结局。`npm run test:seeds` 检查 1,024 个初始状态、补给、巡逻起点和两种泵站顺序，另跑一条噩梦路线。存档变更再用旧档副本验证。 |
| 模型或画面 | 校验模型、构建、离线检查并跑路线测试。附同机位前后图，检查遮挡、交互与帧耗时。模型变更另查导出与工程是否对应。 |
| 打包或部署 | 构建、预览、断网检查。按工作流的文件集合在本地子路径试开，检查资源请求、许可与生产版 `?test` 隔离。若改变测试入口也跑路线测试。 |

- **画面**固定故事难度、种子 650（`game.start(0, 650)`）、位置、朝向、天气和时刻、分辨率与画质。可借用 `tests/areas.mjs` 的机位，但该脚本使用生存难度、种子 676，并隐藏 HUD 和游荡感染者。正常输入与 HUD 需另外试玩。
- **性能**用同一设备、浏览器、路线、画质和实际渲染分辨率，关闭自适应缩放。参考 `tests/play.mjs` 的码头转向采样（生存、468），预热 10 帧再测 90 帧，记录缓冲尺寸、平均 FPS 和 P95 帧间隔。比较前先保留旧的 `tests/report.json` 和 `tests/seeds.json`。
- **结论**区分实测、目标和未验证项。自动路线以固定步长加速运行，部分检查直接设置状态。通关能证明所测路线可行，节奏、引导、操作手感和原生鼠标锁定仍需真人验证。失败时定位原因并重测，不放宽断言。

## 交付

复查开工时的三条 Git 命令。需要提交时按具体路径选择文件，排除本地任务书、个人路径、凭据、存档、备份、录制原片、依赖、构建产物和临时报告。用中文说明改动与路径、差异摘要、一分钟复核方法、测试结果、未验证项及建议提交信息。完成当前任务即停止。
