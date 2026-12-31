# Composer Live 1.1 guide

[Installation](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/README.md#installation) · [Examples](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/markdown-prompt.md) · [Shortcuts](#keys) · [Compatibility](#compatibility) · [简体中文](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.zh-CN.md)

Open **⋯ More** for writing tools. Click in a table, list or code block for actions specific to that content. These screenshots use fictional examples and the active DSH theme. The controls in this demo are in Chinese.

![Tasks and a schedule in one draft](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/overview-en.png)

## Long drafts and input preferences

The existing **⋯ More** menu includes these tools.

| Control | What it does |
| --- | --- |
| 专注模式 | Focus the original editor, choose one of three widths and see character and line counts. Exit to return to the normal or expanded view. |
| 文档大纲 | Navigate by heading, line number, table, checklist, code or long passage. Jump to the end and return to your previous position. Folded text is still sent. |
| 查找替换 | Find literal text in this draft, step through matches, replace one or preview all replacements. Replace all takes one undo step. Matches cannot cross native references. |
| 输入偏好 | Enable the floating toolbar, start in source mode, leave Enter and Tab to DSH, or change paste behavior and folding thresholds. Select 恢复默认设置 and then 保存 to restore defaults. |

Existing settings stay in this browser. Plain pasting and automatic folding are independent. Ctrl/Cmd+Shift+V bypasses both for a single paste. Shortcut descriptions below assume default settings.

![Focus view and heading outline](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/focus-line.png)

## Reviewing a draft and quoting history

Open **⋯ More → 发送前检查** to review the current draft. Select a finding to jump to its line. You can ignore individual findings or restore ignored items. Reopen the panel after editing to check the new draft. Checks run locally on demand. They never edit the draft or block submission.

- Find unclosed code fences, rows that differ from the header width, and placeholders such as `{{date}}` or `[待填写]` outside fenced and inline code.
- Compare complete prose paragraphs separated by blank lines. Only exact duplicates of at least 120 characters in this draft are flagged.
- Check native reference records when DSH marks one invalid or its target changes at the same position between checks of the same draft. Typed @ signs, email addresses and paths do not trigger reference warnings.

### Start a revision from a sent message

Install [Prompt Reader 0.2.1](https://github.com/zeusxx/dsh-prompt-reader/releases/tag/v0.2.1) and position your cursor in the draft. If you select text, the insertion goes after the selection and keeps the original words.

| Goal | Action in the earlier message |
| --- | --- |
| Quote a passage | Select the text and click **Quote in draft**. Use source view if you cross formatting markers. |
| Edit a block | Open the menu beside a heading or above a table, list or code block. Choose **Edit in draft**. One undo removes the block and the extra line breaks. |
| Continue a checklist | Preview the unchecked items and confirm. The list reflects the moment it was sent. Completed parents remain as labels. |
| Check changes | Choose **Compare with draft** and pick the whole draft, your selection or a block. R2 C2 means the second data row and second column. Duplicate keys and shifted rows fall back to line comparisons. |

No message is sent. The original stays intact and no comparison history is saved. Reopen the panel to check a new revision. Finish any active input composition and move outside existing tables or code blocks before insertion. Attachments, masked text and partial references are never reconstructed.

![The earlier schedule inserted between existing paragraphs](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/quote-en.png)

## Long pastes

- A normal paste of **100 lines or 5,000 characters** opens as a collapsed card. The card shows the first line and counts. **The full text will be sent.** Set either threshold or turn off automatic folding under **⋯ → 长材料设置**. Changes apply to new pastes.
- Expand a card to read it, edit its name or text, or copy just that section. Under **更多**, **转为正文** removes the card and keeps the text. **移除** deletes the text. Undo an edit or removal with one Ctrl/Cmd+Z.
- Expanded text uses the current composer font. The buttons follow the theme. Scroll over the expanded text to read that section or over the rest of the draft to scroll the editor. Scrolling stops at each boundary. Move the pointer back to the conversation to scroll through messages.
- Choose the original text, a quotation or a code block. Markdown is available for recognized rich text or Markdown. Tables are available for HTML tables and consistent tab-separated columns. After editing or reloading, conversion starts from the current text. Ctrl/Cmd+Shift+V bypasses plugin paste handling.
- Names and fold positions stay in the tab and never enter the draft. Reloading checks them against the draft. If a position cannot be verified, the editor shows the original text. Large drafts without cards use native display from 30,000 UTF-16 code units onward.

![A folded 125-line transcript](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/material.png)

## Code language menu

Click the language label on a code block to open its menu. The label and dropdown hint keep their original colors when the contrast reaches 4.5∶1. The check runs again on theme changes. Code highlighting and fence text stay unchanged.

## Editing tables and pasting from Excel

Place the caret in a table and open **⋯ More**. The menu shows the current row and column. Insert rows above or below, insert columns on either side, delete rows or columns, or change column alignment. Use `</>` to check the Markdown separator. The header cannot be removed or moved down. The last column cannot be deleted. Review nonempty cells before deleting them. Undo once to restore the text and caret.

In reading view, **Tab** moves forward and **Shift+Tab** moves back. Moving past the last cell adds a row. Moving back from the first cell takes you before the table or to **More** if the table starts the draft. Click empty cells to type. Wide tables scroll within the block. Fix uneven rows or move native references out of the table before editing its structure.

Paste cells from Excel to use the first row as headers. Tab-separated text and conversions involving merged cells, significant whitespace or other differences open a preview. Convert, keep the original text or cancel. Long pastes still fold first. Choose the table conversion from the folded card menu.

**复制表格 Markdown** copies the table source. **复制到 Excel** copies cell text, including leading zeros, empty columns and line breaks. Workbook formulas, merged ranges and styles do not transfer. If the browser only supports plain text, format the destination cells as Text first.

## Editing whole sections

- **Split and renumber.** Press Shift+Enter between the words in `9) check logs`. The second part becomes item 10 and the previous item 10 becomes 11. Select a whole item and press Backspace or Delete to close the gap. Blank lines, regular paragraphs, quotes and fenced code separate lists.
- **Move and indent.** Place the caret on a parent item and open **⋯** to move it up or down, indent or outdent. Children move with their parent. Select consecutive siblings to move a group. Alt+↑ / ↓ works on Windows. Use the buttons when another shortcut takes precedence. Mac keeps its native arrow shortcuts.
- **Convert paragraphs.** Select several lines and use **⋯** to choose bullets, numbers, tasks, quotes, level-two headings or plain paragraphs. Empty lines, inline markup and native references are preserved. Undo once to restore the original. Conversion stops if references cannot be safely preserved or the selection intersects a code block.
- **Code blocks.** Click the language label to change the language, copy only the code, collapse, expand or remove the fences. Collapsed code is still sent in full. Editing the draft or moving the caret back into the code reveals it. Removing the fences keeps indentation and blank lines.
- **Links and copying.** Select text and paste an HTTP or HTTPS URL to create a link. Ctrl/Cmd+Shift+V pastes literally. **⋯** can copy the visible text or Markdown source of a selection, or the entire draft when nothing is selected. Both export plain text. Use the system copy and paste commands to keep native references.
- **Clear formatting.** With text selected, use **⋯** to remove inline emphasis, strikethrough, inline code or link markup. Convert to plain paragraphs to remove list and heading markers.

## Lists, quotes, tables

- **Enter** at the end of a list line continues it: `-`/`*`/`+` markers kept, ordered markers increment (`1.` → `2.`, `3)` → `4)`), indentation kept. **Enter on an empty item exits the list** — two Shift+Enter presses end a list.
- **Task lists**. Enter or Shift+Enter after `  * [x] done` starts `  * [ ] `, keeping the indentation and bullet. Press it on an empty task to exit. Code inside fenced blocks stays literal.
- `> ` quote lines continue the same way (`>text` without a space counts too). Enter on an empty quote item exits.
- Outside tables, **Tab / Shift+Tab** indent or outdent a single line or the whole selection by 2 spaces. Tab with the caret in a list marker or leading whitespace nests the item. DSH handles keys while a candidate menu is open.
- **Tables**. Enter or Shift+Enter after a new header (`|a|b|`, at least two columns) adds one separator and a blank line. Existing data rows never trigger another separator. Pasting an HTML table preserves literal pipes such as `A|B` in a single cell.

## Toolbars and shortcuts

- **Main toolbar.** Bold, italic, strikethrough and inline code sit above the draft and attachments. Open **⋯** for actions relevant to the current content and for additional actions on narrow screens.
- **Floating selection toolbar.** Off by default. Use the main toolbar to enable it. The setting persists across sessions.
- **Ctrl+B / Ctrl+I / Ctrl+E** toggle bold, italic and inline code. Select the entire formatted text, with or without its markers, and repeat the same command to remove that layer. Undo restores both the source and the selection.
- **Ctrl+Enter / Cmd+Enter** go to DSH, including in lists, quotes, tables and code fences. DSH chooses queue or steer according to its settings. Alt and mixed modifiers also bypass automatic continuation.

![Optional selection toolbar](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/selection-bar.png)

## Paste handling

- **Copy and paste @ references**. Copy or cut a reference or a whole passage in DSH, then paste with Ctrl+V or Cmd+V. Sessions, files and folders can appear together, including repeated references. One undo restores the previous draft.
- Native references need both the plain text and the reference positions from DSH. If another app strips the positions, DSH keeps the text. Composer Live leaves typed @ signs and email addresses alone. Relative paths resolve in the destination workspace. Pasting a file reference does not copy file contents.
- The Markdown converter keeps bold, italic, lists, tables, and code blocks from web pages, Word, or other chats. DSH handles files. The plugin ignores the automatic preview image that Windows Excel includes with a table and tab-separated text. Ctrl/Cmd+Shift+V skips all plugin paste transformations, including quote continuation and automatic fencing. One undo step reverses a transformation.
- When automatic folding does not apply, pastes (over 8 lines or 4096 characters) with enough signs of code are **automatically wrapped in a code fence**. Nine lines of prose with a single `git status` stay as pasted. Text also stays as pasted inside a code block or if it already includes a fence.
- **Quote continuation**. Pasting 2+ lines with the caret on a quote line prefixes every following line with `> `.
- **Marker escaping**: `\*` and `` \` `` render literally (CommonMark semantics) — the backslash dims, the star/backtick shows as-is, no formatting triggers.

## Code blocks

- Typing ``` shows plain text until the fence **closes** — no half-rendered blocks while you are still typing.
- **Shift+Enter on an open fence** auto-completes a closed block (blank line + closing fence + trailing line) and puts the caret inside, ready to code.
- ↓ on the last content line of a closed block jumps below the block.
- Syntax highlighting supports languages including js/ts/py/sh/json/yml/css/html. For unlabeled fences, the plugin tries to infer a language from the block contents.
- The reading view shows a language label above the code. The earlier overlay dims the fences and puts the label near the opening fence.
- Code blocks and inline code use a local monospace font. The surrounding prose retains its usual typeface.

![TypeScript in dark mode](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/code-block.png)

## Reading layout

When the plugin detects Markdown markers, the reading view lays out headings, paragraphs, lists, and quotes. Complete tables render as tables, and closed code blocks show highlighted code with the fences hidden. Wide tables and long code lines scroll within their blocks.

Clicking the visible text puts the DSH caret at the corresponding character in the draft. Moving the caret onto a hidden marker or URL can reveal just that inline span. Click a link label to edit its text and address, or click a task checkbox to update `[ ]` or `[x]` in the source.

Drag to select text or hold Shift to extend a selection. The reading view highlights the selected text in place, keeping list indentation and line breaks stable. Copy, cut, and replace operate on the corresponding Markdown source. The editor shows the original layout when only hidden markers are selected, a caret cannot be mapped, or the browser lacks custom highlights. Use the `</>` button to show the entire Markdown source.

When you type with an IME, the native editor receives the keystrokes and the reading view shows the composition in place. Plain text stays in the native editor throughout composition.

## Light and dark themes

The composer reads colors from the DSH message renderer. Prose, links, inline code, quotes, syntax highlighting, and tables update when you change the theme or skin. On older hosts without that renderer, the plugin uses available DSH theme variables, the current text color, and system colors.

## Live Markdown rendering

- Inline styles render as you type, including `**bold**`, `*italic*`, `` `code` ``, `~~strikethrough~~`, and `[links](url)`. Balanced parentheses are preserved in URLs, and trailing punctuation remains outside the link.
- The reading view shows `![images](url)` as Markdown text. The earlier overlay styles this syntax as a capsule. DSH handles image attachments.
- Task list items `- [ ]` and `- [x]` become interactive checkboxes in the reading view. Completed items have strikethrough text.

## Source mode and fallback

- **Source-mode global toggle** (toolbar `</>` button): one click switches the composer back to the official plain rendering with all Markdown markers visible — for inspecting marker structure or copying exact source. Off by default, remembered across sessions, takes effect instantly.
- **Render fallback**: if rendering throws an error, the plugin restores the original DSH display and logs the error to the browser console. Reload the page to retry rendering.

## Escape, themes and compatibility

- In the composer, **Esc** gives DSH candidate menus priority, then closes the writing panel, exits focus mode, collapses the expanded view or stops an active generation, one action at a time.
- One-key **70vh expand** for long-form writing.
- Light and dark theme support. DSH handles text composition, and the format toolbar pauses format actions while the IME is composing.
- **@ session and file references** keep the surrounding Markdown layout. DSH handles the menu, reference data and deletion. Unrecognized references use the original editing layout. `/` commands and skill-name references retain the official reference color.
- Also fixes two official positioning glitches when image attachments are present: the trigger menu floating far above the composer, and toolbars overlapping thumbnails.

<a id="keys"></a>

## Quick reference

| Input | Context | Action |
| --- | --- | --- |
| Enter | plain line | send (official) |
| Shift+Enter | plain line | line break (official) |
| Shift+Enter | inside a list item | split the item and update sibling numbers |
| Alt+↑ / ↓ | list item on Windows | move the item with its children |
| ⋯ | current content and selection | adjust hierarchy, convert paragraphs, clear formatting or copy |
| Ctrl+Enter / Cmd+Enter | any line | let DSH handle submission |
| Enter / Shift+Enter | end of a task | keep the bullet and indent, start unchecked or exit an empty task |
| Enter / Shift+Enter | end of list / quote line | continue the marker (ordered increments) |
| Enter / Shift+Enter | empty list / quote item | remove marker, exit the list / quote |
| Enter / Shift+Enter | unclosed fence line | close the block. Caret lands inside |
| Enter / Shift+Enter | table header row (≥ 2 cols) | complete separator row + blank line |
| Tab / Shift+Tab | table cell in reading view | move forward or back, add a row past the last cell, leave at the first |
| Tab | inside a code block | insert 2 spaces at caret |
| Tab | list/quote marker or leading whitespace | indent line (nested list) |
| Tab | anywhere else | insert 2 spaces at caret |
| Tab / Shift+Tab | multi-line selection | indent / outdent the whole block |
| Shift+Tab | other lines | outdent up to 2 spaces (absorbs the key when none) |
| Ctrl+B / Ctrl+I / Ctrl+E | selection or caret | toggle bold / italic / code or insert empty markers |
| ↓ | last content line of a closed block | jump below the block |
| Esc | DSH menu, writing panel, focus mode, expanded composer or generation | handle the first active item |

<a id="compatibility"></a>

## Requirements

- **DSH ≥ 0.1.5-rc.2**, `web` profile — the plugin targets the 0.1.5 Lexical contenteditable composer.
- A **Chromium-based browser** (Chrome, Edge, …): the transparency technique relies on `-webkit-text-fill-color`.
- OS-independent — it is pure DOM/CSS with no native dependencies.

**Test coverage by release**. The minimum DSH version above is a compatibility target.

| DSH environment | Composer Live coverage |
| --- | --- |
| Web 0.2.2-rc.5, Windows Chrome | Primary environment for typing, selection, tables, long material, performance and integration tests. |
| Web 0.2.2-rc.5, Windows Edge | Integration with Prompt Reader. Narrow layouts use a browser viewport. |
| Web 0.1.5-rc.2, 0.2.0-rc.2, 0.2.1-rc.5 | Tested with earlier releases only |
| DSH Web 0.3.0-rc.1, rc.4, rc.5 and 0.4.0-rc.1, rc.2 | Both plugins tested with an isolated profile and a local mock model. |
| Mac desktop app | Untested for this version |
| Safari on Mac | Untested for this version |
| Safari on iPhone | Untested for this version |
| Safari on iPad | Untested for this version |

Disposable DSH hosts and a local mock model handled consecutive submissions and queued examples. No messages went to a live account. Scripts simulated Cmd shortcuts and Chinese input method composition. A 32-row, 8-column table copied from Prompt Reader 0.2.0 to Excel on Windows retained `007` and empty cells. We tested the composer with the browser clipboard. The most recent two-way test between Composer Live and Excel was in 0.9.0. Narrow windows cover layout only. Touch interaction and on-screen keyboards still need physical devices.

## Known limitations

- Table separators, code fences, and some blank lines have no corresponding position in the reading view. Use `</>` to edit those markers directly.
- When the native editor handles a selection or composition, a text node containing both prose and code uses the normal text font to keep the caret aligned.
- Fence-completion caret placement waits 80 ms for Lexical's async commit. On very slow machines the caret may occasionally land slightly late.
- ↓ jump-out only triggers on the last content line of a **closed** block. An unclosed fence falls through to the official handler.
- "Stop generating" is matched by aria-label (English and Chinese enumerated). If upstream renames the label, use the button directly.
- `web` profile only. Chromium-family browsers only.

## Troubleshooting

Switch to `</>` to inspect the source if the caret or an attachment appears out of place. When another plugin changes Enter, Tab or completion, return those keys to DSH in input preferences. Disable other sent-message renderers before enabling Prompt Reader.

[Home](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/README.md) · [Architecture](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/architecture.md) · [Report an issue](https://github.com/zeusxx/dsh-composer-live/issues)
