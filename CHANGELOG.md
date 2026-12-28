# Changelog

> 更新日志以中文记录。Changelog entries are written in Chinese.

## 1.0.1（2026-12-28）

**Composer Live + [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader)** · 在旧消息里选一句话，点「引用到草稿」，就能接着写。

![从已发消息中选一句话，引用到新草稿](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/demo.gif)

- 修复与 Prompt Reader 一起使用时，「引用到草稿」左侧出现竖线、遮住「查看源码」或「查看排版」末字的问题。正文引用块的竖线保留。
- 两个按钮使用一致的图标尺寸、间距、悬停和键盘焦点样式，空间不足时换行。更新中英文联动截图和动图。
- 修复同一页面停用并重新启用 Composer Live 后，草稿排版和光标可能消失的问题。重新启用时会为当前输入框恢复排版，保留草稿内容。

- Fixed a stray line over Prompt Reader’s source toggle. Both actions now share the same hover and focus styles and wrap on narrow screens. Markdown blockquotes keep their left border.
- Re-enabling Composer Live now restores the visible draft and caret without a page reload.

在 DSH 网页版的运行环境中安装，然后重启网页服务并刷新页面。Install in your DSH Web environment, restart the service and refresh the page.

```sh
dsh plugin --profile web add dsh-composer-live@1.0.1
```

