<p align="center"><strong>简体中文</strong>　·　<a href="README.en.md" lang="en">English</a></p>

<h1 align="center">末班渡轮</h1>

<p align="center">
  <strong>如果听见自己的名字，别回答。</strong><br>
  第一人称 3D 生存探索 · 穿过暴雨中的子午港，恢复供电，赶上末班船。
</p>

<p align="center">
  <a href="https://angelaeziohe.github.io/last-ferry/"><strong>▶ 在线试玩</strong></a>&ensp;·&ensp;<a href="https://github.com/AngelaEzioHe/last-ferry/releases/latest/download/Last-Ferry.html" title="下载 Last-Ferry.html"><strong>↓&nbsp;离线下载</strong></a>&ensp;·&ensp;<a href="#操作指南">操作指南</a>
</p>

[![子午港，凌晨两点。起重机下，穿黄雨衣的感染者挡在你和渡轮之间。点击在线试玩。](docs/images/last-ferry.jpg)](https://angelaeziohe.github.io/last-ferry/)

<p align="center">
  单人 · 桌面键鼠 · WebGL 2 · 中英双语<br>
  <a href="#从源码启动">本地启动</a> · <a href="#游戏怎么做出来的">Three.js、Blender 与 Codex</a>
</p>

## 操作指南

1. 选 **新游戏 → 故事 → 开始疏散**。航次编号留空即可，输入 `650` 可复现下图的开局。
2. 用 **WASD** 沿候船大厅中央过道往前走，快到「04」吊牌时左转。找暖黄灯光下的桌子。
3. 靠近并面向桌面，看到「阅读 · 末班调度单」后**长按 E**，直到档案打开。下一站是大厅右侧的值班室。

| 想做什么 | 按键 |
| --- | --- |
| 移动、环顾 | WASD、鼠标。若鼠标未锁定，可拖动或用方向键 |
| 冲刺、蹲行 | 按住 Shift、按 C 切换蹲行 |
| 阅读、搜寻、交谈、躲藏 | 长按 E |
| 切换手电亮度、释放光脉冲 | F、鼠标左键或空格 |
| 急救、换电池 | 1、2 |
| 背包、地图、任务日志 | I 或 Tab、M、J |
| 暂停、保存、设置 | Esc 或 P |

**离线游玩**　在 [版本列表](https://github.com/AngelaEzioHe/last-ferry/releases) 中找到 Assets，下载 `Last-Ferry.html`，双击用桌面 Chrome 打开。模型和音效都在文件里。GitHub 的 **Source code (zip)** 是源码包，解压后按[开发步骤](#从源码启动)启动。

**存档**　游戏自动保存，也可在暂停菜单选「保存并继续」。新游戏会替换当前进度。网页版和本地 HTML 的存档可能不互通。

**闪光提示**　游戏含闪电和光脉冲。可在设置中开启「减弱闪电」和「减少镜头晃动」。

## 港区实景

<p align="center">
  <a href="docs/images/start-zh.jpg"><img width="49%" src="docs/images/start-zh.jpg" alt="故事难度下的起点，中央过道上方挂着 04 号吊牌"></a>
  <a href="screenshots/06-Lighthouse.png"><img width="49%" src="docs/images/white-reef.jpg" alt="灯塔的光束穿过雨幕，照向码头"></a>
  <br><sub>候船大厅 &nbsp; / &nbsp; 白礁灯塔</sub>
</p>

- **时间够不够绕路？** 故事、生存、噩梦分别有 18、15、12 分钟。修复两座泵站，再到白礁灯塔恢复通讯。先去哪座泵站由你决定。打开地图或交谈时倒计时暂停。
- **还剩多少电？** 手电和光脉冲共用电池。脉冲能暂时制住眼前的感染者，声响也会引来附近的同类。
- **怎么甩掉追踪？** 甲板工会查看刚启动的泵，开泵后可以趁机绕开。听者会调查脚步落点，隔墙也尽量蹲行，停下来后避开刚出声的位置。变异体会搜索最后目击点周围，关灯、拐弯后换条路或进柜。相关声效有字幕。
- **什么时候该闪开？** 突袭者压低身体时，向侧面闪开，等它冲过你原来站的位置。西仓库的重装工会抬臂预警，再推开标有「可移」的路障。沿黄线外侧绕过，或从看得见它的位置用光脉冲打断。
- **谁能上船？** 从候船厅到 04 号泊位，七个区域里散落着十份档案。你帮过的人和带上船的证据会影响四种结局。

[查看全部实机截图、地图与背包](screenshots/README.md) · [英文玩家指南（攻略默认折叠）](docs/PLAY.md)

## 从源码启动

使用 **Node.js 24** 和支持 WebGL 2 的桌面浏览器。仓库已包含 75 个 GLB 模型，运行游戏无需安装 Blender。

```sh
git clone https://github.com/AngelaEzioHe/last-ferry.git
cd last-ferry
npm ci
npm run dev
```

打开 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。如果下载了源码压缩包，在含 `package.json` 的目录从 `npm ci` 开始。源码中的 `index.html` 需要开发服务。

| 任务 | 命令 |
| --- | --- |
| 校验模型、检查类型，生成网页和单文件离线版 | `npm run build` → `dist/index.html`、`dist/Last-Ferry.html` |
| 预览网页、用 Chrome 断网验证离线版 | 构建后分别运行 `npm run preview`、`npm run test:offline` |
| 检查流程、结局和航次变化 | 保持开发服务运行，在另一终端运行 `npm test` 和 `npm run test:seeds` |

## 游戏怎么做出来的

[入口](src/main.ts) 创建 Three.js 渲染器，加载模型，再把每帧的时间交给 [Game.frame](src/gameplay/game.ts)。游戏逻辑用 TypeScript 编写，Vite 负责构建。

| 想改什么 | 从这里读起 |
| --- | --- |
| 任务、感染者、背包、存档与结局 | [gameplay](src/gameplay) · [任务依赖](src/gameplay/quest.ts) |
| 地图、碰撞、寻路与交互点 | [world](src/world) · [分区组装](src/world/districts.ts) |
| 雨雾、灯光、倒影与 GLSL 着色器 | [graphics](src/graphics) · [渲染器](src/graphics/render.ts) |
| 双语界面、地图与实时合成音效 | [ui](src/ui) · [Web Audio](src/audio/audio.ts) |

**程序化建模 · 从舷窗到渡轮**　[Blender Python 脚本](blender/build.py) 用船体截面生成轮廓，逐层排列甲板、栏杆和舷窗，导出 [Meridian.glb](public/models/Meridian.glb)。[加载器](src/graphics/models.ts) 读取模型，[港区代码](src/world/districts.ts) 用 `hull.model('Meridian', [2, -0.28, -82])` 放置渡轮，再加上窗外暖光和登船点。

**Codex 辅助开发**　我们用 Codex 辅助编写游戏逻辑和建模脚本。调整舷窗后，可以先用 [模型检查脚本](tools/verify.mjs) 核对材质颜色，再用 [固定机位](tests/areas.mjs) 查看 04 号泊位，最后用 [Playwright](tests/play.mjs) 检查登船流程。

[Harbor.blend](blender/Harbor.blend) 是可编辑的模型库。**运行 `npm run assets` 会覆盖模型库、清单和 GLB，请先另存手工修改。** 详见 [开发与测试](docs/DEVELOPMENT.md)。

## 版本与计划

- **当前网页版**　[GitHub Pages](https://angelaeziohe.github.io/last-ferry/) 支持直接游玩。网页和单文件下载分开发布。
- **[v2.3.0 · The Infected](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.3.0)**　重塑五类感染者的外形与动作。观察它们如何追踪声音、蓄势冲刺和推动路障，利用预警字幕侧闪或用光脉冲打断。
- **[v2.2.0 · Living Harbor](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.2.0)**　翻新全港环境、材质和中英双语导视。任务标记跟随场景中的交互点，转出视野后在屏幕边缘指示方向。
- **[v2.1.0 · Immersion Update](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.1.0)**　加入第一人称手臂、手持手电和开发调试面板，重制[潮汐便利店](docs/TIDE-MART.md)。
- **[v2.0.0](https://github.com/AngelaEzioHe/last-ferry/releases/tag/v2.0.0) · 2026-12-13**　首次公开发布。包含双语界面、七个区域、五类感染者、四种结局和单文件离线版。

## 参与和许可

欢迎提交 [反馈与改动](CONTRIBUTING.md)。原创代码、建模脚本、模型、截图和项目封面采用 [MIT 许可](LICENSE)。分发时请保留版权和许可声明。随游戏打包的 Three.js 见 [第三方许可](THIRD_PARTY_LICENSES.txt)。
