<p align="center"><img src="https://github.com/zeusxx/dsh-composer-live/raw/main/assets/icon-180.png" width="96" alt="dsh-composer-live logo"></p>

<h1 align="center">dsh-composer-live</h1>

<p align="center"><b>Type Markdown and see it laid out live</b> in the DSH composer.</p>

<p align="center">[English](./README.md) · [简体中文](./README.zh-CN.md)</p>

<p align="center">
<img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT">
<img src="https://img.shields.io/badge/DSH-%3E%3D%200.1.5--rc.2-4c6ef5" alt="DSH >= 0.1.5-rc.2">
<img src="https://img.shields.io/badge/tests-339%20unit%20%C2%B7%20171%20E2E-2ea44f" alt="tests">
</p>

![A pasted review prompt becomes a task list and highlighted JavaScript](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/prompt-demo.gif)

Use Chrome or Edge with DeepSeek Harness Web (0.1.5-rc.2 or later). Install the plugin and restart DSH Web.

```sh
dsh plugin --profile web add dsh-composer-live
```

[Try the code-review prompt and compare the Markdown source](https://github.com/zeusxx/dsh-composer-live/blob/main/docs/markdown-prompt.md)

Before sending, [Model Highlight](https://awesome-dsh-plugin.com/p/zeusxx/dsh-model-highlight/) tints the model button when the model or provider differs from your usual choice. Switch back and keep your draft.

Want to read the same tables after sending? [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader) formats sent messages and lets you inspect the Markdown of a single prompt. All three plugins work independently.

dsh-composer-live gives the DSH Web composer live Markdown formatting for bold, italic, highlighted code blocks, lists, quotes, and tables. DSH sends the Markdown source of the current draft.

Headings, lists and tables use their own layout. Click a link label to edit its text and address, or click a checkbox to update the Markdown task. Long code lines and wide tables scroll horizontally within the draft. Use the source button to see every Markdown character.

It is a **pure browser-side plugin**: zero runtime dependencies, no service injection, no patches to official code. It layers on top of the official 0.1.5+ Lexical composer without touching what DSH already does natively.

> Looking for the DSH **0.1.x** (textarea composer) version? That's [`dsh-composer-md`](#faq), the predecessor of this plugin — discontinued.

## Screenshots

### Focus line in the earlier overlay (v0.3.0)

This screenshot shows the earlier overlay. It displays raw markers on the caret line and hides them elsewhere while keeping the source text's spacing and character positions.

![Focus line: source form on the caret line, reading form everywhere else](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/focus-line.png)

### Live markdown rendering

![Live markdown rendering in the composer](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/overview.png)

### Code blocks

![Code block with syntax highlighting and language label](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/code-block.png)

### Selection toolbar (off by default since v0.4.2)

![Floating format bar above the selection](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/selection-bar.png)

Selecting text floats B / italic / code / link buttons above the selection (Open WebUI style). **Off by default** — toggle it from the toolbar button (T icon, right side); the choice is remembered across sessions (localStorage).

## Features

### Reading layout (v0.6.0)

When the plugin detects Markdown markers, the reading view lays out headings, paragraphs, lists, and quotes. Complete tables render as tables, and closed code blocks show highlighted code with the fences hidden. Wide tables and long code lines scroll within their blocks.

Clicking the visible text puts the DSH caret at the corresponding character in the draft. Moving the caret onto a hidden marker or URL can reveal just that inline span. Click a link label to edit its text and address, or click a task checkbox to update `[ ]` or `[x]` in the source.

Drag to select text or hold Shift to extend a selection. The reading view highlights the selected text in place, keeping list indentation and line breaks stable. Copy, cut, and replace operate on the corresponding Markdown source. The editor shows the original layout when only hidden markers are selected, a caret cannot be mapped, or the browser lacks custom highlights. Use the `</>` button to show the entire Markdown source.

When you type with an IME, the native editor receives the keystrokes and the reading view shows the composition in place. Plain text stays in the native editor throughout composition.

### Light and dark themes

The composer reads colors from the DSH message renderer. Prose, links, inline code, quotes, syntax highlighting, and tables update when you change the theme or skin. On older hosts without that renderer, the plugin uses available DSH theme variables, the current text color, and system colors.

### Live Markdown rendering

- Inline styles render as you type, including `**bold**`, `*italic*`, `` `code` ``, `~~strikethrough~~`, and `[links](url)`. Balanced parentheses are preserved in URLs, and trailing punctuation remains outside the link.
- The reading view shows `![images](url)` as Markdown text. The earlier overlay styles this syntax as a capsule. DSH handles image attachments.
- Task list items `- [ ]` and `- [x]` become interactive checkboxes in the reading view. Completed items have strikethrough text.

### Code blocks

- Typing ``` shows plain text until the fence **closes** — no half-rendered blocks while you are still typing.
- **Shift+Enter on an open fence** auto-completes a closed block (blank line + closing fence + trailing line) and puts the caret inside, ready to code.
- ↓ on the last content line of a closed block jumps below the block.
- Syntax highlighting supports languages including js/ts/py/sh/json/yml/css/html. For unlabeled fences, the plugin tries to infer a language from the block contents.
- The reading view shows a language label above the code. The earlier overlay dims the fences and puts the label near the opening fence.
- Code blocks and inline code use a local monospace font. The surrounding prose retains its usual typeface.

### Lists, quotes, tables

- **Enter** at the end of a list line continues it: `-`/`*`/`+` markers kept, ordered markers increment (`1.` → `2.`, `3)` → `4)`), indentation kept. **Enter on an empty item exits the list** — two Shift+Enter presses end a list.
- `> ` quote lines continue the same way (`>text` without a space counts too); Enter on an empty quote item exits.
- **Tab / Shift+Tab** indent or outdent a single line or the whole selection by 2 spaces. Tab with the caret in a list marker or leading whitespace nests the item. DSH handles keys while a candidate menu is open.
- A table header row (`|a|b|`, ≥ 2 columns) followed by **Enter** completes the `|---|---|` separator row plus a blank line, caret on the blank line.

### Toolbars and shortcuts

- **Format toolbar (outside the composer card since v0.2.14)**: B / italic / code / link / list / code block / expand. Wraps the selection or inserts empty markers at the caret. B lights up when the caret sits inside `**…**`. The toolbar matches the card width and sits above the draft and attachments.
- **Selection floating format bar** (Open WebUI style, **off by default**): select text and B/italic/code/link appear above the selection. Toggle it from the toolbar button (state is remembered).
- **Ctrl+B / Ctrl+I / Ctrl+E** for bold / italic / inline code — which also blocks the browser's native contenteditable bold that would silently insert real `<b>` tags into the draft.

### Paste handling

- **Copy and paste @ references (0.6.8)**. Copy or cut a reference or a whole passage in DSH, then paste with Ctrl+V or Cmd+V. Sessions, files and folders can appear together, including repeated references. One undo restores the previous draft.
- Native references need both the plain text and the reference positions from DSH. If another app strips the positions, DSH keeps the text. Composer Live leaves typed @ signs and email addresses alone. Relative paths resolve in the destination workspace. Pasting a file reference does not copy file contents.
- **Rich-text paste to Markdown (v0.5.0)**. The converter keeps bold, italic, lists, tables, and code blocks from web pages, Word, or other chats. DSH handles clipboards containing files. Ctrl/Cmd+Shift+V skips all plugin paste transformations, including quote continuation and automatic fencing. One undo step reverses a transformation.
- Large pastes (over 8 lines or 4096 characters) with enough signs of code are **automatically wrapped in a code fence**. Nine lines of prose with a single `git status` stay as pasted. Text also stays as pasted inside a code block or if it already includes a fence.
- **Quote continuation**: pasting 2+ lines with the caret on a quote line prefixes every following line with `> `.
- **Marker escaping (v0.5.0)**: `\*` and `` \` `` render literally (CommonMark semantics) — the backslash dims, the star/backtick shows as-is, no formatting triggers.

### Source mode & render fuse (v0.5.0)

- **Source-mode global toggle** (toolbar `</>` button): one click switches the composer back to the official plain rendering with all Markdown markers visible — for inspecting marker structure or copying exact source. Off by default, remembered across sessions, takes effect instantly.
- **Render fallback**: if rendering throws an error, the plugin restores the original DSH display and logs the error to the browser console. Reload the page to retry rendering.

### Esc dispatch, themes, compatibility

- **Esc** does the right thing in context: open candidate menus → official handler; expanded composer → collapse; generation in progress → stop generating.
- One-key **70vh expand** for long-form writing.
- Light and dark theme support. DSH handles text composition, and the format toolbar pauses format actions while the IME is composing.
- **@ session and file references** keep the surrounding Markdown layout. DSH handles the menu, reference data and deletion. Unrecognized references use the original editing layout. `/` commands and skill-name references retain the official reference color.
- Also fixes two official positioning glitches when image attachments are present: the trigger menu floating far above the composer, and toolbars overlapping thumbnails.

### Not duplicated from DSH 0.1.5

The official composer already provides — and this plugin deliberately does not reimplement: `/` command menu, `@` file mentions, paste-image/file to attachments, Enter-to-send / Shift+Enter newline, IME protection, draft persistence.

## Quick reference

| Input | Context | Action |
| --- | --- | --- |
| Enter | plain line | send (official) |
| Shift+Enter | plain line | line break (official) |
| Enter / Shift+Enter | end of list / quote line | continue the marker (ordered increments) |
| Enter / Shift+Enter | empty list / quote item | remove marker, exit the list / quote |
| Enter / Shift+Enter | unclosed fence line | close the block; caret lands inside |
| Enter / Shift+Enter | table header row (≥ 2 cols) | complete separator row + blank line |
| Tab | inside a code block | insert 2 spaces at caret |
| Tab | list/quote marker or leading whitespace | indent line (nested list) |
| Tab | anywhere else | insert 2 spaces at caret |
| Tab / Shift+Tab | multi-line selection | indent / outdent the whole block |
| Shift+Tab | any line | outdent up to 2 spaces (absorbs the key when none) |
| Ctrl+B / Ctrl+I / Ctrl+E | anywhere | wrap selection bold / italic / code, or insert empty markers |
| ↓ | last content line of a closed block | jump below the block |
| Esc | menus open → official · expanded → collapse · generating → stop | context dispatch |

## Requirements

- **DSH ≥ 0.1.5-rc.2**, `web` profile — the plugin targets the 0.1.5 Lexical contenteditable composer.
- A **Chromium-based browser** (Chrome, Edge, …): the transparency technique relies on `-webkit-text-fill-color`.
- OS-independent — it is pure DOM/CSS with no native dependencies.

**Verified DSH versions** — every release runs the full 171-scenario E2E suite on two live instances covering both supported generations:

| DSH version | Status |
| --- | --- |
| 0.1.5-rc.2 | ✅ E2E tested |
| 0.2.0-rc.2 | ✅ E2E tested |
| 0.2.1-rc.5 | ✅ E2E tested (primary) |

## Installation

```bash
# from npm (recommended)
dsh plugin --profile web add dsh-composer-live

