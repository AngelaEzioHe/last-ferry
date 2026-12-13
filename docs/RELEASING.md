# 首次开源与版本发布

本指南使用仓库名 `AngelaEzioHe/last-ferry`。源码用于学习和修改，Release 附件用于直接游玩。不要把整个工作目录或早期备份压缩包上传到 GitHub。

## 1. 创建空仓库

在 [GitHub 新建仓库](https://github.com/new) 选择个人账号 AngelaEzioHe，填写 `last-ferry`。可直接使用以下介绍。

> A first-person 3D survival game in a storm-bound harbor. Built with Three.js, TypeScript and Blender. Play offline in Chinese or English.

选择 Public，关闭自动创建 README，.gitignore 和 License 选择 None。本地已包含这些文件。如想先预览，选择 Private 并在检查后再公开。

## 2. 上传源码

在本地项目根目录打开终端。下面前三条命令只用于核对，最后一条才上传。

```sh
git status -sb
git remote -v
git log -1 --oneline
git push -u origin main
```

确认远端是 `https://github.com/AngelaEzioHe/last-ferry.git`，当前分支为 main。若提示验证身份，可用 [GitHub Desktop](https://desktop.github.com/) 登录，在 File → Add Local Repository 选本项目，点击 Push origin 或 Publish branch。不要在代码、聊天或远端地址中填写访问令牌。

若显示 Repository not found，检查仓库是否创建、账号与名称是否匹配。若提示远端已有提交，请先核对远端历史，避免强制推送。

推送后检查首页图片、LICENSE 和 Actions → Build Last Ferry。工作流只校验模型、编译并保存构建附件，不会自动对外发布游戏。

## 3. 发布第一版

1. 确认 main 对应要发布的提交，工作区没有未提交的游戏改动。执行 `npm ci`、`npm run build` 和 `npm run test:offline`。完整试玩见 [测试指南](DEVELOPMENT.md)。
2. 打开 [新建 Release](https://github.com/AngelaEzioHe/last-ferry/releases/new)，新建标签 `v2.0.0`，目标选 main，标题填 `Last Ferry v2.0.0 · 末班渡轮`。
3. 上传本次生成的 **dist/Last-Ferry.html**。如果使用 Actions 构建附件，先解压再上传 HTML。GitHub 另行生成源码压缩包。
4. 填入下方版本说明，发布后用未登录窗口下载附件并断网试开，再检查 README 的 Releases 链接。

> 暴雨封锁了子午港。穿过七个区域，在最后一艘渡轮离开前恢复通讯。你的决定将影响四种结局。
>
> 下载附件 Last-Ferry.html，用支持 WebGL 2 的桌面 Chrome 打开，无需安装。首次推荐「故事」难度。WASD 移动，长按 E 互动，M 地图，J 日志。含闪光，可在设置中减弱。支持简体中文和英文，暂不支持触屏。

## 4. 以后怎么更新

修改后先用 `git status` 和 `git diff` 查看变化。用 `git add 文件路径` 选择要发布的文件，`git diff --cached` 复核，运行测试后执行 `git commit -m "说明本次改动"` 和 `git push`。提交源码不会更新已发布的离线附件。下一次发布时同步 package.json 与 package-lock.json 版本，重新构建，使用新标签如 `v2.0.1`。

[GitHub 首次推送指南](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) · [管理 Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)
