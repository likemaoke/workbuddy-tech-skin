# WorkBuddy Skin — 统一多主题换肤引擎

_A multi-theme skin engine for the WorkBuddy desktop app — one CDP injector, many data-driven themes (tech-blue & pink-rose built in)._

一个引擎，多套主题。通过 Chrome DevTools Protocol (CDP) 向 WorkBuddy 注入样式，
**配色 / 壁纸 / 结构旋钮全部由 `theme.json` 数据驱动**——换主题不用改一行 CSS。

内置主题：

| id | 风格 | 关键旋钮 |
|---|---|---|
| `tech-robot` | 科技蓝 × 机器人，壁纸高显 | 壁纸 0.95、无遮罩、body 透明 |
| `pink-rose-character` | 粉系玫瑰人物，柔光梦幻 | 壁纸 0.25 + 滤镜、左/底遮罩、body 实色 |

> 本项目由原 `workbuddy-tech-skin` 与 `workbuddy-dream-skin` 合并而来，以 tech-skin 代码为基底。
> 旧的 `workbuddy-dream-skin` 已被本引擎取代，可不再使用。

## 效果预览 / Preview

> 截图为真实 WorkBuddy 窗口；左侧对话列表已做模糊处理以保护隐私。

**tech-robot**（科技蓝 × 机器人）

| 浅色 Light | 深色 Dark |
|:---:|:---:|
| ![tech-robot 浅色](docs/images/tech-light.png) | ![tech-robot 深色](docs/images/tech-dark.png) |

**pink-rose-character**（粉系玫瑰人物）

| 浅色 Light | 深色 Dark |
|:---:|:---:|
| ![pink-rose-character 浅色](docs/images/pink-light.png) | ![pink-rose-character 深色](docs/images/pink-dark.png) |

## 安装 / Installation

**前置**：macOS、已安装 WorkBuddy、Node.js ≥ 20（脚本也会自动使用 WorkBuddy 自带 node）、`git`。

```bash
git clone https://github.com/likemaoke/workbuddy-tech-skin.git
cd workbuddy-tech-skin
npm install        # 安装唯一运行时依赖 ws（仓库已含 lockfile，也可用 npm ci）
npm run setup      # 给 scripts/*.sh 加可执行位（克隆后通常已可执行，按需）
```

代码装好后，**安装引擎 + 换肤**（详见下方「使用 / Usage」）：

```bash
# 方式 A：一键 = 安装引擎 → 以 CDP 启动 WorkBuddy → 应用主题
./scripts/launch-and-apply.sh tech-robot

# 方式 B：先把引擎装到 ~/.workbuddy 并生成桌面快捷方式，之后按需换肤
./scripts/install-workbuddy-skin.sh
~/.workbuddy/workbuddy-tech-skin/scripts/apply-theme.sh tech-robot
```

> ⚠️ CDP 必须在**启动 WorkBuddy 时**用环境变量开启。若 WorkBuddy 已用普通方式打开，请先 **Cmd+Q 完全退出**再跑启动脚本，否则新实例抢不到单实例锁 / 端口。完整排障见 [docs/usage.md](docs/usage.md)。

## 使用 / Usage

```bash
# 一键：安装引擎 + 以 CDP 启动 WorkBuddy + 应用主题（参数可换主题）
~/.workbuddy/workbuddy-tech-skin/scripts/launch-and-apply.sh tech-robot
~/.workbuddy/workbuddy-tech-skin/scripts/launch-and-apply.sh pink-rose-character
```

> 启动前请先**完全退出**正在运行的 WorkBuddy，否则新实例拿不到单实例锁与 CDP 端口。

## 分步操作

```bash
# 1. 退出当前 WorkBuddy
# 2. 以 CDP 模式启动（默认主题，窗口起来后再换肤）
~/.workbuddy/workbuddy-tech-skin/scripts/launch-with-cdp.sh
# 3. 应用某个主题
~/.workbuddy/workbuddy-tech-skin/scripts/apply-theme.sh pink-rose-character
# 4. 恢复官方外观
~/.workbuddy/workbuddy-tech-skin/scripts/restore-theme.sh
```

## 桌面快捷方式

`install-workbuddy-skin.sh`（或 `launch-*` 自动调用）会在桌面创建：

- `Apply WorkBuddy Tech Robot.command`
- `Apply WorkBuddy Pink Rose.command`
- `Restore WorkBuddy Theme.command`

无桌面写入权限时回退到项目目录。

## 环境变量

| 变量 | 默认 | 作用 |
|---|---|---|
| `WBD_PORT` | `9222` | CDP 端口 |
| `WORKBUDDY_REMOTE_DEBUGGING_PORT` | — | 启动 WorkBuddy 时开启 CDP（`launch-*` 已自动设置） |
| `WORKBUDDY_APP` | `/Applications/WorkBuddy.app/Contents/MacOS/Electron` | WorkBuddy 可执行文件路径 |

## 工作原理（一段话）

WorkBuddy 是 Electron + Monaco，读取环境变量 `WORKBUDDY_REMOTE_DEBUGGING_PORT` 开启 CDP。
`injector.mjs` 用 Node 原生 `http`（避开系统代理对 localhost 的干扰）连 `127.0.0.1:<port>`，
校验 target 确为 WorkBuddy 渲染进程后，经 WebSocket 发 `Runtime.evaluate`：把整份 CSS 内联进 `<style>`，
由 `renderer-inject.js` 给 `<html>` 加命名空间类、按当前浅/深模式把 `theme.json` 的 `palette` 写成
`--wb-*` 变量、把结构旋钮写成 `data-wb-*` 属性、注入 base64 壁纸。CSS 只用 `var()`，因此同一份样式表
渲染所有主题。`appearance: auto` 时还会监听系统浅/深切换自动重设配色，**无需重跑脚本**。

## 自定义 / 新增主题

**不用改 CSS。** 复制一个 preset 目录，改 `theme.json` 的配色与旋钮，换张壁纸，然后
`apply-theme.sh 你的id`。字段含义、可读性准则、壁纸提示词见 **[docs/theming.md](docs/theming.md)**。
完整使用与排障见 **[docs/usage.md](docs/usage.md)**。

## 项目结构

```
WorkBuddy-Tech-Skin/
├── assets/
│   ├── workbuddy-tech-skin.css   # 唯一结构样式表（var 驱动，不含调色板）
│   └── renderer-inject.js        # 渲染进程：把 theme.json 数据写成 CSS 变量
├── presets/
│   ├── tech-robot/               # 主题 = theme.json + background.png
│   └── pink-rose-character/
├── scripts/
│   ├── _lib.sh                   # 共享：解析 node/app、代理、CDP 启动
│   ├── injector.mjs              # CDP 注入引擎
│   ├── install-workbuddy-skin.sh # 安装到 ~/.workbuddy + 桌面快捷方式
│   ├── apply-theme.sh [preset]   # 应用主题
│   ├── restore-theme.sh          # 恢复官方外观
│   ├── launch-and-apply.sh [preset]
│   └── launch-with-cdp.sh
├── macos/                        # 可双击的 .command 模板
└── docs/
    ├── usage.md                  # 使用与排障
    └── theming.md                # 主题 schema 与制作指南
```

## 说明

- 应用主题前，WorkBuddy 须以 CDP 模式运行（用 `launch-*` 或手动设 `WORKBUDDY_REMOTE_DEBUGGING_PORT`）。
- 恢复官方外观后，建议关掉 CDP 重新启动 WorkBuddy，以缩小本地攻击面。
- CDP 仅绑定 `127.0.0.1`，请勿在共享/不安全网络开启。