# or from a local checkout (file: installs are physically copied)
dsh plugin --profile web add "file:/path/to/dsh-composer-live"
```

**Restart the web instance after installing.** Plugins load from a startup snapshot; refreshing the page alone can leave old and new bundles coexisting.

Running an isolated DSH instance? Point `DSH_HOME` at it so the plugin installs there instead of the default `~/.dsh`:

```bash
DSH_HOME=/path/to/your/.dsh dsh plugin --profile web add dsh-composer-live
```

## Usage

Everything is on by default — install, restart, and type Markdown in the composer.

Typical flows:

- **Code block**: type ```` ```js ````, press Shift+Enter — a closed block appears with the caret inside. Code with live highlighting; Tab indents two spaces; press ↓ on the last content line to exit below the block.
- **List**: type `- item`, press Shift+Enter to continue items; press Shift+Enter on an empty item to end the list. Tab nests, Shift+Tab un-nests.
- **Long text**: hit the expand button (or work as usual) — the composer grows to 70vh for long-form writing; Esc collapses it.
- **Paste a log**: a big chunk of code or log text becomes a fenced code block automatically; Ctrl+Z if you don't want that.

## How it works

The DSH Lexical editor owns the draft, keyboard input, and undo history. The reading view uses a separate HTML layout and records where its visible text appears in the Markdown source. The plugin uses those positions to pass clicks, selections, and caret movements to the editor. Once DSH takes over a selection, copying and cutting use the source text.

