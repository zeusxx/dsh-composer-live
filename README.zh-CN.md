<p align="center"><img src="https://github.com/zeusxx/dsh-composer-live/raw/main/assets/icon-180.png" width="96" alt="dsh-composer-live 图标"></p>

<h1 align="center">dsh-composer-live</h1>

<p align="center"><b>打 Markdown，边打边排版</b>。草稿仍在 DSH 输入框里编辑。</p>

<p align="center">[English](./README.md) · [简体中文](./README.zh-CN.md)</p>

<p align="center">
<img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT">
<img src="https://img.shields.io/badge/DSH-%3E%3D%200.1.5--rc.2-4c6ef5" alt="DSH >= 0.1.5-rc.2">
<img src="https://img.shields.io/badge/tests-339%20unit%20%C2%B7%20171%20E2E-2ea44f" alt="tests">
</p>

![在输入框中粘贴代码审查提示词，查看任务清单和高亮代码](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/prompt-demo.gif)

用 Chrome 或 Edge 打开 DeepSeek Harness 网页版（0.1.5-rc.2 或以上）。运行下面的命令后，重启 DSH 网页版。

```sh
dsh plugin --profile web add dsh-composer-live
```

[试一段代码审查提示词，看看预览和 Markdown 原文](https://github.com/zeusxx/dsh-composer-live/blob/main/docs/markdown-prompt.md)

dsh-composer-live 把 DSH Web 的输入框变成实时 Markdown 编辑器，支持加粗、斜体、带语法高亮的代码块、列表、引用和表格。发送时使用当前草稿的 Markdown 源文本。

草稿里的标题、列表和表格各自排版。点击链接名称可以就地修改文字和地址，点击复选框可以更新任务状态。长代码和宽表格可以在各自区域内横向滚动。点击源码按钮，可以查看和编辑全部 Markdown 字符。

它是一个**纯浏览器端插件**：零运行时依赖、不注入任何官方服务、不改官方源码。它在官方 0.1.5+ Lexical 输入框之上叠加增强，不重复 DSH 已原生提供的功能。

> 找 DSH **0.1.x**（textarea 架构输入框）的版本？那是 [`dsh-composer-md`](#faq)——本插件的前身，已停止维护。

## 截图

### 旧版浮层的焦点行（v0.3.0）

下图展示旧版浮层。光标所在行显示源码标记，其余行隐藏标记，但沿用原文的行距和字符位置。

![焦点行：光标行源码、其余行阅读形态](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/focus-line.png)

### Markdown 实时渲染

![输入框实时渲染效果](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/overview.png)

### 代码块

![代码块语法高亮与语言标签](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/code-block.png)

### 选区浮动格式条（v0.4.2 起默认关闭）

![选区上方浮现的浮动格式条](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/selection-bar.png)

选中一段文字时 B / 斜体 / 行内代码 / 链接四键浮现在选区上方（Open WebUI 形态）。**默认关闭**——常驻工具栏右侧的开关按钮（T 字图标）按需开启，选择跨会话记住（localStorage）。

## 功能

### 阅读排版（v0.6.0）

检测到 Markdown 标记时，阅读区按标题、段落、列表、引用和表格各自排版。完整表格显示为表格，闭合的代码块隐藏围栏并显示语法高亮。长代码和宽表格各自在块内横向滚动。

点击正文时，插件把屏幕上的位置对应到草稿中的字符，并把光标交给 DSH 编辑器。光标移到隐藏的星号、反引号或网址上时，可以临时展开所在的行内片段。点击链接名称可编辑名称和地址，点击任务复选框会更新原文里的 `[ ]` 或 `[x]`。

在已经排版的草稿里输入拼音时，原生输入框接收按键，拼音和选定的汉字显示在正在编辑的位置。普通文本、选中多字、打开 DSH 候选菜单，或无法对应光标位置时，使用原有编辑布局。工具栏的 `</>` 按钮可随时显示全文源码。

### 明暗主题

输入框读取 DSH 对话正文实际使用的颜色。切换明暗主题或皮肤时，正文、链接、行内代码、引用、代码高亮和表格会一起更新。旧版 DSH 如果没有提供 Markdown 渲染组件，插件会使用可用的 DSH 主题变量，再回退到当前文字色和系统颜色。

### Markdown 实时渲染

- 行内样式边打边生效，例如 `**加粗**`、`*斜体*`、`` `行内代码` ``、`~~删除线~~` 和 `[链接](url)`。网址里的成对括号会保留，后面的标点留在链接外。
- 阅读排版中，`![图片](url)` 保留为 Markdown 文本。原有浮层将它显示为胶囊，实际图片附件由 DSH 处理。
- 任务列表项 `- [ ]` / `- [x]` 在阅读区显示为可操作的复选框，已完成项的正文加删除线。

### 代码块

- 输入 ``` 时按普通文本显示，直到围栏**闭合**——不会出现打一半就被渲染的残块。
- **未闭合围栏行上按 Shift+Enter** 自动补全封闭块（块内空行 + 闭合围栏 + 块后空行），光标落回块内，直接开写。
- 已闭合块最后一个内容行按 ↓ 直接跳出，落到块后的普通行。
- 支持 js/ts/py/sh/json/yml/css/html 等语法高亮。围栏未标语言时，插件尝试从块内的内容推断。
- 阅读区在代码块上方显示语言标签。原有浮层将围栏字符淡化，标签显示在起始围栏附近。
- 代码块和行内代码使用局部等宽字体，前后的正文保留原有字体。

### 列表、引用、表格

- 列表行尾按 **Enter** 自动续项：无序列表保持符号（`-` `*` `+`）、有序列表递增编号（`1.` → `2.`、`3)` → `4)`）、缩进保留。**空列表项上按 Enter 退出列表**——两次 Shift+Enter 结束一个列表。
- `> ` 引用行同样续项（`>text` 无空格也算）；空引用项上按 Enter 退出。
- **Tab / Shift+Tab** 缩进或反缩进两空格，适用于单行或整块选区。光标在列表标记或行首空白处按 Tab 即嵌套子列表。候选菜单打开时由 DSH 处理按键。
- 表格首行（`|列A|列B|`，至少 2 列）行尾按 **Enter** 自动补 `|---|---|` 分隔行加一个空行，光标落空行。

### 工具栏与快捷键

- **常驻格式工具栏（v0.2.14 起在输入卡外正上方）**：加粗 / 斜体 / 行内代码 / 链接 / 列表 / 代码块 / 展开。选中文字时包裹，未选中时插入空标记。光标落在 `**…**` 内时加粗键自动点亮。工具栏与输入卡等宽，放在正文和附件上方。
- **选区浮动格式条**（Open WebUI 形态，**默认关闭**）：选中一段文字，加粗/斜体/代码/链接四键浮现在选区上方。工具栏按钮开关、跨会话记住选择。
- **Ctrl+B / Ctrl+I / Ctrl+E** 快捷加粗 / 斜体 / 行内代码——同时拦掉浏览器对 contenteditable 的原生加粗（那会悄悄往草稿里插入真正的 `<b>` 标签）。

### 粘贴处理

- **富文本粘贴转 Markdown（v0.5.0）**：从网页、Word 或其他 AI 聊天复制的粗斜体、列表、表格和代码块，可以转换成 Markdown。带文件的剪贴板交给 DSH。按 Ctrl/Cmd+Shift+V 会跳过插件的所有粘贴改写，包括引用续行和加围栏。改写后可撤销一次恢复。
- 粘贴超过 8 行或 4096 字符且有足够的代码特征时，会自动加代码围栏。九行普通说明里夹一条 `git status` 会保留原文。光标已在代码块里或剪贴板文本已含围栏时保持原文。
- **引用行多行续前缀**：光标在引用行粘贴两行以上，第二行起自动补 `> `。
- **标记转义（v0.5.0）**：`\*` 与 `` \` `` 按字面显示（CommonMark 语义）——反斜杠淡化、星号/反引号原样，不触发任何格式。

### 源码模式与渲染保险丝（v0.5.0）

- **源码模式全局开关**（工具栏 `</>` 键）：一键切回全文显示 Markdown 标记的官方原样形态——检查标记结构、精确复制源码用。默认关闭、跨会话记住、切换即时生效。
- **渲染异常回退**：渲染遇到异常时，插件恢复 DSH 的原有显示并在浏览器控制台记录错误。刷新页面可以重新尝试渲染。

### Esc 分发、主题、兼容

- **Esc** 按语境做对的事：官方候选菜单开着 → 归官方处理；展开态 → 收起；AI 生成中 → 停止生成。
- 一键**展开 70vh** 长文写作模式。
- 明暗主题自适应。输入法组字期间由 DSH 编辑器处理输入，格式工具栏暂停应用格式。
- 草稿包含 **@ 文件引用胶囊**时，整份草稿使用原有编辑布局，文件卡片由 DSH 显示和编辑。`/` 命令与技能名仍沿用官方引用色。
- 顺带修复官方在图片附件在场时的两个定位问题：候选菜单悬空浮出输入框、工具栏盖住缩略图。

### 不与 DSH 0.1.5 重复

官方输入框已原生提供、本插件刻意不重做的：`/` 命令菜单、`@` 文件引用、粘贴图片/文件转附件、Enter 发送 / Shift+Enter 换行、输入法保护、草稿持久化。

## 速查表

| 按键 | 语境 | 行为 |
| --- | --- | --- |
| Enter | 普通行 | 发送（官方） |
| Shift+Enter | 普通行 | 换行（官方） |
| Enter / Shift+Enter | 列表 / 引用行尾 | 续标记（有序递增编号） |
| Enter / Shift+Enter | 空列表 / 空引用项 | 删标记，退出列表 / 引用 |
| Enter / Shift+Enter | 未闭合围栏行 | 封闭代码块；光标落块内 |
| Enter / Shift+Enter | 表格首行（≥ 2 列） | 补分隔行 + 空行 |
| Tab | 代码块内 | 光标处插 2 空格 |
| Tab | 列表/引用标记头或行首空白 | 行首缩进（嵌套列表） |
| Tab | 其他位置 | 光标处插 2 空格 |
| Tab / Shift+Tab | 多行选区 | 整块缩进 / 反缩进 |
| Shift+Tab | 任意行 | 行首反缩进最多 2 空格（无缩进时只吞按键） |
| Ctrl+B / Ctrl+I / Ctrl+E | 任意 | 包裹选中加粗 / 斜体 / 代码，或插入空标记 |
| ↓ | 已闭合块最后一个内容行 | 跳到块后 |
| Esc | 菜单开着→官方 · 展开态→收起 · 生成中→停止 | 按语境分发 |

## 实测版本

每个版本发布前都在两个真实实例上跑完整 171 场景 E2E（覆盖两代支持的架构）：

| DSH 版本 | 状态 |
| --- | --- |
| 0.1.5-rc.2 | ✅ E2E 实测通过 |
| 0.2.0-rc.2 | ✅ E2E 实测通过 |
| 0.2.1-rc.5 | ✅ E2E 实测通过（主力环境） |

## 环境要求

- **DSH ≥ 0.1.5-rc.2**，`web` profile——本插件面向 0.1.5 的 Lexical contenteditable 输入框。
- **Chromium 系浏览器**（Chrome、Edge 等）：透明化技术依赖 `-webkit-text-fill-color`。
- 与操作系统无关——纯 DOM/CSS，无原生依赖。

## 安装

```bash
# 从 npm 安装（推荐）
dsh plugin --profile web add dsh-composer-live

