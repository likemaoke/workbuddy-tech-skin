# 使用说明

## 效果预览 / Preview

> 截图为真实窗口；左侧对话列表已模糊处理以保护隐私。

**tech-robot**

| 浅色 Light | 深色 Dark |
|:---:|:---:|
| ![tech-robot 浅色](images/tech-light.png) | ![tech-robot 深色](images/tech-dark.png) |

**pink-rose-character**

| 浅色 Light | 深色 Dark |
|:---:|:---:|
| ![pink-rose-character 浅色](images/pink-light.png) | ![pink-rose-character 深色](images/pink-dark.png) |

## 一键启动并应用主题

```bash
~/.workbuddy/workbuddy-tech-skin/scripts/launch-and-apply.sh tech-robot
# 或
~/.workbuddy/workbuddy-tech-skin/scripts/launch-and-apply.sh pink-rose-character
```

它会：安装引擎 → 以 `WORKBUDDY_REMOTE_DEBUGGING_PORT` 启动 WorkBuddy → 等窗口就绪 → 注入指定主题。
**运行前请完全退出已打开的 WorkBuddy**（单实例锁 + CDP 端口只能被一个实例持有）。

## 手动流程

```bash
# 1. 退出当前 WorkBuddy
# 2. 只启动 CDP（默认主题）
~/.workbuddy/workbuddy-tech-skin/scripts/launch-with-cdp.sh
# 3. 窗口出现后换肤
~/.workbuddy/workbuddy-tech-skin/scripts/apply-theme.sh pink-rose-character
# 4. 恢复官方外观
~/.workbuddy/workbuddy-tech-skin/scripts/restore-theme.sh
```

也可以手动起 CDP（不依赖脚本）：

```bash
WORKBUDDY_REMOTE_DEBUGGING_PORT=9222 /Applications/WorkBuddy.app/Contents/MacOS/Electron
```

> 安全提示：CDP 只应绑定 `127.0.0.1`，不要在共享/不安全网络开启；用完后建议关 CDP 重启 WorkBuddy。

## 安装引擎与桌面快捷方式

```bash
~/.workbuddy/workbuddy-tech-skin/scripts/install-workbuddy-skin.sh
```

把引擎 rsync 到 `~/.workbuddy/workbuddy-tech-skin`，并在桌面生成（无权限则回退到项目目录）：
`Apply WorkBuddy Tech Robot.command`、`Apply WorkBuddy Pink Rose.command`、`Restore WorkBuddy Theme.command`。
`launch-*` 脚本会自动先调用它。

## 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| `WBD_PORT` | `9222` | apply/restore/launch 使用的 CDP 端口 |
| `WORKBUDDY_REMOTE_DEBUGGING_PORT` | — | 启动 WorkBuddy 时开 CDP 的端口（`launch-*` 自动设为 `WBD_PORT`） |
| `WORKBUDDY_APP` | `/Applications/WorkBuddy.app/Contents/MacOS/Electron` | WorkBuddy 可执行文件路径，装到别处时改它 |

端口冲突时换端口即可：

```bash
WBD_PORT=9223 ~/.workbuddy/workbuddy-tech-skin/scripts/launch-and-apply.sh tech-robot
```

## 浅 / 深色模式

主题 `appearance` 默认 `auto`：跟随系统，且**监听系统浅/深切换自动重设配色**，无需重跑脚本。
想固定某一模式，把该主题 `theme.json` 的 `appearance` 改成 `"light"` 或 `"dark"` 后重新 apply。

## 临时换一张图（不改 preset）

```bash
node scripts/injector.mjs --theme-dir presets/tech-robot --image /path/to/your.png
```

`--image` 会覆盖该 preset 的 `image` 字段（仍受 16MB 体积与目录越权校验约束）。

## 故障排查

- **`No verified WorkBuddy renderer ...`**：WorkBuddy 没以 CDP 启动，或端口不对。用 `launch-with-cdp.sh` 启动，或确认 `WORKBUDDY_REMOTE_DEBUGGING_PORT` 与 `WBD_PORT` 一致。
- **应用后没变化**：多半是把主题应用到了旧窗口。重新 `apply-theme.sh`；或确认浏览器里 `<html>` 含 `workbuddy-tech-skin` 类（DevTools 可查）。
- **`fetch failed` / 连不上 localhost**：系统 `HTTP_PROXY` 代理了回环地址。脚本已用 Node 原生 `http` 并设 `NO_PROXY` 规避；若你直接调 `injector.mjs` 仍异常，手动 `export NO_PROXY=127.0.0.1,localhost`。
- **`Node.js >=20 not found`**：`_lib.sh` 会优先用 WorkBuddy 自带 node，否则用 PATH 上的 `node`；都没有时安装 Node ≥ 20。
- **WorkBuddy 已在运行**：先退出再 `launch-*`，否则新实例拿不到锁、CDP 起不来。
- **桌面快捷方式没生成**：无桌面写入权限，已回退到项目根目录的 `.command`。
- **`Theme ... is missing a v2 palette`**：你指向了一个旧版（schemaVersion 1）theme.json；本引擎需要 v2，见 [theming.md](theming.md)。
