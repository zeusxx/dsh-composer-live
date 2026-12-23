// dsh-composer-live 渲染器测试（node test-live.cjs）
// 在 vm 沙箱里加载 client.js，调用纯函数导出验证输出与安全性。
// 与旧版 dsh-composer-md 的 test-md.cjs 同源（class 前缀 dsh-cm- → dsh-cl-），
// 新增 chip 段落/段落级等宽测试；斜杠触发已由 0.1.5 官方原生收编，相关测试移除。
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, 'client.js'), 'utf8');
let loaded = null;
const sandbox = {
  window: { __ModuleLoader__: { load: (o) => { loaded = o; } } },
  atob, btoa, TextDecoder,
  console,
};
vm.runInNewContext(src, sandbox, { filename: 'client.js' });
if (!loaded) { console.error('FAIL: ModuleLoader.load 未被调用'); process.exit(1); }
const mod = loaded.factory((id) => { throw new Error('unexpected require: ' + id); });
const render = mod._renderInline;
const NBSP = String.fromCharCode(160); // U+00A0（空行占位保行高）
const CHIP = String.fromCharCode(0xFFFC); // U+FFFC（chip 投影字符，与官方 detectText 同构）

let pass = 0, fail = 0;
function t(name, actual, expect) {
  const ok = typeof actual === 'object' && actual !== null
    ? JSON.stringify(actual) === JSON.stringify(expect)
    : actual === expect;
  if (ok) { pass++; }
  else { fail++; console.log('FAIL:', name); console.log('  expect:', JSON.stringify(expect)); console.log('  actual:', JSON.stringify(actual)); }
}

// ===== 行内格式（每段落包一个 div；标记字符保留占位 mk——字符级对齐）=====
const MK = (s) => '<span class="dsh-cl-mk">' + s + '</span>';
t('plain', render('你好世界'), '<div>你好世界</div>');
t('bold', render('**粗**'), '<div>' + MK('**') + '<strong>粗</strong>' + MK('**') + '</div>');
t('italic', render('*斜*'), '<div>' + MK('*') + '<em>斜</em>' + MK('*') + '</div>');
t('bold+italic', render('***x***'), '<div>' + MK('***') + '<strong><em>x</em></strong>' + MK('***') + '</div>');
t('inline code', render('`a & b`'), '<div>' + MK('`') + '<code>a &amp; b</code>' + MK('`') + '</div>');
t('del', render('~~删~~'), '<div>' + MK('~~') + '<del>删</del>' + MK('~~') + '</div>');
t('safe link', render('[x](https://example.com)'), '<div>' + MK('[') + '<a href="https://example.com" target="_blank" rel="noopener noreferrer">x</a>' + MK('](https://example.com)') + '</div>');
t('blocked js link', render('[x](javascript:alert(1))'), '<div>[x](javascript:alert(1))</div>');
t('balanced parens keep complete URL and following punctuation', render('[接口](https://example.com/Function_(a(b)))，继续'), '<div>' + MK('[') + '<a href="https://example.com/Function_(a(b))" target="_blank" rel="noopener noreferrer">接口</a>' + MK('](https://example.com/Function_(a(b)))') + '，继续</div>');
t('unclosed URL stays literal', render('[接口](https://example.com/Function_(a)'), '<div>[接口](https://example.com/Function_(a)</div>');
t('quoted text in the URL stays inside href', render('[x](https://example.com/a"b(c))').includes('href="https://example.com/a&quot;b(c)"'), true);
t('xss script', render('<script>alert(1)</script>'), '<div>&lt;script&gt;alert(1)&lt;/script&gt;</div>');
t('image capsule', render('![alt](https://x.com/i.png)'), '<div><span class="dsh-cl-img">![alt](https://x.com/i.png)</span></div>');
t('image capsule mixed', render('看 ![图](a.png) 和 `码`'), '<div>看 <span class="dsh-cl-img">![图](a.png)</span> 和 ' + MK('`') + '<code>码</code>' + MK('`') + '</div>');
t('image capsule keeps nested parens and punctuation', render('![图](img(a(b)).png)。'), '<div><span class="dsh-cl-img">![图](img(a(b)).png)</span>。</div>');
t('mixed', render('**粗** 和 `代码`'), '<div>' + MK('**') + '<strong>粗</strong>' + MK('**') + ' 和 ' + MK('`') + '<code>代码</code>' + MK('`') + '</div>');
t('empty', render(''), '<div>' + NBSP + '</div>');
t('digits untouched', render('版本 2.0 发布'), '<div>版本 2.0 发布</div>');
t('digits with code', render('第 3 次 `v1.2` 更新'), '<div>第 3 次 ' + MK('`') + '<code>v1.2</code>' + MK('`') + ' 更新</div>');
// ===== 标记转义（v0.5.0：\* \` 不触发格式，反斜杠淡化、标记符字面显示、字符数守恒）=====
t('esc star pair', render('\\*不是斜体\\*'), '<div>' + MK('\\') + '*不是斜体' + MK('\\') + '*</div>');
t('esc star single', render('a \\* b'), '<div>a ' + MK('\\') + '* b</div>');
t('esc backtick', render('\\`不是代码\\`'), '<div>' + MK('\\') + '`不是代码' + MK('\\') + '`</div>');
t('esc star in italic', render('*斜体内 \\* 字面星号*'), '<div>' + MK('*') + '<em>斜体内 ' + MK('\\') + '* 字面星号</em>' + MK('*') + '</div>');
t('double backslash star stays marker', render('\\\\*still italic*'), '<div>\\\\' + MK('*') + '<em>still italic</em>' + MK('*') + '</div>');
t('esc star no pairing leftovers', render('\\*a*\\*'), '<div>' + MK('\\') + '*a*' + MK('\\') + '*</div>');

// ===== 空行与多段落 =====
t('blank line', render('a\n\nb'), '<div>a</div><div>' + NBSP + '</div><div>b</div>');
t('multiline', render('第一行\n第二行 **粗**'), '<div>第一行</div><div>第二行 ' + MK('**') + '<strong>粗</strong>' + MK('**') + '</div>');

// ===== 块级视觉（标题/引用/列表/表格分隔行）=====
t('heading', render('# 标题'), '<div><span class="dsh-cl-hmark">#</span> <span class="dsh-cl-heading">标题</span></div>');
t('heading bold', render('## **加粗**'), '<div><span class="dsh-cl-hmark">##</span> <span class="dsh-cl-heading">' + MK('**') + '<strong>加粗</strong>' + MK('**') + '</span></div>');
t('heading six', render('###### 六级'), '<div><span class="dsh-cl-hmark">######</span> <span class="dsh-cl-heading">六级</span></div>');
t('quote', render('> 引用'), '<div class="dsh-cl-quote"><span class="dsh-cl-qmark">&gt;</span> 引用</div>');
t('quote no space', render('>引用'), '<div class="dsh-cl-quote"><span class="dsh-cl-qmark">&gt;</span>引用</div>');
t('list dash', render('- 项目'), '<div><span class="dsh-cl-lmark">-</span> 项目</div>');
t('list star', render('* 项目'), '<div><span class="dsh-cl-lmark">*</span> 项目</div>');
t('list ordered', render('1. 第一'), '<div><span class="dsh-cl-lmark dsh-cl-lnum">1.</span> 第一</div>');
t('table sep', render('|---|---|'), '<div><span class="dsh-cl-tmark">|---|---|</span></div>');
t('thematic break takes priority over list', render('- - -'), '<div><span class="dsh-cl-rule">- - -</span></div>');
t('asterisk thematic break', render('  * * * '), '<div><span class="dsh-cl-rule">  * * * </span></div>');
t('code block keeps a literal separator', render('```\n---\n```').includes('dsh-cl-rule'), false);
t('not heading no space', render('#标题'), '<div>#标题</div>');
t('not list no space', render('-项目'), '<div>-项目</div>');
t('heading with code', render('# `代码` 结尾'), '<div><span class="dsh-cl-hmark">#</span> <span class="dsh-cl-heading">' + MK('`') + '<code>代码</code>' + MK('`') + ' 结尾</span></div>');