The earlier overlay works within the original editing layout. It paints formatting at measured character positions and reuses measurements for unchanged lines where possible. It follows the source line breaks and widths. The reading view has its own spacing, text sizes, and indentation.

The plugin reads the editor DOM to map positions in the draft, counting `br` and paragraph boundaries as newlines and leaving a placeholder for each file chip. It identifies the composer by `data-` attributes. Formatting a selection, continuing a quote, and other draft edits use DSH's editing or paste handlers.

See [docs/architecture.md](./docs/architecture.md) for the full deep dive.

## Known limitations

- Table separators, code fences, and some blank lines have no corresponding position in the reading view. Use `</>` to edit those markers directly.
- When the native editor handles a selection or composition, a text node containing both prose and code uses the normal text font to keep the caret aligned.
- Fence-completion caret placement waits 80 ms for Lexical's async commit; on very slow machines the caret may occasionally land slightly late.
- ↓ jump-out only triggers on the last content line of a **closed** block; an unclosed fence falls through to the official handler.
- "Stop generating" is matched by aria-label (English and Chinese enumerated); if upstream renames the label, use the button directly.
- `web` profile only; Chromium-family browsers only.

## Complementary plugins

This plugin focuses purely on the **editing experience**. Other composer plugins focus on different things — they do not overlap, and can be installed together:

