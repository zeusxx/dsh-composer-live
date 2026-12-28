# Composer Live 1.0.1

[English](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/README.md) · **简体中文** · [上手示例](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/markdown-prompt.md) · [完整用法与快捷键](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.zh-CN.md) · [更新记录](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/CHANGELOG.md)

**在 DeepSeek Harness 的输入框里写 Markdown，发出去之前，先看看还缺什么。**

一份读书会邀请，时间表排好了，书也选了，却忘了填日期。打开 **⋯ 更多 → 发送前检查**，点一下提醒，就能回到 `{{日期}}` 那一行。补好日期，勾掉任务，再决定什么时候发。

![Composer Live 实拍。查看读书会草稿和 Markdown 源码，定位漏填的日期，补好后再次检查](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/prompt-demo.gif)

## 安装

适用于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 网页版的 Chrome 或 Edge。在平时启动 DSH 的环境里运行以下命令，装好后重启网页服务并刷新页面。使用自定义 `DSH_HOME` 时请保持原来的设置。

```sh
dsh plugin --profile web add dsh-composer-live@1.0.1
```

输入 `- [ ] 确认活动日期 {{日期}}` 就能试。勾选后，点工具栏的 `</>` 看看 `[ ]` 怎么变成了 `[x]`。[复制演示里的整份草稿](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/markdown-prompt.md)，不用真的发消息。

## 想把上次说过的话，带到这一稿？

**1.0.1 更新** · 「查看源码」和「引用到草稿」不再互相遮挡，窄屏放不下时自动换行。同页重新启用 Composer Live 后，草稿排版和光标也会恢复。

**推荐搭配 [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader/blob/main/README.zh-CN.md)。** 它把你发过的消息排成可读的表格、清单和代码块。哪怕是安装前的旧对话，重新打开就能读。想核对缩进，点「查看源码」。想对齐日志，单独把那一块切成等宽字体。

![Prompt Reader 和 Composer Live 联动。选中上次活动的一句要求，引用到新草稿的标题和正文之间](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/demo.gif)

1. 先把光标放在新草稿里要插入的位置。
2. 在旧消息中选一句，点 **引用到草稿**。不选文字就引用整条。选区跨过格式标记时，先点「查看源码」再选。
3. 原话以 Markdown 引用插入，前后内容保留。按一次撤销就能移除这次引用。

```sh
dsh plugin --profile web add dsh-prompt-reader@0.1.0
```

两款可以分别使用，也可以一起装好再重启。已有其他已发消息排版插件时，请先停用同类插件。只有能核对完整源码的消息才提供引用入口。部分纯文本、附件、遮罩或分段消息没有这个入口。

[查看 Prompt Reader 的明暗主题与窄屏效果](https://github.com/zeusxx/dsh-prompt-reader/blob/main/docs/screens.md) · [Prompt Reader 的 npm 页面](https://www.npmjs.com/package/dsh-prompt-reader)

## 一份草稿，从素材到定稿

| 你在做什么 | 在输入框里怎么做 |
| --- | --- |
| 整理大段访谈、日志 | 默认粘贴满 100 行或 5,000 个字符时收起原文。可以命名、展开、复制，或从材料菜单转换为引用、代码等。**收起后仍发送全文。** |
| 调整表格 | 从 Excel 粘贴，遇到差异先核对预览。Tab 换格，在「更多」增删行列、设置对齐，或复制回 Excel。 |
| 修改长文 | 在「更多」打开专注模式，按标题跳转、折叠章节。查找替换会避开原生引用，全部替换前先看预览，可以一次撤销。 |
| 写代码和清单 | 点语言标签复制代码或收起代码块。列表可连同子项移动，任务框直接勾选。选中文字再贴网址即可加链接。 |
| 沿用输入习惯 | 「更多 → 输入偏好」集中设置源码、选区工具栏、Enter、Tab、粘贴与折叠。Ctrl/Cmd+Shift+V 可临时按原文粘贴。 |

![专注模式下按大纲定位，标题旁可以折叠章节](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/focus-line.png)

**检查只在你打开时运行。** 它能发现未闭合的代码块、表格列数异常、约定占位符、完全相同的长段落和可核对的原生引用变化。提醒可以忽略。检查在浏览器内完成，不调用模型、不自动改稿，也不拦截发送。DSH 仍负责保存草稿、附件和投递，发送内容以当前 Markdown 原文为准。

[长材料实拍](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/material.png) · [代码高亮](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/code-block.png) · [选区格式工具栏](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/selection-bar.png) · [更多示例与限制](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.zh-CN.md)

## 兼容性与反馈

1.0.1 在 Windows 的 DSH Web 0.2.2-rc.5 上验证。694 项单测和 Chrome 的 204 个通用场景全部通过。Chrome 和 Edge 都验证了写作、检查和 Prompt Reader 联动。默认性能检查通过 6 项，共 7 项。首次按键初始化通知音频时可能短暂停顿。Mac 桌面、Safari、手机和平板真机本版未测。[完整范围](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.zh-CN.md#compatibility)

[反馈问题](https://github.com/zeusxx/dsh-composer-live/issues)时请写明 DSH 和浏览器版本，并用虚构文字复现。请勿附上登录凭据、真实会话或工作区路径。

[架构说明](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/architecture.md) · [开发与测试](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/e2e/README.md) · [MIT 许可](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/LICENSE) · [GitHub Release](https://github.com/zeusxx/dsh-composer-live/releases/tag/v1.0.1) · [npm](https://www.npmjs.com/package/dsh-composer-live)
