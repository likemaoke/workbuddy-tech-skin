# 主题制作指南（schema v2）

> 核心思想：**主题 = 纯数据**。一份结构样式表（`assets/workbuddy-tech-skin.css`）渲染所有主题，
> 配色与"结构旋钮"都来自 `theme.json`。新增主题**不需要改 CSS**。

## 一个主题长什么样

```
presets/<your-id>/
├── theme.json        # 配色 + 旋钮 + 文案
└── background.png    # 壁纸（建议 16:9，≤16MB）
```

## 顶层字段

| 字段 | 说明 |
|---|---|
| `schemaVersion` | 固定 `2` |
| `id` | 主题 id，须与目录名一致，`apply-theme.sh <id>` 用它 |
| `name` | 显示名 |
| `image` | 壁纸文件名（相对 preset 目录），默认 `background.png` |
| `appearance` | `auto`（跟随系统，推荐）/ `light` / `dark` |
| `brandSubtitle` `tagline` `quote` `statusText` `projectPrefix` `projectLabel` | 品牌/文案元数据（引擎存入 DOM meta，供扩展使用） |

## 取值规则（重要）

- **随浅/深变化的值** → 放进 `palette.light` / `palette.dark`。
- **浅深相同的结构旋钮** → 放进 `art` / `surfaces` 顶层。

## `art`（壁纸构图，浅深相同）

| 字段 | 说明 |
|---|---|
| `focusX` `focusY` | 0–1，壁纸焦点位置（`background-position`） |
| `safeArea` | 文字安全区方向，目前用 `left` |
| `wallpaperOpacity` | 壁纸透明度。干净壁纸用 `0.9`+；繁忙/人物壁纸用 `0.2`–`0.3` |
| `wallpaperFilter` | CSS `filter`，无则 `"none"`。柔光风常用 `saturate(0.65) contrast(0.82) brightness(1.08)` |

## `surfaces`（结构旋钮，浅深相同）

| 字段 | 说明 |
|---|---|
| `bodySolid` | `true`=页面底色用实色；`false`=透明让壁纸透出 |
| `scrim` | `true`=加左侧阅读渐变 + 底部渐变（用配色自动拼，跟随浅/深） |
| `overlay` | `true`=整层半透明柔化叠层 |
| `shadowTintRgb` | 阴影色调，`"r g b"` 形式，如蓝 `"25 118 210"`、玫瑰 `"232 92 112"` |

## `palette.light` / `palette.dark`（每个键都是颜色或 `"r g b"`）

| 键 | 含义 | 对应 CSS 变量 |
|---|---|---|
| `bg` | 页面底色 | `--wb-bg` |
| `panel` | 侧栏/面板底色 | `--wb-panel` |
| `panel2` | 次级面板（tab/状态栏） | `--wb-panel-2` |
| `text` | 主文字（在 `bg` 上） | `--wb-text` |
| `muted` | 次要文字 | `--wb-muted` |
| `line` | 边框/分隔线 | `--wb-line` |
| `accent` | 主强调色 | `--wb-accent` |
| `accentHover` | 强调色 hover | `--wb-accent-hover` |
| `accentSoft` | 柔强调色 | `--wb-accent-soft` |
| `secondary` `highlight` `roseDeep` `gold` | 链接/选中/点缀色 | `--wb-secondary` 等 |
| `white` | "亮面"色：浅色模式=白，**深色模式=深色面**（输入框/气泡用它，自动随模式翻转） | `--wb-white` |
| `cardShade` | 聊天卡片底（可带透明度） | `--wb-card-shade` |
| `onAccent` | 实底强调色上的字色（通常白；浅强调色用深色） | `--wb-on-accent` |
| `panelText` | **在 `panel` 上的可读字色**（深面板用浅字、浅面板用深字——极性因主题而异，必须显式给） | `--wb-panel-text` |
| `panelTextMuted` `panelTextFaint` | 面板上次要/最弱字色 | `--wb-panel-text-muted/-faint` |
| `bgRgb` `panelRgb` `panel2Rgb` `textRgb` `mutedRgb` `accentRgb` `whiteRgb` | 上面同名的 `"r g b"` 三元组，用于半透明渐变/阴影 | `--wb-*-rgb` |

> 为什么有 `panelText`？科技蓝侧栏是深底（要浅字），粉色浅色侧栏是浅底（要深字），
> 两者极性相反，没法从 `text` 推导，所以必须各自显式声明。

## 新增主题：分步

1. 复制一个现有 preset：`cp -R presets/tech-robot presets/my-theme`
2. 换壁纸：把图存成 `presets/my-theme/background.png`
3. 编辑 `presets/my-theme/theme.json`：改 `id`/`name`、`art` 焦点与透明度、`surfaces` 旋钮、`palette` 两套配色
4. 应用：`~/.workbuddy/workbuddy-tech-skin/scripts/apply-theme.sh my-theme`

最小可改模板（在现有 preset 基础上只动这几处即可换肤）：

```jsonc
{
  "id": "my-theme",
  "image": "background.png",
  "art": { "focusX": 0.8, "focusY": 0.4, "safeArea": "left",
           "wallpaperOpacity": 0.25, "wallpaperFilter": "none" },
  "surfaces": { "bodySolid": true, "scrim": true, "overlay": false, "shadowTintRgb": "232 92 112" },
  "palette": {
    "light": { "/* 26 个键，见上表 */": "..." },
    "dark":  { "/* 同上 */": "..." }
  }
}
```

## 可读性准则（踩坑总结）

- **繁忙/人物壁纸**：务必 `scrim: true` + 低 `wallpaperOpacity`（0.2–0.3），否则文字会糊在花丛上。
- **干净/抽象壁纸**：可 `scrim: false` + 高 `wallpaperOpacity`（0.9+），让画面充分显现（科技蓝走这条）。
- **输入框/卡片**：引擎已强制 `--wb-white` 实底 + 描边 + 阴影，保持高对比，别去改 CSS。
- **焦点推到安全区对侧**：`safeArea: "left"` 时把人物/主体放在右侧，即 `focusX` ≥ 0.7。
- **深色模式的 `white`**：填深色面值（不是白），输入框/气泡才会在深色下变深。
- **`onAccent` 看强调色明度**：深强调色配白字；浅强调色（如亮粉）配深字，否则对比不够。

## 壁纸生成提示词要点

> 16:9；左侧平静低对比（留给 UI），右侧放主体；柔和配色；
> **no text, no watermark, no real person**；与你的 `accent` 色系呼应。

生成后裁掉任何水印，存为 `background.png`，再调 `focusX/focusY` 把主体落到右侧。

## 校验

```bash
python3 -m json.tool presets/my-theme/theme.json   # JSON 合法
~/.workbuddy/workbuddy-tech-skin/scripts/apply-theme.sh my-theme   # 实测
```

`light` 与 `dark` 的键集合必须完全一致（26 个），否则运行时报缺字段。
