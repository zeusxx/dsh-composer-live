# Composer Live 1.0 测试说明

Run `node test-live.cjs` from a GitHub checkout for 694 unit tests. For the 204 browser scenarios, use a disposable DSH Web instance and an empty test workspace. Set `DSH_CL_PORT` and `DSH_CL_DSH_HOME` explicitly. The runner edits and clears the test draft.

在 GitHub 源码目录运行 `node test-live.cjs`，无需登录 DSH。要测试本地源码，可在独立测试环境执行 `dsh plugin --profile web add "file:/absolute/path/to/dsh-composer-live"`，将路径换为当前源码目录，再重启测试实例。npm 安装包只提供运行所需的插件与说明。

单测（`test-live.cjs`）覆盖纯函数。浏览器回归在真实 DSH Web 实例中检查光标、选区、行距和色块位置。Y6 在块后输入、选字和滚动，核对排版位置与选区高亮。只选中分隔线的隐藏标记时，再用原文字符的实际位置核对背景。改 `client.js` 后运行全套。

## 组成

| 文件 | 作用 |
| --- | --- |
| `run-e2e.mjs` | 主 runner：拉起独立 Chrome（默认 headless）→ CDP 直连被测页面 → 关闭弹窗 → 逐场景注入 → 校验不变量 → 报告 |
| `scenarios.mjs` | 场景矩阵：基础场景 × 六种注入通道派生 + R 组（附件/撤销/视口/滚动） |
| `inpage.js` | 页面内注入器 + 校验器：带一份**与插件独立的投影实现**交叉验证 |

`diag-*.mjs` 系列是开发期一次性诊断脚本（定位特定 bug 用的取证工具），不属于测试套件。

## 运行

前置条件：

1. 先准备已安装对应版本的 DSH Web 测试实例和独立的空白测试工作区。显式指定端口和配置目录。若用 `DSH_CL_E2E_CLIENT` 加载候选脚本，核对报告中的脚本指纹。
2. 鉴权 cookie：**自动获取**——runner 直接 GET 根路径，服务端对无 cookie 的本机请求会在 Set-Cookie 里发一个 30 天授权 cookie（0.1.5/0.2.0 均如此），拿到自动存 `cookie-<端口>.txt` 复用。手动兜底（自动获取失败时）：浏览器打开实例 → DevTools → 应用 → Cookies → 复制 `dsh-auth-` 开头那行的「名=值」→ 存入 `cookie-<端口>.txt`，不进 git。
3. 首访时弹窗会抢走键盘焦点，影响输入。测试只关闭或跳过弹窗，不点击「继续」「开始」等可能触发操作的按钮。若弹窗仍遮挡输入框，先处理弹窗再重测。

```bash
export DSH_CL_PORT="${DSH_CL_PORT:?请设置测试端口}"
export DSH_CL_DSH_HOME="${DSH_CL_DSH_HOME:?请设置测试配置目录}"
node e2e/run-e2e.mjs                       # 通用回归共 204 个场景
node e2e/run-e2e.mjs --only group70        # 仅跑 0.7.0 的 15 个整段编辑场景
node e2e/run-e2e.mjs --only edit11         # 仅跑 0.6.11 的 12 个编辑场景
node e2e/run-e2e.mjs --only crlf           # 只跑名字含 "crlf" 的场景
node e2e/run-e2e.mjs --headed              # 有头模式，人工观察
node e2e/run-e2e.mjs --diag-dy             # 输出 INV-3 超差字符的坐标偏移诊断
```

## 1.0.0 的补充验收

以下专项使用维护环境中的浏览器脚本和虚构消息。公开仓库包含通用回归脚本，下面给出无需专项脚本也能复现的操作。

