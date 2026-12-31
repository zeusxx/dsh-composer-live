# Composer Live 1.1.1

[English](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/README.md) · **简体中文** · [上手示例](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/markdown-prompt.md) · [完整用法与快捷键](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.zh-CN.md) · [更新记录](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/CHANGELOG.md)

**在 DeepSeek Harness 的输入框里写 Markdown，发出去之前，先看看还缺什么。**

一份读书会邀请，时间表排好了，书也选了，却忘了填日期。打开 **⋯ 更多 → 发送前检查**，点一下提醒，就能回到 `{{日期}}` 那一行。补好日期，勾掉任务，再决定什么时候发。

![Composer Live 实拍。查看读书会草稿和 Markdown 源码，定位漏填的日期，补好后再次检查](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/prompt-demo.gif)

**1.1.1** 会检查代码语言标签在当前底色上的对比度。达到 4.5∶1 时保留原色，低于这个值时只调整到足够清晰。表格菜单里的勾选项、删除预览和确认按钮也更容易辨认。

## 安装

适用于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 网页版的 Chrome 或 Edge。在平时启动 DSH 的环境里运行以下命令，装好后重启网页服务并刷新页面。使用自定义 `DSH_HOME` 时请保持原来的设置。

```sh
dsh plugin --profile web add dsh-composer-live@1.1.1
```

输入 `- [ ] 确认活动日期 {{日期}}` 就能试。勾选后，点工具栏的 `</>` 看看 `[ ]` 怎么变成了 `[x]`。[复制演示里的整份草稿](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/markdown-prompt.md)，不用真的发消息。

## 从旧消息里取一张表

打开 [Prompt Reader 0.2.1](https://github.com/zeusxx/dsh-prompt-reader/blob/v0.2.1/README.zh-CN.md) 排好的旧消息，可以带回一个章节、一张表、一段代码，也能只取清单里当时未勾选的条目。

![定位上次的时间表，带回草稿，核对修改后的时间](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/demo.gif)

1. 在新草稿里，把光标放到要插入的位置。草稿里已经写好的标题、要求和文件引用都会保留。
2. 点旧消息中表格上方的行列数，选 **带回编辑**。表格可以直接改，也可以用「更多」插入一列。按一次撤销即可恢复原稿。
3. 把共读时间从 15:30 改为 16:00。在原表菜单中选 **与草稿对比**，检查变化的单元格。原消息里的时间仍是 15:30。

需要引用原话时，选中一句，点 **引用到草稿**。这个入口会加上 `>` 标记。选区跨过排版标记时，先点「查看源码」再选。

```sh
dsh plugin --profile web add dsh-prompt-reader@0.2.1
```

两款插件可分别安装，也可一起安装后重启。已有其他已发消息排版插件时，请先停用同类插件。带附件、遮罩或原生引用的分段消息不提供整条带回操作。插入与对比都不会发送消息。

[查看 Prompt Reader 的明暗主题与窄屏效果](https://github.com/zeusxx/dsh-prompt-reader/blob/v0.2.1/docs/screens.md) · [Prompt Reader 的 npm 页面](https://www.npmjs.com/package/dsh-prompt-reader)

## 一份草稿，从素材到定稿

| 你在做什么 | 在输入框里怎么做 |
| --- | --- |
| 整理大段访谈、日志 | 默认粘贴满 100 行或 5,000 个字符时收起原文。可以命名、展开、复制，或从材料菜单转换为引用、代码等。**收起后仍发送全文。** |
| 调整表格 | 从 Excel 粘贴，遇到差异先核对预览。Tab 换格，在「更多」增删行列、设置对齐，或复制回 Excel。 |
| 修改长文 | 在「文档大纲」按标题、表格、清单、代码或长材料跳转，也可直达末尾并返回。查找替换会避开原生引用，全部替换前可预览。 |
| 写代码和清单 | 点语言标签复制代码或收起代码块。列表可连同子项移动，任务框直接勾选。选中文字再贴网址即可加链接。 |
| 沿用输入习惯 | 「更多 → 输入偏好」集中设置源码、选区工具栏、Enter、Tab、粘贴与折叠。Ctrl/Cmd+Shift+V 可临时按原文粘贴。 |

![专注模式下按大纲定位，标题旁可以折叠章节](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/focus-line.png)

**检查只在你打开时运行。** 它能发现未闭合的代码块、表格列数异常、约定占位符、完全相同的长段落和可核对的原生引用变化。提醒可以忽略。检查在浏览器内完成，不调用模型、不自动改稿，也不拦截发送。DSH 仍负责保存草稿、附件和投递，发送内容以当前 Markdown 原文为准。

[长材料实拍](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/material.png) · [代码高亮](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/code-block.png) · [选区格式工具栏](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/selection-bar.png) · [更多示例与限制](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.zh-CN.md)

## 兼容性与反馈

主要测试环境为 Windows 的 DSH Web 0.2.2-rc.5 和 Chrome。另用隔离环境核对新版宿主上的历史复用。Mac 桌面版、Safari 和实体手机本次未实测。[查看测试范围](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.zh-CN.md#compatibility)

[反馈问题](https://github.com/zeusxx/dsh-composer-live/issues)时请写明 DSH 和浏览器版本，并用虚构文字复现。请勿附上登录凭据、真实会话或工作区路径。

[架构说明](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/architecture.md) · [开发与测试](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/e2e/README.md) · [MIT 许可](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/LICENSE) · [GitHub Release](https://github.com/zeusxx/dsh-composer-live/releases/tag/v1.1.1) · [npm](https://www.npmjs.com/package/dsh-composer-live)