[中文使用说明](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/README.zh-CN.md) · [English quick start](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/README.md) · [npm](https://www.npmjs.com/package/dsh-composer-live/v/1.0.1) · [测试范围与首次按键性能记录](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.zh-CN.md#compatibility)

## 1.0.0（2026-12-27）

**Write in Composer Live. Bring earlier instructions back with [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader).** This release includes every change since the public 0.6.10 build. Both plugins work independently.

- Preview Markdown in DSH, fold long pastes without changing the text, edit tables and copy cells back to Excel.
- Use focus mode, a heading outline and previewable find and replace. Undo a batch in one step.
- Check for unfinished placeholders, code blocks or table rows on demand. No model call or send interception.
- With Prompt Reader, quote a verified message or selection at the cursor. Keep the draft on both sides.

[English quick start](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.0/README.md) · [中文使用说明](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.0/README.zh-CN.md) · [npm](https://www.npmjs.com/package/dsh-composer-live/v/1.0.0)

![Composer Live and Prompt Reader working together](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.0/docs/screenshots/demo.gif)

**从 0.6.10 升级的用户**，现在可以在同一份草稿中按章节写长文、收起材料、编辑 Excel 表格。发送前能查漏，回看旧对话还能把原话带回新草稿。

```sh
dsh plugin --profile web add dsh-composer-live@1.0.0
```

**Optional · 选装 [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader/blob/main/README.zh-CN.md)**

```sh
dsh plugin --profile web add dsh-prompt-reader@0.1.0
```

Restart DSH Web and refresh the page. 两款可一起安装后重启 DSH 网页服务并刷新页面。已在 Windows 的 DSH Web 0.2.2-rc.5 验证。Chrome 通过 204 个通用场景，Edge 通过写作与联动专项。另有 694 项单元测试。

- 在「更多 → 发送前检查」中手动核对代码围栏、表格列数、未填占位符、重复长段落和可验证的原生引用变化。按行定位，支持忽略和恢复。不自动修改或拦截发送。
- 与 Prompt Reader 同时启用时，可从有完整源码的历史消息中引用原文或选区。文字插入当前草稿，保留前后内容，可一步撤销。无法核对原文时提示限制。
- 增加两款插件单独启用、同时启用及停用后的阅读与原文检查。更新浏览器和设备实测范围。所有检查均在本地运行。

## 0.10.0（2026-12-27）

- 从「更多」进入专注模式，调整写作宽度、查看字符数与行数。沿用 DSH 原输入框，切换视图时保留选区、撤销历史、附件和引用。
- 文档大纲支持跳到同名标题、折叠章节及编辑前展开。代码块内的井号不会出现在大纲中。
- 在当前草稿内按文字查找、逐处替换，或核对预览后全部替换。跳过原生引用，全部替换可一步撤销。
- 集中设置浮动工具栏、源码显示、Enter、Tab、粘贴和自动折叠。保留旧偏好，可恢复默认值。Ctrl/Cmd+Enter 始终交给 DSH。

## 0.9.0（2026-12-26）

- 光标在表格里时，点常驻工具栏的「更多」就能增删行列、调整列对齐、复制整张表。删除有内容的行列前可以核对内容。一次撤销能恢复原文和光标。
- 在排版视图按 Tab 或 Shift+Tab 前后换格。末格再按 Tab 自动增加一行，首格按 Shift+Tab 退出。宽表在表格内横向滚动，空白单元格可以直接点进去输入。
- 从 Excel 粘贴或粘贴制表符分列的文字时，必要时先预览转换结果，允许取消或保留原文。长材料仍按用户设置先收起。
- 「复制到 Excel」同时写入网页表格和分列文本，保留空列、前导零、首尾空格、竖线及单元格内换行。识别 Windows Excel 随表格附带的预览图，避免把它误当成附件。

## 0.8.2（2026-12-26）

- 隔离对话记录、输入框和展开材料的滚动。输入框或材料到达边界时，滚轮不再带动对话记录。鼠标移回对话区后，照常滚动历史消息。
- 输入框已经在顶部或底部时，里面的长材料仍能独立滚动。保留浏览器原生滚动和缩放，不修改 dsh 主程序。

## 0.8.1（2026-12-26）

- 展开长材料时，原文使用当前 DSH 主题的输入框字体，保留原始空格和换行。转换成代码块后仍使用等宽字体。
- 鼠标停在展开的原文内时，滚至顶部或底部不会继续滚动外层正文。
- 材料操作按钮使用主题的底色、边框和强调色，支持悬停、按下与键盘焦点提示。窄屏下缩小按钮左右留白。

## 0.8.0（2026-12-26）

- 常规粘贴达到 100 行或 5,000 字符时自动收起。首行、行数、字符数和「全文发送」仅在排版视图显示。可从工具栏「更多」修改两个门槛或关闭。
- 每段材料可独立命名、展开、复制、编辑、移除或转为正文。编辑和移除可用一次 Ctrl/Cmd+Z 撤销。相同内容按位置区分。
- 按需转为引用、代码块、Markdown 或表格。无格式粘贴、原生引用和附件仍由 DSH 处理。
- 长材料跳过逐字定位。无法可靠匹配区间时显示原文，不截断草稿。

## 0.7.0（2026-12-26）

- 在列表项中按 Shift+Enter 拆分，插入或整项删除后更新同级编号。保留起始值、分隔符与独立列表边界。
- 用「更多」移动或缩进一组条目，子项跟随。Windows 列表支持 Alt+↑ / ↓。
- 批量切换列表、任务清单、引用、二级标题和正文，保留空行、行内格式和 DSH 原生引用，支持一步撤销。
- 点击代码块语言标签，可切换语言、仅复制代码、收起、展开或移除围栏。收起时仍发送完整代码。
- 选中文字粘贴网页地址可生成链接。提供复制可见文字和 Markdown 原文的独立入口，原生复制与原文粘贴沿用宿主行为。
- 常驻栏按当前内容显示操作，窄屏下可展开更多菜单。增加删除线和清除行内格式，浮动栏仍默认关闭。

## 0.6.11（2026-12-26）

- 列表、引用、表格和代码围栏行末的 Ctrl/Cmd + Enter 交还 DSH 处理。Alt 和混合修饰键也不再触发续写。
- 任务清单换行后保留缩进和项目符号，新任务默认未勾选。在空任务项换行即可退出。
- 表格数据行换行不再重复添加分隔线。粘贴网页表格时，单元格里的竖线不会把内容拆到另一列。
- 选中完整的加粗、斜体或行内代码，再用一次相同格式即可取消。可以只选正文，也可以连同标记一起选中。一次撤销恢复原文和选区。

## 0.6.10（2026-12-23）

- 修复排队消息条遮住格式工具栏上缘的问题。展开和收起排队列表时，消息条与工具栏之间都保留间距。感谢 @GUODnuli 提交 [PR #1](https://github.com/zeusxx/dsh-composer-live/pull/1)。

## 0.6.9（2026-12-15）

- 选中文字时保留列表缩进、段落间距和换行位置。标题、引用、代码块和表格也保持排版，复制和剪切仍取自 Markdown 原文。
- 加粗选中文字后立即点击另一行，后续输入会落在新点击的位置。
- 长草稿末尾的光标移到最后一行时，提前露出底部留白，避免拖选时再滚动一小段。

## 0.6.8（2026-12-14）

- 修复从 DSH 输入框复制或剪切整段文字再粘贴时，@ 引用消失的问题。支持会话、文件和文件夹引用，保留同一段里的多个引用、重复引用、空行和缩进。一次撤销即可还原粘贴前的草稿。
- 引用和正文能逐一核对时，粘贴会恢复 DSH 原生引用。信息不全、编辑器不兼容或使用无格式粘贴时，交给 DSH 保留剪贴板原文。

## 0.6.7（2026-12-14）

- 修复从输入框复制多行文字再粘贴时，换行变成空格的问题。即使草稿里带有 @ 引用，也能保留原文的空行和缩进。

## 0.6.6（2026-12-13）

- 在 Markdown 草稿里用 @ 引用其他会话或文件时，保留代码块、行内代码和段落排版。引用仍由 DSH 保存、剪切和删除。
- 纯文本在拼音组字和确认候选词时沿用原生文字位置。手动横向滚动代码块或表格后，在正文继续输入也能保留滚动位置。

## 0.6.5（2026-12-13）

- 重新导出 180 和 256 像素的插件图标，四角改为透明，去除深色背景上的白边。

## 0.6.4（2026-12-10）

- 更新中英文首页的安装说明和输入框演示，新增可复制的 Markdown 代码审查提示词与预览截图。本次仅更新文档。

## 0.6.3（2026-12-09）

- 阅读排版的正文、标题、列表、引用、表格和代码文字改为跟随 DSH 对话正文配色；浅色、深色主题及皮肤切换时不再使用插件自定的正文色。

## 0.6.2（2026-12-07）

- 在排版后的草稿里连续输入拼音时，组字和确认候选词沿用当前段落的位置。原生输入框仍负责接收输入和撤销。
- 在长 Markdown 草稿末尾续写时，原生光标与屏幕上的文字对齐，避免每次按键都让正文上下滚动两次。

## 0.6.1（2026-12-06）

- 从 npm 上的 0.5.2 升级后，可直接在草稿中编辑排版后的标题、列表、引用和表格，点击链接名称修改地址。长代码和宽表格可在各自区域内横向滚动。
- 完成代码块后，在正文中连续按 Shift+Enter，空行沿用同一套排版。编辑代码块内部空行时，光标也能落到对应行。
- 在块后续写或滚动时，代码背景、语言标签、引用底色和分隔线跟随原文。补充了从空草稿开始的多步输入回归，并在浅色、深色和展开状态检查中间画面。

## 0.6.0（2026-12-06）

- 草稿中的标题、列表、引用和表格使用独立排版。长网址收在链接名称里，代码和表格可以在各自区域内横向滚动。
- 点击链接名称可以修改名称和地址，点击任务框可以切换完成状态。正文、代码和复选框共用同一份 Markdown 草稿。
- 识别较长的代码围栏和含成对括号的网址。普通说明里偶尔出现一条命令时保留原文，按原文粘贴时跳过自动格式处理。
- 选好文字加粗后，可以立即点到另一行继续输入中文。撤销时，中文输入和加粗各自占一步。
- 长草稿的输入、选区变化和编辑器更新共用每帧一次的绘制。候选菜单关闭时，跳过菜单定位。

## 0.5.2（2026-12-02）

**仍然只改 npm 简介，插件代码与 0.5.0 完全一致。**

### 🔍 npm 搜索可见性（续）

- 0.5.1 发布后实测：两词搜索（`dsh composer`、`dsh markdown`）排名大幅上升，但三词搜索（`dsh markdown editor`、`dsh live preview`）没有变化。
- 原因是 npm 搜索要求**查询的几个词整串连续出现**才给高分，只连对一部分不算。实测三词搜索下，简介里含整串的包得 124～254 分，其余全部在 95 分以下。
- 本版把这几组整串写进简介：`DSH Markdown editor`、`DSH live preview`、`DSH composer`。

## 0.5.1（2026-12-02）

**只更新 npm 包的简介与关键词，插件代码与 0.5.0 完全一致——已安装 0.5.0 的用户不需要升级。**

### 🔍 npm 搜索可见性

- **简介重写为中英双语**，让常见搜索词在简介里连续出现。实测 npm 搜索对「查询的几个词相邻出现」给很高的分：搜 `dsh composer` 时，简介里写有连续 "DSH composer" 的包普遍排在两个词分开写的前面，名字里有没有 composer、下载量多少都压不过这一点。
- **关键词补充** `markdown-editor`、`markdown-input`、`code-block`、`task-list`、`rich-text` 与中文词（输入框、实时预览、代码块、markdown 编辑器）。

## 0.5.0（2026-11-22）

**竞品调研落地版：吸收 dsh-markdown-input（takeover 路线竞品）与 ChatGPT 输入区行为验证过的四个能力 + 一个防御性加固。**

### 🛡️ 渲染异常保险丝（paint layer 路线的「看不见的输入框」防御）

渲染主链任何一段抛错（锚表收集/度量/签名/字符渲染——官方 DOM 结构变化时最可能发生），以前的表现是**编辑器文字已透明化、渲染层又没画出来 = 用户面对一个看起来空了的输入框**（文字实际还在，发送正常，但看不见）。现在 `render()` 薄壳化：抛错即摘掉透明化回到官方原样显示 + 清渲染层 + console 留痕（`[dsh-composer-live] render failed; degraded...`）+ 页面级降级标志（本页生命周期内不再重试，防每键重抛刷屏；刷新自然重置）。既有三类自愈型兜底（锚表漏收/渲染段抛错/批量插入中间态）保持「下一轮重判」语义不变。

### ⌨️ 源码模式全局开关（工具栏 `</>` 键）

一键把输入框切回**全文显示 Markdown 标记的官方原样形态**（不透明化、无渲染装饰、无焦点行变换）——检查标记结构、精确复制源码用。竞品与 ChatGPT 双重验证过的刚需（ChatGPT 无关闭开关曾引发三轮社区反弹）。默认关闭，localStorage 持久化，切换即时生效（开=立即回官方，关=立即恢复渲染）；键盘行为不受影响（列表续项/Tab/快捷格式照常）。

### 📋 富文本粘贴转 Markdown（Paste as Markdown）

从网页/Word/其它 AI 聊天复制内容时，剪贴板的 `text/html` 格式（斜体、列表、表格、代码块结构）以前全部丢失（官方粘贴只插纯文本）。现在自动转换为干净的 Markdown 源码进输入框（零依赖自研 DOM walker，~200 行）：

- **决策树**（竞品同语义）：剪贴板带文件（图片）→ 官方附件管线；Ctrl/Cmd+Shift+V 后 1 秒内 → 原生（用户明确要无格式粘贴——paste 事件不带按键状态，靠 keydown 时间窗）；无 html → 原生；转换结果与纯文本无增益（普通段落）→ 原生；其余 → 转换
- **覆盖**：段落/标题/粗斜/删除线/行内码/链接（协议白名单）/嵌套列表（缩进、项间紧贴）/引用/围栏代码块（保留 language-* 标签）/表格（表头+分隔行）/hr；img 丢弃、script/style 剥除、Word 垃圾标签（MsoNormal/o:p）透明
- **插入通道**：与引用续前缀同款「改写剪贴板 + 120ms 延后重放」——单次进撤销栈（Ctrl+Z 可撤销），重放剪贴板只带 text/plain 不会二次命中转换
- 转换优先于引用续前缀/大段包代码块判定

### ✏️ 标记转义 `\*` 与 `` \` ``（CommonMark 对齐）

`\*不是斜体\*` 以前被当斜体渲染（正则前导组吃掉反斜杠）——现在转义的标记符字面显示、不触发任何格式（斜体/粗体/行内码），反斜杠淡化（mk 形态）。占位法实现（控制字符免疫，两字符进两字符出）保证渲染段与编辑器字符数守恒、光标对齐零影响；前导非反斜杠才认转义（`\\*` 是转义反斜杠+正常标记）。

### 🔧 修复：偏好覆盖写互相清键

浮动条开关的旧写法是整对象覆盖 `localStorage['dsh-composer-live.prefs'] = {floatBar:...}`——两个开关并存时会互相清掉对方。改为合并写（`setPrefs`），开关互不干扰。

**验证**：单测 252→**287**（+35：转义 6/粘贴决策树 6/手势跟踪 5/clipboard 探测 3/转换器 21，含 DOM mock 基建）；E2E 161→**170**（新增 N1 渲染保险丝/esc1 转义/F4-F6 源码模式/V8-V11 富文本粘贴）；E2E 基建：`wait`/`breakRender`/`restoreRender`/`expectFuse`/`resetFuse` 五 op、INV-8 场景级 `allowConsoleErr` 豁免、`clickBtn` ensure 判定与 `setPrefs` op 泛化多开关。

## 0.4.2（2026-11-21）

### ⚙️ 选区浮动格式条改为「工具栏开关 + 默认关闭」（用户拍板）

跟随选区浮出的 B/斜体/代码/链接浮动条从「默认常开」改为**默认关闭**：常驻工具栏右侧新增开关按钮（T 字图标，展开键左边），点击切换、跨会话记住（localStorage `dsh-composer-live.prefs`）；关闭瞬间正在显示的浮条立即收起，开启瞬间若恰有选区则立即浮现（selectionchange 不会因点击按钮再触发，主动补一次）。`aria-pressed` 随开关态同步（可访问性）。

- `updateFloat` 前置 `floatBarEnabled()` 判定——关闭态零开销返回
- `updateToolbarMarks` 改为 `FMT_KEYS` 白名单轮转：顺手修复既有小 bug——工具栏复用路径（card 重建）会把展开键收进 `__dshClBtns`，旧实现无差别 toggle 把展开键的 active 高亮清掉
- E2E 新增 F 组 3 场景（默认关不浮现 / 开启后浮现 / 关闭后收起并复位），全套 158→**161**；README 场景数字同步

> 同日另一报障「展开输入模式的绿色长横线」定位为 **onepage 皮肤的**全局 `:focus-visible` 聚焦环命中展开态高输入框（70vh 顶边成全宽青瓷线），修在皮肤 v0.4.4（`[data-composer-input]:focus-visible { outline: none }`），与本插件无关、无需改本包。

## 0.4.1（2026-11-20）

### 🩹 修复「删代码块围栏后长行错位 289px」——字体切换的同步时机

**症状**（用户实测报障）：粘贴含闭合代码块的内容后，删掉闭合围栏 ``` 的最后一个反引号 → 整段代码内容变成流式段落、行间异常空隙、长英文行横向错位（实测最大 289px）。同类表现：粘贴后换行输入错位、连续粘贴错乱。

**根因**：v0.4.0 把「度量复制到渲染层」挪到了渲染签名判断之后，而它在执行顺序上位于等宽整框（MONO_ALL）切换**之前**——删围栏使代码块从闭合变未闭合、输入框要从等宽切回普通字体，但那一轮度量读到的是切换前的等宽旧值；此后 hasCode 翻转又不改变渲染签名的任何字段 → 签名恒命中 → 渲染层**永远停在等宽字体**。中文两种字体栈走同一回退所以不偏，纯英文的字符宽度完全不同，越长偏得越远。v0.3.x 每轮都跑度量复制，下一个事件就自愈，故从未暴露。

**修法**（两层）：
- MONO_ALL/KEEP 的 class 定型**提前到签名与度量读取之前**——切换轮读到的就是本轮真实字体，一次到位
- 渲染签名追加 hasCode 位——即使出现时序边界，下一轮签名必 miss 兜底修正

**验证**：定向场景 Z17（超长单行代码块→Backspace 删围栏，修复前 INV-3 超差 664/684 字符、maxDx 289px）红转绿；新增 Z 组 17 个粘贴组合场景（大段/Markdown/富文本/CRLF/块内/连粘/全选替换/行首编辑/Esc/删围栏）全部固化；全套 158 场景双环境全绿。

## 0.4.0（2026-11-20）

**行级差量渲染——长文档打字从「每键全文档重建」到「只重写光标行」。视觉零变化，纯性能版。**

### ⚡ 渲染层改「行容器定位 + 行级差量替换」

以前每敲一个键，整个渲染层（背景 + 全部文字段）推倒重建：200 行文档打 60 个字实测 33 次超 50ms 的长任务（最大 170ms、22% 的帧超 32ms）——长文档打字的顿挫感全部来源于此。现在：

- **渲染层结构改为「背景层 + 每行容器」**：行容器承担绝对定位（锚在行首字符坐标），行内文字段坐标改为相对行首——行内容与行位置彻底解耦
- **打字只重写变化的 1-2 行**：行文本与形态（焦点态/引用装饰/等宽位）未变的行，正则解析、token 化、DOM 重建全部跳过，行 HTML 直接复用；实测 60 键去重后**只重写 1 个行容器**（差量命中率 99%+）
- **光标跨行只重写新旧两行**（旧行回阅读态 + 新行进源码态），不再全文档重建——拖选/跳行的顿挫同步消失
- **上游折行变化不再引发下游重测**：测量缓存验证拆为 x/y 两半——x 过而 y 偏 = 整行平移，缓存坐标就地重定基（1 次测量 + 加法，替代整行数千次重测）
- **firstDiff 短路**：首个文本变化行之上的行整体跳过验证与定位——打字稳态成本与文档长度解耦，200 行和 20 行一样轻

**实测（200 行文档，与 v0.3.x 同一把尺子）**：打字 60 键长任务 33 次 → **0 次**（max 170ms → 0）；超 32ms 帧占比 22% → **0**；扩选长任务 109ms → **0**；空闲零渲染保持不回归。

### ⚡ 每键热路径瘦身

- **卡底色查询移出每键路径**（0.3.1 引入的祖先链 `getComputedStyle` 每键 3-6 次 → 只随主题/换肤变化时重查，2 秒兜底）
- **度量读取拆轻重两段**：签名命中路径（空闲/同行光标移动）只读 color+padding 两属性；全量度量复制只在真渲染时跑
- **keydown 白名单早退**：普通打字键不再经过锚表构建（每键省 O(文档) 遍历）
- 顺手修一个存量 O(N²)：等宽位判定从行循环内提出（200 行文档每帧 4 万次 → 1 次）

### 🧪 性能门槛固化（`e2e/run-perf.mjs`）

136 个 E2E 场景只管「画得对不对」，本版起「跑得快不快」也有自动化门槛：空闲零渲染 / 打字帧中位 <20ms / 长任务 ≤8 次 / 扩选 ≤60ms，双环境各跑一次，宽松阈值防退化不误报。`diag-perf.mjs` 同步新增「重写行数」直接指标。

## 0.3.1（2026-11-15）

### 🩹 代码块配色改「从输入卡底色派生」——修复部分皮肤深色下代码块与输入框同色隐形

0.3.0 的代码块背景跟随官方变量 `--dsw-alias-markdown-code-block`，但 OnePage 这类皮肤把它定义成「页面底色 + 半透明」——深色模式下输入卡底色恰好等于页面底色，叠加后**代码块与输入框完全同色**（实测 onepage 深色：卡 `#211e1d` + 块 `#211e1db0` → 归零），浅色下也只剩勉强可辨的淡米色。

- **代码块/语言标签/行内代码（含图片胶囊、任务标记等胶囊家族）改为从「输入卡实际底色」派生**：`render()` 把卡底写成 `--dsh-cl-card-bg`，CSS `color-mix()` 派生深浅两档——跟随的正确语义是**跟随所在容器**，而非跟随消息区变量；换肤/换主题/亮暗切换自动保证有层次
- 派生值经方案预览页（实测色值 1:1 还原、明暗对比）拍板：深色块 = 卡底压暗一档，浅色块 = 暖灰一档
- `@supports` 守卫：不支持 `color-mix` 的老内核回落 0.3.0 观感，不劣化
- 语法高亮 token 仍跟随官方 shiki 主题不变

## 0.3.0（2026-11-15）

**主题跟随 + 焦点行（源码/阅读视图分离）——输入体验的一次跨越。**

### ✨ 焦点行：光标行是源码，其余行是阅读视图（Obsidian「实时预览」式）

以前输入 `**bold**`，星号和粗体同时出现在一行里——「源码视图」和「阅读视图」混在一起。现在：

- **光标/选区所在行显示完整源码标记**（可编辑，标记可见）
- **其余行自动切换为阅读形态**：
  - 行内标记（`**` `` ` `` `~~` `[]()`）与 `##`、`>` 前缀隐身——只剩粗体、胶囊、竖条
  - 无序列表 `-` 渲染为 **圆点符号**
  - 任务 `- [ ]` / `- [x]` 渲染为**真复选框**（勾选态绿底白勾）
  - 有序列表保留数字；表格行与代码围栏恒为源码（编辑结构）
- **输入框失焦时全部行变阅读形态**——整个输入框就是一片干净的预览
- 「隐身」只是渲染层不画（`color:transparent`），字符占位原样保留——**光标对齐零风险**

### 🎨 颜色全面跟随主题（不再写死任何色值）

所有渲染颜色改为优先读官方/皮肤 CSS 变量，换皮肤、换主题、亮暗切换**零改码自动跟随**：

- 强调色 → `--dsw-alias-link`；行内代码底 → `--dsw-alias-markdown-inline-code`（**与消息区同源——打字时和发送后颜色终于一致**）
- 代码块底 → `--dsw-alias-markdown-code-block`；**代码高亮 token 整套跟随官方 shiki 主题**（`--shiki-token-*`，与消息区代码块完全同色）
- 标记字符 → `--dsw-alias-label-dimmed`；任务完成 → success token；工具栏/浮动条/toast → 官方表面层 token
- 0.1.x 等无这套变量的宿主自动回退内置亮暗配色（双环境 136×2 E2E 验证兼容）

### 🔧 实现与验证

- 渲染签名追加 `editSig`（选区行集合指纹）——拖选跨行、焦点进出都正确触发重渲染
- 新增纯函数 `computeEditLines` / `toReadingForm` / `lineIndexOfOffset`；有序列表标记加 `dsh-cl-lnum` 类
- 单测 220 → **246 全过**；E2E 双环境（DSH 0.1.5 与 0.2.1）各 **136/136 全绿**；真环境焦点行/主题跟随逐项实测通过

## 0.2.23（2026-11-08）

**引用行多行粘贴续前缀**：光标在引用行（`> ` 开头）粘贴两行以上纯文本时，自动从第二行起补 `> ` 前缀并入引用块（Typora 同款行为）。防误伤四条：第一行永远原样（接光标处并入当前引用段落）；粘贴内容本身已是引用块（非空行全带 `>`）不处理避免双重前缀；混合内容只给不带 `>` 的行补（保留嵌套 `>>`）；单行粘贴与普通行光标不处理。引用语境优先于「大段粘贴包代码块」（引用行里粘代码也续前缀，撤销后可用工具栏手动包）。单测 14 例 + E2E V1–V7 场景；`pasteClip` 新 op 走真实 Ctrl+V 同事件管线。**插入通道的坑（E2E 抓出）**：paste 上下文里逐行 beforeinput（insertInline）在 0.2.x 丢首段、合成 paste 重放在 0.1.5 丢首段——两代 Lexical 的 paste 后处理竞态方向相反，终局方案 = 改写剪贴板后 **120ms 延后重放**（等 Lexical 安顿再走官方管线原生插入，一条撤销记录），双代全绿。粘贴大段 Markdown 的实时渲染（标题/粗斜/行内码/链接/代码块高亮/引用/列表/任务/表格）经实测本就完整支持，V7 场景固化防回归。

## 0.2.22（2026-11-01）

**图标空白修复**：0.2.21 的图标生成脚本漏设视口尺寸——Chrome 默认视口约 800×600，180px 的 SVG 缩在左上角，整幅截图 90% 是白色空白（README 顶部与市场引用都是「一小角图标+大片空白」）。补 `Emulation.setDeviceMetricsOverride` + 截图 clip 后重生成，图标主体铺满画幅。

## 0.2.21（2026-11-01）

**插件市场元数据补全（用户在 dshmarket 市场条目发现信息不全）：宿主声明、插件图标、双语描述门面。**

- **新增 `dsh.engines.dsh: ">=0.1.5-rc.2"` 宿主声明**——此前市场条目显示「未声明宿主要求」标签；声明后插件管理器的版本兼容判断与市场信息都有明确依据。
- **新增插件图标**（`assets/icon-180.png` / `icon-256.png`）：墨底圆角方 + 青瓷闪电 + 暖白光标线（Chrome 矢量渲染截图生成）；`package.json` 增 `icon` 字段，npm files 白名单与发布白名单同步收录。
- **package.json description 英文化精炼**（旧的是中文长句，npm 搜索与英文市场不友好）：`Type Markdown, see it rendered live — Open-WebUI-style composer for DeepSeek Harness (DSH) web. …`
- **README（双语）顶部品牌化**：居中 logo + 标题 + 一句话卖点 + 徽章居中。
- 同步更新 GitHub 仓库 description / homepage（市场英文描述的抓取源）。


## 0.2.20（2026-11-01）

**demo GIF 重录：修正分镜与列表自动续项的交互，任务勾选框与代码块补全过程正确呈现。**

- 0.2.18 的 GIF 分镜在列表行尾按 Shift+Enter 后**又手打了 `- `**——续项功能已自动补前缀，实际文本变成 `- - [x]`（双横线嵌套），勾选胶囊的渲染条件不满足，GIF 里勾选框没出现（用户指正）。
- 修正后的分镜**顺着续项行为**：Shift+Enter 接受自动补的 `- ` 直接打 `[x]…`（勾选胶囊正常渲染），任务行后空项再按一次 Shift+Enter **顺带演示「空项退出列表」**，然后围栏补全成代码块。
- 画面防线加固：hero 态优先（不再点「选择工作区」——进工作区会展开侧栏露出真实工作区名）；`[class*="workspaceLabel"]` 隐藏（hero 输入组顶部的工作区选择器）；顶部遮罩 52→100px。DOM 级验证：`dsh-cl-task-done` 勾选胶囊、`dsh-cl-dl` 删除线、`dsh-cl-tok-*` 语法高亮 class 全部在位。

## 0.2.19（2026-11-01）

**README 图片引用改为 GitHub 绝对 URL（npm 包页面渲染修复）。** npmjs.com 不解析包内相对路径图片——0.2.18 的 demo GIF 与三张截图在 npm 页面会显示破图。全部改为 `raw/main` 绝对链接，GitHub 与 npm 双端正常渲染。GitHub 仓库同步补齐了全部 8 个版本的 Release（含正文）并加上 `dsh-plugin` topic（dsh-plugin.org 自动发现收录）。

## 0.2.18（2026-11-01）

**文档与发布物料更新（功能零变更）——README 双语大修 + 首个动态演示 GIF。**

- **新增动态演示 GIF**（`docs/screenshots/demo.gif`，960×540、109 帧、1.8MB）：真实逐字打字过程——行内四件套（粗体/行内代码胶囊/斜体/删除线）、列表与任务项、```` ```js ```` 围栏自动补全成代码块并语法高亮，一镜到底。录制脚本 `e2e/capture-demo-gif.mjs`（CDP screencast + trusted 逐字打字通道，随仓库工具链留档，发布白名单不含）。
- README（中英双语）五处增强：顶部嵌入演示 GIF；徽章更新为「206 单测 · 129 E2E」；新增「实测版本」表（0.1.5-rc.2 / 0.2.0-rc.2 / 0.2.1-rc.5 三代全绿，双环境 E2E 是本插件独有的质量承诺）；新增「与其它输入框插件的关系」对比表（composer-plus / composer-enter / prompt-history 互不重叠可共存）；新增「反馈」段（issue 入口）。
- 修正过时数字：单测 188→206、E2E 62→129 场景。
- npm keywords 增补（live-preview / toolbar / format / paste）。

## 0.2.17（2026-10-24）

**渲染性能大优化：空闲主线程占用 98% → 0、打字帧率 6fps → 125fps（200 行文档实测）。**

- **问题画像**（diag-perf 基准，200 行文档）：优化前空闲 10 秒 161 次全量渲染（16 次/秒）共 9.8 秒长任务（**98% 主线程占用**）；打字 60 字 140 次渲染、帧中位 175ms（≈6fps）；拖选扩选 20 次触发 75 次渲染。
- **根因**：① MutationObserver 观察整个 `document.body`——页面上其它组件（皮肤中心/费用统计/React 渲染）的任何 DOM 活动都转化为本插件的全量渲染；② `selectionchange` 无合帧直通 render，拖选以指针级频率触发；③ 500ms 兜底轮询每轮全量；④ **每次渲染全量无短路**——3000 字符逐个 `getBoundingClientRect` + 每行 DOM 解析 tokenize + `innerHTML` 整块重建。
- **修法四件**：① **渲染签名短路**——内容 + 光标行 + 相对几何（相对 overlay 的坐标，滚动天然零重渲染）+ 字体栈 + 主题色全部相同则跳过测量与重建（只更新随精确光标变的工具栏高亮）；② **行级测量缓存**——行的字符 rect 只依赖行文本与行起点，key=行文本、布局代（字体/几何/主题）变化整体作废、命中后验证行首字符 x/y（前行动态折行会平移本行）不过则重测，200 行文档从 ~3000 次测量降到 ~300 次验证；③ `selectionchange` rAF 合帧；④ MutationObserver 回调过滤到输入卡内（卡外噪音由 500ms 兜底轮询覆盖）。
- 顺手清理：`ov.__dshClLineCache` 死代码（v0.1.x 增量渲染时代的清理残留，缓存本体早已不存在）；chip 行不再测量（原版测了但渲染侧整行降级无消费方）。
- 基准对比（diag-perf.mjs 留档）：空闲渲染 161→0、长任务 161→0、帧中位 66ms→8ms、heap 110→79MB；打字渲染 140→60（每键恰 1 次）、帧中位 175ms→8ms；扩选渲染 75→1（仅跨行那次）。
- 已知边界：超大文档（200 行级）连续打字时每次内容变化仍全量重建 overlay（段 HTML 解析+布局，剩余长任务的主要构成，实测中位帧 8ms 可接受）；行级 DOM 差量更新属边际收益未做。
- L0 单测 206 项通过；双环境 129 场景全绿。

## 0.2.16（2026-10-24）

**选中一段文字加粗/斜体/行内码后，选区后面的字消失（用户实测反馈「翻转头去选择一部分文字用 Ctrl+B，在它后面的有一些字就消失了」）。**

- **根因（行内路径）**：`applyWrapAction` 的光标恢复用 `requestAnimationFrame`、选区替换用 `setTimeout(0)` 的 execCommand——页面有高频渲染活动（caret 闪烁/React 动效）时 rAF 会在被 clamp 的定时器**之前**执行，把 DOM 选区改写成 `[start, start+insert.length)`，随后的 execCommand 就地替换该选区 → **恰好吞掉 insert 标记字符数（bold 为 4 个）的正文**。是否触发取决于 keydown 时刻的帧相位：用户自然操作节奏经常踩中（diag-ctrlb-rate 在活跃页面 100% 复现），单行全选/尾部选区恰好不敏感（旧 E2E 的 Q6 因此漏检）。
- **根因（跨行路径）**：选区含换行（`act.insert` 含 `\n`）时直接对选区跑 `insertInline` 的 beforeinput 逐行序列——与 Lexical 内部 selection 状态不同步（Tab 块缩进当年同款坑），产生内容丢失/重复（diag-ctrlb 的 C1/B4 实锤）。
- **修法**：行内分支光标恢复改为排在 execCommand **完成之后**的 setTimeout 链（时序上不可能再先于插入）；跨行/代码块分支改走「先删后插」三步链（重建选区 → 合成 deleteContentBackward → commit 后光标落 start → 插入完整内容 → 恢复选区）。
- **E2E 体系大扩充（62 → 129 场景）**：S 组（12 种用户选择方式——真实鼠标拖选/双击选词/三击选段/Shift+Click/Shift+方向键/行选择，CDP trusted 事件）+ W 组（20 种格式化形态——行首/行中/行尾/跨行 br/字面 \n/行尾边界/光标态/嵌套/链式/含标记/含 emoji/列表引用行内/撤销）+ X 组（10 个 CDP trusted 逐字打字通道场景——**合成 beforeinput 逐字符在 Lexical 下失效（只进 1 字），此前矩阵根本没有真实打字通道**）+ D 组（9 种删除变体——选中删/替换删/Ctrl+Backspace 删词/跨行合并）+ U 组（7 条撤销重做链）+ P 组（5 个刷新多 p/粘贴通道格式化）。
- **测试基建修三层假阴性**（都由本次「测不出用户 bug」倒逼出来的）：① runner 的 `cdp.eval` 缺 `awaitPromise:true`——所有 async op 的断言失败值被丢弃（拿到空对象=恒 PASS）；② headless 空闲页面 compositor 降频、rAF 稀疏——时序竞争路径根本不执行，stressWrap 内置「每帧真实重绘」的 rAF 心跳还原真实用户页面节奏；③ 单次断言对帧相位敏感——stressWrap 用「execCommand 时刻选区」确定性断言（插入前选区被改写即报错，与帧相位无关）+ 12 轮 0-80ms 相位扫描 + 文本精确比对双保险。
- **新增 CDP trusted op**（run-e2e.mjs 拦截执行，合成事件不触发浏览器默认行为的结构性盲区）：`cdpType`（Input.insertText 逐字打字）/ `cdpKey`（trusted keydown）/ `mouseSelect`（真实鼠标拖选）/ `dblClick` / `tripleClick` / `shiftClick`；页内新增 op：`typeChars`（execCommand 逐字符）/ `deleteKey`（前向删除）/ `selectWord` / `expectSel`（选区投影区间断言）/ `stressWrap`（时序压力探测器）。
- 单测 188 → 206 项（`_decideWrapAction` 此前零覆盖，补 18 条形态测试）。

## 0.2.15（2026-10-22）

**输入 `/` 命令/技能名时文字无颜色、hover 被色块遮挡（用户 0.2.1 实测反馈）。** 本版本还包含了下面 0.2.14 段（工具栏迁出输入卡）的变更——0.2.14 版本号未单独发布。

- **根因**：0.2.x 官方把 `/anatomy` 这类技能命令识别为「文本引用装饰」`[data-composer-text-ref]`——span 带 `color: var(--dsw-alias-state-business-primary)`（主题引用色）与 `:hover { background: var(--dsw-alias-state-business-tertiary) }`。插件把编辑器文字 `-webkit-text-fill-color: transparent` 后由 overlay 重绘，装饰的 `color` 因此不可见（文字显示为普通正文色）；而 hover 背景留在编辑器层（`z-index: 1`，画在 overlay 之上），会整块盖住渲染文字。
- **修法**：`buildAnchors` 记录 `[data-composer-text-ref]` 的投影区间（挂在 `anchors.refs`），`renderCharOverlay` 按绝对 offset 给对应字符加 `dsh-cl-ref` class，颜色取同一主题变量 `--dsw-alias-state-business-primary`（明暗主题自动跟随，取不到时回退 `#3b82f6`）；同时注入 `[data-composer-text-ref]:hover { background: transparent !important }` 禁掉编辑器层 hover 背景，杜绝遮挡。
- 单测 188 项通过。

## 0.2.14（2026-10-06，未单独发布——随 0.2.15 一同发布）

**工具栏迁出输入卡：放卡外正上方，不再占输入框内部空间（用户反馈「工具栏阻碍输入框空间」）。**

- **DOM 位置**：`.dsh-cl-toolbar` 从「输入卡内、编辑器滚动容器顶部（v0.2.8 sticky）」迁到「card 的父容器内、card 前一格」——输入卡外、正上方，视觉为与卡等宽的独立细条（36px 高、圆角 12px、明暗两套底色阴影、与卡 6px 间距）。编辑器 padding-top 让位（v0.2.8 的 BAR_RESERVE 6px）随 sticky 体系整体退役，输入框恢复官方原始内距。
- **宽度同步**：父容器（`uV2eYG_root`，flex column + align-items:flex-start）内容宽 ≠ card 宽，CSS `width:100%` 会比卡突出——搬正逻辑每次从 `card.offsetWidth` 同步（有差异才写，避免每次 run 触发样式失效）。
- **card 重建防双份**：工具栏跨 card 重建存活（hero 切换/会话切换后旧工具栏仍留在父容器），setupCard 先查父容器复用（接管 `__dshClToolbar`/`__dshClBtns` 引用）再谈新建；expand 按钮闭包改 `findCard()` 现查（格式键本就现查）。卸载清理改引用直取 + `document.querySelectorAll` 全局兜底（card 已消失时父容器查找清不到）。
- **React 重排自愈**：官方重建父容器 children 时不认识外来节点，工具栏可能被挤错位——搬正逻辑（每次 setupCard/run 跑）持续拉回 card 前一格。
- **代价说明**：工具栏卡外后占文档流 36px，消息区可视高度相应少 36px（消息区自身可滚动，内容无损）。
- E2E：`scrollToolbar` op 重写为「卡外位置 + 与卡等宽 + 长文滚动时输入区（工具栏+输入框）整体固定」断言（旧 sticky 钉顶语义退役）；`toolbarClear` 查找范围从 card 内改 document 级。场景 R8 更名 `R8-toolbar-outside-card`。
- 单测 188 项通过；8124（0.1.5-rc.2）E2E 全绿后发布。

## 0.2.13（2026-10-01）

**发布仓库隐私整改 + E2E 工具通用化（插件本体零改动）。**

- **发布仓库 commit 作者身份修正**：GitHub 仓库全部历史 commit 的作者已重写为 zeusxx（此前误用本机全局 git 身份）。
- **E2E runner 通用化**（`e2e/run-e2e.mjs`）：退役写死本机布局的目标表，改为环境变量推导——`DSH_CL_PORT`（默认 8124）+ `DSH_CL_DSH_HOME`（默认 `DSH_HOME`，再默认 `~/.dsh`）→ 自动定位部署副本；`--target <name>` 保留为纯别名（报告文件名/日志/传给部署脚本）。cookie 与报告文件统一按端口命名（`cookie-<端口>.txt` / `report-last-<端口>.json`）；部署副本不存在时跳过版本对照不阻塞；`--with-deploy` 在分发包内（不含部署脚本）给出明确提示。任何布局的实例都能测，不再绑定特定开发机。
- **文档修复**：CHANGELOG 0.2.3 条目的字面 `` `\n` `` 曾被写成真实换行导致 Markdown 列表损坏（本条已修）；0.2.4 条目对 CLAUDE.md 的失效引用改指 `e2e/README.md`；README 双语的 E2E 场景数 53→62 更正。

## 0.2.12（2026-10-01）

**E2E 测试体系升级为双环境 62 场景（插件本体零改动——本版是测试基建与发布配套）。** v0.2.11 的插件代码在 dsh 0.1.5-rc.2 与 0.2.0-rc.2 两个环境各跑一轮 62 场景全绿，本版把这套测试能力作为包内容发布。

- **`--target <8124|020>` 双测试目标**：一套脚本测多个 dsh 版本（0.1.5-rc.2 / 0.2.0-rc.2），`TARGETS` 表可扩展新版本；报告文件按目标分开（`report-last.json` / `report-last-020.json`）。
- **鉴权 cookie 全自动**：dsh 0.1.5/0.2.0 对无 cookie 的本机请求会在 Set-Cookie 里直接发一个 30 天授权 cookie——runner 自动获取并存 `cookie-<端口>.txt`，不再需要从 DevTools 手动复制。
- **0.2.0 首访 modal 弹窗自动关闭**：新浏览器 profile 首次打开 0.2.0 会弹「预览版说明」modal，其焦点陷阱会让 `input.focus()`、`execCommand`、合成 beforeinput 全部失效（症状是「时灵时不灵」的插入与删除）——runner 内置 `dismissDialogs` 自动点「继续」；**弹窗未关闭时的测试结果全部作废**。
- **新增 R 组 9 场景（53→62）**：图片附件在场（打字渲染 / 长文本滚动 / @ 候选菜单贴输入框——对应 v0.2.6-0.2.8 三个附件 bug 的回归）、全选替换 + Ctrl+Z 撤销、Ctrl+Y 重做、窄视口软折行、注入后改视口重排、长文滚动工具栏 sticky 钉顶、空文档基线。
- `inpage.js` op 集扩充：`attachImage` / `detachImages` / `toolbarClear` / `scrollToolbar` / `menuNearInput` / `snapshotClass`；op 改 async（runner 侧 awaitPromise）；`clearDraft` 改用 `Range.selectNodeContents`（`execCommand("selectAll")` 在焦点不在编辑器内时会溢出到页面级）。
- 视口控制：场景可声明 `viewport` / `resizeAfter`（Emulation.setDeviceMetricsOverride），覆盖窄窗口软折行与 resize 重渲染路径。
- INV-8 白名单：0.2.0-rc.2 刷新页面时 sidebar.footer slot 第三方插件的 React #130 噪音（官方错误边界兜住、与输入框插件无关）。
- 部署脚本 `deploy.mjs` 同步支持 `--target`（不进发布包，随私有仓库分发）。

## 0.2.11（2026-09-27）

- **README 配图**：双语 README 的截图段落补齐三张实拍（docs/screenshots/）——实时渲染全景（行内格式/任务列表/引用块/链接）、代码块（语法高亮/语言标签/等宽）、选区浮动格式条。新增 `e2e/capture-shots.mjs` 截图脚本（复用 E2E 链路：独立 Chrome + CDP + cookie，注入演示草稿后按输入卡元素截取，画面不含侧栏）。
- 文档与发布基建：双语 README（英文主 + 中文完整版）、docs/architecture.md 架构深读、e2e/README.md、MIT LICENSE 修正版权行、package.json 补 repository 元数据；e2e/run-e2e.mjs 硬编码路径参数化（DSH_CL_PORT / DSH_CL_E2E_PROFILE / DSH_CL_DST_PKG 环境变量，默认值不变）。

## 0.2.10（2026-09-27）

**输入体验四件套（用户选定方向全做）：**

- **Ctrl+B / Ctrl+I / Ctrl+E 快捷格式**：选中即包裹加粗/斜体/行内代码，光标态插空标记（与工具栏按钮同通道 applyWrapAction）。拦截同时挡掉浏览器对 contenteditable 的默认 `execCommand('bold')`——那会插真 `<b>` 富文本标签进编辑器（隐性 bug 顺带修复）。
- **选区跨行 Tab/Shift+Tab 批量缩进**：整块每行行首 ±2 空格（空行跳过），缩进后选区恢复为新块（连按 Tab 逐级缩进）。实现坑：**有选区时直接跑 insertInline 的 beforeinput 序列与 Lexical 内部 selection 状态不同步（E2E 实测首段丢失）**——整块替换必须走「先合成删除选区 → commit → 插入新块 → 恢复选区」三步链。
- **任务列表勾选样式**：`- [ ] 待办` 渲染成淡胶囊方块、`- [x] 已办` 绿底+行内容划线（line-through paint-only 不改 advance；三字符标记整体进胶囊，字符流不变光标对齐不受影响）。
- **表格快捷补全**：首尾包夹的表格首行（`|列A|列B|`，至少 2 列）行尾 Enter/Shift+Enter 自动补 `|---|---|` 分隔行+空行，光标落空行；下一行已是分隔行不重复补。实现坑：`indexOf("\n", 行尾)` 从行尾搜会把行尾的 \n 自己找到（slice 起点大于终点得空串）——须从 行尾+1 搜。

单测 173→188（+15），E2E 49→53 场景（Q6-Q9：快捷键包裹/表格补全/任务样式/选区逐级缩进全链）全绿。

## 0.2.9（2026-09-27）

- **Tab 缩进体系（此前 Tab 在输入框内完全不可用——浏览器默认把焦点切出输入框）**：Tab 全境拦截不再跳焦点。①代码块内=光标处插两空格（既有）；②光标在列表/引用「标记头」内或行首空白区=**行首插两空格**（嵌套列表——列表续项后光标恰在标记后，Tab 即缩进成子列表）；③行中间=光标处插两空格；④**Shift+Tab=行首反缩进**（删最多 2 个空白，嵌套列表升回去；无缩进时只吞按键防跳焦点）。实现坑：反缩进/标记头判定必须用「完整行」——光标前缀在光标处于行首时是空串（单测当场抓住）。E2E 新增 Q4/Q5 键盘流场景（合成 Tab keydown + 投影断言：续项→Tab 嵌套→打字→Shift+Tab 反缩进全链）。11 项新增单测（173 总）、49 场景全绿。另：deploy.mjs 探活窗口 40s→60s（冷启动偶尔超 40s）。

## 0.2.8（2026-09-25）

- **工具栏 sticky 化（用户三报「工具栏现在是透明的」的根治重构）**：v0.2.7 的让位方案让工具栏下移到编辑器顶后，暴露出更深的两个问题——①滚动时编辑器 padding 让位随内容滚走，absolute 工具栏（钉输入卡不随滚动）叠上正文且无背景（用户看到的「透明」）；②占位逻辑与附件栏/滚动互相纠缠。v0.2.8 重构：**工具栏挂进滚动容器（grow 内、overlay 前）+ `position:sticky;top:0`**——永远钉在滚动视口顶，内容从它下方滚过永不重叠；附件栏在滚动容器外（实测 railInScroll=false），scroll 顶=附件栏底，**天然让位**（v0.2.7 的让位函数/变量整体删除）；新增不透明背景（暗 rgba(28,30,36,.95)/浅白，分隔线并入 border-bottom）；占位从「编辑器 padding 44px」改为「sticky 流内 38px + padding 6px」，总高不变；box-sizing:border-box 保证含边框精确 38px。**挂载 bug 修复**：首版改造后工具栏消失——appendChild 被移除而 grow 块用 querySelector 找未进 DOM 的元素，改 `card.__dshClToolbar` 引用传递 + 搬入逻辑移出 `if (!ov)` 块。
- **E2E INV-7 判定修复（测试基建）**：D1-cjk-300（中文软折行场景）在 v0.2.8 稳定误报——采样 offset 178 的字符恰落在软折行点，collapsed caret 在折行点产**两个等价 rect**（上一视觉行尾 + 本行首），原判定恒取 rr[0]（行尾）与行首期望比较必差一行。实时字符 rect 与测量记录完全一致（caret 无错，判定取错 rect）。修法：全部候选 rect 任一匹配即通过。v0.2.5→v0.2.8 的 1px 布局微调让折行点恰好挪到采样点，纯属踩中运气。
- 验证：滚动场景工具栏钉视口顶（卡内 y=80 恒定、内容滚 1200px 不叠）+ 有/无附件几何（让位/回位）+ computed 样式（sticky/白底/规则齐）+ 视觉确认（实心工具条、正文从下方经过）+ 单测 162 / E2E 47 全过。

## 0.2.7（2026-09-25）

- **图片附件在场时格式工具栏盖在缩略图上（用户二报「问题依旧」的真正主 bug）**：官方附件栏（粘贴/拖入图片后的缩略图行）渲染在输入卡顶部 y=10-74、编辑器上方（官方自身布局正确）；本插件常驻工具栏 absolute top:0 也在卡顶——附件在场时 B/«/链接等按钮直接悬浮盖在图片上（用户截图实锤）。修复 `offsetToolbarForAttachments`（挂 render 主循环）：检测「编辑器外的 img」→ 向上找全宽祖先取附件栏底边（几何法，不依赖官方 hash 类名，升级免疫）→ CSS 变量 `--dsh-cl-bar-top` 驱动工具栏下移到附件栏底 +6px。编辑器 44px padding-top 占位无需变（工具栏贴编辑器顶后底边距内容顶仍有 6px 呼吸）；附件移除变量清零回位。实测：有附件 toolbarTop 0→80 与附件栏零重叠、无附件回 0 变量未设；单测 162 / E2E 47 全过。

## 0.2.6（2026-09-25）

- **图片附件在场时 @// 候选菜单悬空溢出（官方定位 bug 兜底修复，用户报「标签溢出了，而且颜色也不对」）**：官方 input-trigger 候选菜单向上展开时锚定「输入组件容器顶」——输入框带图片附件（附件栏占编辑器上方 66px+）时锚点不随之下移，菜单悬空 84px、整体浮出输入卡 300px+ 盖在消息流上（白卡片悬在打字区上方，菜单内文件名条目全露在输入框外）。三组对照实测定责（e2e/diag-menu-pos.mjs）：无图 gap=12px 正常 / 有图 gap=84px / 抵消插件 padding-top 不变 → 官方自身问题非本插件引入。兜底 `fixTriggerMenuPos`（挂 render 主循环）：菜单底边与编辑器顶间隙 >30px 时用 **transform:translateY** 平移贴回编辑器上沿——实测官方菜单是 absolute + **bottom:4px 锚定**，bottom 锚定下 margin-top 零位移（首版 marginTop 方案实测不动、且 gap 不收敛导致叠加正反馈失控累积到 7704px，已废弃），top 会与 bottom 冲突拉伸高度，translateY 与官方无 transform 的定位零冲突且 rect 实测含 transform 天然幂等收敛（修正 72px 一轮到位）。600px 上限防不可控叠加；只管与输入卡横向重叠且向上展开的菜单。回归：diag-menu-pos.mjs B 组 gap 84→12px（与无图基线一致）。附：官方图片附件胶囊（64×64 缩略图）无文件名标签，用户说的「标签」=菜单里的文件名条目。
- 一次性诊断脚本四件（e2e/diag-image / diag-at / diag-longname / diag-img-menu，CDF 直连复刻「粘贴图片/@ 引用」真实管线并 dump DOM 几何）留档可复用；其中 diag-menu-pos.mjs 兼作本修复的回归验证（B 组 gap 应 ≤ ~12px）。

## 0.2.5（2026-09-25）

- **引用自动续项 / 空项退出**（与列表续项同款交互，用户需求）：引用行（`> ` 开头，`>text` 无空格也认）行尾按 Enter/Shift+Enter 自动续「> 」前缀（缩进保留）；空引用项上按 → 删除标记退出引用，行原地变普通行（**两次 Shift+Enter 结束引用**：第一次续出空引用行、第二次退出）。光标不在行尾放行官方；引用行内的列表标记（`> - 项`）按引用续（引用语境优先）。9 项新增单测（162 总）+ E2E 新增 Q 组键盘流场景（合成 Enter keydown 走插件捕获层 + 投影断言 op，顺带回归列表续项）。

## 0.2.4（2026-09-25）

**E2E 自动化测试体系建成 + 长文本五处真 bug 修复（全部由测试矩阵定位）。**

新增 `e2e/`：一条命令（`node e2e/run-e2e.mjs --with-deploy`）在真浏览器里跑 44 个场景 × 10 条不变量——六种注入通道复刻真实输入形态（字面 `\n`/字面 `\r\n`/逐行 br/insertParagraph/合成 paste/刷新恢复多 p），逐字符对比「渲染段内字符真实 rect vs 编辑器字符 rect」（INV-3）、行距均匀性（INV-6，多余空白探测器）、caret 采样对齐（INV-7）等。详细设计见 `e2e/README.md`。

测试暴露并修复的 bug（此前 25/44 场景失败）：

- **渲染文字整体偏低 3px**：段定位用了「字形盒顶」，但段内字符随段自身行盒排版（字形顶 = 段top + half-leading(行高27/字形21 → 3px)）。历史验证测的是「段定位值 vs 测量值」（定义上恒等），从未测过真实视觉位置。修法：段 top 减 half-leading。
- **CRLF 粘贴「多余空白/行错乱」（用户头号问题）**：段 text 里的 `\r` 经 `innerHTML` 被浏览器规范化成 `\n`（HTML 解析规则），pre-wrap 段内凭空多出真换行。修法：段 text 剔除 `\r`（视觉零宽，与编辑器换行语义一致）+ escapeHtml 补 `&#13;` 实体通道。
- **行内代码文字恒低 1px**：cd/img 胶囊 `padding:1px 5px` 横向有负 margin 补偿、垂直没有——绝对定位段的内容下移 padding-top。修法：`margin:-1px -5px` 四向补偿。
- **大段粘贴形态下代码块等宽完全失效**：MONO 打点循环的行号推进只认 br/para 锚，字面 \n 单文本锚跨全部行使 lineIdx 恒 0；且单锚跨 N 行时 DOM 无法按行换字体。修法：回退 v0.1.x「整框等宽」语义（文档含已闭合代码块 → 编辑器整框 + 渲染全段同步切等宽合成栈）。
- **Maple Mono NF CN 漏剔**：合成栈未滤名含 NF CN 的字体（自带中文 1.2em 字形），代码块中文 advance 两侧不一致。修法：CJK 关键词清单补 "nf cn"（与 0.1.x 版本的度量保护一致）。

## 0.2.3（2026-09-16）

- **长文本粘贴「一片空白」真正根因修复**：粘贴的大段文本在编辑器里是「单个文本节点内含字面 `\n`」（官方 paste 管线的 insertText 不把 `\n` 转成换行元素）——渲染侧行列表按 `\n` 切成了 N 行，但字符测量的行号推进只认 DOM 换行元素（br/段落边界），字面 `\n` 不推进——1669 个字符全被记到第 0 行，而第 0 行的文本只有 40 个字，后续字符取字越界返回空串 → 40 个渲染段只有第 1 段有字、其余全空 → 可见区一片空白（刷新后正常是因为草稿恢复走 setDraft 产多段落结构，不经此路径）。修法：测量的行号推进同样认文本节点内的字面 `\n`（与 `split("\n")` 的行边界一致，off 用负偏移补偿保持行内偏移语义）。

## 0.2.2（2026-09-14）

- **大段粘贴「一片空白」修复（三层防御）**：①锚表对未知元素（B/I/STRONG/DIV 等富文本粘贴产物）从「忽略内容」改为继续下钻收集文字——之前粘贴的富文本结构整个不进锚表，渲染层空转 + 透明化已生效 = 一片空白（文字在编辑器里透明不可见，发送时却在）；②锚表漏收检测兜底——编辑器有文字但投影文本全空时自动回退官方显示（不透明化）；③渲染抛错兜底——测量/解析异常时同样回退官方显示，另加 measureAnchorChars 逐锚容错（批量编辑中间态单个节点测量失败跳过该锚，下一轮自愈）。

## 0.2.1（2026-09-13）

- **列表自动续项 / 空项退出**：光标在列表行尾按 Enter/Shift+Enter 自动续项——无序列表保持符号（- * +）、有序列表递增编号（1. → 2.、3) → 4)）、缩进保留；空列表项（只有标记没内容）上按 → 删除标记退出列表，行原地变普通行（两次 Shift+Enter 即结束列表：第一次续出空项、第二次退出）。光标不在行尾放行官方（行内普通换行）。坑：退出删除不能走 execCommand("delete")——无 user activation 时静默 no-op（CDP/特殊环境不可靠），改合成 beforeinput deleteContentBackward（Lexical 不校验激活）。15 项新增单测（152 总）。

## 0.2.0（2026-09-13）

**架构级根治：字符锚定渲染。** 渲染层不再自己排版——逐字符测量编辑器的真实坐标（Range rect），渲染字符绝对定位画在同一坐标上。字体/字重/断行/行结构/等宽打点时序/任何度量维度怎么变，渲染物理跟随编辑器——漂移/抖动/错位从架构上不存在（历史 7 轮对齐修复的根因是「两套排版引擎各自计算」，现在只剩一套）。

- 渲染管线：锚表 → 等宽打点（提前，布局定型后再测量）→ 块级背景聚合（代码块/引用段整块一个矩形——容器内容宽、首行字符顶到末行字符底，垂直无缝右缘齐平；语言标签 CSS right 定位）→ 逐字符 Range rect 测量 → 按「同样式+同视觉行+横向连续」合并成定位段 → 绝对定位输出；代码块行背景/引用背景按行字符包围盒画背景块，语言标签定位到围栏行右侧
- 首行动态对齐偏移机制退役（字符坐标系天然吸收全局偏移）；围栏字符从「隐藏+光标行显示」改为统一淡化显示（消灭切换闪烁）；窗口 resize 重渲染监听
- 验证：行内格式/代码块/块后行/软换行（2 视觉行）全部偏差 ≤0.02px；真键盘连续打字 358 帧逐帧 delta=0.00；caret 与渲染字符 diffX=0；展开/选中/工具栏回归全过

## 0.1.1（2026-09-13）

五轮实测修复（层叠与对齐体系成型，137 项单测）：

- **代码块内光标不可见**：编辑器设 `position:relative;z-index:1` 提到渲染层（z:0）之上——光标/选区随编辑器内容自然盖在渲染文字上；`caret-color` 显式设色（透明化后 `caret-color:auto` 在部分 Chromium 跟随 text-fill 画透明光标）。中间踩过「渲染层压 z-index:-1」的反例：负 z 掉到输入框背景之下，渲染文字整体不可见。
- **击键抖动**：首行对齐偏移改增量算法（测量差 + 当前偏移 = 绝对目标，一步收敛）——「差值直接赋值」会在两个值间振荡，基准漂移大时振幅肉眼可见。
- **选中重影**：`::selection{color:transparent}` 防止 Chromium 选中时用反色把透明文字重绘成白字（双影）。
- **选中无色**：::selection 规则一旦匹配，未声明的属性取初始值——必须同时显式写 `background`（品牌蓝半透明，明暗两套）。
- **行内格式光标漂移/打字抖动（字符级对齐）**：标记字符（`**`、`` ` ``、`~~`、`[]()`）保留占位只淡化显示（`.dsh-cl-mk`），粗体/标题改 `-webkit-text-stroke` 伪粗（paint-only 零 advance 变化）——渲染行与源文字符流逐字符等宽，光标在格式区间精确贴齐（实测偏差 0~0.1px）。
- **展开键失效**：展开态补 `height:70vh`（只有 max-height 时高度仍由内容决定，内容少时点了纹丝不动）。

## 0.1.0（2026-09-12）

初版（129 项单测 + 实例实测 E2E 全过）：

- markdown 实时渲染（透明编辑器 + overlay 渲染层，源文原样保留）
- 代码块体验：未闭合围栏不渲染、Shift+Enter 自动补全封闭块、↓ 跳出、Tab 缩进、语法高亮、语言标签、行级等宽
- 常驻格式工具栏 + 选区浮动格式条
- 70vh 展开 / 大段粘贴自动包代码块 / Esc 分发 / @ 引用胶囊兼容
## 0.2.23（2026-11-08）

**引用行多行粘贴续前缀**：光标在引用行（`> ` 开头）粘贴两行以上纯文本时，自动从第二行起补 `> ` 前缀并入引用块（Typora 同款行为）。防误伤四条：第一行永远原样（接光标处并入当前引用段落）；粘贴内容本身已是引用块（非空行全带 `>`）不处理避免双重前缀；混合内容只给不带 `>` 的行补（保留嵌套 `>>`）；单行粘贴与普通行光标不处理。引用语境优先于「大段粘贴包代码块」（引用行里粘代码也续前缀，撤销后可用工具栏手动包）。单测 14 例 + E2E V1–V7 场景；`pasteClip` 新 op 走真实 Ctrl+V 同事件管线。**插入通道的坑（E2E 抓出）**：paste 上下文里逐行 beforeinput（insertInline）在 0.2.x 丢首段、合成 paste 重放在 0.1.5 丢首段——两代 Lexical 的 paste 后处理竞态方向相反，终局方案 = 改写剪贴板后 **120ms 延后重放**（等 Lexical 安顿再走官方管线原生插入，一条撤销记录），双代全绿。粘贴大段 Markdown 的实时渲染（标题/粗斜/行内码/链接/代码块高亮/引用/列表/任务/表格）经实测本就完整支持，V7 场景固化防回归。

## 0.2.22（2026-11-01）

**图标空白修复**：0.2.21 的图标生成脚本漏设视口尺寸——Chrome 默认视口约 800×600，180px 的 SVG 缩在左上角，整幅截图 90% 是白色空白（README 顶部与市场引用都是「一小角图标+大片空白」）。补 `Emulation.setDeviceMetricsOverride` + 截图 clip 后重生成，图标主体铺满画幅。

## 0.2.21（2026-11-01）

**插件市场元数据补全（用户在 dshmarket 市场条目发现信息不全）：宿主声明、插件图标、双语描述门面。**

- **新增 `dsh.engines.dsh: ">=0.1.5-rc.2"` 宿主声明**——此前市场条目显示「未声明宿主要求」标签；声明后插件管理器的版本兼容判断与市场信息都有明确依据。
- **新增插件图标**（`assets/icon-180.png` / `icon-256.png`）：墨底圆角方 + 青瓷闪电 + 暖白光标线（Chrome 矢量渲染截图生成）；`package.json` 增 `icon` 字段，npm files 白名单与发布白名单同步收录。
- **package.json description 英文化精炼**（旧的是中文长句，npm 搜索与英文市场不友好）：`Type Markdown, see it rendered live — Open-WebUI-style composer for DeepSeek Harness (DSH) web. …`
- **README（双语）顶部品牌化**：居中 logo + 标题 + 一句话卖点 + 徽章居中。
- 同步更新 GitHub 仓库 description / homepage（市场英文描述的抓取源）。

## 0.2.20（2026-11-01）

**demo GIF 重录：修正分镜与列表自动续项的交互，任务勾选框与代码块补全过程正确呈现。**

- 0.2.18 的 GIF 分镜在列表行尾按 Shift+Enter 后**又手打了 `- `**——续项功能已自动补前缀，实际文本变成 `- - [x]`（双横线嵌套），勾选胶囊的渲染条件不满足，GIF 里勾选框没出现（用户指正）。
- 修正后的分镜**顺着续项行为**：Shift+Enter 接受自动补的 `- ` 直接打 `[x]…`（勾选胶囊正常渲染），任务行后空项再按一次 Shift+Enter **顺带演示「空项退出列表」**，然后围栏补全成代码块。
- 画面防线加固：hero 态优先（不再点「选择工作区」——进工作区会展开侧栏露出真实工作区名）；`[class*="workspaceLabel"]` 隐藏（hero 输入组顶部的工作区选择器）；顶部遮罩 52→100px。DOM 级验证：`dsh-cl-task-done` 勾选胶囊、`dsh-cl-dl` 删除线、`dsh-cl-tok-*` 语法高亮 class 全部在位。

## 0.2.19（2026-11-01）

**README 图片引用改为 GitHub 绝对 URL（npm 包页面渲染修复）。** npmjs.com 不解析包内相对路径图片——0.2.18 的 demo GIF 与三张截图在 npm 页面会显示破图。全部改为 `raw/main` 绝对链接，GitHub 与 npm 双端正常渲染。GitHub 仓库同步补齐了全部 8 个版本的 Release（含正文）并加上 `dsh-plugin` topic（dsh-plugin.org 自动发现收录）。

## 0.2.18（2026-11-01）

**文档与发布物料更新（功能零变更）——README 双语大修 + 首个动态演示 GIF。**

- **新增动态演示 GIF**（`docs/screenshots/demo.gif`，960×540、109 帧、1.8MB）：真实逐字打字过程——行内四件套（粗体/行内代码胶囊/斜体/删除线）、列表与任务项、```` ```js ```` 围栏自动补全成代码块并语法高亮，一镜到底。录制脚本 `e2e/capture-demo-gif.mjs`（CDP screencast + trusted 逐字打字通道，随仓库工具链留档，发布白名单不含）。
- README（中英双语）五处增强：顶部嵌入演示 GIF；徽章更新为「206 单测 · 129 E2E」；新增「实测版本」表（0.1.5-rc.2 / 0.2.0-rc.2 / 0.2.1-rc.5 三代全绿，双环境 E2E 是本插件独有的质量承诺）；新增「与其它输入框插件的关系」对比表（composer-plus / composer-enter / prompt-history 互不重叠可共存）；新增「反馈」段（issue 入口）。
- 修正过时数字：单测 188→206、E2E 62→129 场景。
- npm keywords 增补（live-preview / toolbar / format / paste）。

## 0.2.17（2026-10-24）

**渲染性能大优化：空闲主线程占用 98% → 0、打字帧率 6fps → 125fps（200 行文档实测）。**

- **问题画像**（diag-perf 基准，200 行文档）：优化前空闲 10 秒 161 次全量渲染（16 次/秒）共 9.8 秒长任务（**98% 主线程占用**）；打字 60 字 140 次渲染、帧中位 175ms（≈6fps）；拖选扩选 20 次触发 75 次渲染。
- **根因**：① MutationObserver 观察整个 `document.body`——页面上其它组件（皮肤中心/费用统计/React 渲染）的任何 DOM 活动都转化为本插件的全量渲染；② `selectionchange` 无合帧直通 render，拖选以指针级频率触发；③ 500ms 兜底轮询每轮全量；④ **每次渲染全量无短路**——3000 字符逐个 `getBoundingClientRect` + 每行 DOM 解析 tokenize + `innerHTML` 整块重建。
- **修法四件**：① **渲染签名短路**——内容 + 光标行 + 相对几何（相对 overlay 的坐标，滚动天然零重渲染）+ 字体栈 + 主题色全部相同则跳过测量与重建（只更新随精确光标变的工具栏高亮）；② **行级测量缓存**——行的字符 rect 只依赖行文本与行起点，key=行文本、布局代（字体/几何/主题）变化整体作废、命中后验证行首字符 x/y（前行动态折行会平移本行）不过则重测，200 行文档从 ~3000 次测量降到 ~300 次验证；③ `selectionchange` rAF 合帧；④ MutationObserver 回调过滤到输入卡内（卡外噪音由 500ms 兜底轮询覆盖）。
- 顺手清理：`ov.__dshClLineCache` 死代码（v0.1.x 增量渲染时代的清理残留，缓存本体早已不存在）；chip 行不再测量（原版测了但渲染侧整行降级无消费方）。
- 基准对比（diag-perf.mjs 留档）：空闲渲染 161→0、长任务 161→0、帧中位 66ms→8ms、heap 110→79MB；打字渲染 140→60（每键恰 1 次）、帧中位 175ms→8ms；扩选渲染 75→1（仅跨行那次）。
- 已知边界：超大文档（200 行级）连续打字时每次内容变化仍全量重建 overlay（段 HTML 解析+布局，剩余长任务的主要构成，实测中位帧 8ms 可接受）；行级 DOM 差量更新属边际收益未做。
- L0 单测 206 项通过；双环境 129 场景全绿。

## 0.2.16（2026-10-24）

**选中一段文字加粗/斜体/行内码后，选区后面的字消失（用户实测反馈「翻转头去选择一部分文字用 Ctrl+B，在它后面的有一些字就消失了」）。**

- **根因（行内路径）**：`applyWrapAction` 的光标恢复用 `requestAnimationFrame`、选区替换用 `setTimeout(0)` 的 execCommand——页面有高频渲染活动（caret 闪烁/React 动效）时 rAF 会在被 clamp 的定时器**之前**执行，把 DOM 选区改写成 `[start, start+insert.length)`，随后的 execCommand 就地替换该选区 → **恰好吞掉 insert 标记字符数（bold 为 4 个）的正文**。是否触发取决于 keydown 时刻的帧相位：用户自然操作节奏经常踩中（diag-ctrlb-rate 在活跃页面 100% 复现），单行全选/尾部选区恰好不敏感（旧 E2E 的 Q6 因此漏检）。
- **根因（跨行路径）**：选区含换行（`act.insert` 含 `\n`）时直接对选区跑 `insertInline` 的 beforeinput 逐行序列——与 Lexical 内部 selection 状态不同步（Tab 块缩进当年同款坑），产生内容丢失/重复（diag-ctrlb 的 C1/B4 实锤）。
- **修法**：行内分支光标恢复改为排在 execCommand **完成之后**的 setTimeout 链（时序上不可能再先于插入）；跨行/代码块分支改走「先删后插」三步链（重建选区 → 合成 deleteContentBackward → commit 后光标落 start → 插入完整内容 → 恢复选区）。
- **E2E 体系大扩充（62 → 129 场景）**：S 组（12 种用户选择方式——真实鼠标拖选/双击选词/三击选段/Shift+Click/Shift+方向键/行选择，CDP trusted 事件）+ W 组（20 种格式化形态——行首/行中/行尾/跨行 br/字面 \n/行尾边界/光标态/嵌套/链式/含标记/含 emoji/列表引用行内/撤销）+ X 组（10 个 CDP trusted 逐字打字通道场景——**合成 beforeinput 逐字符在 Lexical 下失效（只进 1 字），此前矩阵根本没有真实打字通道**）+ D 组（9 种删除变体——选中删/替换删/Ctrl+Backspace 删词/跨行合并）+ U 组（7 条撤销重做链）+ P 组（5 个刷新多 p/粘贴通道格式化）。
- **测试基建修三层假阴性**（都由本次「测不出用户 bug」倒逼出来的）：① runner 的 `cdp.eval` 缺 `awaitPromise:true`——所有 async op 的断言失败值被丢弃（拿到空对象=恒 PASS）；② headless 空闲页面 compositor 降频、rAF 稀疏——时序竞争路径根本不执行，stressWrap 内置「每帧真实重绘」的 rAF 心跳还原真实用户页面节奏；③ 单次断言对帧相位敏感——stressWrap 用「execCommand 时刻选区」确定性断言（插入前选区被改写即报错，与帧相位无关）+ 12 轮 0-80ms 相位扫描 + 文本精确比对双保险。
- **新增 CDP trusted op**（run-e2e.mjs 拦截执行，合成事件不触发浏览器默认行为的结构性盲区）：`cdpType`（Input.insertText 逐字打字）/ `cdpKey`（trusted keydown）/ `mouseSelect`（真实鼠标拖选）/ `dblClick` / `tripleClick` / `shiftClick`；页内新增 op：`typeChars`（execCommand 逐字符）/ `deleteKey`（前向删除）/ `selectWord` / `expectSel`（选区投影区间断言）/ `stressWrap`（时序压力探测器）。
- 单测 188 → 206 项（`_decideWrapAction` 此前零覆盖，补 18 条形态测试）。

## 0.2.15（2026-10-22）

**输入 `/` 命令/技能名时文字无颜色、hover 被色块遮挡（用户 0.2.1 实测反馈）。** 本版本还包含了下面 0.2.14 段（工具栏迁出输入卡）的变更——0.2.14 版本号未单独发布。

- **根因**：0.2.x 官方把 `/anatomy` 这类技能命令识别为「文本引用装饰」`[data-composer-text-ref]`——span 带 `color: var(--dsw-alias-state-business-primary)`（主题引用色）与 `:hover { background: var(--dsw-alias-state-business-tertiary) }`。插件把编辑器文字 `-webkit-text-fill-color: transparent` 后由 overlay 重绘，装饰的 `color` 因此不可见（文字显示为普通正文色）；而 hover 背景留在编辑器层（`z-index: 1`，画在 overlay 之上），会整块盖住渲染文字。
- **修法**：`buildAnchors` 记录 `[data-composer-text-ref]` 的投影区间（挂在 `anchors.refs`），`renderCharOverlay` 按绝对 offset 给对应字符加 `dsh-cl-ref` class，颜色取同一主题变量 `--dsw-alias-state-business-primary`（明暗主题自动跟随，取不到时回退 `#3b82f6`）；同时注入 `[data-composer-text-ref]:hover { background: transparent !important }` 禁掉编辑器层 hover 背景，杜绝遮挡。
- 单测 188 项通过。

## 0.2.14（2026-10-06，未单独发布——随 0.2.15 一同发布）

**工具栏迁出输入卡：放卡外正上方，不再占输入框内部空间（用户反馈「工具栏阻碍输入框空间」）。**

- **DOM 位置**：`.dsh-cl-toolbar` 从「输入卡内、编辑器滚动容器顶部（v0.2.8 sticky）」迁到「card 的父容器内、card 前一格」——输入卡外、正上方，视觉为与卡等宽的独立细条（36px 高、圆角 12px、明暗两套底色阴影、与卡 6px 间距）。编辑器 padding-top 让位（v0.2.8 的 BAR_RESERVE 6px）随 sticky 体系整体退役，输入框恢复官方原始内距。
- **宽度同步**：父容器（`uV2eYG_root`，flex column + align-items:flex-start）内容宽 ≠ card 宽，CSS `width:100%` 会比卡突出——搬正逻辑每次从 `card.offsetWidth` 同步（有差异才写，避免每次 run 触发样式失效）。
- **card 重建防双份**：工具栏跨 card 重建存活（hero 切换/会话切换后旧工具栏仍留在父容器），setupCard 先查父容器复用（接管 `__dshClToolbar`/`__dshClBtns` 引用）再谈新建；expand 按钮闭包改 `findCard()` 现查（格式键本就现查）。卸载清理改引用直取 + `document.querySelectorAll` 全局兜底（card 已消失时父容器查找清不到）。
- **React 重排自愈**：官方重建父容器 children 时不认识外来节点，工具栏可能被挤错位——搬正逻辑（每次 setupCard/run 跑）持续拉回 card 前一格。
- **代价说明**：工具栏卡外后占文档流 36px，消息区可视高度相应少 36px（消息区自身可滚动，内容无损）。
- E2E：`scrollToolbar` op 重写为「卡外位置 + 与卡等宽 + 长文滚动时输入区（工具栏+输入框）整体固定」断言（旧 sticky 钉顶语义退役）；`toolbarClear` 查找范围从 card 内改 document 级。场景 R8 更名 `R8-toolbar-outside-card`。
- 单测 188 项通过；8124（0.1.5-rc.2）E2E 全绿后发布。

## 0.2.13（2026-10-01）

**发布仓库隐私整改 + E2E 工具通用化（插件本体零改动）。**

- **发布仓库 commit 作者身份修正**：GitHub 仓库全部历史 commit 的作者已重写为 zeusxx（此前误用本机全局 git 身份）。
- **E2E runner 通用化**（`e2e/run-e2e.mjs`）：退役写死本机布局的目标表，改为环境变量推导——`DSH_CL_PORT`（默认 8124）+ `DSH_CL_DSH_HOME`（默认 `DSH_HOME`，再默认 `~/.dsh`）→ 自动定位部署副本；`--target <name>` 保留为纯别名（报告文件名/日志/传给部署脚本）。cookie 与报告文件统一按端口命名（`cookie-<端口>.txt` / `report-last-<端口>.json`）；部署副本不存在时跳过版本对照不阻塞；`--with-deploy` 在分发包内（不含部署脚本）给出明确提示。任何布局的实例都能测，不再绑定特定开发机。
- **文档修复**：CHANGELOG 0.2.3 条目的字面 `` `\n` `` 曾被写成真实换行导致 Markdown 列表损坏（本条已修）；0.2.4 条目对 CLAUDE.md 的失效引用改指 `e2e/README.md`；README 双语的 E2E 场景数 53→62 更正。

## 0.2.12（2026-10-01）

**E2E 测试体系升级为双环境 62 场景（插件本体零改动——本版是测试基建与发布配套）。** v0.2.11 的插件代码在 dsh 0.1.5-rc.2 与 0.2.0-rc.2 两个环境各跑一轮 62 场景全绿，本版把这套测试能力作为包内容发布。

- **`--target <8124|020>` 双测试目标**：一套脚本测多个 dsh 版本（0.1.5-rc.2 / 0.2.0-rc.2），`TARGETS` 表可扩展新版本；报告文件按目标分开（`report-last.json` / `report-last-020.json`）。
- **鉴权 cookie 全自动**：dsh 0.1.5/0.2.0 对无 cookie 的本机请求会在 Set-Cookie 里直接发一个 30 天授权 cookie——runner 自动获取并存 `cookie-<端口>.txt`，不再需要从 DevTools 手动复制。
- **0.2.0 首访 modal 弹窗自动关闭**：新浏览器 profile 首次打开 0.2.0 会弹「预览版说明」modal，其焦点陷阱会让 `input.focus()`、`execCommand`、合成 beforeinput 全部失效（症状是「时灵时不灵」的插入与删除）——runner 内置 `dismissDialogs` 自动点「继续」；**弹窗未关闭时的测试结果全部作废**。
- **新增 R 组 9 场景（53→62）**：图片附件在场（打字渲染 / 长文本滚动 / @ 候选菜单贴输入框——对应 v0.2.6-0.2.8 三个附件 bug 的回归）、全选替换 + Ctrl+Z 撤销、Ctrl+Y 重做、窄视口软折行、注入后改视口重排、长文滚动工具栏 sticky 钉顶、空文档基线。
- `inpage.js` op 集扩充：`attachImage` / `detachImages` / `toolbarClear` / `scrollToolbar` / `menuNearInput` / `snapshotClass`；op 改 async（runner 侧 awaitPromise）；`clearDraft` 改用 `Range.selectNodeContents`（`execCommand("selectAll")` 在焦点不在编辑器内时会溢出到页面级）。
- 视口控制：场景可声明 `viewport` / `resizeAfter`（Emulation.setDeviceMetricsOverride），覆盖窄窗口软折行与 resize 重渲染路径。
- INV-8 白名单：0.2.0-rc.2 刷新页面时 sidebar.footer slot 第三方插件的 React #130 噪音（官方错误边界兜住、与输入框插件无关）。
- 部署脚本 `deploy.mjs` 同步支持 `--target`（不进发布包，随私有仓库分发）。

## 0.2.11（2026-09-27）

- **README 配图**：双语 README 的截图段落补齐三张实拍（docs/screenshots/）——实时渲染全景（行内格式/任务列表/引用块/链接）、代码块（语法高亮/语言标签/等宽）、选区浮动格式条。新增 `e2e/capture-shots.mjs` 截图脚本（复用 E2E 链路：独立 Chrome + CDP + cookie，注入演示草稿后按输入卡元素截取，画面不含侧栏）。
- 文档与发布基建：双语 README（英文主 + 中文完整版）、docs/architecture.md 架构深读、e2e/README.md、MIT LICENSE 修正版权行、package.json 补 repository 元数据；e2e/run-e2e.mjs 硬编码路径参数化（DSH_CL_PORT / DSH_CL_E2E_PROFILE / DSH_CL_DST_PKG 环境变量，默认值不变）。

## 0.2.10（2026-09-27）

**输入体验四件套（用户选定方向全做）：**

- **Ctrl+B / Ctrl+I / Ctrl+E 快捷格式**：选中即包裹加粗/斜体/行内代码，光标态插空标记（与工具栏按钮同通道 applyWrapAction）。拦截同时挡掉浏览器对 contenteditable 的默认 `execCommand('bold')`——那会插真 `<b>` 富文本标签进编辑器（隐性 bug 顺带修复）。
- **选区跨行 Tab/Shift+Tab 批量缩进**：整块每行行首 ±2 空格（空行跳过），缩进后选区恢复为新块（连按 Tab 逐级缩进）。实现坑：**有选区时直接跑 insertInline 的 beforeinput 序列与 Lexical 内部 selection 状态不同步（E2E 实测首段丢失）**——整块替换必须走「先合成删除选区 → commit → 插入新块 → 恢复选区」三步链。
- **任务列表勾选样式**：`- [ ] 待办` 渲染成淡胶囊方块、`- [x] 已办` 绿底+行内容划线（line-through paint-only 不改 advance；三字符标记整体进胶囊，字符流不变光标对齐不受影响）。
- **表格快捷补全**：首尾包夹的表格首行（`|列A|列B|`，至少 2 列）行尾 Enter/Shift+Enter 自动补 `|---|---|` 分隔行+空行，光标落空行；下一行已是分隔行不重复补。实现坑：`indexOf("\n", 行尾)` 从行尾搜会把行尾的 \n 自己找到（slice 起点大于终点得空串）——须从 行尾+1 搜。

单测 173→188（+15），E2E 49→53 场景（Q6-Q9：快捷键包裹/表格补全/任务样式/选区逐级缩进全链）全绿。

## 0.2.9（2026-09-27）

- **Tab 缩进体系（此前 Tab 在输入框内完全不可用——浏览器默认把焦点切出输入框）**：Tab 全境拦截不再跳焦点。①代码块内=光标处插两空格（既有）；②光标在列表/引用「标记头」内或行首空白区=**行首插两空格**（嵌套列表——列表续项后光标恰在标记后，Tab 即缩进成子列表）；③行中间=光标处插两空格；④**Shift+Tab=行首反缩进**（删最多 2 个空白，嵌套列表升回去；无缩进时只吞按键防跳焦点）。实现坑：反缩进/标记头判定必须用「完整行」——光标前缀在光标处于行首时是空串（单测当场抓住）。E2E 新增 Q4/Q5 键盘流场景（合成 Tab keydown + 投影断言：续项→Tab 嵌套→打字→Shift+Tab 反缩进全链）。11 项新增单测（173 总）、49 场景全绿。另：deploy.mjs 探活窗口 40s→60s（冷启动偶尔超 40s）。

## 0.2.8（2026-09-25）

- **工具栏 sticky 化（用户三报「工具栏现在是透明的」的根治重构）**：v0.2.7 的让位方案让工具栏下移到编辑器顶后，暴露出更深的两个问题——①滚动时编辑器 padding 让位随内容滚走，absolute 工具栏（钉输入卡不随滚动）叠上正文且无背景（用户看到的「透明」）；②占位逻辑与附件栏/滚动互相纠缠。v0.2.8 重构：**工具栏挂进滚动容器（grow 内、overlay 前）+ `position:sticky;top:0`**——永远钉在滚动视口顶，内容从它下方滚过永不重叠；附件栏在滚动容器外（实测 railInScroll=false），scroll 顶=附件栏底，**天然让位**（v0.2.7 的让位函数/变量整体删除）；新增不透明背景（暗 rgba(28,30,36,.95)/浅白，分隔线并入 border-bottom）；占位从「编辑器 padding 44px」改为「sticky 流内 38px + padding 6px」，总高不变；box-sizing:border-box 保证含边框精确 38px。**挂载 bug 修复**：首版改造后工具栏消失——appendChild 被移除而 grow 块用 querySelector 找未进 DOM 的元素，改 `card.__dshClToolbar` 引用传递 + 搬入逻辑移出 `if (!ov)` 块。
- **E2E INV-7 判定修复（测试基建）**：D1-cjk-300（中文软折行场景）在 v0.2.8 稳定误报——采样 offset 178 的字符恰落在软折行点，collapsed caret 在折行点产**两个等价 rect**（上一视觉行尾 + 本行首），原判定恒取 rr[0]（行尾）与行首期望比较必差一行。实时字符 rect 与测量记录完全一致（caret 无错，判定取错 rect）。修法：全部候选 rect 任一匹配即通过。v0.2.5→v0.2.8 的 1px 布局微调让折行点恰好挪到采样点，纯属踩中运气。
- 验证：滚动场景工具栏钉视口顶（卡内 y=80 恒定、内容滚 1200px 不叠）+ 有/无附件几何（让位/回位）+ computed 样式（sticky/白底/规则齐）+ 视觉确认（实心工具条、正文从下方经过）+ 单测 162 / E2E 47 全过。

## 0.2.7（2026-09-25）

- **图片附件在场时格式工具栏盖在缩略图上（用户二报「问题依旧」的真正主 bug）**：官方附件栏（粘贴/拖入图片后的缩略图行）渲染在输入卡顶部 y=10-74、编辑器上方（官方自身布局正确）；本插件常驻工具栏 absolute top:0 也在卡顶——附件在场时 B/«/链接等按钮直接悬浮盖在图片上（用户截图实锤）。修复 `offsetToolbarForAttachments`（挂 render 主循环）：检测「编辑器外的 img」→ 向上找全宽祖先取附件栏底边（几何法，不依赖官方 hash 类名，升级免疫）→ CSS 变量 `--dsh-cl-bar-top` 驱动工具栏下移到附件栏底 +6px。编辑器 44px padding-top 占位无需变（工具栏贴编辑器顶后底边距内容顶仍有 6px 呼吸）；附件移除变量清零回位。实测：有附件 toolbarTop 0→80 与附件栏零重叠、无附件回 0 变量未设；单测 162 / E2E 47 全过。

## 0.2.6（2026-09-25）

- **图片附件在场时 @// 候选菜单悬空溢出（官方定位 bug 兜底修复，用户报「标签溢出了，而且颜色也不对」）**：官方 input-trigger 候选菜单向上展开时锚定「输入组件容器顶」——输入框带图片附件（附件栏占编辑器上方 66px+）时锚点不随之下移，菜单悬空 84px、整体浮出输入卡 300px+ 盖在消息流上（白卡片悬在打字区上方，菜单内文件名条目全露在输入框外）。三组对照实测定责（e2e/diag-menu-pos.mjs）：无图 gap=12px 正常 / 有图 gap=84px / 抵消插件 padding-top 不变 → 官方自身问题非本插件引入。兜底 `fixTriggerMenuPos`（挂 render 主循环）：菜单底边与编辑器顶间隙 >30px 时用 **transform:translateY** 平移贴回编辑器上沿——实测官方菜单是 absolute + **bottom:4px 锚定**，bottom 锚定下 margin-top 零位移（首版 marginTop 方案实测不动、且 gap 不收敛导致叠加正反馈失控累积到 7704px，已废弃），top 会与 bottom 冲突拉伸高度，translateY 与官方无 transform 的定位零冲突且 rect 实测含 transform 天然幂等收敛（修正 72px 一轮到位）。600px 上限防不可控叠加；只管与输入卡横向重叠且向上展开的菜单。回归：diag-menu-pos.mjs B 组 gap 84→12px（与无图基线一致）。附：官方图片附件胶囊（64×64 缩略图）无文件名标签，用户说的「标签」=菜单里的文件名条目。
- 一次性诊断脚本四件（e2e/diag-image / diag-at / diag-longname / diag-img-menu，CDF 直连复刻「粘贴图片/@ 引用」真实管线并 dump DOM 几何）留档可复用；其中 diag-menu-pos.mjs 兼作本修复的回归验证（B 组 gap 应 ≤ ~12px）。

## 0.2.5（2026-09-25）

- **引用自动续项 / 空项退出**（与列表续项同款交互，用户需求）：引用行（`> ` 开头，`>text` 无空格也认）行尾按 Enter/Shift+Enter 自动续「> 」前缀（缩进保留）；空引用项上按 → 删除标记退出引用，行原地变普通行（**两次 Shift+Enter 结束引用**：第一次续出空引用行、第二次退出）。光标不在行尾放行官方；引用行内的列表标记（`> - 项`）按引用续（引用语境优先）。9 项新增单测（162 总）+ E2E 新增 Q 组键盘流场景（合成 Enter keydown 走插件捕获层 + 投影断言 op，顺带回归列表续项）。

## 0.2.4（2026-09-25）

**E2E 自动化测试体系建成 + 长文本五处真 bug 修复（全部由测试矩阵定位）。**

新增 `e2e/`：一条命令（`node e2e/run-e2e.mjs --with-deploy`）在真浏览器里跑 44 个场景 × 10 条不变量——六种注入通道复刻真实输入形态（字面 `\n`/字面 `\r\n`/逐行 br/insertParagraph/合成 paste/刷新恢复多 p），逐字符对比「渲染段内字符真实 rect vs 编辑器字符 rect」（INV-3）、行距均匀性（INV-6，多余空白探测器）、caret 采样对齐（INV-7）等。详细设计见 `e2e/README.md`。

测试暴露并修复的 bug（此前 25/44 场景失败）：

- **渲染文字整体偏低 3px**：段定位用了「字形盒顶」，但段内字符随段自身行盒排版（字形顶 = 段top + half-leading(行高27/字形21 → 3px)）。历史验证测的是「段定位值 vs 测量值」（定义上恒等），从未测过真实视觉位置。修法：段 top 减 half-leading。
- **CRLF 粘贴「多余空白/行错乱」（用户头号问题）**：段 text 里的 `\r` 经 `innerHTML` 被浏览器规范化成 `\n`（HTML 解析规则），pre-wrap 段内凭空多出真换行。修法：段 text 剔除 `\r`（视觉零宽，与编辑器换行语义一致）+ escapeHtml 补 `&#13;` 实体通道。
- **行内代码文字恒低 1px**：cd/img 胶囊 `padding:1px 5px` 横向有负 margin 补偿、垂直没有——绝对定位段的内容下移 padding-top。修法：`margin:-1px -5px` 四向补偿。
- **大段粘贴形态下代码块等宽完全失效**：MONO 打点循环的行号推进只认 br/para 锚，字面 \n 单文本锚跨全部行使 lineIdx 恒 0；且单锚跨 N 行时 DOM 无法按行换字体。修法：回退 v0.1.x「整框等宽」语义（文档含已闭合代码块 → 编辑器整框 + 渲染全段同步切等宽合成栈）。
- **Maple Mono NF CN 漏剔**：合成栈未滤名含 NF CN 的字体（自带中文 1.2em 字形），代码块中文 advance 两侧不一致。修法：CJK 关键词清单补 "nf cn"（与 0.1.x 版本的度量保护一致）。

## 0.2.3（2026-09-16）

- **长文本粘贴「一片空白」真正根因修复**：粘贴的大段文本在编辑器里是「单个文本节点内含字面 `\n`」（官方 paste 管线的 insertText 不把 `\n` 转成换行元素）——渲染侧行列表按 `\n` 切成了 N 行，但字符测量的行号推进只认 DOM 换行元素（br/段落边界），字面 `\n` 不推进——1669 个字符全被记到第 0 行，而第 0 行的文本只有 40 个字，后续字符取字越界返回空串 → 40 个渲染段只有第 1 段有字、其余全空 → 可见区一片空白（刷新后正常是因为草稿恢复走 setDraft 产多段落结构，不经此路径）。修法：测量的行号推进同样认文本节点内的字面 `\n`（与 `split("\n")` 的行边界一致，off 用负偏移补偿保持行内偏移语义）。

## 0.2.2（2026-09-14）

- **大段粘贴「一片空白」修复（三层防御）**：①锚表对未知元素（B/I/STRONG/DIV 等富文本粘贴产物）从「忽略内容」改为继续下钻收集文字——之前粘贴的富文本结构整个不进锚表，渲染层空转 + 透明化已生效 = 一片空白（文字在编辑器里透明不可见，发送时却在）；②锚表漏收检测兜底——编辑器有文字但投影文本全空时自动回退官方显示（不透明化）；③渲染抛错兜底——测量/解析异常时同样回退官方显示，另加 measureAnchorChars 逐锚容错（批量编辑中间态单个节点测量失败跳过该锚，下一轮自愈）。

## 0.2.1（2026-09-13）

- **列表自动续项 / 空项退出**：光标在列表行尾按 Enter/Shift+Enter 自动续项——无序列表保持符号（- * +）、有序列表递增编号（1. → 2.、3) → 4)）、缩进保留；空列表项（只有标记没内容）上按 → 删除标记退出列表，行原地变普通行（两次 Shift+Enter 即结束列表：第一次续出空项、第二次退出）。光标不在行尾放行官方（行内普通换行）。坑：退出删除不能走 execCommand("delete")——无 user activation 时静默 no-op（CDP/特殊环境不可靠），改合成 beforeinput deleteContentBackward（Lexical 不校验激活）。15 项新增单测（152 总）。