- 按[示例](../docs/markdown-prompt.md)核对第 5 行的占位符，确认定位和忽略不改原文。复制一份标题，打开大纲跳到第二处，折叠前一节，再检查源码。
- 选中文字后切换专注模式、调整宽度并退出。确认选区和附件保留。查找、预览、取消、全部替换、撤销，依次比对原文。
- 粘贴 100 行虚构日志。核对原文、展开滚动和撤销。另测宽表、空列、前导零及 Tab 换格。在明暗主题和窄屏下分别检查。
- 使用带虚构历史消息的测试环境，启停 Prompt Reader 和 Composer Live。核对原文、局部引用和撤销。附件、分段或遮罩消息不得猜补内容。无需真实投递。
- 完整测试范围见[兼容性记录](../docs/guide.zh-CN.md#compatibility)。

可配置项如下。

| 变量 | 作用 |
| --- | --- |
| `DSH_CL_PORT` | 被测实例端口（请显式设置） |
| `DSH_CL_E2E_CLIENT` | 可选的本地 `client.js` 路径，仅替换独立测试浏览器加载的脚本 |
| `DSH_CL_TEST_WORKSPACE` | 独立测试工作区，默认 `dsharness-test` |
| `DSH_CL_DSH_HOME` | 被测实例的 DSH_HOME（默认取 `DSH_HOME`，再默认 `~/.dsh`）——推导部署副本位置 |
| `DSH_CL_DST_PKG` | 部署副本 package.json 完整路径（优先于推导；不存在时跳过版本对照） |
| `DSH_CL_E2E_PROFILE` | E2E 专用 Chrome profile 目录（默认 `~/.dsh-cl-e2e-profile-<端口>`，勿放网盘同步目录） |
| `DSH_CL_TARGET` / `--target <name>` | 目标别名（报告文件名/日志/传给部署脚本用，不影响路径） |

`--with-deploy`（先跑部署再测）依赖仓库根的 `deploy.mjs`——它随私有开发环境分发，不在这份发布包里；分发包内使用该参数会得到提示，手动部署后直接运行即可。

报告输出按端口分文件：`report-last-<端口>.json` + 控制台摘要；失败场景截图存 `fail-*.png`（均不进 git）。退出码全绿 0 / 有失败 1。

## 场景矩阵

每个基础场景 × **六种注入通道**派生。六通道对应六种真实 DOM 形态——这是本套件的核心思想：不同输入方式在 Lexical 里产出的 DOM 结构不同（br 换行 / 段落换行 / 字面 `\n` 单文本节点），渲染与测量必须全部兼容：

1. 字面 `\n`（大段粘贴的真实形态——单文本节点内含换行符）
2. 字面 `\r\n`（Windows 复制源）
3. 逐行 br（逐行输入累积）
4. `insertParagraph`（程序化分段——草稿恢复的 setDraft 路径）
5. 合成 paste
6. 刷新恢复（多 `<p>` 形态，刷新页面走草稿持久化）

基础场景分组：

- **group70** 列表拆分、编号、整组移动与缩进、段落转换、链接、代码、删除线、清除格式和附件布局。排队条为临时占位元素，不触发投递。
- **edit11** 组合键放行、任务清单、表格换行和粘贴、取消格式与撤销选区。Ctrl/Cmd 等组合键在模拟处理器中截住，避免发出消息。
- **A** 基础形态（LF/CRLF/空行密集/通道基准/刷新恢复）
- **B** 行结构：br 与字面换行交替、中途插行、行首插入
- **C** 代码块与行内格式：未闭合围栏、加粗包裹等
- **D** 超长行软折行（中文/URL/混排）
- **E** 特殊字符（emoji/制表符/行尾空格/孤立 \r）
- **F** 打字流：中途插字、退格、删整行、caret 密集采样、追加、头部插入
- **G** 粘贴通道：富文本 HTML、纯文本长段、代码包围栏
- **Q** 键盘流（合成按键走插件捕获层 + 投影断言）：引用/列表续项、Tab 缩进/嵌套/反缩进、Ctrl+B 包裹、表格补全、任务列表样式、选区块缩进
- **H** 长度梯度与 CRLF 大文本
- **R** 附件/撤销/视口/滚动（2026-10-01 新增）：图片附件在场（打字渲染、长文本滚动、@ 候选菜单贴边——v0.2.6-0.2.8 三个附件 bug 的回归）、全选替换+Ctrl+Z 撤销、Ctrl+Y 重做、窄视口软折行、注入后改视口、长文滚动工具栏 sticky 钉顶、空文档基线
- **S、W、X、U、P、D** 选区、格式、键盘输入、撤销重做、刷新和删除
- **V、Y、Z、F、N、esc** 引用与粘贴、输入和滚动稳定性、开关、渲染降级及转义

## 十条不变量

| INV | 校验内容 |
| --- | --- |
| 1 | **投影一致**：独立投影 vs 插件投影逐字符相等（锚表收集分歧探测器） |
| 2 | **测量完整性**：每行每个字符都有测量记录（无 rect 的 0 尺寸字符单独记录） |
| 3 | **坐标一致**（核心）：渲染段内字符**真实 rect** vs 编辑器字符 rect 逐字符对比 ≤ 0.5px |
| 4 | **内容一致**：期望字符流与渲染段字符流按序对齐（无丢字/多字/错序） |
| 5 | **段健康**：无空段；有内容且透明化激活时必有渲染段 |
| 6 | **行距均匀**：「多余空白」探测器，软换行感知公式（unit×(视觉行差+行号差)） |
| 7 | **caret 几何**：collapsed selection 的 rect 落在期望字符位置（采样多点） |
| 8 | **console 干净**：场景期间无新增 console 错误（runner 侧 CDP 收集，维护已知噪音白名单——dsh 0.2.0-rc.2 的 sidebar.footer React #130） |
| 9 | **兜底状态**：有内容时「透明化中且有段」或「已回退官方显示」二居其一（不许半透明无渲染的中间态） |
| 10 | **chip 行降级**：@ 胶囊在场时编辑器段落 KEEP 原样显示在位 |

两条检验口径的教训（写新校验器前必读）：

- **必须测真实视觉位置**。INV-3 曾用「段定位值 vs 测量值」——定义上恒等的回读，系统性 3px 偏差漏了几个月；改成「渲染 DOM 的 getBoundingClientRect vs 编辑器字符 rect」才测出来。
- **软折行点产两个等价 rect**（上一视觉行尾 + 本行首），collapsed caret 判定必须全候选任一匹配，恒取第一个会随机误报。

## 运行纪律

- **只动草稿，绝不发送**——E2E 永不在真实工作区发消息。
- 每场景测完自动清空草稿（跑之前确认用户没有未发送的重要草稿）。
- `--with-deploy` 会重启被测实例（且仅私有开发环境可用），共享该实例的人在场时慎用。
- 同一 Chrome profile 不能并发跑两个 runner。