# 或从本地目录安装（file: 安装为物理拷贝）
dsh plugin --profile web add "file:/path/to/dsh-composer-live"
```

**装完必须重启 web 实例。** 插件按启动时快照加载，光刷新页面会新旧 bundle 并存。

跑的是隔离实例？用 `DSH_HOME` 指向它，插件就装进那个实例（否则装进默认的 `~/.dsh`）：

```bash
DSH_HOME=/path/to/your/.dsh dsh plugin --profile web add dsh-composer-live
```

## 使用

装上即全量生效——安装、重启、直接在输入框里打 Markdown。

典型工作流：

- **代码块**：输入 ```` ```js ````，按 Shift+Enter——封闭块出现、光标在块内。写代码实时高亮；Tab 缩进两空格；最后一个内容行按 ↓ 跳出块后。
- **列表**：输入 `- 项目`，Shift+Enter 逐项续写；空项上再按一次 Shift+Enter 结束列表。Tab 嵌套，Shift+Tab 升回。
- **长文写作**：点展开键——输入框拉到 70vh；Esc 收起。
- **贴日志**：一大段代码或日志自动变成代码块；不想要就 Ctrl+Z。

## 工作原理

DSH 的 Lexical 编辑器负责保存草稿、接收键盘输入和管理撤销。阅读区用独立的 HTML 排版，并为可见文字记录其在原文中的字符位置。插件用这些位置在两个布局之间传递点击、选区和光标。选区交给 DSH 后，复制和剪切使用原文。