## 0.2.0（2026-09-13）

**架构级根治：字符锚定渲染。** 渲染层不再自己排版——逐字符测量编辑器的真实坐标（Range rect），渲染字符绝对定位画在同一坐标上。字体/字重/断行/行结构/等宽打点时序/任何度量维度怎么变，渲染物理跟随编辑器——漂移/抖动/错位从架构上不存在（历史 7 轮对齐修复的根因是「两套排版引擎各自计算」，现在只剩一套）。

- 渲染管线：锚表 → 等宽打点（提前，布局定型后再测量）→ 块级背景聚合（代码块/引用段整块一个矩形——容器内容宽、首行字符顶到末行字符底，垂直无缝右缘齐平；语言标签 CSS right 定位）→ 逐字符 Range rect 测量 → 按「同样式+同视觉行+横向连续」合并成定位段 → 绝对定位输出；代码块行背景/引用背景按行字符包围盒画背景块，语言标签定位到围栏行右侧
- 首行动态对齐偏移机制退役（字符坐标系天然吸收全局偏移）；围栏字符从「隐藏+光标行显示」改为统一淡化显示（消灭切换闪烁）；窗口 resize 重渲染监听
- 验证：行内格式/代码块/块后行/软换行（2 视觉行）全部偏差 ≤0.02px；真键盘连续打字 358 帧逐帧 delta=0.00；caret 与渲染字符 diffX=0；展开/选中/工具栏回归全过