// ===== 代码块 =====
const OPEN = '<div class="dsh-cl-cline dsh-cl-fence-open">';
const CLOSE = '<div class="dsh-cl-cline dsh-cl-fence-close">';
const CL = '<div class="dsh-cl-cline">';
t('code block', render('```\ncode\n```'), OPEN + '<span class="dsh-cl-mk">```</span></div>' + CL + 'code</div>' + CLOSE + '<span class="dsh-cl-mk">```</span></div>');
t('code block lang', render('```js\nconst a = 1 < 2\n```'), OPEN + '<span class="dsh-cl-mk">```js</span><span class="dsh-cl-lang">js</span></div>' + CL + '<span class="dsh-cl-tok-kw">const</span> a = <span class="dsh-cl-tok-num">1</span> &lt; <span class="dsh-cl-tok-num">2</span></div>' + CLOSE + '<span class="dsh-cl-mk">```</span></div>');
t('code unclosed renders plain (new flow: ``` alone shows no block)', render('```\nlet x = 1'), '<div>```</div><div>let x = 1</div>');
t('code no bold inside', render('```\n**not bold**\n```'), OPEN + '<span class="dsh-cl-mk">```</span></div>' + CL + '**not bold**</div>' + CLOSE + '<span class="dsh-cl-mk">```</span></div>');
t('code blank line', render('```\n\n```'), OPEN + '<span class="dsh-cl-mk">```</span></div>' + CL + NBSP + '</div>' + CLOSE + '<span class="dsh-cl-mk">```</span></div>');
t('tilde fence', render('~~~\nx\n~~~'), OPEN + '<span class="dsh-cl-mk">~~~</span></div>' + CL + 'x</div>' + CLOSE + '<span class="dsh-cl-mk">~~~</span></div>');
t('code then inline', render('```\nc\n```\nuse `x`'), OPEN + '<span class="dsh-cl-mk">```</span></div>' + CL + 'c</div>' + CLOSE + '<span class="dsh-cl-mk">```</span></div><div>use ' + MK('`') + '<code>x</code>' + MK('`') + '</div>');

// ===== 行内 code 的光标段例外（cursorPara / noMono）=====
t('code mono by default', render('use `x` here'), '<div>use ' + MK('`') + '<code>x</code>' + MK('`') + ' here</div>');
t('cursor para code falls back', render('use `x` here', 0), '<div>use ' + MK('`') + '<code class="dsh-cl-ce">x</code>' + MK('`') + ' here</div>');
t('only cursor para affected', render('a `x`\nb `y`', 1), '<div>a ' + MK('`') + '<code>x</code>' + MK('`') + '</div><div>b ' + MK('`') + '<code class="dsh-cl-ce">y</code>' + MK('`') + '</div>');
t('unclosed single fence renders plain', render('```js', 0), '<div>```js</div>');
t('cursor para not exist', render('a `x`', 5), '<div>a ' + MK('`') + '<code>x</code>' + MK('`') + '</div>');

// ===== chip 段落（@ 引用段落降级：overlay 空占位 + 官方原样显示）=====
t('chip para skipped', render('看这个 ' + CHIP + ' 文件'), '<div class="dsh-cl-skip">' + NBSP + '</div>');
t('chip para among normal', render('a\n' + CHIP + '\nb'), '<div>a</div><div class="dsh-cl-skip">' + NBSP + '</div><div>b</div>');
t('paraHasChip true', mod._paraHasChip('x' + CHIP + 'y'), true);
t('paraHasChip false', mod._paraHasChip('plain'), false);
t('chip not mistaken for text', render('普通段落'), '<div>普通段落</div>');

// ===== 段落级代码态（codeParaFlags：编辑器段落打等宽 class 用）=====
const cpf = mod._codeParaFlags;
t('cpf plain', cpf(['a', 'b']), [false, false]);
t('cpf with block', cpf(['```', 'code', '```', 'after']), [true, true, true, false]);
t('cpf unclosed all plain', cpf(['```js', 'let x']), [false, false]);
t('long fence ignores shorter, different and language fences until a valid closer', cpf(['````md', '```js', '```', '~~~~', '````js', '`````', '结尾']), [true, true, true, true, true, true, false]);
t('a shorter fence does not close an unfinished block', cpf(['````', 'x', '```', 'y']), [false, false, false, false]);
t('cpf empty', cpf([]), []);

// ===== 键盘判定（decideKeyAction）=====
const decide = mod._decideKeyAction;
const M = { shift: false, ctrl: false, alt: false, meta: false };
t('enter on open fence', decide('```', 3, 'Enter', M), { type: 'fence', insert: '\n\n```\n', cursor: 4 });
t('enter on open fence with lang', decide('```js', 5, 'Enter', M), { type: 'fence', insert: '\n\n```\n', cursor: 6 });
t('enter on tilde fence', decide('~~~', 3, 'Enter', M), { type: 'fence', insert: '\n\n~~~\n', cursor: 4 });
t('enter uses the same number of markers as the opener', decide('  ~~~~sh', 8, 'Enter', M), { type: 'fence', insert: '\n\n  ~~~~\n', cursor: 9 });
t('enter inside a longer fence does not complete a literal inner fence', decide('````\n```', 8, 'Enter', M), null);
t('enter in unclosed fence ignores list and quote continuation', decide('````\n> 文本', 9, 'Enter', M), null);
t('arrow-down stays within a longer fence at an inner fence', decide('````\nx\n```\ny\n````\n尾', 6, 'ArrowDown', M), null);
t('arrow-down jumps out after the actual closer', decide('````\nx\n```\ny\n`````\n尾', 12, 'ArrowDown', M), { type: 'jumpout', cursor: 19 });
t('enter mid-doc', decide('标题\n```', 8, 'Enter', M), { type: 'fence', insert: '\n\n```\n', cursor: 9 });
// Shift+Enter 在围栏行同样补全（用户流：``` + Shift+Enter → 封闭代码块）
t('shift-enter on open fence completes', decide('```', 3, 'Enter', { ...M, shift: true }), { type: 'fence', insert: '\n\n```\n', cursor: 4 });
t('shift-enter on plain line passthrough', decide('普通', 2, 'Enter', { ...M, shift: true }), null);
t('enter fence cursor mid-line with text after', decide('```xxx', 3, 'Enter', M), { type: 'fence', insert: '\n\n```\n', cursor: 4 });
t('enter on close fence (no complete)', decide('```\ncode\n```', 11, 'Enter', M), null);
t('enter on plain line', decide('普通文字', 4, 'Enter', M), null);
t('enter fence line with junk', decide('```abc def', 10, 'Enter', M), null);
t('enter inline code span', decide('这是 `code` 行', 14, 'Enter', M), null);
// ArrowDown 跳出：块内最后一个内容行（下一行是闭合围栏）
t('arrow-down escapes block', decide('```\ncode\n```\n', 8, 'ArrowDown', M), { type: 'jumpout', cursor: 13 });
t('arrow-down mid block passthrough', decide('```\na\nb\n```', 5, 'ArrowDown', M), null);
t('arrow-down outside block passthrough', decide('普通\n文字', 3, 'ArrowDown', M), null);
t('arrow-down on fence line passthrough', decide('```\ncode\n```', 9, 'ArrowDown', M), null);
t('arrow-down unclosed block passthrough', decide('```\ncode', 8, 'ArrowDown', M), null);
t('arrow-down last line passthrough', decide('```\ncode', 8, 'ArrowDown', M), null);
t('arrow-down with shift passthrough', decide('```\ncode\n```\n', 8, 'ArrowDown', { ...M, shift: true }), null);
t('tab inside code block', decide('```\nlet x', 9, 'Tab', M), { type: 'indent', insert: '  ' });
t('tab on fence line tail inserts spaces', decide('```\nlet x\n```', 14, 'Tab', M), { type: 'indent', insert: '  ' });
t('tab outside code block inserts at caret', decide('普通文字', 4, 'Tab', M), { type: 'indent', insert: '  ' });
t('tab in closed block after inserts at caret', decide('```\nc\n```\n正文', 13, 'Tab', M), { type: 'indent', insert: '  ' });
t('tab with ctrl', decide('```\nlet x', 9, 'Tab', { ...M, ctrl: true }), null);