回到原有编辑布局时，插件使用按行更新的浮层。浮层用编辑器中字符的实际坐标绘制格式，并尽量复用未变化行的测量结果。这个浮层沿用原文的换行和宽度，阅读区则有自己的行距、字号和缩进。

插件读取编辑器 DOM 来还原文本位置，把 `br` 和段落边界计为换行，并给文件胶囊留一个占位。它通过 `data-` 属性识别输入框。格式化选区、引用续行等修改经 DSH 的编辑或粘贴通道写入草稿。

完整深读见 [docs/architecture.md](./docs/architecture.md)。

## 已知限制

- 表格的分隔行、代码围栏和部分空行缺少可定位的阅读区位置。需要直接改这些标记时，使用 `</>` 源码按钮。
- 使用原生选区或输入法时，若同一个文字节点里同时有正文和代码，该节点沿用正文字体，使光标对齐。
- 围栏补全的光标落位等 80ms（Lexical 异步提交）；极慢机器上光标可能偶发落位偏后。
- ↓ 跳出仅在**已闭合**块最后一个内容行触发；未闭合围栏走官方默认行为。
- 「停止生成」按 aria-label 双语枚举匹配；官方改文案时请直接点按钮。
- 仅 `web` profile；仅 Chromium 系浏览器。

## 开发

