# 参与 Last Ferry

[中文首页](README.md) · [English home](README.en.md) · [Contributing in English](#contributing-in-english)

欢迎提交玩法反馈、翻译修正、模型改进和代码。先按 [README](README.md) 启动项目，详细模块说明见 [开发指南](docs/DEVELOPMENT.md)。

## 报告问题

请提供游戏版本、浏览器和系统、画质、难度、随机种子、所在区域、复现步骤，以及预期和实际结果。若有截图或控制台报错，请先遮挡个人信息。涉及结局时请标注剧透。

## 提交改动

1. Fork 仓库，在自己的副本新建分支，例如 `git switch -c fix/map-marker`。
2. 每次聚焦一个问题。改文案时同时检查中英文。改模型时保留节点名称并同步导出 GLB 与 manifest。
3. 在项目根目录运行 `npm ci` 和 `npm run build`。修改玩法时安装桌面 Chrome，启动 `npm run dev`，在另一个终端运行 `npm test` 和 `npm run test:seeds`。改打包逻辑后再执行 `npm run test:offline`。
4. 提交 Pull Request，说明改动原因、测试结果和未验证部分。画面变化请附同机位对比。不要提交个人存档、依赖目录、构建产物或临时测试报告。

提交前请确认自己有权以本仓库的 [MIT 许可](LICENSE) 分享这些贡献。引入第三方资源前请说明来源和许可要求。

## Contributing in English

For bug reports, include the version, browser, OS, graphics preset, difficulty, seed, location, steps and expected and actual behavior. Flag ending spoilers and redact personal details from screenshots and logs.

For a pull request, work on a branch in your fork. Keep the change focused, check both languages and preserve model node names. Include updated GLBs and the manifest when changing models. Follow the [build and test guide](docs/DEVELOPMENT.md) and describe what you tested and what remains unverified. Compare visual changes from the same camera. Leave out saves, dependencies, build output and temporary reports.

Make sure you can share the work under the [MIT License](LICENSE). Identify the source and license of any proposed third-party assets.