// ===== Tab 缩进体系（v0.2.9：行首缩进嵌套 / Shift+Tab 反缩进 / 全拦截防焦点跳）=====
t('tab after list mark indents line head', decide('- 第一项', 2, 'Tab', M), { type: 'indent-at', at: 0, cursor: 4 });
t('tab after continuation item indents', decide('- 项\n- ', 6, 'Tab', M), { type: 'indent-at', at: 4, cursor: 8 });
t('tab after quote mark indents', decide('> 引用', 2, 'Tab', M), { type: 'indent-at', at: 0, cursor: 4 });
t('tab in list mid content inserts at caret', decide('- 第一项', 4, 'Tab', M), { type: 'indent', insert: '  ' });
t('tab at plain line start indents', decide('普通行', 0, 'Tab', M), { type: 'indent-at', at: 0, cursor: 2 });
t('tab at empty line indents', decide('', 0, 'Tab', M), { type: 'indent-at', at: 0, cursor: 2 });
t('tab in leading spaces indents', decide('  缩进行', 2, 'Tab', M), { type: 'indent-at', at: 0, cursor: 4 });
t('shift-tab removes 2 spaces', decide('  - 项', 0, 'Tab', { ...M, shift: true }), { type: 'outdent', rangeStart: 0, rangeEnd: 2 });
t('shift-tab removes 1 space only', decide(' - 项', 0, 'Tab', { ...M, shift: true }), { type: 'outdent', rangeStart: 0, rangeEnd: 1 });
t('shift-tab no indent is noop', decide('- 项', 0, 'Tab', { ...M, shift: true }), { type: 'tab-noop' });
t('shift-tab in code block still indents logic', decide('```\nlet x', 9, 'Tab', { ...M, shift: true }), { type: 'indent', insert: '  ' });

// ===== 表格首行自动补分隔行（v0.2.10）=====
t('table first line completes separator', decide('|列A|列B|', 7, 'Enter', M), { type: 'table-sep', insert: '\n|---|---|\n', cursor: 18 });
t('table 3 cols', decide('|a|b|c|', 7, 'Enter', M), { type: 'table-sep', insert: '\n|---|---|---|\n', cursor: 22 });
t('table next line already separator passthrough', decide('|a|b|\n|---|---|', 5, 'Enter', M), null);
t('table mid line passthrough', decide('|列A|列B|', 4, 'Enter', M), null);
t('single pipe not table', decide('|只有一个|', 6, 'Enter', M), null);

// ===== 任务列表勾选样式（v0.2.10，渲染层）=====
const ri = mod._renderInline;
t('task unchecked renders task class', ri('- [ ] 待办事项').includes('dsh-cl-task') && !ri('- [ ] 待办事项').includes('dsh-cl-task-done'), true);
t('task done renders done + strikethrough', ri('- [x] 已办事项').includes('dsh-cl-task-done') && ri('- [x] 已办事项').includes('<s>'), true);
t('task uppercase X', ri('- [X] 大写勾').includes('dsh-cl-task-done'), true);
t('task chars preserved for alignment', ri('- [ ] 待办').replace(/<[^>]+>/g, ''), '- [ ] 待办');

// ===== 选区批量缩进 decideTabBlock（v0.2.10）=====
const tb = mod._decideTabBlock;
t('block tab indents every line', tb('第一项\n第二项\n第三项', 0, 9, false),
  { type: 'block-indent', rangeStart: 0, rangeEnd: 11, insert: '  第一项\n  第二项\n  第三项', selStart: 0, selEnd: 17 });
t('block shift-tab removes indent', tb('  a\n  b', 0, 7, true),
  { type: 'block-indent', rangeStart: 0, rangeEnd: 7, insert: 'a\nb', selStart: 0, selEnd: 3 });
t('block tab skips empty lines', tb('a\n\nb', 0, 4, false).insert, '  a\n\n  b');
t('block shift-tab no indent noop', tb('a\nb', 0, 3, true), { type: 'tab-noop' });
t('block tab all empty falls to indent', tb('\n\n', 0, 2, false), { type: 'indent', insert: '  ' });
t('block selection mid lines takes whole lines', tb('x\naaa\nbbb\ny', 2, 8, false).insert, '  aaa\n  bbb');
t('other key passthrough', decide('```', 3, 'a', M), null);

// ===== 列表自动续项 / 空项退出（Enter 含 Shift+Enter）=====
// 注意 pos/cursor 均为 UTF-16 偏移（中文每字 1 单位）
t('ul dash continues', decide('- 第一项', 5, 'Enter', M), { type: 'list', insert: '\n- ', cursor: 8 });
t('ul star continues', decide('* item', 6, 'Enter', M), { type: 'list', insert: '\n* ', cursor: 9 });
t('ul plus continues', decide('+ item', 6, 'Enter', M), { type: 'list', insert: '\n+ ', cursor: 9 });
t('ol dot increments', decide('1. 第一', 5, 'Enter', M), { type: 'list', insert: '\n2. ', cursor: 9 });
t('ol paren increments', decide('3) item', 7, 'Enter', M), { type: 'list', insert: '\n4) ', cursor: 11 });
t('ol double digit', decide('10. x', 5, 'Enter', M), { type: 'list', insert: '\n11. ', cursor: 10 });
t('indented list keeps indent', decide('  - 缩进项', 7, 'Enter', M), { type: 'list', insert: '\n  - ', cursor: 12 });
t('shift-enter continues too', decide('- 第一项', 5, 'Enter', { ...M, shift: true }), { type: 'list', insert: '\n- ', cursor: 8 });
t('empty item exits', decide('- 第一项\n- ', 8, 'Enter', M), { type: 'list-exit', rangeStart: 6, rangeEnd: 8, cursor: 6 });
t('empty ol item exits', decide('1. a\n1. ', 8, 'Enter', M), { type: 'list-exit', rangeStart: 5, rangeEnd: 8, cursor: 5 });
t('cursor mid line passthrough', decide('- 长内容项目', 4, 'Enter', M), null);
t('cursor before mark passthrough', decide('- item', 1, 'Enter', M), null);
t('no-space mark passthrough', decide('-item', 5, 'Enter', M), null);
t('number without mark passthrough', decide('普通文字', 4, 'Enter', M), null);
t('list continue mid-doc', decide('前文\n- 项\n后文', 6, 'Enter', M), { type: 'list', insert: '\n- ', cursor: 9 });

// ===== 引用自动续项 / 空项退出（与列表同款交互，两次 Shift+Enter 结束）=====
t('quote continues', decide('> 引用一', 5, 'Enter', M), { type: 'list', insert: '\n> ', cursor: 8 });
t('quote continues shift-enter', decide('> 引用一', 5, 'Enter', { ...M, shift: true }), { type: 'list', insert: '\n> ', cursor: 8 });
t('quote no-space continues', decide('>text', 5, 'Enter', M), { type: 'list', insert: '\n> ', cursor: 8 });
t('indented quote keeps indent', decide('  > 缩进引用', 8, 'Enter', M), { type: 'list', insert: '\n  > ', cursor: 13 });
t('empty quote item exits', decide('> 引用\n> ', 7, 'Enter', M), { type: 'list-exit', rangeStart: 5, rangeEnd: 7, cursor: 5 });
t('bare gt exits', decide('> ', 2, 'Enter', M), { type: 'list-exit', rangeStart: 0, rangeEnd: 2, cursor: 0 });
t('quote mid line passthrough', decide('> 长引用内容', 4, 'Enter', M), null);
t('quote with inner list continues as quote', decide('> - 引用内列表', 9, 'Enter', M), { type: 'list', insert: '\n> ', cursor: 12 });
t('gt in plain text not at line start passthrough', decide('a > b', 5, 'Enter', M), null);

// ===== 工具栏格式插入（decideWrapAction）=====
const wrap = mod._decideWrapAction;
t('wrap bold no selection', wrap('abc', 1, 1, 'bold'), { insert: '****', cursorStart: 3, cursorEnd: 3 });
t('wrap bold with selection', wrap('abcd', 1, 3, 'bold'), { insert: '**bc**', cursorStart: 1, cursorEnd: 7 });
t('wrap italic', wrap('x', 0, 0, 'italic'), { insert: '**', cursorStart: 1, cursorEnd: 1 });
t('wrap code with selection', wrap('ab', 0, 2, 'code'), { insert: '`ab`', cursorStart: 0, cursorEnd: 4 });
t('wrap link', wrap('go', 0, 0, 'link'), { insert: '[](url)', cursorStart: 1, cursorEnd: 1 });
t('wrap list mid-line', wrap('hello\nworld', 8, 8, 'list'), { insert: '- ', cursorStart: 10, cursorEnd: 10, at: 6 });
t('wrap list already has', wrap('- item', 6, 6, 'list'), null);
t('wrap block no selection', wrap('text', 2, 2, 'block'), { insert: '```\n\n```\n', cursorStart: 6, cursorEnd: 6 });
t('wrap block with selection', wrap('code here', 0, 9, 'block'), { insert: '```\ncode here\n```', cursorStart: 4, cursorEnd: 13 });
t('wrapping a block uses more markers than the enclosed fence', wrap('```\nx\n```', 0, 9, 'block'), { insert: '````\n```\nx\n```\n````', cursorStart: 5, cursorEnd: 14 });
t('wrap unknown kind', wrap('x', 0, 0, 'nope'), null);

