# 周末读书会 · Saturday book club

[中文安装](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/README.zh-CN.md#安装) · [English setup](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/README.md#installation) · [English example](#english)

## 演示同款草稿

把下面的 Markdown 复制到 DSH 输入框。用 Ctrl/Cmd+Shift+V 可以按原文粘贴。不必发送。

```markdown
## 周末读书会
请把下面的安排写成一张 **邀请卡**。

- [x] 选书 · 《纸上花园》
- [ ] 确认活动日期 {{日期}}

| 时段 | 活动 | 地点 |
| --- | --- | --- |
| 14:00 | 交换旧书 | 一楼书廊 |
| 15:30 | 共读讨论 | 二楼阅览室 |
```

1. 先点 `</>` 对照原文，再切回排版。把光标放在表格里，按 Tab 换格。
2. 打开 **⋯ 更多 → 发送前检查**。点第 5 行的提醒，把 `{{日期}}` 换成实际日期。勾掉任务，再检查一次。
3. 试着把「报名方式」和「温馨提示」写成两个二级标题，点 **⋯ 更多 → 文档大纲** 跳转。

![定位漏填的日期](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/check.png)

## 引用一条旧要求

同时安装 [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader/blob/main/README.zh-CN.md) 后，打开已有的 Markdown 用户消息。把光标放在新草稿的标题与要求之间。点旧消息的「查看源码」，选一句话，再点「引用到草稿」。如果原文是「请保留书名，提醒大家带一本想交换的书。」，草稿会像这样。

```markdown
## 邀请卡第二稿

> 请保留书名，提醒大家带一本想交换的书。
请压缩到 100 字以内，语气轻松一点。
```

![从旧消息中引用一句话](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/quote.png)

## English

Paste this into DSH with Ctrl/Cmd+Shift+V. You can try the entire example without sending anything.

```markdown
## Saturday book club
Turn this schedule into a **short invitation**.

- [x] Pick a book · The Paper Garden
- [ ] Confirm the date {{date}}

| Time | Activity | Room |
| --- | --- | --- |
| 14:00 | Book swap | Atrium |
| 15:30 | Group reading | Library |
```

1. Use `</>` to compare the source and the preview. In the preview, press Tab to move between cells.
2. Open **⋯ → 发送前检查** (Review). Follow the reminder to line 5, replace `{{date}}`, tick the task and check again.
3. With [Prompt Reader](https://github.com/zeusxx/dsh-prompt-reader) enabled, place the cursor in a new draft. Select a sentence in the source of a previous message and click **引用到草稿** (Quote to draft). Undo once to return to the original draft.

![A reminder inserted between the new heading and the brief](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/quote-en.png)

## 代码审查 · Code review

点代码的语言标签，可以复制代码或收起代码块。Click the language label to copy just the code or fold it while you write.

````markdown
## Review the reading list
Check **empty input** before the next release.

- [x] Preserve the order of books
- [ ] Add a test for an empty shelf

~~~ts
const firstBook = (titles: string[]) => {
  return titles[0] ?? "No books yet";
};
~~~
````

![TypeScript and a task list in a light theme](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.0.1/docs/screenshots/prompt-preview.png)

[中文指南](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.zh-CN.md) · [English guide](https://github.com/zeusxx/dsh-composer-live/blob/v1.0.1/docs/guide.md)
