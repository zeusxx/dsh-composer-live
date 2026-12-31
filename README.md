# Composer Live 1.1.1

**English** · [简体中文](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/README.zh-CN.md) · [Try the example](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/markdown-prompt.md) · [Guide and shortcuts](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.md) · [Changelog](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/CHANGELOG.md)

**Write Markdown in the DeepSeek Harness composer. Catch unfinished details before you send.**

The schedule looks good. The book is picked. But the invitation still says `{{date}}`. Open **More → Review** (⋯ → 发送前检查) and click the reminder to jump to line 5. Fill in the date and tick the task right in your draft.

![A book club invitation in Composer Live. Inspect the source, find the missing date, fill it in and check the draft again.](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/prompt-demo-en.gif)

**1.1.1** keeps the original code language label color when its contrast against the background is at least 4.5∶1. Below that, the label changes just enough to pass. Selected table actions, deletion previews and confirmation buttons are easier to read.

## Installation

Use Chrome or Edge with [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web. Run this command in the environment where you start DSH, keeping your usual `DSH_HOME` if you set one. Restart DSH Web and refresh the page.

```sh
dsh plugin --profile web add dsh-composer-live@1.1.1
```

Type `- [ ] Confirm the date {{date}}`. Tick the box, then click `</>` to see `[ ]` change to `[x]`. [Copy the full draft from the demo](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/markdown-prompt.md) to try it without sending a message.

## Bring a table into a new draft

With [Prompt Reader 0.2.1](https://github.com/zeusxx/dsh-prompt-reader/releases/tag/v0.2.1), you can edit one section, table or code block from a sent message. For a checklist, preview just the items left unchecked when you sent it.

![Find the earlier schedule, bring it into the draft and compare the edited time](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/demo-en.gif)

1. Place the cursor in your draft. Keep your heading, instructions and existing file references.
2. Click the row and column count above a sent table. Choose **Edit in draft**. Edit a cell or add a column from the More menu. One undo restores your draft.
3. Move the reading circle from 15:30 to 16:00. Choose **Compare with draft** on the original table to check the changed cell. The old message still says 15:30.

For a direct quote, select a passage and click **Quote in draft** to add `>` markers. If your selection crosses formatting markers, select it in the source view.

```sh
dsh plugin --profile web add dsh-prompt-reader@0.2.1
```

Both plugins work independently. You can install them together and restart once. Disable competing renderers for sent messages first. Messages with attachments, masked content or split references have no full-message action. Insertion and comparison never send a message.

[Prompt Reader screenshots](https://github.com/zeusxx/dsh-prompt-reader/blob/v0.2.1/docs/screens.md) · [Prompt Reader on npm](https://www.npmjs.com/package/dsh-prompt-reader)

## From rough notes to a finished prompt

| When you need to… | Try this |
| --- | --- |
| Include a long transcript | At 100 lines or 5,000 characters, the original paste folds into a card by default. Name it, open it, copy it or convert it to a quote or code block. **Folded text is sent in full.** |
| Change a schedule | Paste cells from Excel. Preview differences, move with Tab, insert rows or columns under More and copy the table back to Excel. |
| Edit a long brief | Jump to a heading, table, checklist, code block or long passage in the outline. Go to the end and return to your previous position. Preview replacements before applying them. |
| Review code and tasks | Click a language label to copy code or fold a block. Move a list item with its children, tick a task or paste a URL onto selected text. |
| Keep your key bindings | Open input preferences (输入偏好) for the selection toolbar, source mode, Enter, Tab and paste options. Ctrl/Cmd+Shift+V bypasses paste conversions once. |

![Dark theme with a TypeScript function and an editable checklist in one draft](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/code-block.png)

**Review runs when you ask.** It looks for unclosed code fences, inconsistent table columns, recognized placeholders, identical long paragraphs and verifiable changes to native references. It runs locally without model calls. You can ignore a reminder. The check never rewrites the draft or blocks sending. DSH handles attachments, draft storage and delivery of the current Markdown source.

[Focus and outline](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/focus-line.png) · [Long pastes](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/material.png) · [Selection toolbar](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/selection-bar.png) · [Usage and limitations](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.md)

## Compatibility and feedback

The main test environment is Chrome on Windows with DSH Web 0.2.2-rc.5. Additional isolated hosts cover the integration with Prompt Reader. Mac desktop, Safari and physical phones have not been tested for this release. [Coverage details](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.md#compatibility)

When [reporting an issue](https://github.com/zeusxx/dsh-composer-live/issues), include the DSH version, browser and a small fictional example. Keep private conversations, local paths and credentials out of screenshots.

[Architecture](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/architecture.md) · [Testing](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/e2e/README.md) · [MIT license](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/LICENSE) · [GitHub Release](https://github.com/zeusxx/dsh-composer-live/releases/tag/v1.1.1) · [npm](https://www.npmjs.com/package/dsh-composer-live)
