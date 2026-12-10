# 在 DeepSeek Harness 输入框里预览 Markdown 提示词

写代码审查提示词时，可以把问题、待办项和代码放进同一份草稿。下面这段可以直接复制到装有 Composer Live 的 DSH Web 输入框。用 Ctrl+Shift+V 粘贴纯文本，点击输入框外的空白处查看完整排版。

````markdown
## Review this function
- [ ] Check the empty input

```js
const first = items => items[0];
```
````

![代码审查提示词在测试输入框中的排版](https://github.com/zeusxx/dsh-composer-live/raw/main/docs/screenshots/prompt-preview.png)

勾选 **Check the empty input**，再点工具栏的 **源码模式**（`</>`）。那一行会变成 `- [x] Check the empty input`。发送前可以继续改问题或代码。

## Preview a Markdown prompt in DeepSeek Harness

Paste the sample above as plain text into the DSH Web composer. Click outside the editor to see the heading, task and highlighted code. Check the task, then open source mode (`</>`) to see the change from `[ ]` to `[x]` in the draft.

[Installation and browser requirements](https://github.com/zeusxx/dsh-composer-live#installation)
