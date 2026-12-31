# 周末读书会 · Saturday book club

[中文安装](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/README.zh-CN.md#安装) · [English setup](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/README.md#installation) · [English example](#english)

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

![定位漏填的日期](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/check.png)

## 从上一稿取回时间表

在已安装 [Prompt Reader 0.2.1](https://github.com/zeusxx/dsh-prompt-reader/blob/v0.2.1/README.zh-CN.md#示例消息) 的环境中，找一条带有表格的历史消息。在新草稿中写好标题和要求，把光标放在中间的空行。点旧表上方的行列数，选 **带回编辑**，插入后会得到类似的草稿。

```markdown
## 邀请函第二稿

| 活动 | 时间 | 地点 |
| --- | --- | --- |
| 交换旧书 | 14:00 | 一楼书廊 |
| 共读讨论 | 15:30 | 二楼阅览室 |

请补上每场活动的负责人。
```

把共读时间改成 16:00，再打开旧表的 **与草稿对比**。首列活动名唯一、顺序未变时，能看到「共读讨论 / 时间」这一格的前后值。只想引用一句时，选中那句话后点 **引用到草稿**。

![取回时间表，保留标题和原有要求](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/quote.png)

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
3. With [Prompt Reader 0.2.1](https://github.com/zeusxx/dsh-prompt-reader/blob/v0.2.1/README.md#try-a-sample), open an earlier message that has a table. Leave the caret between your new heading and your request. Click the table dimensions and choose **Edit in draft**.
4. Change 15:30 to 16:00. Use **Compare with draft** on the old table. Keeping the same header and unique activity names in the same order makes the time change easy to identify. To quote a single sentence, select it and use **Quote in draft**.

![A schedule inserted between the new heading and the brief](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/quote-en.png)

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

![TypeScript and a task list in a light theme](https://raw.githubusercontent.com/zeusxx/dsh-composer-live/v1.1.1/docs/screenshots/prompt-preview.png)

[中文指南](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.zh-CN.md) · [English guide](https://github.com/zeusxx/dsh-composer-live/blob/v1.1.1/docs/guide.md)
