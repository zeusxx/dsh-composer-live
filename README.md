# Composer Live 1.0.1

**English** · [简体中文](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/README.zh-CN.md) · [Try the example](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/markdown-prompt.md) · [Guide and shortcuts](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.md) · [Changelog](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/CHANGELOG.md)

**Write Markdown in the DeepSeek Harness composer. Catch unfinished details before you send.**

The schedule looks good. The book is picked. But the invitation still says `{{date}}`. Open **More → Review** (⋯ → 发送前检查) and click the reminder to jump to line 5. Fill in the date and tick the task right in your draft.

![A book club invitation in Composer Live. Inspect the source, find the missing date, fill it in and check the draft again.](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/prompt-demo-en.gif)

## Installation

Use Chrome or Edge with [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web. Run this command in the environment where you start DSH, keeping your usual `DSH_HOME` if you set one. Restart DSH Web and refresh the page.

```sh
dsh plugin --profile web add dsh-composer-live@1.0.1
```

Type `- [ ] Confirm the date {{date}}`. Tick the box, then click `</>` to see `[ ]` change to `[x]`. [Copy the full draft from the demo](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/markdown-prompt.md) to try it without sending a message.

## Bring a line from an earlier conversation into this draft

**New in 1.0.1** · The source and quote buttons stay readable on narrow messages. Re-enabling Composer Live restores the draft layout and caret without a page reload.

**Pair it with [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader).** Reopen an old chat and read your own sent messages as tables, checklists and code blocks, even if you wrote them before installation. Check the source of a single message or switch just one log block to monospace.

![Select one line in a sent message with Prompt Reader. Composer Live inserts the quote between the heading and instructions in the new draft.](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/demo-en.gif)

1. Place the cursor in your new draft.
2. Select a passage in an earlier message and click **Quote to draft** (引用到草稿). Leave the text unselected to quote the entire message. If the selection spans Markdown markers, switch to source view first.
3. Composer Live inserts a Markdown quote and keeps the text on both sides. One undo removes the insertion.

```sh
dsh plugin --profile web add dsh-prompt-reader@0.1.0
```

Both plugins work independently. You can install them together and restart once. Disable any competing renderer for sent user messages first. Quoting requires a verified source. Some plain messages, attachments, masked content and split messages have no source control.

[Prompt Reader screenshots](https://github.com/zeusxx/dsh-prompt-reader/blob/main/docs/screens.md) · [Prompt Reader on npm](https://www.npmjs.com/package/dsh-prompt-reader)

## From rough notes to a finished prompt

| When you need to… | Try this |
| --- | --- |
| Include a long transcript | At 100 lines or 5,000 characters, the original paste folds into a card by default. Name it, open it, copy it or convert it to a quote or code block. **Folded text is sent in full.** |
| Change a schedule | Paste cells from Excel. Preview differences, move with Tab, insert rows or columns under More and copy the table back to Excel. |
| Edit a long brief | Open focus mode or the heading outline under More. Fold a section, preview all replacements and undo them in one step. Search skips native references. |
| Review code and tasks | Click a language label to copy code or fold a block. Move a list item with its children, tick a task or paste a URL onto selected text. |
| Keep your key bindings | Open input preferences (输入偏好) for the selection toolbar, source mode, Enter, Tab and paste options. Ctrl/Cmd+Shift+V bypasses paste conversions once. |

![Dark theme with a TypeScript function and an editable checklist in one draft](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/code-block.png)

**Review runs when you ask.** It looks for unclosed code fences, inconsistent table columns, recognized placeholders, identical long paragraphs and verifiable changes to native references. It runs locally without model calls. You can ignore a reminder. The check never rewrites the draft or blocks sending. DSH handles attachments, draft storage and delivery of the current Markdown source.

[Focus and outline](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/focus-line.png) · [Long pastes](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/material.png) · [Selection toolbar](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/selection-bar.png) · [Usage and limitations](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.md)

## Compatibility and feedback

Version 1.0.1 passed 694 unit tests and 204 Chrome scenarios on DSH Web 0.2.2-rc.5 for Windows. Chrome and Edge covered writing, review and Prompt Reader integration. Six of seven default performance checks passed. The page can pause when the first keystroke initializes notification audio. Mac desktop, Safari and physical mobile devices remain untested in this version. [Coverage details](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.md#compatibility)

When [reporting an issue](https://github.com/zeusxx/dsh-composer-live/issues), include the DSH version, browser and a small fictional example. Keep private conversations, local paths and credentials out of screenshots.

[Architecture](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/architecture.md) · [Testing](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/e2e/README.md) · [MIT license](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/LICENSE) · [GitHub Release](https://github.com/zeusxx/dsh-composer-live/releases/tag/v1.0.1) · [npm](https://www.npmjs.com/package/dsh-composer-live)