| Plugin | What it does | Overlap with dsh-composer-live |
| --- | --- | --- |
| **dsh-composer-live** (this one) | Live Markdown rendering, code blocks, lists/quotes/tables, format toolbars, paste handling | — |
| dsh-composer-plus | Model picker, reasoning-effort rail, account display in the composer | none — different layer |
| dsh-client-composer-enter | Swaps Enter/Shift+Enter send behaviour | none — keymap only |
| dsh-prompt-history | ↑ history recall with prefix search | none — recall, not rendering |

## Development

```bash
node test-live.cjs      # 339 unit tests (pure functions, no browser needed)
node e2e/run-e2e.mjs    # 171-scenario × 10-invariant E2E suite against a live instance
node e2e/run-perf.mjs   # performance gate: idle 0 renders, typing frame median <20ms, long tasks ≤8 (loose anti-regression thresholds)
```

The E2E runner expects a DSH web instance with this source deployed and derives everything from environment variables: `DSH_CL_PORT` (default 8124) and `DSH_CL_DSH_HOME` (defaults to `DSH_HOME`, then `~/.dsh`) locate the deployed copy for a version check; the auth cookie is fetched automatically. See [e2e/README.md](./e2e/README.md) for the full variable list.

The suite replays six real input channels (literal `\n` / literal `\r\n` / line-by-line br / insertParagraph / synthetic paste / refresh-restore multi-paragraph) and cross-checks an independent projection against the plugin's own, character by character.

Version discipline: every change bumps `package.json` and gets a [CHANGELOG.md](./CHANGELOG.md) entry.

## FAQ

**Why Chromium-only?**
The transparency trick (`-webkit-text-fill-color`) and several caret behaviors are Chromium-specific. Firefox/Safari would need a different approach.

**Does it change what I send?**
DSH sends the Markdown source of the current draft. Link edits, task toggles, formatting actions, and paste conversions update that draft before you send it.

**Is per-character measurement slow?**
The earlier overlay batches updates per frame and reuses measurements for unchanged lines. The reading view uses the browser's normal layout. Actual timings vary with the draft, theme, and host. Use the performance script above to measure them.

**Will a DSH update break it?**
The plugin finds the editor through `data-` attributes. Changes to editor structure, input events, or theme variables can affect compatibility. When DSH 0.1.5 moved from a textarea to Lexical, this plugin replaced its predecessor, `dsh-composer-md`.

## Feedback

Found a bug, a misaligned character, or a DSH version that misbehaves? Please [open an issue](https://github.com/zeusxx/dsh-composer-live/issues) — screenshots plus your DSH version help a lot. Feature ideas (new shortcuts, highlighting languages, block styles) are equally welcome.

## License

[MIT](./LICENSE)