// ===== 语法高亮（highlightLine）=====
const hl = mod._highlightLine;
t('hl js keyword', hl('const x = 1', 'js'), '<span class="dsh-cl-tok-kw">const</span> x = <span class="dsh-cl-tok-num">1</span>');
t('hl js string', hl('say("hi")', 'js'), '<span class="dsh-cl-tok-fn">say</span>(<span class="dsh-cl-tok-str">&quot;hi&quot;</span>)');
t('hl js comment', hl('a // note', 'js'), 'a <span class="dsh-cl-tok-com">// note</span>');
t('hl fn call', hl('foo(1)', 'js'), '<span class="dsh-cl-tok-fn">foo</span>(<span class="dsh-cl-tok-num">1</span>)');
t('hl py keyword', hl('def main():', 'py'), '<span class="dsh-cl-tok-kw">def</span> <span class="dsh-cl-tok-fn">main</span>():');
t('hl py comment', hl('x = 1 # 备注', 'py'), 'x = <span class="dsh-cl-tok-num">1</span> <span class="dsh-cl-tok-com"># 备注</span>');
t('hl literal', hl('return null', 'js'), '<span class="dsh-cl-tok-kw">return</span> <span class="dsh-cl-tok-lit">null</span>');
t('hl json key vs value', hl('{"a": "b"}', 'json'), '{<span class="dsh-cl-tok-fn">&quot;a&quot;</span>: <span class="dsh-cl-tok-str">&quot;b&quot;</span>}');
t('hl xss escaped', hl('<script>', 'js'), '&lt;script&gt;');
t('hl unknown lang generic', hl('foo = "bar"', 'rust'), 'foo = <span class="dsh-cl-tok-str">&quot;bar&quot;</span>');
t('hl no false span on plain', hl('普通文字', 'js'), '普通文字');

// ===== 合成字体栈（buildCodeFont：拉丁=代码等宽，中文=界面栈）=====
const bf = mod._buildCodeFont;
t('bf strips CJK from code stack', bf('"SF Mono", Consolas, "PingFang SC", "Microsoft YaHei"', 'system-ui, "HarmonyOS Sans SC"'),
  '"SF Mono", Consolas, system-ui, "HarmonyOS Sans SC"');
t('bf strips CJK mono fonts too', bf('"LXGW WenKai Mono", "Sarasa Mono SC", monospace', 'ui, "MiSans"'),
  'ui, "MiSans"');
t('bf strips generic families before ui stack', bf('"Sarasa Mono SC", "JetBrains Mono", Consolas, monospace', '"HarmonyOS Sans SC", sans-serif'),
  '"JetBrains Mono", Consolas, "HarmonyOS Sans SC", sans-serif');
t('bf keeps latin fonts', bf('"Fira Code", "Cascadia Code", "JetBrains Mono"', 'ui-stack'),
  '"Fira Code", "Cascadia Code", "JetBrains Mono", ui-stack');
t('bf covers source han and fz series', bf('"Source Han Sans SC", "FZHei-B01", Code', 'ui'),
  'Code, ui');
t('bf empty code stack', bf('', 'ui-font'), 'ui-font');
// Maple Mono NF CN：名含 NF CN（自带中文 1.2em 字形）——必须剔除（度量保护，
// 与 8123 旧版一致），否则代码块中文 advance 两侧不一致（E2E C 系实测）
t('bf strips Maple Mono NF CN', bf('"Maple Mono NF CN", "Anthropic Mono Variable", Consolas, monospace', 'ui, "Noto Sans SC"'),
  '"Anthropic Mono Variable", Consolas, ui, "Noto Sans SC"');

// ===== 语言推断（guessLang）=====
const gl = mod._guessLang;
t('guess json', gl('{"a": 1}'), 'json');
t('guess py', gl('def main():\n    pass'), 'py');
t('guess js', gl('const x = 1'), 'js');
t('guess sh', gl('pnpm install\nsudo apt update'), 'sh');
t('guess none', gl('只是一段说明文字'), '');

// ===== 光标在代码块内判定（isCursorInCodeBlock）=====
const icb = mod._isCursorInCodeBlock;
t('incode unclosed block', icb('```\ncode', 8), true);
t('incode before close fence', icb('```\ncode\n```', 8), true);
t('after closed block', icb('```\ncode\n```', 12), false);
t('on fence line itself', icb('```', 3), false);
t('plain text', icb('plain', 2), false);
t('after close then new text', icb('```\nc\n```\n正文', 13), false);
t('shorter fence is code on its own line', icb('````\n```\nx\n````', 8), true);
t('no code at the start of the actual closing line', icb('````\n```\nx\n````', 11), false);

// ===== 大段粘贴自动包代码块（decidePasteWrap）=====
const pw = mod._decidePasteWrap;
const code10 = Array.from({ length: 10 }, (_, i) => 'let v' + i + ' = ' + i + ';').join('\n');
const code8 = Array.from({ length: 8 }, (_, i) => 'let v' + i + ' = ' + i + ';').join('\n');
const prose12 = Array.from({ length: 12 }, (_, i) => '这是第' + i + '行中文正文内容，用来测试不误伤。').join('\n');
t('wrap code 10 lines', pw('', 0, code10), { insert: '```\n' + code10 + '\n```\n', pad: '', lines: 10 });
t('wrap no pad at empty', pw('', 0, code10).pad, '');
t('wrap pads newline mid-text', pw('看这个', 3, code10).pad, '\n');
t('wrap no pad after newline', pw('abc\n', 4, code10).pad, '');
t('no wrap 8 lines', pw('', 0, code8), null);
t('no wrap chinese prose', pw('', 0, prose12), null);
t('one git command among nine lines of explanation does not wrap', pw('', 0, '准备仓库\n打开窗口\n确认目录\n查看工作区\ngit status\n阅读变更\n确认分支\n记录结果\n结束检查'), null);
t('Markdown headings are not shell comments for paste detection', pw('', 0, '# 步骤\n## 准备\n## 开始\n## 运行\ngit status\n## 查看\n## 记录\n## 离开\n## 总结'), null);
t('nine shell commands still wrap', pw('', 0, 'git status\ncd src\nls -a\nnpm run test\ngit diff\ngit log\necho done\ngit branch\ncd ..').lines, 9);
t('no wrap cursor in code block', pw('```\nx', 6, code10), null);
t('no wrap after shorter fence in unfinished outer block', pw('````\n```\n> x', 12, code10), null);
t('no wrap content already fenced', pw('', 0, '```\ncode\n```\n' + code10), null);
t('no wrap empty paste', pw('', 0, ''), null);
t('wrap by size threshold', pw('', 0, 'let x = 1; '.repeat(500)), { insert: '```\n' + 'let x = 1; '.repeat(500) + '\n```\n', pad: '', lines: 1 });

// ===== 引用行多行粘贴续前缀（decideQuotePaste——2026-11-08 v0.2.18 新增）=====
// 语义：光标在引用行 + 粘贴≥2行纯文本（非空行不全带 >）→ 从第二行起补前缀
// （第一行接光标处并入当前段落，原样）；已带 > 的行原样（含嵌套 >>）；空行补
// 裸 >；单行/普通行/全引用块放行 null。
const qp = mod._decideQuotePaste;
t('quote paste 3 lines', qp('> 引用行', 5, '第一行\n第二行\n第三行'), { insert: '第一行\n> 第二行\n> 第三行', lines: 3 });
t('quoted text inside an unclosed fence is literal', qp('````\n```\n> x', 12, '甲\n乙'), null);
t('quote paste keeps blank as bare >', qp('> 引用', 4, '上行\n\n下行'), { insert: '上行\n>\n> 下行', lines: 3 });
t('quote paste already quoted block → null', qp('> 引用', 4, '> 甲\n> 乙'), null);
t('quote paste mixed keeps existing >', qp('> 引用', 4, '普通\n> 已带\n普通'), { insert: '普通\n> 已带\n> 普通', lines: 3 });
t('quote paste nested >> kept as-is', qp('> 引用', 4, '普通\n>> 嵌套'), { insert: '普通\n>> 嵌套', lines: 2 });
t('quote paste single line → null', qp('> 引用', 4, '只有一行'), null);
t('quote paste plain line cursor → null', qp('普通行', 3, '第一\n第二'), null);
t('quote paste cursor after bare >', qp('>', 1, '第一\n第二'), { insert: '第一\n> 第二', lines: 2 });
t('quote paste all blank lines → null', qp('> 引用', 4, '\n\n'), null);
t('quote paste empty → null', qp('> 引用', 4, ''), null);
t('quote paste crlf split', qp('> 引用', 4, '甲\r\n乙'), { insert: '甲\n> 乙', lines: 2 });
t('quote paste indented quote cursor', qp('  > 缩进引用', 8, '甲\n乙'), { insert: '甲\n> 乙', lines: 2 });
t('quote paste cursor mid quote line', qp('> 前半后半', 4, '甲\n乙'), { insert: '甲\n> 乙', lines: 2 });
t('quote paste 10-line code also prefixed (quote beats wrap)', (() => { const r = qp('> 引用', 4, code10); return r !== null && r.insert.split('\n').slice(1).every((l) => /^> /.test(l)); })(), true);