```bash
node test-live.cjs      # 339 项单测（纯函数，无需浏览器）
node e2e/run-e2e.mjs    # 171 场景 × 10 不变量的 E2E 套件（对着运行中的实例测）
node e2e/run-perf.mjs   # 性能门槛：空闲零渲染、打字帧中位 <20ms、长任务 ≤8（宽松防退化阈值）
```

E2E runner 要求被测实例已部署当前源码，路径全部由环境变量推导：`DSH_CL_PORT`（默认 8124）与 `DSH_CL_DSH_HOME`（默认取 `DSH_HOME`，再默认 `~/.dsh`）定位部署副本做版本对照，鉴权 cookie 自动获取。完整变量表见 [e2e/README.md](./e2e/README.md)。

套件复刻六种真实输入通道（字面 `\n` / 字面 `\r\n` / 逐行 br / insertParagraph / 合成 paste / 刷新恢复多段落），用一份独立投影与插件自身的投影逐字符交叉验证。

版本纪律：每次改动 bump `package.json` 并在 [CHANGELOG.md](./CHANGELOG.md) 记一笔。

## 与其它输入框插件的关系

本插件只做**编辑体验**这一层。其它输入框类插件做的是别的事情——互不重叠，可以同时安装：

| 插件 | 做什么 | 与本插件的重叠 |
| --- | --- | --- |
| **dsh-composer-live**（本插件） | Markdown 实时渲染、代码块、列表/引用/表格、格式工具栏、粘贴处理 | — |
| dsh-composer-plus | 输入框里的模型切换、推理力度、账号显示 | 无——不同层面 |
| dsh-client-composer-enter | 交换 Enter/Shift+Enter 的发送行为 | 无——只改键位映射 |
| dsh-prompt-history | ↑ 调历史输入（带前缀搜索） | 无——是回忆，不是渲染 |

## FAQ

**为什么只支持 Chromium 系？**
透明化手法（`-webkit-text-fill-color`）和若干光标行为是 Chromium 特有的。Firefox/Safari 需要另一套方案。

**会改变我发送的内容吗？**
发送使用当前草稿的 Markdown 源文本。可编辑的链接、任务勾选、格式化和粘贴转换都会先更新草稿。

**逐字符测量不慢吗？**
原有浮层按帧更新，并复用未变化行的测量结果。阅读区走浏览器正常排版。实际耗时随草稿、主题和宿主环境而变，可用上面的性能脚本测量。

**DSH 升级会弄坏它吗？**
插件通过 `data-` 属性识别编辑器。升级后如果编辑器结构、输入事件或主题变量变了，需要重新验证兼容性。DSH 0.1.5 从 textarea 切换到 Lexical 时，早期的 `dsh-composer-md` 就由本插件接替。

## 反馈

发现 bug、字符错位、或某个 DSH 版本上表现异常？欢迎[提 issue](https://github.com/zeusxx/dsh-composer-live/issues)——附上截图和 DSH 版本号会很有帮助。功能建议（新快捷键、高亮语言、块样式）同样欢迎。

## 许可证

[MIT](./LICENSE)
