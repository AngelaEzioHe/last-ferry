# 末班渡轮 · Last Ferry

凌晨两点，子午港的广播还在念失踪乘客的名字。最后一艘渡轮停在 04 号泊位。**如果听见自己的名字，别回答。**

一款用 Three.js 和 Blender 制作的第一人称 3D 生存探索游戏。穿过暴雨中的港区，恢复供电，联系灯塔，在渡轮离岸前决定要为谁绕路。

**[▶ 在线试玩](https://angelaeziohe.github.io/last-ferry/)**　·　[下载离线版](https://github.com/AngelaEzioHe/last-ferry/releases/download/v2.0.0/Last-Ferry.html)　·　[操作说明](#第一局怎么玩)

需要桌面键鼠和支持 WebGL 2 的浏览器。进度保存在当前浏览器，网页版与本地 HTML 文件的存档可能不互通。

![暴雨中的子午线号，灯光倒映在 04 号泊位的积水里](screenshots/05-Docks.png)

**桌面浏览器 · 单人 · 简体中文 / English · 支持离线 · MIT**

[English player guide](docs/PLAY.md) · [更多截图](screenshots/README.md) · [开发与测试](docs/DEVELOPMENT.md) · [参与贡献](CONTRIBUTING.md)

## 直接玩

离线玩请从 [Releases](https://github.com/AngelaEzioHe/last-ferry/releases) 的 **Assets** 下载 `Last-Ferry.html`，双击用桌面 Chrome 打开。模型和音效都在文件里，无需联网或安装开发工具。**Source code (zip)** 是源码包，启动方法见下方说明。

游戏含闪电与光脉冲，可在设置中减弱闪电和镜头晃动。

## 第一局怎么玩

1. 选择「新游戏」→「故事」→「开始疏散」。种子留空即可，填入 `650` 可以重现同一组初始条件。
2. 从候船大厅出发，去左前方的桌子读调度单。靠近后**长按 E**，等进度条走完。再去员工办公室取通行卡。
3. 按 **M** 看路线，按 **J** 查缺少的线索。你需要修好两台泵、恢复通讯，再从 04 号泊位登船。目标标记指向目的地，遇到围墙要自己找路。
4. 手电与光脉冲共用电池。遇到感染者可以蹲行绕开，或用脉冲争取时间。救助幸存者、搜集档案会改变结局。

| 操作 | 按键 |
| --- | --- |
| 移动、冲刺、切换蹲行 | WASD、Shift、C |
| 环顾 | 鼠标，无法捕获时拖动或用方向键 |
| 搜索、交谈、操作设备 | 长按 E |
| 光脉冲、切换手电 | 左键或空格、F |
| 使用急救包、电池 | 1、2 |
| 背包、地图、任务日志 | I 或 Tab、M、J |
| 暂停、保存、设置 | Esc 或 P |

三档难度的撤离时限分别为 18、15、12 分钟。菜单和对话期间倒计时暂停。存档保存在当前浏览器，新游戏会替换当前进度。

| 候船大厅 | 医疗营地 |
| --- | --- |
| ![出生点与任务提示](screenshots/Play.png) | ![雨中的分诊帐篷](screenshots/04-Medical.png) |
| **任务地图** | **物品检查** |
| ![港区导航](screenshots/Map.png) | ![背包里的急救箱](screenshots/Pack.png) |

## 从源码启动

准备 **Node.js 24**（含 npm）和支持 WebGL 2 的桌面浏览器。仓库已包含 73 个 GLB 模型，只修改游戏逻辑或试玩无需安装 Blender。

```sh
git clone https://github.com/AngelaEzioHe/last-ferry.git
cd last-ferry
npm ci
npm run dev
```

打开 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。如果使用源码压缩包，解压后在含 `package.json` 的目录从 `npm ci` 开始。按 Ctrl+C 停止服务。

| 目标 | 命令 | 结果 |
| --- | --- | --- |
| 生成网页和离线版 | `npm run build` | 校验模型和类型，输出到 `dist/` |
| 本地预览构建结果 | `npm run preview` | 浏览器打开终端显示的地址 |
| 检查离线版 | `npm run test:offline` | 构建后用 Chrome 断网测试 |
| 测试剧情和随机性 | `npm test`、`npm run test:seeds` | 保持开发服务运行，在另一终端执行 |

**常见问题**　直接双击源码里的 `index.html` 无法加载游戏，请使用开发服务或构建后的 `dist/Last-Ferry.html`。若 5173 被占用，先检查是否已启动本项目。若画面卡顿，优先调低画质和反射开销。

## 代码怎么读

从 [src/main.ts](src/main.ts) 开始。它加载模型、创建游戏对象，再由浏览器逐帧更新游戏。项目使用 TypeScript、Three.js、GLSL、Web Audio 与 Vite，开发过程中使用了 Codex 辅助编程和资产生成。

| 目录 | 适合从这里开始的改动 |
| --- | --- |
| [src/gameplay](src/gameplay) | 玩家控制、感染者、背包、任务、结局和存档 |
| [src/world](src/world) | 港区布局、交互点、碰撞和寻路 |
| [src/graphics](src/graphics) | 模型加载、材质、倒影、天气与远景细节 |
| [src/ui](src/ui) · [src/audio](src/audio) | 菜单、地图、HUD 和实时合成音效 |
| [blender](blender) · [public/models](public/models) | 可编辑资产库、Python 建模脚本和游戏实际加载的 GLB |
| [tools](tools) · [tests](tests) | 构建、模型验证、Playwright 自动化试玩 |

想改模型可用 Blender 5.3 打开 [Harbor.blend](blender/Harbor.blend)。这里是模型库，完整地图由代码组装。**运行 `npm run assets` 会覆盖模型库、清单和导出文件，手工修改请先另存。**

## 许可

[MIT](LICENSE) 覆盖本项目的原创代码、建模脚本、模型与截图。欢迎学习、修改、发布和商用，分发副本或实质性部分时请保留版权及许可声明。Three.js 的许可见 [第三方声明](THIRD_PARTY_LICENSES.txt)。