// ===== 块状态签名（stateKey）=====
const sk = mod._stateKey;
t('stateKey plain', sk({ inCode: false, lang: '', fenceOpen: false, fenceClose: false, kind: null }), 'false|||');
t('stateKey code open', sk({ inCode: true, lang: 'js', fenceOpen: true, fenceClose: false, kind: null }), 'true|js|o|');
t('stateKey quote', sk({ inCode: false, lang: '', fenceOpen: false, fenceClose: false, kind: { type: 'quote' } }), 'false|||quote');

// ===== 浅色主题判定（isLightColor）=====
const ilc = mod._isLightColor;
t('dark theme text is light', ilc('rgb(249, 250, 251)'), false);
t('light theme text is dark', ilc('rgb(31, 35, 40)'), true);
t('light theme white bg dark text', ilc('rgb(0, 0, 0)'), true);
t('rgba parse', ilc('rgba(255, 255, 255, 0.9)'), false);
t('unparseable returns false', ilc('transparent'), false);

// ===== 工具栏状态高亮（decideActiveMarks）=====
const am = mod._decideActiveMarks;
t('marks bold', am('**粗**', 3), ['bold']);
t('marks italic', am('*斜*', 2), ['italic']);
t('marks code', am('`码`', 2), ['code']);
t('marks list', am('- 项目', 3), ['list']);
t('marks block', am('```\ncode', 7), ['block']);
t('marks in a long fence ignore inner fence and literal emphasis', am('````\n```\n**x**\n````', 12), ['block']);
t('marks none', am('普通文字', 2), []);
t('marks boundary', am('**粗**', 0), ['bold']);

// ===== 格式快捷键动作（decideWrapAction——2026-10-24 补，此前零覆盖）=====
// 语义：选中=前后加标记、选区恢复为 [start, start+insert.length)；光标态=插空标记、
// 光标落前标记后。跨行选区 insert 原样含 \n（渲染语义另论，字符必须保全）。
t('wrap bold mid', wrap('abcdef', 2, 4, 'bold'), { insert: '**cd**', cursorStart: 2, cursorEnd: 8 });
t('wrap bold head', wrap('abcdef', 0, 2, 'bold'), { insert: '**ab**', cursorStart: 0, cursorEnd: 6 });
t('wrap bold tail', wrap('abcdef', 4, 6, 'bold'), { insert: '**ef**', cursorStart: 4, cursorEnd: 10 });
t('wrap italic mid', wrap('abcdef', 2, 4, 'italic'), { insert: '*cd*', cursorStart: 2, cursorEnd: 6 });
t('wrap code mid', wrap('abcdef', 2, 4, 'code'), { insert: '`cd`', cursorStart: 2, cursorEnd: 6 });
t('wrap link mid', wrap('abcdef', 2, 4, 'link'), { insert: '[cd](url)', cursorStart: 2, cursorEnd: 11 });
t('wrap caret bold', wrap('abcdef', 2, 2, 'bold'), { insert: '****', cursorStart: 4, cursorEnd: 4 });
t('wrap caret italic', wrap('abcdef', 2, 2, 'italic'), { insert: '**', cursorStart: 3, cursorEnd: 3 });
t('wrap caret empty doc', wrap('', 0, 0, 'bold'), { insert: '****', cursorStart: 2, cursorEnd: 2 });
t('wrap sel keeps newline', wrap('ab\ncd', 1, 4, 'bold'), { insert: '**b\nc**', cursorStart: 1, cursorEnd: 8 });
t('wrap sel with marks', wrap('甲乙**丙**丁', 2, 7, 'bold'), { insert: '****丙****', cursorStart: 2, cursorEnd: 11 });
t('wrap sel emoji', wrap('甲🎉乙', 1, 3, 'bold'), { insert: '**🎉**', cursorStart: 1, cursorEnd: 7 });
t('wrap selStart null → 0', wrap('abcdef', null, 2, 'bold'), { insert: '**ab**', cursorStart: 0, cursorEnd: 6 });
t('wrap unknown kind → null', wrap('abcdef', 0, 2, 'strike'), null);
t('wrap list at line head', wrap('abc\ndef', 4, 4, 'list'), { insert: '- ', cursorStart: 6, cursorEnd: 6, at: 4 });
t('wrap list already marked → null', wrap('abc\n- def', 5, 5, 'list'), null);
t('wrap block mid lines', wrap('前文\nx=1\n后文', 3, 6, 'block'), { insert: '```\nx=1\n```', cursorStart: 7, cursorEnd: 10 });
t('wrap block tail no extra nl', wrap('abcx=1', 0, 6, 'block'), { insert: '```\nabcx=1\n```', cursorStart: 4, cursorEnd: 10 });

// ===== 焦点行（v0.3.0）：编辑行集合 / 阅读形态变换 =====
// 语义：选区（anchor→focus 区间）覆盖行 = 源码形态；无焦点返回 null = 全阅读。
// 行号按 \n 切分；offset 恰在行尾 \n 上归属本行（off < acc+len 判定）。
const editLines = (...a) => { const s = mod._computeEditLines(...a); return s ? Array.from(s) : null; };
t('edit unfocused → null', editLines(['ab'], 0, 0, false), null);
t('edit no caret → null', editLines(['ab'], null, null, true), null);
t('edit collapsed line0', editLines(['ab', 'cd'], 1, 1, true), [0]);
t('edit collapsed line1', editLines(['ab', 'cd'], 4, 4, true), [1]);
t('edit anchor-only line1', editLines(['ab', 'cd'], 3, null, true), [1]);
t('edit focus-only line0', editLines(['ab', 'cd'], null, 2, true), [0]);
t('edit span lines 0-2', editLines(['ab', 'cd', 'ef'], 1, 6, true), [0, 1, 2]);
t('edit reverse span', editLines(['ab', 'cd', 'ef'], 6, 1, true), [0, 1, 2]);
t('edit offset on newline belongs to line', editLines(['ab', 'cd'], 2, 2, true), [0]);
t('edit beyond tail → last line', editLines(['ab', 'cd'], 99, 99, true), [1]);
// lineIndexOfOffset：行首/行中/行尾/超尾
t('lineIdx head', mod._lineIndexOfOffset(['ab', 'cd'], 0), 0);
t('lineIdx mid', mod._lineIndexOfOffset(['ab', 'cd'], 1), 0);
t('lineIdx on nl', mod._lineIndexOfOffset(['ab', 'cd'], 2), 0);
t('lineIdx next head', mod._lineIndexOfOffset(['ab', 'cd'], 3), 1);
t('lineIdx beyond', mod._lineIndexOfOffset(['ab', 'cd'], 99), 1);
// toReadingForm：标记隐身 / 符号化（paint-only——返回值只是 class 追加）
const rd = mod._toReadingForm;
t('rd mk hidden', rd('dsh-cl-mk'), 'dsh-cl-mk dsh-cl-rd');
t('rd qmark hidden', rd('dsh-cl-qmark'), 'dsh-cl-qmark dsh-cl-rd');
t('rd hmark hidden', rd('dsh-cl-hmark'), 'dsh-cl-hmark dsh-cl-rd');
t('rd unordered bullet', rd('dsh-cl-lmark'), 'dsh-cl-lmark dsh-cl-rd dsh-cl-rd-bullet');
t('rd ordered keeps number', rd('dsh-cl-lmark dsh-cl-lnum'), 'dsh-cl-lmark dsh-cl-lnum');
t('rd task checkbox', rd('dsh-cl-task'), 'dsh-cl-task dsh-cl-rd dsh-cl-rd-check');
t('rd task done checked', rd('dsh-cl-task dsh-cl-task-done'), 'dsh-cl-task dsh-cl-task-done dsh-cl-rd dsh-cl-rd-check dsh-cl-rd-on');
t('rd task prefix hidden without a bullet', rd('dsh-cl-lmark dsh-cl-task-prefix'), 'dsh-cl-lmark dsh-cl-task-prefix dsh-cl-rd');
t('rd ordered task uses one marker too', rd('dsh-cl-lmark dsh-cl-lnum dsh-cl-task-prefix'), 'dsh-cl-lmark dsh-cl-lnum dsh-cl-task-prefix dsh-cl-rd');
t('rd rule markers hidden', rd('dsh-cl-rule'), 'dsh-cl-rule dsh-cl-rd');
t('rd nested syntax marker hidden', rd('dsh-cl-heading dsh-cl-mk'), 'dsh-cl-heading dsh-cl-mk dsh-cl-rd');
t('rd tmark unchanged', rd('dsh-cl-tmark'), 'dsh-cl-tmark');
t('rd content unchanged', rd('dsh-cl-cd'), 'dsh-cl-cd');
t('rd plain unchanged', rd(''), '');
t('rd foreign unchanged', rd('dsh-cl-ref'), 'dsh-cl-ref');