## 0.1.1（2026-09-13）

五轮实测修复（层叠与对齐体系成型，137 项单测）：

- **代码块内光标不可见**：编辑器设 `position:relative;z-index:1` 提到渲染层（z:0）之上——光标/选区随编辑器内容自然盖在渲染文字上；`caret-color` 显式设色（透明化后 `caret-color:auto` 在部分 Chromium 跟随 text-fill 画透明光标）。中间踩过「渲染层压 z-index:-1」的反例：负 z 掉到输入框背景之下，渲染文字整体不可见。
- **击键抖动**：首行对齐偏移改增量算法（测量差 + 当前偏移 = 绝对目标，一步收敛）——「差值直接赋值」会在两个值间振荡，基准漂移大时振幅肉眼可见。
- **选中重影**：`::selection{color:transparent}` 防止 Chromium 选中时用反色把透明文字重绘成白字（双影）。
- **选中无色**：::selection 规则一旦匹配，未声明的属性取初始值——必须同时显式写 `background`（品牌蓝半透明，明暗两套）。
- **行内格式光标漂移/打字抖动（字符级对齐）**：标记字符（`**`、`` ` ``、`~~`、`[]()`）保留占位只淡化显示（`.dsh-cl-mk`），粗体/标题改 `-webkit-text-stroke` 伪粗（paint-only 零 advance 变化）——渲染行与源文字符流逐字符等宽，光标在格式区间精确贴齐（实测偏差 0~0.1px）。
- **展开键失效**：展开态补 `height:70vh`（只有 max-height 时高度仍由内容决定，内容少时点了纹丝不动）。

## 0.1.0（2026-09-12）

初版（129 项单测 + 实例实测 E2E 全过）：

- markdown 实时渲染（透明编辑器 + overlay 渲染层，源文原样保留）
- 代码块体验：未闭合围栏不渲染、Shift+Enter 自动补全封闭块、↓ 跳出、Tab 缩进、语法高亮、语言标签、行级等宽
- 常驻格式工具栏 + 选区浮动格式条
- 70vh 展开 / 大段粘贴自动包代码块 / Esc 分发 / @ 引用胶囊兼容