// 字符绘制保留解析器给出的每一层样式。
sandbox.Node = { ELEMENT_NODE: 1, TEXT_NODE: 3 };
sandbox.document = { createElement: () => el('DIV', [
  el('STRONG', [el('EM', [tx('粗斜')])]),
  el('S', [el('CODE', [tx('任务内代码')])]),
  el('SPAN', [tx('js')], { className: 'dsh-cl-lang' }),
]) };
t('native tokenizer keeps nested emphasis and strike through code', mod._tokenizeViaDom(''), [
  { text: '粗斜', cls: 'dsh-cl-strong dsh-cl-em' },
  { text: '任务内代码', cls: 'dsh-cl-dl dsh-cl-cd' },
]);
delete sandbox.document;
delete sandbox.Node;

function nativeText(value) {
  const classes = new Set();
  const host = { children: [], classList: classes };
  classes.remove = classes.delete.bind(classes);
  return { host, anchor: { kind: 'text', node: { nodeValue: value, parentElement: host } } };
}
const ns = { inCode: false }, cs = { inCode: true };
const nativeInput = {};
const beforeCode = nativeText('正文');
const onlyCode = nativeText('```js\nx\n```');
const afterCode = nativeText('正文二');
const mixedCode = nativeText('正文\n```js\nx\n```\n正文二');
const nativeLines = ['正文', '```js', 'x', '```', '正文二'];
const nativeStates = [ns, cs, cs, cs, ns];
t('native code fonts are applied only to code text hosts', mod._markCodeFonts(nativeInput,
  [beforeCode.anchor, { kind: 'para' }, onlyCode.anchor, { kind: 'br' }, afterCode.anchor], nativeStates, nativeLines), '1,2,3');
t('native text hosts around a block keep the original font',
  [beforeCode, onlyCode, afterCode].map(({ host }) => host.classList.has('dsh-cl-mono')), [false, true, false]);
t('mixed literal newlines keep one original font', mod._markCodeFonts(nativeInput, [mixedCode.anchor], nativeStates, nativeLines), '');
t('native code font decoration is removed after the node structure changes',
  [onlyCode, mixedCode].map(({ host }) => host.classList.has('dsh-cl-mono')), [false, false]);

// ===== 富文本粘贴转 Markdown（v0.5.0）=====
// DOM mock：el()/tx() 手写节点树喂 _mdNode；DOMParser 注入沙箱（parseFromString
// 返回预置树），_convertHtmlToMarkdown 走全链（mdNode → join → tidy）。
function tx(v) { return { nodeType: 3, nodeValue: v }; }
function el(tag, children, attrs) {
  const kids = children || [];
  const node = {
    nodeType: 1, tagName: tag, childNodes: kids, attrs: attrs || {}, parentNode: null,
    get children() { return kids.filter((c) => c.nodeType === 1); },
    get textContent() { return kids.map((c) => c.nodeType === 3 ? c.nodeValue : c.textContent).join(''); },
    getAttribute(n) { return this.attrs[n] != null ? this.attrs[n] : null; },
    get className() { return this.attrs.className || ''; },
    get style() { return this.attrs.style || {}; },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const want = sel.replace(/[.#][\w-]+$/, '').toUpperCase();
      const hits = [];
      for (const c of kids) {
        if (c.nodeType !== 1) continue;
        if (c.tagName === want) hits.push(c);
        hits.push(...c.querySelectorAll(sel));
      }
      return hits;
    },
    cloneNode(deep) {
      if (!deep) return el(this.tagName, [], this.attrs);
      const cs = kids.map((c) => c.nodeType === 3 ? tx(c.nodeValue) : c.cloneNode(true));
      return el(this.tagName, cs, this.attrs);
    },
    remove() {
      if (this.parentNode) {
        const i = this.parentNode.childNodes.indexOf(this);
        if (i >= 0) this.parentNode.childNodes.splice(i, 1);
      }
    },
  };
  for (const c of kids) if (c.nodeType === 1) c.parentNode = node;
  return node;
}
const BODY = (kids) => el('BODY', kids);
sandbox.__mdTree = null;
sandbox.DOMParser = class { parseFromString() { return { body: sandbox.__mdTree || BODY([]) }; } };
const conv = (tree) => { sandbox.__mdTree = tree; return mod._convertHtmlToMarkdown('x'); };

// 决策树
t('rich: files → native', mod._decideRichPaste({ hasFiles: true, html: '<b>x</b>', plain: 'x' }, false).action, 'native');
t('rich: plain gesture → native', mod._decideRichPaste({ hasFiles: false, html: '<b>x</b>', plain: 'x' }, true).action, 'native');
t('rich: no html → native', mod._decideRichPaste({ hasFiles: false, html: '', plain: 'x' }, false).action, 'native');
t('rich: null clip → native', mod._decideRichPaste(null, false).action, 'native');
t('rich: no gain → native', mod._decideRichPaste({ hasFiles: false, html: '<p>plain</p>', plain: 'plain' }, false).action, 'native');
sandbox.__mdTree = BODY([el('P', [el('B', [tx('b')])])]); // DOMParser mock 走预置树（不解析字符串）
t('rich: gain → convert', mod._decideRichPaste({ hasFiles: false, html: '<p><b>b</b></p>', plain: 'b' }, false), { action: 'convert', markdown: '**b**' });
sandbox.__mdTree = null;

// 手势跟踪（注入 clock）
(() => {
  let now = 0;
  const tr = mod._plainPasteGestureTracker(1000, () => now);
  const ctrl = { key: 'V', ctrlKey: true, shiftKey: true };
  const meta = { key: 'v', metaKey: true, shiftKey: true };
  const editor = {};
  t('gesture: idle not active', tr.consume(editor), false);
  tr.keydown(ctrl, editor);
  t('gesture: armed at once', tr.consume(editor), true);
  t('gesture: next paste is normal', tr.consume(editor), false);
  tr.keydown(ctrl, editor);
  now = 1200;
  t('gesture: expired', tr.consume(editor), false);
  tr.keydown(meta, editor);
  t('gesture: metaKey re-arms', tr.consume(editor), true);
  tr.keydown(ctrl, editor);
  tr.keydown({ key: 'v', ctrlKey: true }, editor);
  t('gesture: ordinary Ctrl+V clears the bypass', tr.consume(editor), false);
  tr.keydown(ctrl, editor);
  t('gesture: another editor does not inherit bypass', tr.consume({}), false);
  t('gesture: mismatched paste clears the old scope as well', tr.consume(editor), false);
  tr.keydown(ctrl, editor);
  tr.reset();
  t('gesture: blur or pointer interaction clears bypass', tr.consume(editor), false);
  tr.keydown({ ...ctrl, isComposing: true }, editor);
  t('gesture: ignores IME keyboard events', tr.consume(editor), false);
})();

const pasteDecision = mod._decideClipboardPaste;
// 仅剪贴板的真实引用位置可以恢复，普通文字里的 @ 不能自动升级成引用。
(() => {
  const parts = mod._referenceParts;
  const session = '@[项目 \\] @ 讨论](dsh-session:' + Buffer.from(JSON.stringify('session-中文')).toString('base64url') + ')';
  const file = '@"文档/计划 @ 二稿.md"';
  const ref = (token,label,appearance) => ({ source:'reference', ref:token, clipboardText:token, label, appearance });
  const s = ref(session, '项目 ] @ 讨论', 'session');
  const f = ref(file, '计划 @ 二稿.md', 'file');
  t('reference: single session, escaped label', parts(session, ['', '']), [s]);
  t('reference: plain file', parts('@src/test.js', ['', '']), [ref('@src/test.js','test.js','file')]);
  t('reference: path with spaces', parts(file, ['', '']), [f]);
  t('reference: Windows path', parts('@C:\\src\\x.md', ['', '']), [ref('@C:\\src\\x.md','x.md','file')]);
  t('reference: folder from the directory picker', parts('@"文档 目录/', ['', '']), [ref('@"文档 目录/','文档 目录/','folder')]);
  t('reference: folder from a drop', parts('@"文档 目录/"', ['', '']), [ref('@"文档 目录/"','文档 目录/','folder')]);
  t('reference: multiple, duplicates and literal @', parts('🎨 @user '+session+' '+file+' '+session+'\r\n尾', ['🎨 @user ', ' ', ' ', '\n尾']),
    ['🎨 @user ',s,' ',f,' ',s,'\n尾']);
  t('reference: adjacent references', parts(session+file, ['', '', '']), [s,f]);
  t('reference: punctuation stays outside filename', parts('甲@doc.md，乙', ['甲','，乙']), ['甲',ref('@doc.md','doc.md','file'),'，乙']);
  t('reference: plain text has no slot', parts(session, [session]), null);
  t('reference: wrong prefix', parts('甲 '+file, ['乙 ', '']), null);
  t('reference: wrong suffix', parts(session+'余', ['', '']), null);
  t('reference: extra slot', parts(file, ['', ' ', '']), null);
  t('reference: raw placeholder', parts('甲\uFFFC'+file, ['甲\uFFFC','']), null);
  t('reference: wrong token', parts('abc', ['', '']), null);
  t('reference: malformed session', parts('@[项目](dsh-session:abc)', ['', '']), null);
  t('reference: non-string session id', parts('@[项目](dsh-session:e30)', ['', '']), null);
  t('reference: one bad file rejects entire batch', parts(session+' @a b', ['', ' ', '']), null);
  t('reference: incomplete quoted path', parts('@"abc', ['', '']), null);
  t('reference: newline in path', parts('@"a\nb"', ['', '']), null);
  const clip = { plain: '甲 '+session+' 乙', html: '<span data-composer-chip="reference" contenteditable="false"></span>' };
  t('reference: never convert empty HTML shell to Markdown', mod._decideRichPaste(clip, false), {action:'native'});
  t('reference: missing DOM support bypasses all transforms', pasteDecision({...clip, plain:'甲\n乙'}, false, '> ', 2), {action:'native'});
  t('reference: plain shortcut passes through', pasteDecision(clip,true,'',0), {action:'native'});
  t('reference: actual files pass through', pasteDecision({...clip,hasFiles:true},false,'',0), {action:'native'});
  t('reference: unknown editor falls back', mod._insertReferenceParts({}, [s]), false);
  const input = {};
  const editor = input.__lexicalEditor = { _config:{namespace:'dsh-composer'}, isEditable:()=>true, getRootElement:()=>input };
  t('reference: missing node types fall back', mod._insertReferenceParts(input, [s]), false);
  editor._nodes = new Map([['reference-chip',{klass:{importJSON:r=>r}}],['text',{klass:String}]]);
  editor.update = run => run();
  t('reference: missing selection falls back', mod._insertReferenceParts(input, [s]), false);
  editor.update = () => {throw Error('unsupported host');};
  t('reference: rejected update falls back', mod._insertReferenceParts(input, [s]), false);
})();
// 编辑器复制出来的 HTML 和纯文本都带真实换行，不能让转换后的 HTML 覆盖原文。
const styled = (whiteSpace, kids) => el('SPAN', kids, { style: { whiteSpace } });
for (const plain of ['PASTE-A1 第一行\nPASTE-B2 第二行\nPASTE-C3 第三行', '甲\n\n\n    乙\n\t丙', '甲\r\n乙']) {
  sandbox.__mdTree = BODY([styled('pre-wrap', [tx(plain)])]);
  const clip = { plain, html: '<meta charset="utf-8"><span style="white-space: pre-wrap;">' + plain + '</span>' };
  t('paste: editor copy preserves ' + JSON.stringify(plain), pasteDecision(clip, false, '', 0), { action: 'native' });
}
sandbox.__mdTree = null;
const quoteClip = { plain: '甲\n乙', html: '' };
const codeClip = { plain: code10, html: '' };
t('plain gesture skips quote continuation', pasteDecision(quoteClip, true, '> 引用', 4), { action: 'native' });
t('plain gesture skips automatic code block', pasteDecision(codeClip, true, '', 0), { action: 'native' });
t('same quoted text is adapted on ordinary paste', pasteDecision(quoteClip, false, '> 引用', 4), { action: 'quote', insert: '甲\n> 乙', lines: 2 });
t('attachments with plain and HTML payload go to DSH unchanged', pasteDecision({ ...quoteClip, hasFiles: true, html: '<b>乙</b>' }, false, '> 引用', 4), { action: 'native' });

// 延后插入和光标恢复都应尊重新的选区、草稿和输入法操作。
(() => {
  const pending = [];
  const node = { nodeType: 3, nodeValue: '甲乙丙丁' };
  const input = { firstChild: node, isConnected: true, contains: candidate => candidate === node,
    getAttribute: name => name === 'contenteditable' ? 'true' : null };
  const card = { contains: candidate => candidate === input };
  const sel = { rangeCount: 1, anchorNode: node, focusNode: node, anchorOffset: 1, focusOffset: 2 };
  const select = (start, end = start) => { sel.anchorOffset = start; sel.focusOffset = end; };
  sel.removeAllRanges = () => {};
  sel.addRange = range => select(range.startOffset, range.endOffset);
  sandbox.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  sandbox.window.getSelection = () => sel;
  sandbox.setTimeout = callback => pending.push(callback);
  sandbox.document = {
    activeElement: input,
    createRange() {
      return {
        setStart(container, offset) { this.startContainer = container; this.startOffset = offset; },
        setEnd(container, offset) { this.endContainer = container; this.endOffset = offset; },
      };
    },
    execCommand(command, showUI, text) {
      node.nodeValue = node.nodeValue.slice(0, sel.anchorOffset) + text + node.nodeValue.slice(sel.focusOffset);
      select(sel.anchorOffset + text.length);
    },
  };
  const edit = { start: 1, end: 2, insert: '**乙**', cursor: 1 };
  mod._queueInputEdit(card, input, edit);
  select(3);
  pending.shift()();
  t('late edit skips a selection changed through DOM', [node.nodeValue, sel.focusOffset], ['甲乙丙丁', 3]);

  select(1, 2);
  mod._queueInputEdit(card, input, edit);
  node.nodeValue += '戊';
  pending.shift()();
  t('late edit skips a changed draft', node.nodeValue, '甲乙丙丁戊');

  mod._queueInputEdit(card, input, edit);
  pending.shift()();
  t('an edit with the original selection replaces just that selection', node.nodeValue, '甲**乙**丙丁戊');
  mod._invalidateInputEdit(card);
  select(7);
  pending.shift()();
  t('late caret restore leaves a subsequent click in place', sel.focusOffset, 7);

  node.nodeValue = '甲乙丙丁';
  select(1, 2);
  mod._queueInputEdit(card, input, edit);
  card.__dshClComposing = true;
  pending.shift()();
  t('late edit leaves composition alone', node.nodeValue, '甲乙丙丁');

  card.__dshClComposing = false;
  input.focus = () => {};
  let pasteCount = 0;
  let appliedBeforeClick = 0;
  let keptClick = 0;
  sandbox.DataTransfer = class { setData(type, text) { this.text = text; } };
  sandbox.ClipboardEvent = class { constructor(type, init) { this.type = type; Object.assign(this, init); } };
  input.dispatchEvent = event => {
    if (event.type !== 'paste' || !event.__dshClSynthetic) return true;
    pasteCount++;
    sandbox.document.execCommand('insertText', false, event.clipboardData.text);
    return false;
  };
  for (let round = 0; round < 12; round++) {
    const multiline = round % 2 === 1;
    const base = multiline ? '甲乙\n丙丁' : '甲乙丙丁';
    const expected = multiline ? '甲**乙\n丙**丁' : '甲**乙丙**丁';
    node.nodeValue = base;
    select(1, multiline ? 4 : 3);
    mod._applyWrapAction(card, input, 'bold');
    if (node.nodeValue === expected) appliedBeforeClick++;

    mod._invalidateInputEdit(card);
    select(0);
    while (pending.length) pending.shift()();
    if (node.nodeValue === expected && sel.focusOffset === 0) keptClick++;
  }
  t('selected bold commits with one paste before the next click, including cross-line selections', [appliedBeforeClick, pasteCount], [12, 12]);
  t('the next click still owns the caret after all queued work has run', keptClick, 12);
  delete sandbox.DataTransfer;
  delete sandbox.ClipboardEvent;
  delete sandbox.window.getSelection;
  delete sandbox.Node;
  delete sandbox.setTimeout;
  delete sandbox.document;
})();

// clipboardHasFiles
t('clipFiles: files array', mod._clipboardHasFiles({ files: [{}, {}], items: [] }), true);
t('clipFiles: item kind file', mod._clipboardHasFiles({ files: [], items: [{ kind: 'file' }] }), true);
t('clipFiles: none', mod._clipboardHasFiles({ files: [], items: [{ kind: 'string' }] }), false);

// 转换器：块结构
t('conv: paragraph', conv(BODY([el('P', [tx('hello world')])])), 'hello world');
t('conv: ordinary HTML source still folds whitespace', conv(BODY([el('P', [tx('甲\n   乙')])])), '甲 乙');
t('conv: pre-wrap inherited by rich text', conv(BODY([styled('pre-wrap', [el('B', [tx('甲\r\n乙')])])])), '**甲\n乙**');
t('conv: pre-line folds spaces but keeps newlines', conv(BODY([styled('pre-line', [tx('甲  乙\n丙')])])), '甲 乙\n丙');
t('conv: normal resets inherited white-space', conv(BODY([styled('pre-wrap', [tx('甲\n'), styled('normal', [tx('乙\n丙')])])])), '甲\n乙 丙');
t('conv: block container keeps direct text newlines', conv(BODY([el('DIV', [tx('甲\n乙'), el('P', [tx('丙')])], { style: { whiteSpace: 'pre' } })])), '甲\n乙\n\n丙');
t('conv: table cells still stay on one line', conv(BODY([el('TABLE', [el('TR', [el('TD', [styled('pre-wrap', [tx('甲\n乙')])])])])])), '| 甲 乙 |\n| --- |');
t('conv: heading', conv(BODY([el('H2', [tx('Title')])])), '## Title');
t('conv: bold+italic+code', conv(BODY([el('P', [el('B', [tx('粗')]), tx(' 与 '), el('EM', [tx('斜')]), tx(' 与 '), el('CODE', [tx('x=1')])])])), '**粗** 与 *斜* 与 `x=1`');
t('conv: link', conv(BODY([el('P', [el('A', [tx('点这')], { href: 'https://a.b' })])])), '[点这](https://a.b)');
t('conv: bad scheme link degrades', conv(BODY([el('P', [el('A', [tx('x')], { href: 'javascript:alert(1)' })])])), 'x');
t('conv: strikethrough', conv(BODY([el('P', [el('DEL', [tx('gone')])])])), '~~gone~~');
t('conv: br to newline', conv(BODY([el('P', [tx('a'), el('BR'), tx('b')])])), 'a\nb');
t('conv: img dropped', conv(BODY([el('P', [tx('前 '), el('IMG', [], { src: 'x' }), tx(' 后')])])), '前 后');
t('conv: ul', conv(BODY([el('UL', [el('LI', [tx('一')]), el('LI', [tx('二')])])])), '- 一\n- 二');
t('conv: nested list', conv(BODY([el('UL', [el('LI', [tx('外'), el('UL', [el('LI', [tx('内')])])]), el('LI', [tx('尾')])])])), '- 外\n  - 内\n- 尾');
t('conv: ol', conv(BODY([el('OL', [el('LI', [tx('首')]), el('LI', [tx('次')])])])), '1. 首\n2. 次');
t('conv: blockquote', conv(BODY([el('BLOCKQUOTE', [el('P', [tx('引文')])])])), '> 引文');
t('conv: fenced code with lang', conv(BODY([el('PRE', [el('CODE', [tx('const a=1')], { className: 'language-js' })])])), '```js\nconst a=1\n```');
t('conv: fenced code no lang', conv(BODY([el('PRE', [el('CODE', [tx('裸块')])])])), '```\n裸块\n```');
t('conv: table', conv(BODY([el('TABLE', [el('TR', [el('TH', [tx('A')]), el('TH', [tx('B')])]), el('TR', [el('TD', [tx('1')]), el('TD', [tx('2')])])])])), '| A | B |\n| --- | --- |\n| 1 | 2 |');
t('conv: hr', conv(BODY([tx('上'), el('HR'), tx('下')])), '上\n\n---\n\n下');
t('conv: div with inline kids', conv(BODY([el('DIV', [el('B', [tx('x')]), tx(' y')])])), '**x** y');
t('conv: div as block container', conv(BODY([el('DIV', [el('P', [tx('一')]), el('P', [tx('二')])])])), '一\n\n二');
t('conv: script stripped', conv(BODY([el('P', [tx('ok')]), el('SCRIPT', [tx('evil()')])])), 'ok');
t('conv: empty → native', conv(BODY([])), '');
t('conv: word-style nested junk', conv(BODY([
  el('P', [tx(' Word 段落 '), el('SPAN', [tx('内联')])], { className: 'MsoNormal' }),
  el('P', [el('O:P', [])], { className: 'MsoNormal' }),
])), 'Word 段落 内联');

const placeholder = mod._compositionPlaceholder;
const face = { title: '📊 **测试** <标题>', className: 'ref', matches: s => s === 'span[title]' };
const chip = { kind: 'chip', len: 1, el: { dataset: { composerChip: 'reference' }, firstElementChild: face } };
const refs = mod._readingReferences;
const refText = { kind: 'text', len: 4 };
t('同名引用分别保留位置，每个只占一个字符', refs([refText, chip, chip]).map(r => r.start), [4, 5]);
t('标题含格式标记仍按原文展示', refs([chip])[0].label, face.title);
t('组字占位只影响后面的引用', refs([chip, refText, chip], 2).map(r => r.start), [0, 4]);
t('文字中的对象替代符不创建引用', refs([refText]), []);
t('未知引用使用原生编辑器', refs([{ ...chip, el: { ...chip.el, dataset: { composerChip: 'other' } } }]), null);
t('未完成挂载时不隐藏原生引用', refs([{ ...chip, el: { ...chip.el, firstElementChild: null } }]), null);
t('组字节点尾的宿主占位符', placeholder('ni\u200b末尾', 'ni末尾'), 2);
t('已有零宽字符和组字占位同时存在', placeholder('n\u200bi\u200b', 'n\u200bi'), 3);
t('用户输入的零宽字符保留', placeholder('ni\u200b', 'ni\u200b'), -1);
t('另有原文变化时不推测组字占位', placeholder('ni\u200ba', 'nid'), -1);

// 排队消息条与卡外工具栏分层样式
const cssText = mod._styleText();
t('queue-dock: 工具栏存在时清除负下边距避免重叠', cssText.includes('[data-composer-seat]:has(.dsh-cl-toolbar) [data-queue-dock],[data-queue-dock]:has(~ * .dsh-cl-toolbar){margin-bottom:0 !important;}'), true);
t('queue-dock: 工具栏存在时恢复排队条四角圆角与阴影', cssText.includes('[data-composer-seat]:has(.dsh-cl-toolbar) [data-queue-dock]>div,[data-queue-dock]:has(~ * .dsh-cl-toolbar)>div{border-radius:var(--dsw-radius-lg,12px) !important;'), true);
t('queue-dock: 工具栏存在时闭合排队条底边线', cssText.includes('[data-composer-seat]:has(.dsh-cl-toolbar) [data-queue-dock]>div::after,[data-queue-dock]:has(~ * .dsh-cl-toolbar)>div::after{border-bottom:0.5px solid var(--dsw-alias-border-l1) !important;}'), true);

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
