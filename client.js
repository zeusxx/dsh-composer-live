// dsh-composer-live — 浏览器端（client plugin bundle）。
//
// 手写 CJS + ModuleLoader 包装（零构建步骤，与 dsh-anthropic-style 相同形状）。
//
// 做什么（dsh 0.1.5-rc.2+ 的 Lexical contenteditable 输入框，仿 Open WebUI）：
//   1. markdown 实时渲染：加粗/斜体/行内代码/删除线/链接/图片胶囊 + 代码块
//      背景/围栏隐藏/语法高亮/语言标签 + 标题/引用/列表/表格块级视觉
//   2. 代码块体验：``` 行 Enter/Shift+Enter 自动补全「块内空行+闭合围栏+块后
//      空行」的封闭块（光标落块内）、块内 Tab 两空格缩进、块内最后行 ↓ 直接
//      跳出到块后普通行；代码块使用局部等宽字体
//   3. 格式工具栏：常驻顶条（B/I/code/link/list/block + 展开）+ 选区浮动条
//   4. 70vh 展开写作区
//   5. 大段粘贴自动包代码块（>8 行且像代码；中文长文不误伤）
//   6. Esc 分发：候选菜单开→归官方；展开态→收起；生成中→停止生成
//   7. 明暗主题自适应、行级增量渲染 + rAF 合帧（observer 回调同样合帧）、
//      中文字体恒定
//
// 架构（0.1.5 输入框 = shell 持有的 Lexical 编辑器；多行草稿=单 <p>+<br> 分行，
// Enter=发送 / Shift+Enter=换行；@ 引用 chip=span[data-composer-chip]）：
//   - 透明化：[data-composer-input] 用 -webkit-text-fill-color:transparent 只隐藏
//     「绘制」（color 属性保留原值：caret、官方 hint 的 ::after、chip 恢复都靠它）
//   - chip 恢复：span[data-composer-chip] 恢复 currentColor；含 chip 的段落整体
//     恢复显示（KEEP）——overlay 无法复刻 chip 宽度，含 chip 段降级官方原样显示
//   - overlay：自建 .dsh-cl-live 渲染层按行一一对应渲染；度量从行容器 <p> 复制
//     + 首行动态 top 偏移（签名守卫，仅布局变化时测量）
//   - 数据源：直接读编辑器 DOM 产出「投影文本」（br/p=换行、chip=￼）——零服务
//     依赖，不碰 conversation/sessions API；光标/选区 offset 互查基于锚表
//   - 插入：单行沿用 execCommand；光标处补多行走 beforeinput；格式化选区和改写粘贴
//     走官方粘贴通道。写入和恢复光标前均检查草稿与用户的新操作。
//   - 阅读排版：语义节点记录原文起止位置，点击、选择与编辑交回原生输入框。
//     中文组字和跨行选区使用原生绘制，同一文字宿主混有代码和正文时用正文字体。
//   - 候选菜单让行：[data-trigger-menu]/[role="listbox"] 存在或 data-phase≠plain
//     时，Enter/Tab/Esc/粘贴一律放行归官方
window.__ModuleLoader__.load({
	id: "dsh-composer-live",
	factory: (require) => {
		'use strict';
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		//#region dsh-composer-live: 常量
		/** 注入的 <style> 元素 id。 */
		const STYLE_ID = "dsh-composer-live-style";
		/** 输入卡片标记：已初始化则不重复注入监听器。 */
		const READY_KEY = "data-dsh-cl-ready";
		/** 展开态 class（挂在 [data-input-scroll]）。 */
		const EXPANDED = "dsh-cl-expanded";
		/** 透明化宿主 class（挂在 [data-composer-input]）。 */
		const HOST = "dsh-cl-host";
		/** 含 chip 的编辑器段落 class（恢复官方显示）。 */
		const KEEP = "dsh-cl-keep";
		/** 等宽 class 只用于全部文字都属于代码块的现有编辑器节点。 */
		const MONO = "dsh-cl-mono";
		/** 自建实时渲染层 class。 */
		const LIVE = "dsh-cl-live";
		/** 哨兵 class（读继承字体链）。 */
		const SENTINEL = "dsh-cl-sentinel";
		/** 常驻工具栏 class。 */
		const TOOLBAR = "dsh-cl-toolbar";
		/** 选区浮动格式条 class。 */
		const FLOAT = "dsh-cl-float";
		/** 轻提示 class。 */
		const TOAST = "dsh-cl-toast";
		/** DOM 锚点（0.1.5 官方稳定 data 属性；类名是随机 hash 不可用）。 */
		const CARD_SEL = "[data-composer-card]";
		const INPUT_SEL = "[data-composer-input]";
		const SCROLL_SEL = "[data-input-scroll]";
		const PLACEHOLDER_SEL = "[data-composer-placeholder]";
		const MENU_SEL = '[data-trigger-menu], [role="listbox"], [role="menu"], [role="dialog"]';
		const CHIP_HOST_SEL = "[data-composer-chip]";
		/** 文本引用装饰（热词高亮）：内容参与投影（非原子 chip），但透明化下需要恢复显示。 */
		const TEXT_REF_SEL = "[data-composer-text-ref]";
		/** keydown 关心的键（v0.4.0 早退白名单）：decideKeyAction 只对这三键返回动作。 */
		const KEY_ACTS = ["Enter", "Tab", "ArrowDown"];
		/** chip 在「投影文本」里的字符（与官方 detectText 同构）。 */
		const CHIP_CHAR = "￼";
		/** 行内代码/图片占位控制字符（不与正文数字混淆）。 */
		const PH_CODE = "";
		const PH_IMG = "";
		/** 标记转义占位（v0.5.0，\* 与 \`）：反斜杠换成 PH_ESC、被转义的标记符换成
		 * 免疫字符（不参与任何标记正则），格式链跑完后还原为「淡化反斜杠 + 字面
		 * 标记符」——两字符进两字符出，渲染段与编辑器字符数守恒（对齐不破坏）。 */
		const PH_ESC = "\u0003";
		const IMM_STAR = "\u0004";
		const IMM_BT = "\u0005";
		/** 防 XSS：链接 href 白名单协议。 */
		const SAFE_LINK = /^(https?:|mailto:)/i;
		/** 大段粘贴自动包代码块的阈值。 */
		const PASTE_WRAP_MAX_LINES = 8;
		const PASTE_WRAP_MAX_CHARS = 4096;
		/** 「停止生成」按钮 aria-label（i18n 双语；实测校正清单见 README）。 */
		const STOP_BTN_HINTS = ["停止生成", "Stop generating", "停止"];
		/** 工具栏高度 + 呼吸（占位同步值）。 */
		const TB_HEIGHT = "36px"; // v0.2.14：卡外独立条高度（原卡内 sticky 的 38px + BAR_RESERVE 让位整体退役）
		/** 用户偏好存储 key（localStorage，跨会话记住选区浮动条开关态）。 */
		const PREFS_KEY = "dsh-composer-live.prefs";
		/** 工具栏「格式键」集合（updateToolbarMarks 只高亮这些——浮动条开关/展开键的
		 * active 态由各自点击逻辑管理，混进 marks 轮转会被误清；v0.4.2 顺手修复
		 * 「工具栏复用后展开键 active 被清」的既有小 bug——复用路径把全部 data-cl
		 * 收进 __dshClBtns，旧实现遍历时无差别 toggle）。 */
		const FMT_KEYS = ["bold", "italic", "code", "link", "list", "block"];
		//#endregion

		//#region dsh-composer-live: 安全工具
		function escapeHtml(s) {
			return String(s)
				.replace(/&/g, "&amp;")
				.replace(/</g, "&lt;")
				.replace(/>/g, "&gt;")
				.replace(/"/g, "&quot;")
				.replace(/'/g, "&#39;")
				// \r 必须走字符实体：innerHTML 解析会把字面 \r（含 \r\n）规范化成 \n
				// ——段 text 里的 \r 会凭空变成真换行（pre-wrap 下断行）＝粘贴长文
				// 「多余空白/行错乱」的来源；实体引用不参与换行规范化，解析回 DOM
				// 仍是 \r（0 宽，与编辑器渲染一致）。
				.replace(/\r/g, "&#13;");
		}

		function safeHref(url) {
			const u = String(url || "").trim();
			return SAFE_LINK.test(u) ? u : "";
		}
		//#endregion

		//#region dsh-composer-live: 行内 Markdown 解析（纯函数，与旧版同源）
		/** 围栏行判定：行首（允许缩进）三个及以上 ` 或 ~，后面可跟语言名。 */
		function parseFenceLine(line) {
			const m = /^([ \t]*)(`{3,}|~{3,})([\w+#./-]*)[ \t\r]*$/.exec(line);
			return m ? { indent: m[1], marker: m[2], lang: m[3].toLowerCase() } : null;
		}

		function isClosingFence(open, candidate) {
			return !!candidate && !candidate.lang && candidate.marker[0] === open.marker[0]
				&& candidate.marker.length >= open.marker.length;
		}

		function* scanMarkdownLinks(line) {
			const labels = /(!?)\[([^\]\[\r\n]*)\]\(/g;
			let closingParens;
			let m;
			while ((m = labels.exec(line))) {
				const image = m[1] === "!";
				if (!image && !m[2]) continue;
				const urlStart = labels.lastIndex;
				if (!closingParens) {
					// 只扫描一次，避免多段尚未闭合的链接逐个重复搜索行尾。
					closingParens = new Map();
					const pending = [];
					for (const token of line.slice(urlStart - 1).matchAll(/[()\s]/g)) {
						const index = urlStart - 1 + token.index;
						if (token[0] === "(") pending.push(index);
						else if (token[0] === ")") {
							if (pending.length) closingParens.set(pending.pop(), index);
						} else pending.length = 0;
					}
				}
				const end = closingParens.get(urlStart - 1);
				if (end == null || end === urlStart) continue;
				yield { start: m.index, end: end + 1, label: m[2], url: line.slice(urlStart, end), image };
				labels.lastIndex = end + 1;
			}
		}

		/**
		 * 行内 Markdown → HTML。支持加粗/斜体/行内代码/删除线/链接；图片与行内代码
		 * 用控制字符占位后整体 escapeHtml，防内部二次解析。与旧版 dsh-composer-md
		 * 的 inlineParse 同源（class 前缀已换 dsh-cl-）。
		 *
		 * 字符级对齐（2026-09-13）：标记字符（**、`、~~、[]()）必须保留占位（mk 淡化
		 * span），不能删除——光标按编辑器透明文字布局绘制，渲染行少字符=光标漂移；
		 * 粗体不用 font-weight（改字符 advance），用 -webkit-text-stroke 伪粗（paint-only）。
		 */
		var MK_OPEN = '<span class="dsh-cl-mk">';
		function formatInlineMarks(html) {
			return html.replace(/\*\*\*([^*]+)\*\*\*/g, MK_OPEN + "***</span><strong><em>$1</em></strong>" + MK_OPEN + "***</span>")
				.replace(/\*\*([^*<]+)\*\*/g, MK_OPEN + "**</span><strong>$1</strong>" + MK_OPEN + "**</span>")
				.replace(/(^|[^*<])\*([^*\s<][^*<]*)\*(?!\*)/g, "$1" + MK_OPEN + "*</span><em>$2</em>" + MK_OPEN + "*</span>")
				.replace(/~~([^~<]+)~~/g, MK_OPEN + "~~</span><del>$1</del>" + MK_OPEN + "~~</span>");
		}

		function inlineParse(line, noMono) {
			const codeSpans = [];
			const imgSpans = [];
			const linkSpans = [];
			let out = String(line || "");

			// v0.5.0 标记转义（\* 与 \`，CommonMark 对齐）：转义的标记符不参与格式
			// 匹配。前导非反斜杠才认转义（\\* = 转义反斜杠 + 正常标记，星号照常
			// 参与匹配）。占位在图片/行内码提取与所有标记正则之前。
			out = out.replace(/(^|[^\\])\\([*`])/g, (m0, pre, ch) => pre + PH_ESC + (ch === "*" ? IMM_STAR : IMM_BT));

			out = out.replace(/(^|[^`])`([^`]+)`(?!`)/g, (m, pre, code) => {
				codeSpans.push(escapeHtml(code));
				return pre + PH_CODE + (codeSpans.length - 1) + PH_CODE;
			});

			const PH_LINK = "\u0006";
			let protectedText = "";
			let last = 0;
			for (const link of scanMarkdownLinks(out)) {
				if (link.url.includes(PH_CODE) || link.url.includes(PH_ESC)) continue;
				const href = safeHref(link.url);
				if (!link.image && !href) continue;
				protectedText += out.slice(last, link.start);
				if (link.image) {
					imgSpans.push(escapeHtml(out.slice(link.start, link.end)));
					protectedText += PH_IMG + (imgSpans.length - 1) + PH_IMG;
				} else {
					linkSpans.push({ label: formatInlineMarks(escapeHtml(link.label)), href: escapeHtml(href), url: escapeHtml(link.url) });
					protectedText += PH_LINK + (linkSpans.length - 1) + PH_LINK;
				}
				last = link.end;
			}
			out = formatInlineMarks(escapeHtml(protectedText + out.slice(last)));

			out = out.replace(new RegExp(PH_LINK + "(\\d+)" + PH_LINK, "g"), (m, i) => {
				if (!linkSpans[+i]) return m;
				const { label, href, url } = linkSpans[+i];
				return MK_OPEN + "[</span>" + '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + label + "</a>" + MK_OPEN + "](" + url + ")</span>";
			});
			out = out.replace(new RegExp(PH_IMG + "(\\d+)" + PH_IMG, "g"), (m, i) => '<span class="dsh-cl-img">' + imgSpans[+i] + "</span>");
			out = out.replace(new RegExp(PH_CODE + "(\\d+)" + PH_CODE, "g"), (m, i) => MK_OPEN + "`</span><code" + (noMono ? ' class="dsh-cl-ce"' : "") + ">" + codeSpans[+i] + "</code>" + MK_OPEN + "`</span>");
			// v0.5.0 转义还原：淡化反斜杠 + 字面标记符（星号/反引号可见但不触发格式）。
			out = out.replace(new RegExp(PH_ESC + "([" + IMM_STAR + IMM_BT + "])", "g"), (m0, imm) => MK_OPEN + "\\</span>" + (imm === IMM_STAR ? "*" : "`"));
			return out;
		}
		//#endregion

		//#region dsh-composer-live: 代码语法高亮（零依赖正则，颜色-only）
		const LANG_ALIAS = {
			js: "js", jsx: "js", mjs: "js", cjs: "js", ts: "js", tsx: "js",
			javascript: "js", typescript: "js", node: "js",
			py: "py", python: "py", python3: "py",
			sh: "sh", bash: "sh", shell: "sh", zsh: "sh", console: "sh", fish: "sh",
			json: "json", yml: "yml", yaml: "yml", toml: "yml",
			css: "css", scss: "css", less: "css",
			html: "html", htm: "html", xml: "html", svg: "html", vue: "html"
		};

		const KEYWORDS = {
			js: new Set("const let var function return if else for while do switch case break continue new class extends super import export from as default try catch finally throw typeof instanceof in of async await yield this delete void static get set console require module".split(" ")),
			py: new Set("def return if elif else for while break continue pass class import from as with lambda yield global nonlocal raise try except finally assert del in is not and or self print len range int str float list dict set tuple bool type enumerate zip map filter sorted sum min max abs open super".split(" ")),
			sh: new Set("if then else elif fi for while do done case esac in function echo export cd return local source set sudo apt pnpm npm git curl grep sed awk cat mkdir rm cp mv ls chmod".split(" "))
		};

		const LITERALS = new Set("true false null undefined NaN None True False".split(" "));

		const HL_RE = {
			js: /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g,
			py: /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(#[^\n]*)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_][\w]*)/g,
			sh: /("(?:[^"\\]|\\.)*"|'[^']*')|(#[^\n]*)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_][\w-]*)/g,
			json: /("(?:[^"\\]|\\.)*")|(\/\/[^\n]*)|(-?\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_][\w]*)/g,
			gen: /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*`)|(\/\/[^\n]*|#[^\n]*|<!--[\s\S]*?-->|--[^\n]*)|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_][\w-]*)/g
		};

		function guessLang(text) {
			const t = String(text || "");
			if (/^\s*[{[]/.test(t) && /"[^"\n]*"\s*:/.test(t)) return "json";
			if (/\b(def |elif |import \w+|print\()/.test(t)) return "py";
			if (/\b(const |let |var |function|=>|console\.|require\(|export |await )/.test(t)) return "js";
			if (/^\s*(\$\(|npm |pnpm |yarn |sudo |apt |brew |git |cd |ls |echo |mkdir )/m.test(t)) return "sh";
			if (/[{}]\s*;|;\s*$/m.test(t) && /=/.test(t)) return "js";
			return "";
		}

		function highlightLine(line, lang) {
			const family = LANG_ALIAS[lang] || "gen";
			const re = HL_RE[family] || HL_RE.gen;
			const kw = KEYWORDS[family];
			re.lastIndex = 0;
			let out = "";
			let last = 0;
			let m;
			while ((m = re.exec(line))) {
				out += escapeHtml(line.slice(last, m.index));
				const full = m[0];
				const after = line.slice(m.index + full.length);
				const before = line.slice(0, m.index);
				let cls = "";
				if (m[1]) {
					cls = family === "json" && /^\s*:/.test(after) ? "dsh-cl-tok-fn" : "dsh-cl-tok-str";
				} else if (m[2]) {
					cls = "dsh-cl-tok-com";
				} else if (m[3]) {
					cls = "dsh-cl-tok-num";
				} else if (m[4]) {
					if (kw && kw.has(m[4])) cls = "dsh-cl-tok-kw";
					else if (LITERALS.has(m[4])) cls = "dsh-cl-tok-lit";
					else if (family === "html" && /<\/?$/.test(before)) cls = "dsh-cl-tok-kw";
					else if (/^\s*\(/.test(after)) cls = "dsh-cl-tok-fn";
				}
				out += cls ? '<span class="' + cls + '">' + escapeHtml(full) + "</span>" : escapeHtml(full);
				last = m.index + full.length;
			}
			out += escapeHtml(line.slice(last));
			return out || " ";
		}
		//#endregion

		//#region dsh-composer-live: 块状态与段落渲染（行=段落，与旧版同源）
		const NBSP = " ";

		function codeLineContent(line, extraCls, lang, withBadge, isCursor) {
			const isFence = extraCls === "dsh-cl-fence-open" || extraCls === "dsh-cl-fence-close";
			let content;
			if (!line) content = NBSP;
			// 围栏字符统一淡化（mk）：可见弱化、光标行无需特判（字符锚定渲染下
			// 没有「行级隐藏+光标行显示」的切换，统一淡化消灭切换闪烁）
			else if (isFence) content = '<span class="dsh-cl-mk">' + escapeHtml(line) + "</span>";
			else content = highlightLine(line, lang);
			const badge = withBadge && lang ? '<span class="dsh-cl-lang">' + escapeHtml(lang) + "</span>" : "";
			return content + badge;
		}

		function blockKindOf(line) {
			const l = String(line || "");
			let m;
			m = l.match(/^(#{1,6})(\s+)(.+)$/);
			if (m) return { type: "heading", mark: m[1], space: m[2], text: m[3] };
			m = l.match(/^(>)(\s?)(.*)$/);
			if (m) return { type: "quote", mark: m[1], space: m[2], text: m[3] };
			if (/^[ \t]{0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})\r?$/.test(l)) return { type: "rule", raw: l };
			m = l.match(/^(\s{0,3})([-*+])(\s+)(.+)$/);
			if (m) return { type: "list", indent: m[1], mark: m[2], space: m[3], text: m[4] };
			m = l.match(/^(\s{0,3})(\d+)([.)])(\s+)(.+)$/);
			if (m) return { type: "list", indent: m[1], mark: m[2] + m[3], space: m[4], text: m[5] };
			if (/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(l) && /-{3,}/.test(l)) return { type: "table", raw: l };
			return null;
		}

		function renderBlockLine(line, kind, noMono) {
			if (!kind) return inlineParse(line, noMono);
			if (kind.type === "heading") return '<span class="dsh-cl-hmark">' + escapeHtml(kind.mark) + '</span>' + escapeHtml(kind.space) + '<span class="dsh-cl-heading">' + inlineParse(kind.text, noMono) + '</span>';
			if (kind.type === "quote") return '<span class="dsh-cl-qmark">' + escapeHtml(kind.mark) + '</span>' + escapeHtml(kind.space) + inlineParse(kind.text, noMono);
			if (kind.type === "list") {
				// 任务列表勾选样式（v0.2.10）：`- [ ] 任务` / `- [x] 任务`——标记三字符
				// 整体进胶囊背景（字符流不变，光标对齐不受影响）；已勾时行内容加划线
				// （<s> → tokenizeViaDom 映射 dsh-cl-dl，line-through 是 paint-only）。
				// v0.3.0：有序标记（1. / 2)）追加 dsh-cl-lnum——阅读形态下无序符号化
				// 成圆点、有序保留数字（数字本身是内容）。
				const lmCls = "dsh-cl-lmark" + (/^\d/.test(kind.mark) ? " dsh-cl-lnum" : "");
				const tm = kind.text.match(/^(\[(?: |x|X)\])(\s+)([\s\S]*)$/);
				if (tm) {
					const done = tm[1].charAt(1) !== " ";
					return escapeHtml(kind.indent || "") + '<span class="' + lmCls + ' dsh-cl-task-prefix">' + escapeHtml(kind.mark) + '</span>' + escapeHtml(kind.space)
						+ '<span class="dsh-cl-task' + (done ? " dsh-cl-task-done" : "") + '">' + escapeHtml(tm[1]) + '</span>' + escapeHtml(tm[2])
						+ (done ? "<s>" + inlineParse(tm[3], noMono) + "</s>" : inlineParse(tm[3], noMono));
				}
				return escapeHtml(kind.indent || "") + '<span class="' + lmCls + '">' + escapeHtml(kind.mark) + '</span>' + escapeHtml(kind.space) + inlineParse(kind.text, noMono);
			}
			if (kind.type === "table") return '<span class="dsh-cl-tmark">' + escapeHtml(kind.raw) + "</span>";
			if (kind.type === "rule") return '<span class="dsh-cl-rule">' + escapeHtml(kind.raw) + "</span>";
			return inlineParse(line, noMono);
		}

		function inlineLineContent(line, noMono) {
			if (!line) return NBSP;
			return renderBlockLine(line, blockKindOf(line), noMono);
		}

		function scanCodeBlocks(lines) {
			const blocks = [];
			let cur = null;
			for (let i = 0; i < lines.length; i++) {
				const fence = parseFenceLine(lines[i]);
				if (!fence) continue;
				if (!cur) {
					cur = { start: i, lang: fence.lang, fence };
					blocks.push(cur);
				} else if (isClosingFence(cur.fence, fence)) {
					cur.end = i;
					cur = null;
				}
			}
			return blocks;
		}

		function codeBlockAtLine(lines, lineIndex) {
			return scanCodeBlocks(lines).find((block) => block.start <= lineIndex && (block.end ?? Infinity) >= lineIndex);
		}

		function isCodeContent(block, lineIndex) {
			return !!block && lineIndex > block.start && lineIndex !== block.end;
		}

		function computeBlockStates(lines) {
			const states = [];
			const blocks = scanCodeBlocks(lines);
			const blockAt = new Map();
			for (const b of blocks) {
				// 只渲染「已闭合」的块：未闭合（end==null）= 用户还在围栏输入阶段
				// （打了 ``` 还没按 Shift+Enter 补全，或删掉闭合围栏编辑中），整块按
				// 普通文本渲染——代码块样式在补全封闭的那一刻才出现（2026-09-12
				// 用户指定的流：输入 ``` 界面不出块，Shift+Enter 后出封闭块）。
				if (b.end == null) continue;
				if (!b.lang) b.lang = guessLang(lines.slice(b.start + 1, b.end).join("\n"));
				for (let i = b.start; i <= b.end; i++) blockAt.set(i, b);
			}
			for (let i = 0; i < lines.length; i++) {
				const b = blockAt.get(i);
				if (!b) { states.push({ inCode: false, lang: "", fenceOpen: false, fenceClose: false, kind: blockKindOf(lines[i]) }); continue; }
				states.push({ inCode: true, lang: b.lang, fenceOpen: i === b.start, fenceClose: i === b.end, kind: null });
			}
			return states;
		}

		function lineClass(st) {
			if (!st.inCode) return st.kind && st.kind.type === "quote" ? "dsh-cl-quote" : "";
			return "dsh-cl-cline" + (st.fenceOpen ? " dsh-cl-fence-open" : "") + (st.fenceClose ? " dsh-cl-fence-close" : "");
		}

		function lineContent(line, st, cursorLine) {
			if (!st.inCode) return inlineLineContent(line, cursorLine);
			return codeLineContent(line, st.fenceOpen ? "dsh-cl-fence-open" : (st.fenceClose ? "dsh-cl-fence-close" : ""), st.lang, st.fenceOpen, cursorLine);
		}

		/** 段落是否含 chip 投影字符（￼）。 */
		function paraHasChip(line) {
			return String(line || "").indexOf(CHIP_CHAR) !== -1;
		}

		/**
		 * 渲染主体（逐段落，与编辑器段落一一对应）。含 chip 的段落渲染为空占位
		 * （该段落由官方原样显示，KEEP class 恢复——overlay 无法复刻 chip 宽度，
		 * 零错位优先）。
		 */
		function renderInline(src, cursorLine) {
			const lines = String(src || "").split("\n");
			const states = computeBlockStates(lines);
			let out = "";
			for (let i = 0; i < lines.length; i++) {
				if (paraHasChip(lines[i])) {
					out += '<div class="dsh-cl-skip">' + NBSP + "</div>";
					continue;
				}
				const cls = lineClass(states[i]);
				out += '<div' + (cls ? ' class="' + cls + '"' : "") + '>' + lineContent(lines[i], states[i], i === cursorLine) + "</div>";
			}
			return out;
		}

		/** 段落级代码态列表（供编辑器段落打等宽 class；行=段落）。 */
		function codeParaFlags(lines) {
			return computeBlockStates(lines).map((st) => st.inCode);
		}

		// ---------- 焦点行（v0.3.0）：光标/选区行=源码形态，其余行=阅读形态 ----------
		// Obsidian「实时预览」式：编辑哪行哪行显示源码标记，其余行呈现阅读效果
		//（星号隐身、列表圆点化、任务复选框化）。「隐身」只是渲染段 color:transparent，
		// 字符占位天然保留——光标对齐零排版风险。

		/** 投影 offset → 行号（行按 \n 切分；超尾回落最后一行）。 */
		function lineIndexOfOffset(lines, off) {
			let acc = 0;
			for (let i = 0; i < lines.length; i++) {
				const len = lines[i].length + 1;
				if (off < acc + len) return i;
				acc += len;
			}
			return lines.length - 1;
		}

		/**
		 * 源码形态行集合：选区（anchor→focus 区间）覆盖的行。null = 无焦点 →
		 * 全部行阅读形态（输入框只是被看着，纯预览）。表格行/代码围栏行的恒源码
		 * 判定不在这里（与焦点无关，渲染行循环处判）。
		 */
		function computeEditLines(lines, caretA, caretF, focused) {
			if (!focused || (caretA == null && caretF == null)) return null;
			const a = caretA == null ? caretF : caretA;
			const b = caretF == null ? caretA : caretF;
			const lo = lineIndexOfOffset(lines, Math.min(a, b));
			const hi = lineIndexOfOffset(lines, Math.max(a, b));
			const set = new Set();
			for (let i = lo; i <= hi; i++) set.add(i);
			return set;
		}

		/**
		 * 阅读形态的字符段样式变换：标记隐身 / 符号化（paint-only）。
		 * - mk / qmark / hmark → 隐身（阅读视图不显示 ** ` > ##）
		 * - 无序 lmark → 圆点图形；有序（含 dsh-cl-lnum）保留数字
		 * - task → 复选框图形（done 勾选）
		 * - tmark（表格）不经此函数——表格行恒源码
		 */
		function toReadingForm(cls) {
			if (!cls || cls.indexOf("dsh-cl-") !== 0) return cls;
			const marks = cls.split(" ");
			if (marks.some((mark) => mark === "dsh-cl-mk" || mark === "dsh-cl-qmark" || mark === "dsh-cl-hmark"
				|| mark === "dsh-cl-task-prefix" || mark === "dsh-cl-rule")) return cls + " dsh-cl-rd";
			if (marks.includes("dsh-cl-lmark") && !marks.includes("dsh-cl-lnum")) return cls + " dsh-cl-rd dsh-cl-rd-bullet";
			if (marks.includes("dsh-cl-task")) return cls + " dsh-cl-rd dsh-cl-rd-check" + (marks.includes("dsh-cl-task-done") ? " dsh-cl-rd-on" : "");
			return cls;
		}

		// ---------- 字符锚定渲染（v0.2 根治架构） ----------
		// 渲染层不再自己排版：逐字符测量编辑器的真实坐标（Range rect），渲染
		// 字符绝对定位画在同一坐标上。字体/字重/断行/行结构/等宽打点时序/任何
		// 度量维度怎么变，渲染物理跟随编辑器——漂移/抖动/错位从架构上不存在。
		// 这是对「透明编辑器 + overlay 两遍绘制」开环逼近的历史总结：修不胜修
		// 的根因是两套排版引擎各自计算，字符锚定后只剩一套（编辑器）。

		/** 行 HTML → token 序列（复用行内/高亮正则链，DOM 解析嵌套取样式类）。 */
		function tokenizeViaDom(html) {
			const holder = document.createElement("div");
			holder.innerHTML = html;
			const tokens = [];
			const clsOf = (el) => {
				const tag = el.tagName;
				if (tag === "STRONG" || tag === "B") return "dsh-cl-strong";
				if (tag === "EM" || tag === "I") return "dsh-cl-em";
				if (tag === "CODE") return "dsh-cl-cd";
				if (tag === "DEL" || tag === "S") return "dsh-cl-dl";
				if (tag === "A") return "dsh-cl-lk";
				return String(el.className || "");
			};
			const walk = (el, cls) => {
				for (const n of Array.prototype.slice.call(el.childNodes)) {
					if (n.nodeType === Node.TEXT_NODE) {
						if (n.nodeValue) tokens.push({ text: n.nodeValue, cls: cls || "" });
					} else if (n.nodeType === Node.ELEMENT_NODE && n.className !== "dsh-cl-lang") {
						const own = clsOf(n);
						walk(n, cls && own ? cls + " " + own : cls || own);
					}
				}
			};
			walk(holder, "");
			return tokens;
		}

		/**
		 * 逐行逐字符测量编辑器 rect（v0.2.17 起行级缓存）。返回 lineChars[行] =
		 * [{off(行内偏移), x, y, w, h, voff(可见序，\\r 不占位)}]；chip 行返回空数组
		 * （其所在行整段降级官方显示，测量数据无消费方——原版也测了但没人用）。
		 *
		 * x/y 均相对于绘制层。窗口、滚动区和绘制层一起平移时，无须更新这些坐标。
		 * 缓存（打字路径的核心优化：200 行文档全量测量 ≈3000 次 getBoundingClientRect
		 * ≈30-60ms/帧，实测打字掉到 6fps）：行的字符 rect 只依赖「行文本 + 行起点 +
		 * 字体 + 容器几何」。key = 行文本；布局代（字体栈/容器几何/主题）变化时整体
		 * 作废。命中后仍验证行首字符的 x/y——前面的行折行数变化会平移本行起点（文本
		 * 没变位置变了），验证不过就重测该行。验证成本 1 次 rect/行（300 行文档从
		 * 3000 次测量降到 ~300 次）。同文本多行（空行/重复行）共享 key 互相顶替 →
		 * 各自全测，无害。
		 */
		function measureAnchorChars(anchors, lineCount, cache, layoutGen, firstDiff, origin) {
			const useCache = !!(cache && layoutGen);
			if (useCache && cache.gen !== layoutGen) { cache.gen = layoutGen; cache.entries.length = 0; cache.prevLines = []; }
			const range = document.createRange();
			// 第一遍（零测量）：把锚流切成分段的「行」（seg = 文本节点内的字符区间），
			// 同时拼出行文本（缓存 key）。行边界 = br/para 锚 + 文本节点内字面 \n。
			const rows = [[]];
			const texts = [""];
			let off = 0; // 行内投影偏移（与原版语义一致：字面 \n 后 = 0 - i - 1，使行内后续字符 off 归零）
			for (const a of anchors) {
				if (a.kind === "br" || a.kind === "para") { rows.push([]); texts.push(""); off = 0; continue; }
				if (a.kind === "chip") { off++; texts[texts.length - 1] += "￼"; continue; }
				const node = a.node;
				if (!node || node.nodeType !== Node.TEXT_NODE) { continue; }
				const len = node.nodeValue.length;
				let segStart = 0;
				for (let i = 0; i < len; i++) {
					// 字面 \n 推进行号（与 src.split("\n") 行边界一致——粘贴大段文本正是
					// 「单节点含字面 \n」形态，不推进会 chars 全记第 0 行 → 渲染段全空）。
					if (node.nodeValue.charCodeAt(i) === 10) {
						if (segStart < i) {
							rows[rows.length - 1].push({ node, from: segStart, to: i, base: off + segStart });
							texts[texts.length - 1] += node.nodeValue.slice(segStart, i);
						}
						rows.push([]); texts.push(""); off = 0 - i - 1; segStart = i + 1;
					}
				}
				if (segStart < len) {
					rows[rows.length - 1].push({ node, from: segStart, to: len, base: off + segStart });
					texts[texts.length - 1] += node.nodeValue.slice(segStart);
				}
				off += len;
			}
			// 第二遍（v0.4.0 按行号条目 + x/y 拆分验证 + dy 重定基 + firstDiff 短路）：
			// - firstDiff 之上的行：文本未变且其上布局未变 → 直接用缓存（零测量）
			// - 文本同的行：只验证行首 x（左对齐下 x 恒定）；x 过而 y 偏 = 整行平移
			//   （上游折行数变化），缓存数组就地 +dy 重定基（精确，无逐字符重测）
			// - x 也偏 = 重折行/字体变 → 全行重测回填
			// 旧「全文本 Map + x/y 双验证」对 y 平移必失败（打字改折行时下游全量重测，
			// 正是 longTask 主力），且同文本多行互相顶替（重复行每帧全测）——按行号
			// 索引一并消除。条目长度 = 行数，自然收缩，无需旧的上限防泄漏。
			const entries = useCache ? cache.entries : null;
			const lineChars = [];
			for (let li = 0; li < lineCount; li++) {
				const row = li < rows.length ? rows[li] : null;
				const text = li < texts.length ? texts[li] : null;
				const e = entries ? entries[li] : null;
				let chars = null;
				if (e && e.text === text) {
					if (!e.chars.length || li < firstDiff) {
						chars = e.chars; // 空行无可测；firstDiff 之上布局必未变，零验证
					} else {
						const s0 = row && row[0];
						if (s0) {
							try {
								range.setStart(s0.node, s0.from);
								range.setEnd(s0.node, s0.from + 1);
								const pr = range.getBoundingClientRect();
								if (pr && Math.abs(pr.left - origin.left - e.chars[0].x) < 0.5) {
									const dy = pr.top - origin.top - e.chars[0].y;
									if (Math.abs(dy) < 0.5) {
										chars = e.chars;
									} else if (Math.abs(dy) < 64) {
										for (const c of e.chars) c.y += dy; // 整行平移：y 重定基
										chars = e.chars;
									}
									// dy 超界（异常跳变，如切会话残留）→ 视为 miss 全行重测
								}
							} catch (err) { /* 验证失败 → 全行重测 */ }
						}
					}
				}
				if (!chars) {
					chars = [];
					if (row) {
						// 逐段容错：批量编辑期间 DOM 可能正被 Lexical 重建，个别节点测量
						// 抛错时跳过该段（下一轮渲染自愈），不让整个渲染中断。
						for (const seg of row) {
							try {
								const mono = seg.node.parentElement.classList.contains(MONO);
								for (let i = seg.from; i < seg.to; i++) {
									range.setStart(seg.node, i);
									range.setEnd(seg.node, i + 1);
									const r = range.getBoundingClientRect();
									if (r) chars.push({ off: seg.base + i - seg.from, x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height, mono });
								}
							} catch (err) { /* 跳过该段 */ }
						}
					}
					if (entries) entries[li] = { text, chars };
				}
				lineChars.push(chars);
			}
			if (entries && entries.length > lineCount) entries.length = lineCount;
			if (cache) cache.prevLines = texts.slice(0, lineCount);
			return lineChars;
		}

		/** 字符锚定渲染主入口（v0.4.0 行级差量）：overlay = 背景层 + 每行容器。
		 * 行容器承担定位（left/top = 行首字符的 ov 相对坐标），段坐标改为相对行首
		 * ——行 HTML 与绝对位置解耦：上游折行变化引起的 y 平移退化为每行一次
		 * style.top 写（零重建零重测）；行文本与形态未变则行 HTML 直接复用（正则
		 * 链、tokenizeViaDom、innerHTML 解析全跳过）。打字稳态只重写光标行 1-2 行，
		 * 光标跨行只重写新旧两行，成本与文档长度解耦（firstDiff 之上整体短路）。 */
		function renderCharOverlay(ov, input, anchors, lines, states, refs, cache, layoutGen, editSet) {
			// ===== 骨架守卫：ov 被清空过（fallbackToOfficial / !editable 分支 / 官方
			// 重挂）时 bglayer 不在 → 重建骨架并整体失效行缓存（rowEls 已随 ov 清空
			// 失联，entries 的 HTML/坐标签名一并作废）。
			let bgWrap = ov.querySelector(":scope > .dsh-cl-bglayer");
			if (!bgWrap) {
				ov.textContent = "";
				bgWrap = document.createElement("div");
				bgWrap.className = "dsh-cl-bglayer";
				ov.appendChild(bgWrap);
				cache.entries.length = 0;
				cache.prevLines = [];
				cache.rowEls = [];
			}
			const ovRect = ov.getBoundingClientRect();
			const segLineHeight = getComputedStyle(ov).lineHeight; // 段定位的 half-leading 修正用
			// 前缀相同行的缓存使用绘制层局部坐标，滚动后仍可复用。
			let firstDiff = 0;
			if (cache.gen === layoutGen) {
				while (firstDiff < lines.length && cache.prevLines[firstDiff] === lines[firstDiff]) firstDiff++;
			}
			const lineChars = measureAnchorChars(anchors, lines.length, cache, layoutGen, firstDiff, ovRect);
			// 容器内容区（块背景的水平范围——统一宽度消灭按行宽的锯齿）
			const inpRect = input.getBoundingClientRect();
			const ics = getComputedStyle(input);
			const pl = parseFloat(ics.paddingLeft) || 0, pr = parseFloat(ics.paddingRight) || 0;
			const contentLeft = inpRect.left - ovRect.left + pl - 12;
			const contentW = inpRect.width - pl - pr + 24;
			// 每行在投影文本中的起始 offset（refs 区间按绝对 offset 匹配字符）
			const lineStarts = [];
			let lineAcc = 0;
			for (const l of lines) { lineStarts.push(lineAcc); lineAcc += l.length + 1; }
			// ===== 块级背景（代码块整块一个矩形：垂直无缝；引用段同理） =====
			// 逐行画背景会按行内容宽度锯齿 + 行间露缝——聚合到块级：从块首行首字符顶
			// 到块末行末字符底 ±2.5px，水平取容器内容宽。块内空行天然被矩形覆盖。
			// v0.4.0：bgOut 串拼进 bglayer，串本身即签名——变了才写 innerHTML。
			let bgOut = "";
			const blockBgDone = new Set();
			const verticalPad = 2.5;
			for (let li = 0; li < lines.length; li++) {
				const st = states[li];
				if (!st.inCode || blockBgDone.has(li)) continue;
				// 找块尾（连续 inCode 段的最后一行）
				let end = li;
				while (!states[end].fenceClose && end + 1 < lines.length && states[end + 1].inCode) end++;
				let top = Infinity, bottom = -Infinity;
				for (let k = li; k <= end; k++) {
					for (const c of lineChars[k]) { if (c.y < top) top = c.y; if (c.y + c.h > bottom) bottom = c.y + c.h; }
				}
				if (top === Infinity) { // 整块无字符（空块）——跳过
					for (let k = li; k <= end; k++) blockBgDone.add(k);
					continue;
				}
				const cls = "dsh-cl-bg" + (st.fenceOpen ? " dsh-cl-bg-open" : "") + (states[end].fenceClose ? " dsh-cl-bg-close" : "");
				bgOut += '<div class="' + cls + '" style="left:' + contentLeft + "px;top:" + (top - verticalPad) + "px;width:" + contentW + "px;height:" + (bottom - top + verticalPad * 2) + 'px"></div>';
				if (st.fenceOpen && st.lang) bgOut += '<span class="dsh-cl-lang" style="top:' + (top + 2) + 'px">' + escapeHtml(st.lang) + "</span>";
				for (let k = li; k <= end; k++) blockBgDone.add(k);
			}
			// 引用段（连续 quote 行聚合一个背景）
			const quoteBgDone = new Set();
			for (let li = 0; li < lines.length; li++) {
				const st = states[li];
				if (!st.kind || st.kind.type !== "quote" || quoteBgDone.has(li)) continue;
				let end = li;
				while (end + 1 < lines.length && states[end + 1].kind && states[end + 1].kind.type === "quote" && !paraHasChip(lines[end + 1])) end++;
				let top = Infinity, bottom = -Infinity;
				for (let k = li; k <= end; k++) {
					for (const c of lineChars[k]) { if (c.y < top) top = c.y; if (c.y + c.h > bottom) bottom = c.y + c.h; }
				}
				if (top !== Infinity) bgOut += '<div class="dsh-cl-qbg" style="left:' + contentLeft + "px;top:" + (top - verticalPad) + "px;width:" + contentW + "px;height:" + (bottom - top + verticalPad * 2) + 'px"></div>';
				for (let k = li; k <= end; k++) quoteBgDone.add(k);
			}
			for (let li = 0; li < lines.length; li++) {
				const kind = states[li].kind;
				const first = lineChars[li][0];
				if (!kind || kind.type !== "rule" || !first || (editSet && editSet.has(li))) continue;
				bgOut += '<div class="dsh-cl-rule-line" style="left:' + (contentLeft + 12) +
					"px;top:" + (first.y + first.h / 2) + "px;width:" + (contentW - 24) + 'px"></div>';
			}
			if (bgWrap.__dshClSig !== bgOut) { bgWrap.innerHTML = bgOut; bgWrap.__dshClSig = bgOut; }
			// ===== 行容器差量 =====
			const rows = cache.rowEls || (cache.rowEls = []);
			for (let li = 0; li < lines.length; li++) {
				const line = lines[li];
				const st = states[li];
				const chars = lineChars[li];
				// 行形态签名（内容层，无坐标）：state + 有效源码位 + refs 裁剪。
				// 有效源码位必须含 alwaysSrc（表格/围栏行恒源码）——光标扫过它们不重建。
				const alwaysSrc = (st.kind && st.kind.type === "table") || st.fenceOpen || st.fenceClose;
				const srcBit = alwaysSrc || (editSet && editSet.has(li)) ? "s" : "r";
				let refMask = "";
				if (refs.length) {
					const ls = lineStarts[li] || 0, le = ls + line.length, parts = [];
					for (const r of refs) if (r.end > ls && r.start < le) parts.push((Math.max(r.start, ls) - ls) + ":" + (Math.min(r.end, le) - ls));
					refMask = parts.join(",");
				}
				const sig = stateKey(st) + "\u0001" + srcBit + "\u0001" + refMask;
				const e = cache.entries[li];
				if (!e || e.text !== line || e.sig !== sig) {
					// 空行/chip 行 → 空容器（chip 行官方原样 KEEP；空行背景由块级矩形覆盖）
					cache.entries[li] = { text: line, chars, sig, html: buildRowHtml(line, st, chars, srcBit === "s", refs, lineStarts[li] || 0, segLineHeight) };
				}
				const entry = cache.entries[li];
				// DOM 槽位（按行号对齐；增长尾部 append 保文档序）
				let rowEl = rows[li];
				if (!rowEl || !rowEl.isConnected || rowEl.parentElement !== ov) {
					rowEl = document.createElement("div");
					rowEl.className = "dsh-cl-row";
					rowEl.dataset.li = String(li);
					ov.appendChild(rowEl);
					rows[li] = rowEl;
				}
				if (rowEl.__dshClHtml !== entry.html) { rowEl.innerHTML = entry.html; rowEl.__dshClHtml = entry.html; }
				// 位置（行首字符 ov 相对坐标；firstDiff 之上布局未变跳过）
				if (li >= firstDiff && chars.length) {
					const c0 = chars[0];
					const pos = c0.x + "," + c0.y;
					if (rowEl.__dshClPos !== pos) {
						rowEl.style.left = c0.x + "px";
						rowEl.style.top = c0.y + "px";
						rowEl.__dshClPos = pos;
					}
				}
			}
			while (rows.length > lines.length) rows.pop().remove();
			// DOM 序校正：确保 bglayer 之后按行序排列——querySelectorAll 返回文档序
			// （INV-4 断言依赖），中途行重建 + 首尾行残留的稀疏场景会乱序，逐位拉回。
			const kids = ov.children;
			for (let i = 1; i <= rows.length; i++) {
				if (kids[i] !== rows[i - 1]) ov.insertBefore(rows[i - 1], kids[i] || null);
			}
			cache.prevLines = lines.slice();
		}

		/** 单行 → 段 HTML（v0.4.0 从 renderCharOverlay 抽取）。段坐标相对行首字符 c0
		 * （行容器承担绝对定位）——同行文本在同字体同宽下段相对布局恒定，行 HTML
		 * 可跨「y 平移」复用。合段/半行距/refs 染色/阅读态逻辑与旧版逐字一致。 */
		function buildRowHtml(line, st, chars, isSrc, refs, lineStart, segLineHeight) {
			if (!chars.length || paraHasChip(line)) return "";
			// 行字符的样式 token（HTML 复用既有正则链 → DOM 解析）
			let html;
			if (st.inCode) html = codeLineContent(line, st.fenceOpen ? "dsh-cl-fence-open" : (st.fenceClose ? "dsh-cl-fence-close" : ""), st.lang, false, -2);
			else html = inlineLineContent(line, null);
			const tokens = tokenizeViaDom(html);
			// token → 每字符样式类（token 文本流 = 源文字符流，mk 占位保证逐字符对应）
			const charCls = new Array(chars.length).fill("");
			let ci = 0;
			for (const tk of tokens) {
				const tl = tk.text.length;
				for (let k = 0; k < tl && ci < chars.length; k++, ci++) charCls[ci] = tk.cls;
			}
			// 焦点行（v0.3.0）：非编辑行 → 阅读形态（标记隐身/符号化）。isSrc 已含
			// 「表格行与代码围栏行恒源码」（竖线/围栏是编辑结构，不随光标离开而阅读化）。
			if (!isSrc) {
				for (let k = 0; k < charCls.length; k++) charCls[k] = toReadingForm(charCls[k]);
			}
			// 官方文本引用装饰（/ 命令、技能名）→ 引用色。编辑器文字透明，官方给
			// 装饰 span 的 color 看不见；按投影区间在渲染层补上同一主题色。
			if (refs.length) {
				for (let k = 0; k < chars.length; k++) {
					const abs = lineStart + chars[k].off;
					for (const r of refs) {
						if (abs >= r.start && abs < r.end) {
							charCls[k] = (charCls[k] ? charCls[k] + " " : "") + "dsh-cl-ref";
							break;
						}
					}
				}
			}
			// 合并「同样式 + 同视觉行 + 横向连续」的字符成段（段内浏览器排版同字体零差）。
			// 段定位必须用「行盒顶」而非「字形盒顶」：段内字符随段自身行盒排版，
			// 字形顶 = 段top + half-leading((行高-字形高)/2)。段内其余字符的相对排布
			// 与编辑器同构（同字体同行高同基线规则），首字符对齐即全段对齐。
			const segLineH = parseFloat(segLineHeight) || 0;
			const c0 = chars[0];
			let out = "";
			let segStart = 0;
			const flush = (endExclusive) => {
				const s = chars[segStart];
				let text = "";
				// 段 text 剔除 \r：CRLF 粘贴的行尾 \r 在段内（white-space:pre）会被当
				// 真换行——段盒凭空多撑一行。编辑器把 \r 当换行语义的一部分（0 宽
				// 不可见），渲染侧同样零宽处理＝直接不画。
				for (let k = segStart; k < endExclusive; k++) {
					const ch = line.charAt(chars[k].off);
					if (ch !== "\r") text += ch;
				}
				if (!text) { segStart = endExclusive; return; } // 整段全 \r：无可视字符，不输出空段
				const cls = charCls[segStart] + (s.mono ? " dsh-cl-codefont" : "");
				const half = segLineH > s.h ? (segLineH - s.h) / 2 : 0;
				out += '<span class="dsh-cl-c' + (cls ? " " + cls : "") + '" style="left:' + (s.x - c0.x) + "px;top:" + (s.y - c0.y - half) + 'px">' + escapeHtml(text) + "</span>";
				segStart = endExclusive;
			};
			for (let i = 1; i <= chars.length; i++) {
				const cont = i < chars.length
					&& charCls[i] === charCls[segStart]
					&& chars[i].mono === chars[segStart].mono
					&& Math.abs(chars[i].y - chars[segStart].y) < 2
					&& (chars[i].x - (chars[i - 1].x + chars[i - 1].w)) < 1.5;
				if (!cont) flush(i);
			}
			return out;
		}
		//#endregion

		//#region dsh-composer-live: 字体合成 / 判定函数（与旧版同源）
		const CJK_FONT_HINTS = ["cjk", "yahei", "pingfang", "hiragino", "simsun", "simhei",
			"kaiti", "fangsong", "heiti", "songti", "dengxian", "zenhei", "wqy", "wenkai",
			"lxgw", "sarasa", "noto sans sc", "noto serif sc", "source han", "misans", "nf cn",
			"harmonyos", "honor sans", "oppo sans", "smiley", "hyqihei", "hywenhei",
			"jinghua", "fz", " han", "sans sc", "serif sc"];
		const GENERIC_FAMILIES = new Set(["monospace", "serif", "sans-serif", "cursive",
			"fantasy", "system-ui", "ui-monospace", "ui-serif", "ui-sans-serif",
			"ui-rounded", "math", "emoji", "fangsong", "inherit", "initial"]);
		function buildCodeFont(codeStack, uiStack) {
			const parts = String(codeStack || "").split(",").map((s) => s.trim()).filter(Boolean);
			const kept = parts.filter((p) => {
				const bare = p.replace(/^["']+|["']+$/g, "").trim().toLowerCase();
				if (GENERIC_FAMILIES.has(bare)) return false;
				return !CJK_FONT_HINTS.some((h) => bare.includes(h));
			});
			const ui = String(uiStack || "").trim();
			return (kept.length ? kept.join(", ") + ", " : "") + ui;
		}

		function decideWrapAction(value, selStart, selEnd, kind) {
			const s = selStart == null ? 0 : selStart;
			const e = selEnd == null ? s : selEnd;
			const sel = String(value || "").slice(s, e);
			const pairs = {
				bold: ["**", "**"],
				italic: ["*", "*"],
				code: ["`", "`"],
				link: ["[", "](url)"],
				list: null,
				block: null
			};
			if (kind === "list") {
				const before = String(value || "").slice(0, s);
				const lineStart = before.lastIndexOf("\n") + 1;
				if (String(value || "").slice(lineStart, lineStart + 2) === "- ") return null;
				return { insert: "- ", cursorStart: s + 2, cursorEnd: s + 2, at: lineStart };
			}
			if (kind === "block") {
				const after = String(value || "").slice(e);
				const fence = fenceForContent(sel);
				const insert = fence + "\n" + sel + "\n" + fence + (after && !after.startsWith("\n") ? "\n" : "");
				const cursorStart = s + fence.length + 1;
				return { insert: insert, cursorStart, cursorEnd: cursorStart + sel.length };
			}
			const pair = pairs[kind];
			if (!pair) return null;
			const insert = pair[0] + sel + pair[1];
			if (!sel) {
				const c = s + pair[0].length;
				return { insert: insert, cursorStart: c, cursorEnd: c };
			}
			return { insert: insert, cursorStart: s, cursorEnd: s + insert.length };
		}

		const LIST_RE = /^(\s*)([-*+]|(\d{1,9})([.)]))(\s+)/;
		/** 引用行前缀（缩进 + > + 可选空白；`>text` 无空格也认——CommonMark 语义）。 */
		const QUOTE_RE = /^(\s*)(>)(\s*)/;

		function fenceForContent(text) {
			let length = 3;
			for (const line of text.split("\n")) {
				const fence = parseFenceLine(line);
				if (fence && fence.marker[0] === "`" && !fence.lang) length = Math.max(length, fence.marker.length + 1);
			}
			return "`".repeat(length);
		}

		function decideKeyAction(value, pos, key, mods) {
			if (key === "Enter") {
				// 围栏行上的 Enter（含 Shift+Enter）：自动补全完整代码块——
				// 块内空行（光标落点）+ 闭合围栏 + 块后空行（↓ 跳出落点）。
				// Shift+Enter 原语义是官方换行，在围栏行上替换为补全（用户流：
				// 输入 ``` 后 Shift+Enter → 出现封闭代码块）；无 Shift 的 Enter
				// 原语义是发送，拦截防误发并同样补全。
				const before = String(value).slice(0, pos);
				const lineStart = before.lastIndexOf("\n") + 1;
				const linesBefore = before.split("\n");
				const lineIndex = linesBefore.length - 1;
				const block = codeBlockAtLine(String(value).split("\n"), lineIndex);
				if (block && (block.end != null || block.start < lineIndex)) return null;
				const m = parseFenceLine(before.slice(lineStart));
				if (!m) {
					// 表格首行行尾的 Enter（含 Shift+Enter）：自动补分隔行 + 空行，
					// 光标落空行（继续打表体）。只认首尾包夹形态（|列A|列B|），且下一
					// 行已是分隔行时不重复补（防连按 Enter 反复插入）。
					const tv = String(value);
					const tnl = tv.indexOf("\n", lineStart);
					const tEnd = tnl === -1 ? tv.length : tnl;
					const tbl = tv.slice(lineStart, tEnd).match(/^\s*\|(.+)\|\s*$/);
					if (tbl && tbl[1].indexOf("|") !== -1 && pos === tEnd) {
						const nextNl = tv.indexOf("\n", tEnd + 1); // 从行尾+1 搜（tEnd 处本身就是 \n）
						const nextLine = tv.slice(tEnd + 1, nextNl === -1 ? tv.length : nextNl);
						if (!/^\s*\|[-\s|:]*-{3,}/.test(nextLine)) {
							const cols = tbl[1].split("|").length;
							const sep = "\n|" + "---|".repeat(cols) + "\n";
							return { type: "table-sep", insert: sep, cursor: pos + sep.length };
						}
					}
					// 列表行尾的 Enter（含 Shift+Enter）：自动续项（无序保持符号、
					// 有序递增编号、缩进保留）。空列表项（只有标记没内容）上按 →
					// 退出列表：删除行首标记，行原地变普通行（两次 Shift+Enter
					// 即结束列表的流：第一次续出空项，第二次退出）。光标不在行尾
					// 时放行官方（本行内普通换行，不做拆项）。
					const text = String(value);
					const nlIdx = text.indexOf("\n", lineStart);
					const lineEnd = nlIdx === -1 ? text.length : nlIdx;
					const curLine = text.slice(lineStart, lineEnd);
					const lm = curLine.match(LIST_RE);
					if (lm && pos === lineEnd) {
						const rest = curLine.slice(lm[0].length);
						if (rest.trim() === "") {
							// 空项退出：删除「缩进+标记+空白」，光标落行首
							return { type: "list-exit", rangeStart: lineStart, rangeEnd: lineStart + lm[0].length, cursor: lineStart };
						}
						const mark = lm[2];
						const nextMark = lm[3] ? String(parseInt(lm[3], 10) + 1) + lm[4] : mark;
						const prefix = lm[1] + nextMark + " ";
						return { type: "list", insert: "\n" + prefix, cursor: pos + 1 + prefix.length };
					}
					// 引用行尾的 Enter（含 Shift+Enter）：自动续「> 」前缀（与列表续项
					// 同款交互——两次 Shift+Enter 结束引用：第一次续出空引用行、第二次
					// 退出变普通行）。光标不在行尾放行官方。
					const qm = curLine.match(QUOTE_RE);
					if (qm && pos === lineEnd) {
						if (curLine.slice(qm[0].length).trim() === "") {
							// 空引用项退出：删除「缩进+>+空白」，光标落行首
							return { type: "list-exit", rangeStart: lineStart, rangeEnd: lineStart + qm[0].length, cursor: lineStart };
						}
						const qprefix = qm[1] + "> ";
						return { type: "list", insert: "\n" + qprefix, cursor: pos + 1 + qprefix.length };
					}
					return null;
				}
				const insert = "\n\n" + m.indent + m.marker + "\n";
				return { type: "fence", insert: insert, cursor: pos + 1 };
			}
			if (key === "ArrowDown" && !mods.shift && !mods.ctrl && !mods.alt && !mods.meta) {
				// 代码块内最后一个内容行按 ↓：直接跳出（光标落到闭合围栏后的行首），
				// 免去逐行穿越闭合围栏。仅已闭合块；未闭合（EOF 收尾）放行官方。
				const text = String(value);
				const s = Math.max(0, Math.min(pos == null ? 0 : pos, text.length));
				const lines = text.split("\n");
				const cur = text.slice(0, s).split("\n").length - 1;
				const block = codeBlockAtLine(lines, cur);
				if (!isCodeContent(block, cur) || block.end !== cur + 1) return null;
				let off = 0;
				for (let i = 0; i <= cur + 1; i++) off += lines[i].length + 1;
				return { type: "jumpout", cursor: off };
			}
			if (key === "Tab" && !mods.ctrl && !mods.alt && !mods.meta) {
				// Tab 缩进体系（v0.2.9）：全部拦截——浏览器默认 Tab 会把焦点切出输入框。
				// - 代码块内：光标处插两空格（既有行为）
				// - 光标在列表/引用「标记头」内或行首空白区：行首插两空格（嵌套列表/引用
				//   ——列表续项后光标恰在标记后，Tab 即缩进成子列表）
				// - 其余（行中间）：光标处插两空格
				// - Shift+Tab：行首删最多 2 个空白（反缩进）；无缩进可删则只吞按键
				const lines = String(value).slice(0, pos).split("\n");
				const lineIndex = lines.length - 1;
				const curLine = lines[lineIndex];
				const lineStart = pos - curLine.length;
				if (isCodeContent(codeBlockAtLine(String(value).split("\n"), lineIndex), lineIndex)) {
					return { type: "indent", insert: "  " };
				}
				// 反缩进/标记头判定用「完整行」（光标前缀在光标处行首时是空串）
				const text = String(value);
				const nlIdx = text.indexOf("\n", lineStart);
				const fullLine = text.slice(lineStart, nlIdx === -1 ? text.length : nlIdx);
				if (mods.shift) {
					const rm = /^[ \t]{1,2}/.exec(fullLine);
					if (rm) return { type: "outdent", rangeStart: lineStart, rangeEnd: lineStart + rm[0].length };
					return { type: "tab-noop" };
				}
				const hm = fullLine.match(LIST_RE) || fullLine.match(QUOTE_RE);
				const headEnd = hm ? hm[0].length : (/^\s*/.exec(fullLine) || [""])[0].length;
				if (pos - lineStart <= headEnd) {
					return { type: "indent-at", at: lineStart, cursor: pos + 2 };
				}
				return { type: "indent", insert: "  " };
			}
			return null;
		}

		/**
		 * 选区跨行时的 Tab/Shift+Tab：整块每行行首 ±2 空格（空行不缩进）。
		 * 返回 block-indent（整块替换，选区恢复为新块）；
		 * Shift+Tab 无可删缩进 → tab-noop（吞键防焦点跳）；
		 * Tab 空行块 → 退化为 indent（选区替换为两空格，行内 Tab 语义）。
		 */
		function decideTabBlock(value, from, to, shift) {
			const text = String(value);
			let a = Math.max(0, Math.min(from, to));
			let b = Math.min(Math.max(from, to), text.length);
			a = Math.min(a, text.length);
			const lineStartA = text.lastIndexOf("\n", Math.max(0, a - 1)) + 1;
			const lastNl = text.indexOf("\n", b);
			const blockEnd = lastNl === -1 ? text.length : lastNl;
			const blockLines = text.slice(lineStartA, blockEnd).split("\n");
			const newLines = blockLines.map((l) => (shift ? l.replace(/^[ \t]{1,2}/, "") : (l.trim() === "" ? l : "  " + l)));
			const changed = newLines.some((l, i) => l !== blockLines[i]);
			if (shift && !changed) return { type: "tab-noop" };
			if (!shift && !changed) return { type: "indent", insert: "  " };
			const insert = newLines.join("\n");
			return { type: "block-indent", rangeStart: lineStartA, rangeEnd: blockEnd, insert, selStart: lineStartA, selEnd: lineStartA + insert.length };
		}

		function spanHit(line, col, re, preGroup) {
			re.lastIndex = 0;
			let m;
			while ((m = re.exec(line))) {
				const s = m.index + (preGroup ? m[1].length : 0);
				if (col >= s && col <= m.index + m[0].length) return true;
			}
			return false;
		}

		function decideActiveMarks(value, pos) {
			const text = String(value || "");
			const s = Math.max(0, Math.min(pos == null ? 0 : pos, text.length));
			if (isCursorInCodeBlock(text, s)) return ["block"];
			const before = text.slice(0, s);
			const lineStart = before.lastIndexOf("\n") + 1;
			const nl = text.slice(s).indexOf("\n");
			const lineEnd = nl === -1 ? text.length : s + nl;
			const line = text.slice(lineStart, lineEnd);
			const col = s - lineStart;
			const marks = [];
			if (spanHit(line, col, /(^|[^`])`([^`]+)`(?!`)/g, true)) marks.push("code");
			if (spanHit(line, col, /\*\*([^*]+)\*\*/g, false)) marks.push("bold");
			else if (spanHit(line, col, /(^|[^*])\*([^*\s][^*]*)\*(?!\*)/g, true)) marks.push("italic");
			if (/^\s{0,3}([-*+]|\d+[.)])\s+/.test(line)) marks.push("list");
			return marks;
		}

		function isCursorInCodeBlock(value, pos) {
			const text = String(value || "");
			const s = Math.max(0, Math.min(pos == null ? 0 : pos, text.length));
			const lines = text.split("\n");
			const lineIndex = lineIndexOfOffset(lines, s);
			return isCodeContent(codeBlockAtLine(lines, lineIndex), lineIndex);
		}

		function decidePasteWrap(value, pos, pasted) {
			const text = String(pasted || "");
			if (!text) return null;
			const lines = text.split("\n");
			if (lines.length <= PASTE_WRAP_MAX_LINES && text.length <= PASTE_WRAP_MAX_CHARS) return null;
			const language = guessLang(text);
			if (!language || lines.some(parseFenceLine)) return null;
			// 语言标签只需要一处线索。自动包围栏会改变整段草稿，需要多行证据。
			const nonEmpty = lines.filter((line) => line.trim());
			if (language !== "json" && nonEmpty.filter((line) => guessLang(line)
				|| /[;{}]\s*$|^\s*}[,;]?\s*$/.test(line)).length * 3 < nonEmpty.length) return null;
			const draft = String(value || "").split("\n");
			if (codeBlockAtLine(draft, lineIndexOfOffset(draft, pos ?? 0))) return null;
			const before = String(value || "").slice(0, pos == null ? 0 : pos);
			const pad = before && !before.endsWith("\n") ? "\n" : "";
			return { insert: pad + "```\n" + text + "\n```\n", pad: pad, lines: lines.length };
		}

		// v0.2.18 引用行多行粘贴续前缀（Typora 同款行为）：光标在引用行（> 开头）
		// 且粘贴多行纯文本时，从第二行起每行补 "> " 前缀并入引用块。防误伤四条：
		// ①单行粘贴不动（接在当前行后无需前缀）；②粘贴内容本身已是引用块
		// （非空行全部带 >）不动——避免双重前缀；③混合内容只给不带 > 的行补
		// （保留嵌套引用 >> 与用户已有前缀形态）；④**第一行永远原样**——它接在
		// 光标处并入当前引用段落（当前行行首已有前缀，给它再加会落在行中间）。
		// 空行补裸 ">"（无尾随空格）。与 decidePasteWrap 的优先级：引用分支先判
		// ——引用语境里粘贴大段代码也续前缀（语境优先），撤销后可用工具栏手动包。
		function decideQuotePaste(value, pos, pasted) {
			const text = String(pasted || "");
			if (!text || text.indexOf("\n") < 0) return null;
			if (isCursorInCodeBlock(value, pos)) return null;
			const lines = text.split(/\r?\n/);
			if (lines.length < 2) return null;
			const nonEmpty = lines.filter((l) => l.trim());
			if (!nonEmpty.length) return null;
			if (nonEmpty.every((l) => /^\s*>/.test(l))) return null;
			const before = String(value || "").slice(0, pos == null ? 0 : pos);
			const beforeLines = before.split("\n");
			const curLine = beforeLines[beforeLines.length - 1];
			if (!/^\s*>/.test(curLine)) return null;
			const insert = lines.map((l, i) => (i === 0 || /^\s*>/.test(l) ? l : (l.trim() ? "> " + l : ">"))).join("\n");
			return { insert: insert, lines: lines.length };
		}

	//#endregion
	//#region dsh-composer-live: 富文本粘贴转 Markdown（v0.5.0）
		/** 决策树（竞品 paste-decision 同款语义，ChatGPT 2026-08 官方行为对齐）：
		 * 剪贴板带文件（图片）→ 原生（官方附件管线）；Ctrl/Cmd+Shift+V 后 1 秒内的
		 * 粘贴 → 原生（用户明确要无格式粘贴——paste 事件不带修饰键状态，靠 keydown
		 * 时间窗判定）；无 text/html 或转换没有增益 → 原生；其余 → 转换为 Markdown。 */
		const PLAIN_PASTE_WINDOW_MS = 1000;

		// DSH 复制的引用在 HTML 中只有外壳。引用值永远取自可见的纯文本，
		// HTML 只用于核对位置，不能从 HTML 属性导入路径、会话 ID 或节点对象。
		const SESSION_TOKEN = /@\[((?:\\.|[^\\\]])*)\]\(dsh-session:([A-Za-z0-9_-]+)\)/y;

		function referenceFields(token, session) {
			if (!token.startsWith("@") || /[\x00-\x1f\x7f-\x9f\uFFFC]/.test(token)) return null;
			const fields = { source: "reference", ref: token, clipboardText: token };
			if (session) {
				try {
					const encoded = session[2].replace(/-/g, "+").replace(/_/g, "/");
					const bytes = atob(encoded);
					if (btoa(bytes).replace(/=+$/, "") !== encoded) return null;
					const json = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes, c => c.charCodeAt(0)));
					const id = JSON.parse(json);
					if (typeof id !== "string" || !id || JSON.stringify(id) !== json) return null;
				} catch { return null; }
				return { ...fields, label: session[1].replace(/\\(.)/g, "$1"), appearance: "session" };
			}
			if (/dsh-session:/i.test(token)) return null;
			// 文件路径有空白时 DSH 使用双引号。目录补全允许末尾的引号保持打开。
			const quoted = token.startsWith('@"');
			const path = quoted ? token.slice(2).replace(/"$/, "") : token.slice(1);
			if (!path || path.includes('"') || (!quoted && /\s/.test(path))
				|| (quoted && !token.endsWith('"') && !path.endsWith("/"))) return null;
			const folder = path.endsWith("/");
			const name = path.replace(/\/$/, "").split(/[\\/]/).pop();
			if (!name) return null;
			return { ...fields, label: name + (folder ? "/" : ""), appearance: folder ? "folder" : "file" };
		}

		// HTML 中每个引用占一格。前后正文必须与纯文本逐字相符，避免把正文里
		// 手写的 @、邮箱或同名文件认成引用。任意一处无法对齐就整段交给 DSH。
		function referenceParts(plain, gaps) {
			const text = plain.replace(/\r\n?/g, "\n");
			if (gaps.length < 2 || !text.startsWith(gaps[0]) || text.includes(CHIP_CHAR)) return null;
			const parts = [];
			let at = gaps[0].length;
			if (at) parts.push(gaps[0]);
			for (let i = 1; i < gaps.length; i++) {
				const gap = gaps[i];
				// 标题和带引号的文件名本身也可能包含「 @」，不能提前截断。
				SESSION_TOKEN.lastIndex = at;
				const session = SESSION_TOKEN.exec(text);
				let end = i === gaps.length - 1 ? text.length - gap.length : text.indexOf(gap + "@", at + 1);
				if (session) end = at + session[0].length;
				else if (text.startsWith('@"', at)) {
					const close = text.indexOf('"', at + 2);
					if (close !== -1 && text.startsWith(gap + "@", close + 1) && i < gaps.length - 1) end = close + 1;
				}
				if (end <= at || !text.startsWith(gap, end)) return null;
				const ref = referenceFields(text.slice(at, end), session);
				if (!ref) return null;
				parts.push(ref);
				if (gap) parts.push(gap);
				at = end + gap.length;
			}
			return at === text.length ? parts : null;
		}

		function readReferencePaste(clip) {
			if (!clip.plain) return null;
			try {
				const template = document.createElement("template");
				template.innerHTML = clip.html;
				// 刷新恢复后每行是单独的段落。空段中的唯一 br 是占位，段落边界已经算过换行。
				for (const br of template.content.querySelectorAll("p > br:only-child")) {
					if (br.parentNode.childNodes.length === 1) br.remove();
				}
				const anchors = buildAnchors(template.content);
				if (anchors.some(a => a.kind === "text" ? a.node.nodeValue.includes(CHIP_CHAR)
					: a.kind === "chip" && !a.el.matches('span[data-composer-chip="reference"][contenteditable="false"]'))) return null;
				return referenceParts(clip.plain, anchorsText(anchors).split(CHIP_CHAR));
			} catch { return null; }
		}

		// 插件没有独立的 Lexical 运行时。仅使用当前 DSH 编辑器已注册的两种节点，
		// 一次替换当前选区，让宿主负责引用表、持久化和撤销。版本不兼容时放行原生粘贴。
		function insertReferenceParts(input, parts) {
			let inserted = false;
			try {
				const editor = input.__lexicalEditor;
				if (editor?._config?.namespace !== "dsh-composer" || editor._updating
					|| editor.getRootElement?.() !== input || !editor.isEditable?.() || editor.isComposing?.()) return false;
				const Reference = editor._nodes?.get("reference-chip")?.klass;
				const Text = editor._nodes?.get("text")?.klass;
				if (typeof Reference?.importJSON !== "function" || typeof Text !== "function") return false;
				editor.update(() => {
					const selection = editor._pendingEditorState?._selection;
					if (!selection?.anchor || !selection.focus || typeof selection.insertNodes !== "function") return;
					const nodes = parts.map(part => typeof part === "string" ? new Text(part)
						: Reference.importJSON({ type: "reference-chip", version: 1, ...part, invalid: false }));
					selection.insertNodes(nodes);
					inserted = true;
				}, { discrete: true, tag: "paste" });
			} catch { return false; }
			return inserted;
		}

		const HAS_CHIP = /\bdata-composer-chip\s*=/i;

		function decideRichPaste(clip, plainGesture) {
			if (!clip || clip.hasFiles || plainGesture || !clip.html || clip.html.trim() === "" || HAS_CHIP.test(clip.html)) return { action: "native" };
			let md = "";
			try { md = convertHtmlToMarkdown(clip.html); } catch (err) { return { action: "native" }; }
			const plain = String(clip.plain || "").replace(/\r\n?/g, "\n").trim();
			if (md === "" || md === plain) return { action: "native" };
			// 块级整理还会压缩空行和缩进。如果只是减少了原文的空白，保留剪贴板原文。
			if (md.length < plain.length && normWs(md) === normWs(plain)) return { action: "native" };
			return { action: "convert", markdown: md };
		}

		/** 一次手势只匹配同一编辑框的下一次 paste。 */
		function plainPasteGestureTracker(windowMs, clock) {
			const win = windowMs || PLAIN_PASTE_WINDOW_MS;
			const now = clock || Date.now;
			let armed = null;
			return {
				keydown(event, input) {
					const plain = event && (event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey
						&& !event.isComposing && event.keyCode !== 229 && event.key?.toLowerCase() === "v";
					armed = plain ? { at: now(), input } : null;
					return plain;
				},
				consume(input) {
					const match = armed !== null && input === armed.input && now() - armed.at <= win;
					armed = null;
					return match;
				},
				reset() { armed = null; },
			};
		}

		function decideClipboardPaste(clip, plainGesture, draft, start) {
			if (plainGesture || clip.hasFiles) return { action: "native" };
			if (HAS_CHIP.test(clip.html)) {
				const parts = readReferencePaste(clip);
				return parts ? { action: "references", parts } : { action: "native" };
			}
			const rich = decideRichPaste(clip, false);
			if (rich.action === "convert") return rich;
			const quote = decideQuotePaste(draft, start, clip.plain);
			if (quote) return { action: "quote", ...quote };
			const wrap = decidePasteWrap(draft, start, clip.plain);
			return wrap ? { action: "wrap", ...wrap } : { action: "native" };
		}

		/** 剪贴板是否带文件（图片）：FileList 与 item 列表双查（引擎可能隐藏 File 对象）。 */
		function clipboardHasFiles(data) {
			try {
				if (data.files && data.files.length > 0) return true;
				if (data.items && data.items.length) {
					for (const it of data.items) if (it.kind === "file") return true;
				}
			} catch (err) { /* 隐藏 File 对象的引擎 */ }
			return false;
		}

		/** 编辑器复制的 HTML 用 pre-wrap 保留真实换行。离线 DOM 只读最近的内联声明。 */
		function normWs(s, node) {
			const text = String(s || "");
			for (let el = node; el; el = el.parentNode) {
				const ws = el.style?.whiteSpace;
				if (!ws || ws === "inherit" || ws === "unset") continue;
				if (ws === "pre" || ws === "pre-wrap" || ws === "break-spaces") return text.replace(/\r\n?/g, "\n");
				if (ws === "pre-line") return text.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ");
				break;
			}
			return text.replace(/[ \t\r\n]+/g, " ");
		}

		/** 行内标签 → Markdown 包裹符（内容递归包裹）。 */
		function mdInlineWrap(tag) {
			if (tag === "STRONG" || tag === "B") return "**";
			if (tag === "EM" || tag === "I") return "*";
			if (tag === "DEL" || tag === "S" || tag === "STRIKE") return "~~";
			return "";
		}

		/** 节点的行内 Markdown 化（递归）：br→\n；a→[text](href)（白名单协议）；
		 * code→`x`；img 丢弃（v1 文本结构集，竞品同款决策）；script/style 剥除。 */
		function mdInline(node) {
			let out = "";
			for (const c of node.childNodes) {
				if (c.nodeType === 3) { out += normWs(c.nodeValue, node); continue; }
				if (c.nodeType !== 1) continue;
				const tag = c.tagName;
				if (tag === "BR") { out += "\n"; continue; }
				if (tag === "A") {
					const href = safeHref(c.getAttribute("href") || "");
					const label = mdInline(c).trim() || href;
					out += href ? "[" + label + "](" + href + ")" : label;
					continue;
				}
				if (tag === "CODE") { const t = mdInline(c).trim(); if (t) out += "`" + t + "`"; continue; }
				if (tag === "IMG" || tag === "SCRIPT" || tag === "STYLE") continue;
				const wrap = mdInlineWrap(tag);
				const inner = mdInline(c);
				if (wrap && inner.trim()) out += wrap + inner.trim() + wrap; // 包裹内 trim：`** x **` 的空格会废掉 Markdown 标记
				else out += inner;
			}
			return out;
		}

		/** 块级标签集合（这些标签的子树按块拆分，其余当行内/透明容器）。 */
		const MD_BLOCK_TAGS = { P: 1, DIV: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, PRE: 1, TABLE: 1, HR: 1, SECTION: 1, ARTICLE: 1, MAIN: 1, HEADER: 1, FOOTER: 1, NAV: 1, ASIDE: 1, FIGURE: 1, FIGCAPTION: 1, DL: 1, DT: 1, DD: 1 };

		function hasBlockChild(node) {
			for (const c of node.childNodes) if (c.nodeType === 1 && MD_BLOCK_TAGS[c.tagName]) return true;
			return false;
		}

		/** 列表序列化：整个列表产出一个块（项间紧贴 \n——Markdown 松散列表语义避坑）；
		 * li 的行内部分先 clone 剥掉嵌套列表再聚合；嵌套列表缩进 +1 跟在父项后。 */
		function mdList(list, ordered, indent) {
			const lines = [];
			let n = 0;
			for (const li of list.children) {
				if (li.tagName !== "LI") continue;
				n++;
				const marker = "  ".repeat(indent) + (ordered ? n + ". " : "- ");
				const clone = li.cloneNode(true);
				for (const sub of Array.from(clone.children)) {
					if (sub.tagName === "UL" || sub.tagName === "OL") sub.remove();
				}
				const body = mdInline(clone).trim();
				const raw = body ? body.split("\n").map((l) => l.trim()) : [""];
				const pad = " ".repeat(marker.length);
				lines.push(marker + raw[0]);
				for (let i = 1; i < raw.length; i++) lines.push(pad + raw[i]);
				for (const sub of li.children) {
					if (sub.tagName === "UL" || sub.tagName === "OL") {
						for (const blk of mdList(sub, sub.tagName === "OL", indent + 1)) lines.push(blk);
					}
				}
			}
			return lines.length ? [lines.join("\n")] : [];
		}

		/** 表格序列化：首行表头 + 分隔行 + 数据行；单元格内换行折叠为空格。 */
		function mdTable(table) {
			const rows = [];
			for (const tr of table.querySelectorAll("tr")) {
				const cells = [];
				for (const cell of tr.children) {
					if (cell.tagName !== "TD" && cell.tagName !== "TH") continue;
					cells.push(mdInline(cell).replace(/\n/g, " ").trim() || " ");
				}
				if (cells.length) rows.push(cells);
			}
			if (!rows.length) return "";
			const width = Math.max(...rows.map((r) => r.length));
			const line = (cells) => "| " + cells.join(" | ") + " |";
			const out = [line(rows[0]), "| " + Array(width).fill("---").join(" | ") + " |"];
			for (let i = 1; i < rows.length; i++) out.push(line(rows[i].concat(Array(width - rows[i].length).fill(" "))));
			return out.join("\n");
		}

		/** 段落级文本收尾：跨节点多空格折叠（img 等被剥节点留下的双空格）+ 首尾 trim。 */
		function mdParaText(node) { return mdInline(node).replace(/ {2,}/g, " ").trim(); }

		/** 块级遍历（核心）：返回块数组，每块内含 \n 的多行字符串；块间由调用方 \n\n 连接。 */
		function mdNode(node, indent) {
			const out = [];
			for (const c of node.childNodes) {
				if (c.nodeType === 3) { const t = normWs(c.nodeValue, node).trim(); if (t) out.push(t); continue; }
				if (c.nodeType !== 1) continue;
				const tag = c.tagName;
				if (tag === "SCRIPT" || tag === "STYLE" || tag === "IMG" || tag === "BR" || tag === "HEAD") continue;
				if (/^H[1-6]$/.test(tag)) {
					const t = mdInline(c).trim();
					if (t) out.push("#".repeat(+tag[1]) + " " + t);
				} else if (tag === "P" || tag === "FIGCAPTION" || tag === "DT" || tag === "DD") {
					const t = mdParaText(c);
					if (t) out.push(t);
				} else if (tag === "PRE") {
					const code = c.querySelector("code");
					const lang = code ? ((String(code.className || "").match(/language-([\w+#./-]+)/) || [])[1] || "") : "";
					const text = String((code || c).textContent || "").replace(/\n+$/, "");
					if (text.trim()) out.push("```" + lang + "\n" + text + "\n```");
				} else if (tag === "UL" || tag === "OL") {
					out.push(...mdList(c, tag === "OL", 0));
				} else if (tag === "BLOCKQUOTE") {
					const inner = mdNode(c, 0).join("\n\n");
					if (inner) out.push(inner.split("\n").map((l) => (l.trim() === "" ? ">" : "> " + l)).join("\n"));
				} else if (tag === "TABLE") {
					const t = mdTable(c);
					if (t) out.push(t);
				} else if (tag === "HR") {
					out.push("---");
				} else if (hasBlockChild(c)) {
					out.push(...mdNode(c, 0));
				} else {
					const t = mdParaText(c).replace(/\n{2,}/g, "\n");
					if (t) out.push(t);
				}
			}
			return out;
		}

		/** 收尾整理：列表标记后多空格压缩、三个以上换行压成两个（竞品 tidy 同款）。 */
		function tidyMarkdown(md) {
			return String(md || "")
				.replace(/^(\s*)- {3,}/gm, "$1- ")
				.replace(/^(\s*)(\d+)\. {2,}/gm, "$1$2. ")
				.replace(/\n{3,}/g, "\n\n")
				.trim();
		}

		/** text/html → 干净 Markdown（自研 DOM walker，零依赖单文件约束下不引 turndown）。
		 * 覆盖常见粘贴源（AI 聊天/网页/Word）：段落/标题/粗斜/行内码/链接/列表（含嵌套）/
		 * 引用/围栏代码块（language-* 标签）/表格/hr；未知标签按行内文本处理，script/
		 * style 剥除，img 丢弃。转换失败或无有效内容返回 ""（决策树走原生）。 */
		function convertHtmlToMarkdown(html) {
			if (!html || !String(html).trim()) return "";
			let doc = null;
			try { doc = new DOMParser().parseFromString(String(html), "text/html"); } catch (err) { return ""; }
			if (!doc || !doc.body) return "";
			return tidyMarkdown(mdNode(doc.body, 0).join("\n\n"));
		}

		function stateKey(st) {
			return st.inCode + "|" + st.lang + "|" + (st.fenceOpen ? "o" : "") + (st.fenceClose ? "c" : "") + "|" + (st.kind ? st.kind.type : "");
		}

		function isLightColor(colorStr) {
			const m = String(colorStr || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
			if (!m) return false;
			const lum = 0.299 * (+m[1]) + 0.587 * (+m[2]) + 0.114 * (+m[3]);
			return lum < 128;
		}

		// v0.3.1 代码块派生用：沿祖先链找第一个「不透明」背景色（卡自身多不透明；
		// 半透明卡（毛玻璃类皮肤）会跳到更外层的不透明底——极端皮肤下派生基准可能
		// 与合成后的卡面色有出入，属可接受近似；主流皮肤卡为不透明，精确命中）。
		function effectiveCardBg(el) {
			let n = el;
			while (n && n.nodeType === 1 && n !== document.documentElement) {
				const c = getComputedStyle(n).backgroundColor;
				const m = String(c).match(/^rgba?\(([^)]+)\)$/);
				if (m) {
					const parts = m[1].split(",").map((s) => parseFloat(s));
					if (!(parts.length > 3 && parts[3] === 0)) return c;
				} else if (c && c !== "transparent") {
					return c;
				}
				n = n.parentElement;
			}
			return "Canvas";
		}
		//#endregion

		//#region dsh-composer-live: injected styles
		function styleText() {
			return (
				"#" + STYLE_ID + "{}" +
				// 取到的对话颜色由对应的输入卡或控件继承。下面只在插件控件内定义回退。
				`:is(.${TOOLBAR},.${FLOAT},.${TOAST},.dsh-cl-link-editor){
					--dsh-cl-control-bg:var(--dsh-cl-card-bg,var(--dsh-cl-fallback-card-bg,var(--dsw-alias-bg-layer-1,Canvas)));
					--dsh-cl-control-fg:var(--dsh-cl-secondary,var(--dsw-alias-label-secondary,CanvasText));
					--dsh-cl-control-border:var(--dsh-cl-control-edge,var(--dsw-alias-border-l3,currentColor));
					--dsh-cl-control-shadow:var(--dsw-alias-bg-mask-3,color-mix(in srgb,CanvasText 20%,transparent));
				}` +
				// 常驻工具栏（v0.2.14：输入卡外、卡正上方的独立条）：不再占输入框内部
				// 高度——编辑器 padding 让位（v0.2.8 的 BAR_RESERVE）随 sticky 体系整体
				// 退役；宽度由搬正逻辑从 card 同步（父容器内容宽 ≠ card 宽，width:100%
				// 会比卡突出）。背景不透明（沿用 v0.2.8 教训：透底会与后方内容混色）。
				"." + TOOLBAR + "{display:flex;align-items:center;box-sizing:border-box;height:" + TB_HEIGHT + ";padding:0 12px;gap:2px;margin:0 0 6px;border-radius:12px;background:var(--dsh-cl-control-bg);color:var(--dsh-cl-control-fg);border:1px solid var(--dsh-cl-control-border);box-shadow:0 1px 8px var(--dsh-cl-control-shadow);}" +
				"." + TOOLBAR + " [data-cl=\"expand\"]{margin-left:auto;}" +
				// 排队消息条独立分层：宿主 [data-queue-dock] 默认用负下边距与上圆角贴附输入卡顶边；
				// 卡外工具栏挂载在输入卡上方时，将排队条恢复为四角圆角与闭合底边线的独立面板，保持统一间距。
				"[data-composer-seat]:has(." + TOOLBAR + ") [data-queue-dock],[data-queue-dock]:has(~ * ." + TOOLBAR + "){margin-bottom:0 !important;}" +
				"[data-composer-seat]:has(." + TOOLBAR + ") [data-queue-dock]>div,[data-queue-dock]:has(~ * ." + TOOLBAR + ")>div{border-radius:var(--dsw-radius-lg,12px) !important;box-shadow:var(--dsw-elevation-panel,0 1px 8px rgba(0,0,0,.12));}" +
				"[data-composer-seat]:has(." + TOOLBAR + ") [data-queue-dock]>div::after,[data-queue-dock]:has(~ * ." + TOOLBAR + ")>div::after{border-bottom:0.5px solid var(--dsw-alias-border-l1) !important;}" +
				// 透明化：只隐藏文字「绘制」（-webkit-text-fill-color），color 属性保留
				// ——caret 颜色、官方 hint ::after、chip 恢复全靠 color 不动。
				// 提层：编辑器自身 z-index:1 画在 overlay（z:0）之上——caret/选区是编辑器
				// 内容的一部分，随层自然盖在 overlay 上（caret 可见），而文字透明不遮挡
				// overlay 的渲染文字。不能用「overlay 压 z-index:-1」的思路：负 z 会掉到
				// 输入框背景之下，渲染文字整体不可见。
				INPUT_SEL + "." + HOST + "{caret-color:currentColor;position:relative;z-index:1;}" +
				INPUT_SEL + "." + HOST + ":not(.dsh-cl-composing,.dsh-cl-native){-webkit-text-fill-color:transparent;}" +
				// 选中态：Chromium 会用 ::selection 的默认反色把透明文字重绘出来（白字），
				// 与 overlay 渲染文字形成双影——选中文字保持隐形（color:transparent），
				// 但必须同时显式给 background：::selection 规则一旦匹配，未声明的属性
				// 取初始值（transparent），会把浏览器默认高亮一并洗掉（选中无色）。
				// 原生选区在覆盖层上方。保留主题色的同时透出下面绘制的字。
				INPUT_SEL + "." + HOST + ":not(.dsh-cl-composing,.dsh-cl-native)::selection," +
				INPUT_SEL + "." + HOST + ":not(.dsh-cl-composing,.dsh-cl-native) ::selection{color:transparent;background:color-mix(in srgb,var(--dsh-cl-selection-bg,var(--dsw-alias-bg-document-selection,Highlight)) 62%,transparent);}" +
				// chip（@ 引用胶囊宿主）与热词装饰恢复显示；hint 的 ::after 恢复
				INPUT_SEL + "." + HOST + " " + CHIP_HOST_SEL + "{-webkit-text-fill-color:currentColor;}" +
				INPUT_SEL + "." + HOST + " p::after{-webkit-text-fill-color:currentColor;}" +
				// 含 chip 段落整体恢复（KEEP，JS 打 class）：该段 overlay 只放空占位
				INPUT_SEL + "." + HOST + " p." + KEEP + "{-webkit-text-fill-color:currentColor;}" +
				// 代码字体同时作用于现有原生节点和它对应的绘制段。
				INPUT_SEL + "." + HOST + " ." + MONO + "{font-family:var(--dsh-cl-code-font,var(--ds-font-family-code,monospace)) !important;}" +
				// 按钮（v0.3.0：hover/焦点环/激活色跟随主题锚点）
				".dsh-cl-btn{display:inline-flex;align-items:center;justify-content:center;width:27px;height:27px;border-radius:7px;border:1px solid transparent;background:transparent;color:inherit;cursor:pointer;padding:0;line-height:0;transition:background .15s ease,transform .1s ease;}" +
				".dsh-cl-btn:hover{background:var(--dsw-alias-button-tool-bar-hover,var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,currentColor 12%,transparent)));}" +
				".dsh-cl-btn:active{transform:scale(.92);background:var(--dsw-alias-button-ghost-active-fill,color-mix(in srgb,currentColor 20%,transparent));}" +
				".dsh-cl-btn:focus-visible{outline:2px solid var(--dsh-cl-link,var(--dsw-alias-link,Highlight));outline-offset:1px;}" +
				".dsh-cl-btn svg{width:15px;height:15px;opacity:.85;}" +
				".dsh-cl-btn:hover svg{opacity:1;}" +
				".dsh-cl-btn.dsh-cl-active{background:var(--dsw-alias-button-ghost-active-fill,Highlight);color:var(--dsh-cl-link,var(--dsw-alias-link,HighlightText));}" +
				// 展开态：滚动容器定高 70vh（只有 max-height 时高度仍由内容决定——
				// 内容少的瞬间点展开纹丝不动，用户感知「按钮失效」）
				"." + EXPANDED + "{max-height:70vh !important;height:70vh !important;}" +
				// 自建实时渲染层：铺满 grow、z:0（编辑器 z:1 盖其上，caret/选区可见）、点击穿透
				"." + LIVE + "{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;}" +
				"." + LIVE + " > div:not(.dsh-cl-row,.dsh-cl-bglayer){margin:var(--dsh-cl-line-margin,0);}" +
				// 哨兵：零尺寸不占布局，读官方输入框继承字体链
				"." + SENTINEL + "{position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;}" +
				// 行内渲染标签样式（作用于 overlay）。
				// 粗体/标题一律 paint-only（-webkit-text-stroke 伪粗），font-weight 变化
				// 会改字符 advance——渲染行与编辑器透明文字错位，光标漂移。
				"." + LIVE + " strong{font-weight:inherit;-webkit-text-stroke:.45px currentColor;}" +
				"." + LIVE + " em{font-style:italic;}" +
				"." + LIVE + " del{text-decoration:line-through;opacity:.75;}" +
				"." + LIVE + " a{color:var(--dsh-cl-link,var(--dsw-alias-link,LinkText));text-decoration:none;}" +
				"." + LIVE + " code{font-family:inherit;color:var(--dsh-cl-inline-fg,currentColor);background:var(--dsh-cl-inline-bg,var(--dsw-alias-markdown-inline-code,color-mix(in srgb,currentColor 12%,transparent)));box-shadow:inset 0 0 0 1px var(--dsh-cl-inline-edge,transparent);border-radius:5px;padding:1px 5px;margin:0 -5px;}" +
				// 行内格式的标记字符（**、`、~~、[]()）：淡化但保留占位（字符级对齐）
				".dsh-cl-mk{color:var(--dsh-cl-secondary,var(--dsw-alias-label-dimmed,currentColor));}" +

				".dsh-cl-hmark{color:var(--dsh-cl-link,var(--dsw-alias-link,LinkText));font-weight:inherit;-webkit-text-stroke:.45px currentColor;}" +
				".dsh-cl-heading{color:var(--dsh-cl-heading,var(--dsh-cl-ink,currentColor));font-weight:inherit;-webkit-text-stroke:.45px currentColor;}" +
				".dsh-cl-qmark{color:var(--dsh-cl-secondary,var(--dsw-alias-label-secondary,currentColor));}" +
				".dsh-cl-quote{position:relative;z-index:0;color:var(--dsh-cl-quote-fg,currentColor);}" +
				".dsh-cl-quote::before{content:\"\";position:absolute;inset:0 -12px;background:var(--dsh-cl-quote-bg,transparent);border-left:3px solid var(--dsh-cl-quote-edge,var(--dsw-alias-border-l4,currentColor));z-index:-1;}" +
				".dsh-cl-lmark{color:var(--dsh-cl-marker,currentColor);}" +
				".dsh-cl-tmark{color:var(--dsh-cl-secondary,var(--dsw-alias-label-secondary,currentColor));}" +
				".dsh-cl-img{background:var(--dsh-cl-inline-bg,var(--dsw-alias-markdown-inline-code,transparent));color:var(--dsh-cl-link,var(--dsw-alias-link,LinkText));border-radius:5px;padding:1px 5px;margin:0 -5px;}" +
				// 代码段 overlay 行：等宽 + 伪元素外扩背景。
				".dsh-cl-cline{position:relative;z-index:0;}" +
				".dsh-cl-cline{font-family:var(--dsh-cl-code-font,var(--ds-font-family-code,monospace));color:var(--dsh-cl-code-ink,currentColor);}" +
				".dsh-cl-cline::before{content:\"\";position:absolute;inset:0 -12px;background:var(--dsh-cl-block,var(--dsw-alias-markdown-code-block,color-mix(in srgb,currentColor 8%,transparent)));border-radius:0;z-index:-1;}" +
				".dsh-cl-cline.dsh-cl-fence-open::before{border-radius:10px 10px 0 0;inset:2px -14px 0;}" +
				".dsh-cl-cline.dsh-cl-fence-close::before{border-radius:0 0 10px 10px;inset:0 -14px 2px;}" +
				".dsh-cl-fch{visibility:hidden;}" +
				".dsh-cl-lang{position:absolute;right:26px;font-size:11px;line-height:1;padding:3px 7px;border-radius:5px;background:var(--dsh-cl-banner,var(--dsw-alias-markdown-code-block-banner,transparent));border:1px solid var(--dsh-cl-block-edge,transparent);letter-spacing:.07em;text-transform:uppercase;color:var(--dsh-cl-caption,var(--dsw-alias-label-secondary,currentColor));pointer-events:none;}" +
				// ===== 字符锚定渲染（v0.2）：定位字符段 + 背景块 =====
				// 字符段：绝对定位画在编辑器字符 rect 上；字体继承 overlay（syncMetrics
				// 复制官方度量）；样式类只改 paint（伪粗/染色/胶囊背景外扩），零 advance 变化。
				".dsh-cl-row{position:absolute;margin:0;}" +
				".dsh-cl-bglayer{margin:0;}" +
				".dsh-cl-c{position:absolute;white-space:pre;pointer-events:none;color:inherit;font-family:inherit;}" +
				".dsh-cl-row:has(>.dsh-cl-qmark){color:var(--dsh-cl-quote-fg,currentColor);}" +
				// 官方文本引用装饰（/ 命令、技能名）：渲染层用同一主题引用色。
				// 编辑器层文字已透明，官方给装饰 span 的 color 看不见（此前显示为
				// 普通正文色）；hover 背景同样在编辑器层（z-index:1，画在 overlay
				// 之上），会整块盖住渲染文字——禁掉，常驻引用色已足够辨识。
				".dsh-cl-c.dsh-cl-ref{color:var(--dsw-alias-state-business-primary,var(--dsh-cl-link,LinkText));}" +
				INPUT_SEL + "." + HOST + " " + TEXT_REF_SEL + ":hover{background:transparent !important;}" +
				".dsh-cl-c.dsh-cl-codefont{font-family:var(--dsh-cl-code-font,var(--ds-font-family-code,monospace));color:var(--dsh-cl-code-ink,currentColor);}" +
				".dsh-cl-c.dsh-cl-strong,.dsh-cl-c.dsh-cl-heading{font-weight:inherit;-webkit-text-stroke:.45px currentColor;}" +
				".dsh-cl-c.dsh-cl-em{transform:skewX(-10deg);}" +
				// cd/img 胶囊背景外扩：横向 padding+负 margin 互相抵消（advance 零变化）；
				// 垂直同理必须 margin:-1px 抵消 padding-top:1px——段是绝对定位块，
				// 只补横向会让段内文字整体下移 1px（E2E INV-3 实测 dy 恒 +1.00）。
				".dsh-cl-c.dsh-cl-cd{color:var(--dsh-cl-inline-fg,currentColor);background:var(--dsh-cl-inline-bg,var(--dsw-alias-markdown-inline-code,color-mix(in srgb,currentColor 12%,transparent)));box-shadow:inset 0 0 0 1px var(--dsh-cl-inline-edge,transparent);border-radius:5px;padding:1px 5px;margin:-1px -5px;}" +
				".dsh-cl-c.dsh-cl-lk{color:var(--dsh-cl-link,var(--dsw-alias-link,LinkText));text-decoration:underline;text-underline-offset:.17em;}" +
				".dsh-cl-c.dsh-cl-dl{text-decoration-line:line-through;}" +
				".dsh-cl-c.dsh-cl-lk.dsh-cl-dl{text-decoration-line:underline line-through;}" +
				".dsh-cl-c.dsh-cl-mk,.dsh-cl-c.dsh-cl-rule,.dsh-cl-c.dsh-cl-qmark,.dsh-cl-c.dsh-cl-tmark{color:var(--dsh-cl-secondary,var(--dsw-alias-label-secondary,currentColor));}" +
				".dsh-cl-c.dsh-cl-hmark{color:var(--dsh-cl-link,var(--dsw-alias-link,LinkText));}" +
				".dsh-cl-c.dsh-cl-lmark{color:var(--dsh-cl-marker,currentColor);}" +
				// 任务列表勾选标记（[ ]/[x] 三字符胶囊，完成后的划线由 dsh-cl-dl 绘制）。
				".dsh-cl-c.dsh-cl-task{color:var(--dsh-cl-check,var(--dsw-alias-label-secondary,currentColor));background:var(--dsh-cl-inline-bg,var(--dsw-alias-markdown-inline-code,transparent));border-radius:4px;padding:1px 3px;margin:-1px -3px;}" +
				".dsh-cl-c.dsh-cl-task-done{background:color-mix(in srgb,currentColor 18%,transparent);}" +
				".dsh-cl-c.dsh-cl-img{color:var(--dsh-cl-link,var(--dsw-alias-link,LinkText));background:var(--dsh-cl-inline-bg,var(--dsw-alias-markdown-inline-code,transparent));border-radius:5px;padding:1px 5px;margin:-1px -5px;}" +
				// ===== 焦点行（v0.3.0）阅读形态：标记隐身 + 符号化（全部 paint-only） =====
				// 隐身 = color:transparent（占位保留、光标对齐零风险）；圆点/复选框画在
				// 字符段的伪元素上（段是 absolute 定位，伪元素相对段居中——宽度即原
				// 标记字符宽度，无任何布局影响）。表格行/围栏行不经此形态（恒源码）。
				".dsh-cl-c.dsh-cl-rd{color:transparent;text-decoration:none;}" +
				".dsh-cl-c.dsh-cl-rd-check{background:none;}" +
				".dsh-cl-c.dsh-cl-rd-bullet::after{content:\"\";position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);width:.36em;height:.36em;border-radius:50%;background:var(--dsh-cl-marker,var(--dsw-alias-label-secondary,CanvasText));}" +
				".dsh-cl-c.dsh-cl-rd-check::before{content:\"\";position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);width:.85em;height:.85em;border-radius:.24em;box-sizing:border-box;border:1.5px solid var(--dsh-cl-check,var(--dsw-alias-label-secondary,CanvasText));}" +
				".dsh-cl-c.dsh-cl-rd-on::before{background:var(--dsh-cl-check,var(--dsw-alias-label-secondary,CanvasText));}" +
				".dsh-cl-c.dsh-cl-rd-on::after{content:\"\";position:absolute;left:50%;top:50%;transform:translate(-46%,-60%) rotate(40deg);width:.24em;height:.46em;border:solid var(--dsh-cl-card-bg,var(--dsh-cl-fallback-card-bg,Canvas));border-width:0 .14em .14em 0;}" +
				// 背景块：代码行（外扩已含在 JS 定位里）/ 引用行
				".dsh-cl-bg{position:absolute;background:var(--dsh-cl-block,var(--dsw-alias-markdown-code-block,color-mix(in srgb,currentColor 8%,transparent)));box-shadow:inset 1px 0 var(--dsh-cl-block-edge,transparent),inset -1px 0 var(--dsh-cl-block-edge,transparent);pointer-events:none;}" +
				".dsh-cl-bg-open{border-radius:10px 10px 0 0;}" +
				".dsh-cl-bg-close{border-radius:0 0 10px 10px;}" +
				".dsh-cl-qbg{position:absolute;background:var(--dsh-cl-quote-bg,transparent);border-left:3px solid var(--dsh-cl-quote-edge,var(--dsw-alias-border-l4,currentColor));pointer-events:none;}" +
				".dsh-cl-rule-line{position:absolute;height:1px;background:var(--dsh-cl-rule,var(--dsw-alias-border-l4,currentColor));pointer-events:none;}" +
				`:is(.${LIVE},.dsh-cl-reading) .dsh-cl-tok-kw{color:var(--dsh-cl-tok-kw,var(--shiki-token-keyword,var(--dsh-cl-code-ink,currentColor)));}
				:is(.${LIVE},.dsh-cl-reading) .dsh-cl-tok-str{color:var(--dsh-cl-tok-str,var(--shiki-token-string,var(--dsh-cl-code-ink,currentColor)));}
				:is(.${LIVE},.dsh-cl-reading) .dsh-cl-tok-com{color:var(--dsh-cl-tok-com,var(--shiki-token-comment,var(--dsh-cl-code-ink,currentColor)));}
				:is(.${LIVE},.dsh-cl-reading) .dsh-cl-tok-num{color:var(--dsh-cl-tok-num,var(--shiki-token-constant,var(--dsh-cl-code-ink,currentColor)));}
				:is(.${LIVE},.dsh-cl-reading) .dsh-cl-tok-fn{color:var(--dsh-cl-tok-fn,var(--shiki-token-function,var(--dsh-cl-code-ink,currentColor)));}
				:is(.${LIVE},.dsh-cl-reading) .dsh-cl-tok-lit{color:var(--dsh-cl-tok-lit,var(--dsh-cl-tok-num,var(--shiki-token-constant,var(--dsh-cl-code-ink,currentColor))));}` +
				// 选区浮动格式条挂在 body 下，以免被输入卡裁剪。
				"." + FLOAT + "{position:fixed;z-index:80;display:none;align-items:center;gap:2px;padding:3px;border-radius:9px;background:var(--dsh-cl-control-bg);color:var(--dsh-cl-control-fg);border:1px solid var(--dsh-cl-control-border);box-shadow:0 4px 14px var(--dsh-cl-control-shadow);}" +
				"." + FLOAT + ".dsh-cl-float-on{display:flex;}" +
				"." + TOAST + "{position:absolute;top:-40px;left:50%;transform:translateX(-50%);z-index:70;background:var(--dsw-alias-toast-bg,var(--dsh-cl-control-bg));color:var(--dsw-alias-toast-label,var(--dsw-alias-label-primary,CanvasText));font-size:12px;line-height:1;padding:8px 14px;border-radius:8px;pointer-events:none;white-space:nowrap;box-shadow:0 4px 14px var(--dsh-cl-control-shadow);border:1px solid var(--dsh-cl-control-border);opacity:0;transition:opacity .18s ease;}" +
				"." + TOAST + ".dsh-cl-toast-on{opacity:1;}" +
				""
			);
		}
		//#endregion

		//#region dsh-composer-live: DOM 工具
		//#region dsh-composer-live: Markdown 阅读排版与草稿坐标
		const readingTextRanges = new WeakMap();
		const READING_RANGE = "[data-cl-start][data-cl-end]";
		const READING_ATOMIC = "[data-cl-atomic]";
		const READING_CARET_LINE = "[data-cl-caret-line]";
		const READING_FENCE = "[data-cl-fence-line]";

		function readingRange(node, start, end) {
			node.dataset.clStart = start;
			node.dataset.clEnd = end;
			return node;
		}

		function readingElement(tag, start, end, className) {
			const element = document.createElement(tag);
			if (className) element.className = className;
			return readingRange(element, start, end);
		}

		function readRange(node) {
			if (!node) return null;
			if (node.nodeType === 3) return readingTextRanges.get(node);
			if (node.nodeType === 1 && node.matches(READING_RANGE)) {
				return { start: Number(node.dataset.clStart), end: Number(node.dataset.clEnd) };
			}
			return null;
		}

		function readingBoundary(node, end = false) {
			const range = readRange(node);
			if (range || !node) return end ? range?.end : range?.start;
			const child = end ? node.lastChild : node.firstChild;
			return readingBoundary(child, end);
		}

		function appendReadingText(parent, text, start, end = start + text.length) {
			if (!text) return;
			const node = document.createTextNode(text);
			readingTextRanges.set(node, { start, end });
			parent.append(node);
		}

		function readingSourceOffset(root, node, offset) {
			if (!node || !root.contains(node)) return null;
			const range = readRange(node);
			if (node.__clReference) return offset ? range.end : range.start;
			if (node.nodeType === 3 && range) {
				const local = Math.min(node.length, Math.max(0, offset));
				return range.start + Math.round((range.end - range.start) * local / node.length);
			}
			// DOM 光标位于元素边界时，优先取后一项的左端。比如链接后的光标在
			// 右括号之后，即使阅读状态的文字与链接名挨在一起。
			const after = node.childNodes[offset];
			const before = node.childNodes[offset - 1];
			return readingBoundary(after) ?? readingBoundary(before, true) ?? range?.start ?? readingBoundary(node) ?? null;
		}

		function readingPointForOffset(root, offset) {
			if (!Number.isFinite(offset)) return null;
			const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
			let previous = null;
			for (let node = walker.nextNode(); node; node = walker.nextNode()) {
				const isText = node.nodeType === 3;
				if (isText ? node.parentElement?.hidden : node.hidden) continue;
				if (!isText && !node.matches(READING_ATOMIC)) continue;
				const range = readRange(node);
				if (!range) continue;
				const point = (atEnd) => {
					if (isText) return { node, offset: atEnd ? node.length : 0 };
					if (node.__clReference) return { node, offset: Number(atEnd), box: node.firstElementChild };
					if (node.matches(READING_CARET_LINE)) return { node, offset: 0, box: node };
					const position = Array.prototype.indexOf.call(node.parentNode.childNodes, node);
					return { node: node.parentNode, offset: position + Number(atEnd) };
				};
				if (offset < range.start) {
					return previous && offset - previous.end <= range.start - offset ? previous.point : point(false);
				}
				if (offset === range.start && !isText && node.tagName === "BR" && previous?.end === offset) {
					return previous.point;
				}
				if (offset < range.end || offset === range.start) {
					if (!isText) return point(offset - range.start > range.end - offset);
					const sourceLength = range.end - range.start;
					const local = sourceLength ? Math.round((offset - range.start) * node.length / sourceLength) : 0;
					return { node, offset: local };
				}
				previous = { point: point(true), end: range.end };
			}
			return previous?.point ?? null;
		}

		function readingBackticks(text) {
			const nextRun = new Map();
			const positions = Array.from(text.matchAll(/`+/g));
			const seen = new Map();
			for (let i = positions.length - 1; i >= 0; i--) {
				const { 0: run, index } = positions[i];
				const next = seen.get(run.length);
				if (next != null) nextRun.set(index, next);
				seen.set(run.length, index);
			}
			return nextRun;
		}

		function readingInlineTokens(text, allowLinks) {
			const links = allowLinks ? new Map(Array.from(scanMarkdownLinks(text), link => [link.start, link])) : new Map();
			const backticks = readingBackticks(text);
			const tokens = [];
			const marker = /[\\`*_~]/g;
			let linkIndex = 0;
			const linkStarts = [...links.keys()];
			for (let offset = 0; offset < text.length;) {
				while (linkStarts[linkIndex] < offset) linkIndex++;
				marker.lastIndex = offset;
				const nextMarker = marker.exec(text)?.index ?? text.length;
				const start = Math.min(nextMarker, linkStarts[linkIndex] ?? text.length);
				if (start > offset) tokens.push({ type: "text", start: offset, end: start });
				if (start === text.length) break;
				const link = links.get(start);
				if (link) {
					tokens.push({ type: link.image ? "text" : "link", ...link });
					offset = link.end;
					continue;
				}
				const character = text[start];
				let end = start + 1;
				if (character === "\\") {
					const punctuation = /[!-/:-@\[-`{-~]/.test(text[end] || "");
					if (punctuation) end++;
					tokens.push({ type: "text", start: punctuation ? start + 1 : start, end });
					offset = end;
					continue;
				}
				while (text[end] === character) end++;
				const close = character === "`" ? backticks.get(start) : undefined;
				if (close != null) {
					tokens.push({ type: "code", start, end: close + end - start, contentStart: end, contentEnd: close });
					offset = close + end - start;
					continue;
				}
				tokens.push({ type: character === "`" ? "text" : "delimiter", start, end, character });
				offset = end;
			}
			return tokens;
		}

		function readingEmphasis(text, tokens) {
			const format = new Map();
			const openers = [];
			const lastOf = new Map();
			const pop = () => {
				const opener = openers.pop();
				lastOf.set(opener.character, opener.previous);
			};
			for (const token of tokens) {
				if (token.type !== "delimiter") continue;
				const { start, end, character } = token;
				const left = text[start - 1] || " ";
				const right = text[end] || " ";
				const leftSpace = /\s/.test(left);
				const rightSpace = /\s/.test(right);
				const leftPunctuation = /[\p{P}\p{S}]/u.test(left);
				const rightPunctuation = /[\p{P}\p{S}]/u.test(right);
				const leftFlanking = !rightSpace && (!rightPunctuation || leftSpace || leftPunctuation);
				const rightFlanking = !leftSpace && (!leftPunctuation || rightSpace || rightPunctuation);
				const canOpen = leftFlanking && (character !== "_" || !rightFlanking || leftPunctuation);
				const canClose = rightFlanking && (character !== "_" || !leftFlanking || rightPunctuation);
				const minimum = character === "~" ? 2 : 1;
				let closing = start;
				while (canClose && end - closing >= minimum) {
					const index = lastOf.get(character);
					if (index == null) break;
					const opener = openers[index];
					const available = Math.min(opener.end - opener.start, end - closing);
					// 三个星号或下划线同时包住整段时，粗体在外，斜体在内。
					const triple = character !== "~" && available === 3 && opener.end - opener.start === 3 && end - closing === 3;
					const length = available >= 2 && !triple ? 2 : 1;
					const tag = character === "~" ? "del" : length === 2 ? "strong" : "em";
					while (openers.length - 1 > index) pop();
					opener.end -= length;
					format.set(opener.end, { tag, length, end: closing + length });
					format.set(closing, { length });
					closing += length;
					if (opener.end - opener.start < minimum) pop();
				}
				if (canOpen && end - closing >= minimum) {
					const previous = lastOf.get(character);
					lastOf.set(character, openers.length);
					openers.push({ character, start: closing, end, previous });
				}
			}
			return format;
		}

		function appendReadingInline(parent, text, base, allowLinks = true) {
			const tokens = readingInlineTokens(text, allowLinks);
			const format = readingEmphasis(text, tokens);
			const parents = [parent];
			for (const token of tokens) {
				const current = parents[parents.length - 1];
				const { type, start, end } = token;
				if (type === "link") {
					const element = readingElement("span", base + start, base + end, "dsh-cl-reading-link");
					element.setAttribute("role", "button");
					element.tabIndex = 0;
					element.dataset.clLinkStart = base + start;
					element.dataset.clLinkEnd = base + end;
					element.dataset.clLinkLabel = token.label;
					element.dataset.clLinkUrl = token.url;
					appendReadingInline(element, token.label, base + start + 1, false);
					current.append(element);
				} else if (type === "code") {
					const element = readingElement("code", base + start, base + end);
					let { contentStart, contentEnd } = token;
					if (text[contentStart] === " " && text[contentEnd - 1] === " " && /\S/.test(text.slice(contentStart, contentEnd))) {
						contentStart++;
						contentEnd--;
					}
					appendReadingText(element, text.slice(contentStart, contentEnd), base + contentStart);
					current.append(element);
				} else if (type === "delimiter") {
					for (let i = start; i < end;) {
						const style = format.get(i);
						if (style?.tag) {
							const element = readingElement(style.tag, base + i, base + style.end);
							parents[parents.length - 1].append(element);
							parents.push(element);
						} else if (style) {
							parents.pop();
						} else {
							let next = i + 1;
							while (next < end && !format.has(next)) next++;
							appendReadingText(parents[parents.length - 1], text.slice(i, next), base + i);
							i = next;
							continue;
						}
						i += style.length;
					}
				} else {
					appendReadingText(current, text.slice(start, end), base + start);
				}
			}
		}

		function readingAtomic(tag, start, end) {
			const element = readingElement(tag, start, end);
			element.dataset.clAtomic = "";
			return element;
		}

		function readingEmptyLine(tag, line, className) {
			const element = readingElement(tag, line.start, line.end, className);
			element.dataset.clCaretLine = "";
			if (line.text) appendReadingText(element, line.text, line.start);
			else element.dataset.clAtomic = "";
			return element;
		}

		function appendReadingLines(parent, lines) {
			lines.forEach((line, index) => {
				if (index) {
					const before = lines[index - 1];
					parent.append(readingAtomic("br", before.end, before.next));
				}
				appendReadingInline(parent, line.text, line.start);
			});
		}

		function readingLineSlice(line, count) {
			return { ...line, text: line.text.slice(count), start: line.start + count };
		}

		function readingTableCells(line) {
			const { text } = line;
			const backticks = readingBackticks(text);
			const delimiters = [];
			for (let i = 0; i < text.length; i++) {
				if (text[i] === "\\") i++;
				else if (text[i] === "`") {
					const end = backticks.get(i) ?? i;
					i = end;
					while (text[i + 1] === "`") i++;
				} else if (text[i] === "|") delimiters.push(i);
			}
			if (!delimiters.length) return null;
			const cells = [];
			let from = 0;
			for (const at of [...delimiters, text.length]) {
				const raw = text.slice(from, at);
				const leading = raw.length - raw.trimStart().length;
				const content = raw.trim();
				cells.push({ text: content, start: line.start + from + leading, end: line.start + from + leading + content.length });
				from = at + 1;
			}
			if (!cells[0].text) cells.shift();
			if (cells.length > 1 && !cells[cells.length - 1].text) cells.pop();
			return cells;
		}

		function readingTableHead(lines, index) {
			if (!lines[index + 1] || !lines[index + 1].text.includes("-")) return null;
			const header = readingTableCells(lines[index]);
			const divider = readingTableCells(lines[index + 1]);
			if (!header?.length || divider?.length !== header.length || !divider.every(cell => /^:?-{3,}:?$/.test(cell.text))) return null;
			return { header, alignments: divider.map(({ text }) => text.endsWith(":") ? (text.startsWith(":") ? "center" : "right") : "left") };
		}

		function appendReadingTable(parent, lines, index, { header, alignments }) {
			const wrapper = readingElement("div", lines[index].start, lines[index + 1].end, "dsh-cl-reading-table");
			const table = document.createElement("table");
			const head = table.createTHead();
			const body = table.createTBody();
			const appendRow = (section, cells, line, heading) => {
				const row = readingRange(section.insertRow(), line.start, line.end);
				alignments.forEach((align, column) => {
					const cell = cells[column] || { text: "", start: line.end, end: line.end };
					const element = readingElement(heading ? "th" : "td", cell.start, cell.end);
					element.style.textAlign = align;
					if (heading) element.scope = "col";
					if (cell.text) appendReadingInline(element, cell.text, cell.start);
					else element.append(readingEmptyLine("span", cell, "dsh-cl-reading-empty"));
					row.append(element);
				});
			};
			appendRow(head, header, lines[index], true);
			let next = index + 2;
			while (next < lines.length && !readingBlockKind(lines[next].text)) {
				const cells = readingTableCells(lines[next]);
				if (!cells?.length || cells.length > header.length) break;
				appendRow(body, cells, lines[next], false);
				next++;
			}
			wrapper.dataset.clEnd = lines[next - 1].end;
			wrapper.append(table);
			parent.append(wrapper);
			return next;
		}

		function readingBlockKind(text) {
			if (!text.trim()) return "blank";
			if (/^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/.test(text)) return "rule";
			if (/^ {0,3}#{1,6}(?:[ \t]+|$)/.test(text)) return "heading";
			if (/^ {0,3}>/.test(text)) return "quote";
			if (/^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)/.test(text)) return "list";
			return null;
		}

		function readingListMarker(text) {
			const match = /^([ \t]*)([-+*]|\d{1,9}[.)])([ \t]+|$)/.exec(text);
			if (!match || readingBlockKind(text) === "rule") return null;
			const [, prefix, symbol] = match;
			return { indent: prefix.length, symbol, ordered: /^\d/.test(symbol), width: match[0].length };
		}

		function appendReadingList(parent, lines, index, depth) {
			const first = readingListMarker(lines[index].text);
			const list = readingElement(first.ordered ? "ol" : "ul", lines[index].start, lines[index].end, "dsh-cl-reading-list");
			list.setAttribute("role", "list");
			if (first.ordered) list.start = parseInt(first.symbol, 10);
			let maxMarker = first.symbol.length;
			let next = index;
			while (next < lines.length) {
				const line = lines[next];
				const marker = readingListMarker(line.text);
				if (!marker || marker.indent !== first.indent || marker.ordered !== first.ordered) break;
				const firstLine = readingLineSlice(line, marker.width);
				const task = /^\[([ xX])\](?:[ \t]+|$)/.exec(firstLine.text);
				const item = readingElement("li", line.start, line.end);
				const markerStart = line.start + marker.indent;
				const decoration = readingElement("span", markerStart, firstLine.start, "dsh-cl-reading-marker");
				const body = readingElement("div", firstLine.start, line.end, "dsh-cl-reading-item");
				if (marker.ordered) {
					maxMarker = Math.max(maxMarker, marker.symbol.length);
					item.value = parseInt(marker.symbol, 10);
				}
				if (task) {
					const checkbox = readingAtomic("span", firstLine.start, firstLine.start + 3);
					const checked = task[1] !== " ";
					checkbox.className = "dsh-cl-reading-checkbox";
					checkbox.setAttribute("role", "checkbox");
					checkbox.setAttribute("aria-checked", String(checked));
					checkbox.setAttribute("aria-label", "待办事项");
					checkbox.tabIndex = 0;
					checkbox.dataset.clTaskOffset = firstLine.start + 1;
					decoration.append(checkbox);
					decoration.dataset.clEnd = firstLine.start + 3;
					if (checked) item.classList.add("dsh-cl-reading-done");
				} else {
					decoration.setAttribute("aria-hidden", "true");
					appendReadingText(decoration, marker.ordered ? marker.symbol : "•", markerStart);
				}
				const inner = [task ? readingLineSlice(firstLine, task[0].length) : firstLine];
				let last = next++;
				while (next < lines.length) {
					const current = lines[next];
					const blank = !current.text.trim();
					if (blank) { next++; continue; }
					const indent = /^[ \t]*/.exec(current.text)[0].length;
					if (indent <= first.indent) break;
					for (let i = last + 1; i < next; i++) inner.push(lines[i]);
					inner.push(readingLineSlice(current, Math.min(indent, marker.width)));
					last = next++;
				}
				const following = next < lines.length && readingListMarker(lines[next].text);
				if (!following || following.indent !== first.indent || following.ordered !== first.ordered) next = last + 1;
				item.dataset.clEnd = body.dataset.clEnd = lines[last].end;
				appendReadingBlocks(body, inner, depth + 1);
				if (!body.childNodes.length) body.append(readingEmptyLine("div", inner[0], "dsh-cl-reading-blank"));
				item.append(decoration, body);
				list.append(item);
				list.dataset.clEnd = lines[last].end;
			}
			list.style.setProperty("--dsh-cl-reading-marker-width", `max(1.1em, ${maxMarker}ch)`);
			parent.append(list);
			return next;
		}

		function appendReadingCode(parent, lines, { start, end, lang, fence }) {
			const first = lines[start];
			const last = lines[end];
			const wrapper = readingElement("div", first.start, last.end, "dsh-cl-reading-code");
			wrapper.append(readingFence(first, "open"));
			if (lang) {
				const typed = fence.lang || "";
				const langAt = typed ? first.start + first.text.toLowerCase().lastIndexOf(typed.toLowerCase()) : first.start;
				const langEnd = typed ? langAt + typed.length : first.end;
				const badge = readingElement("span", langAt, langEnd, "dsh-cl-reading-language");
				appendReadingText(badge, typed || lang, langAt, langEnd);
				wrapper.append(badge);
			}
			const pre = readingElement("pre", first.next, last.start);
			const code = readingElement("code", first.next, last.start);
			const template = document.createElement("template");
			for (let i = start + 1; i < end; i++) {
				const line = lines[i];
				const rowClass = "dsh-cl-reading-code-line";
				if (!line.text.trim()) {
					code.append(readingEmptyLine("span", line, rowClass));
				} else {
					const row = readingElement("span", line.start, line.end, rowClass);
					// highlightLine 只产出已转义的源码及固定类别的着色 span。
					template.innerHTML = highlightLine(line.text, lang);
					if (template.content.textContent === line.text) {
						const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
						let offset = line.start;
						for (let node = walker.nextNode(); node; node = walker.nextNode()) {
							readingTextRanges.set(node, { start: offset, end: offset + node.length });
							offset += node.length;
						}
						row.append(template.content);
					} else {
						appendReadingText(row, line.text, line.start);
					}
					code.append(row);
				}
				if (i + 1 < end) {
					// 行容器已经产生换行，保留纯文本行分隔供代码内容检查。
					const breakText = document.createElement("span");
					breakText.hidden = true;
					breakText.textContent = "\n";
					code.append(breakText);
				}
			}
			if (!code.childNodes.length) {
				const spacer = document.createElement("span");
				spacer.className = "dsh-cl-reading-code-line";
				code.append(spacer);
			}
			pre.append(code);
			wrapper.append(pre, readingFence(last, "close"));
			parent.append(wrapper);
		}

		function readingFence(line, side) {
			const element = readingElement("span", line.start, line.end, "dsh-cl-reading-fence");
			element.dataset.clFenceLine = side;
			element.hidden = true;
			appendReadingText(element, line.text, line.start);
			return element;
		}

		function appendReadingBlocks(parent, lines, depth = 0) {
			if (depth >= 20) {
				appendReadingLines(parent, lines);
				return;
			}
			const codeBlocks = new Map(scanCodeBlocks(lines.map(line => line.text))
				.filter(block => block.end != null)
				.map(block => [block.start, block]));
			for (let index = 0; index < lines.length;) {
				const line = lines[index];
				const code = codeBlocks.get(index);
				const kind = readingBlockKind(line.text);
				if (code) {
					const lang = code.lang || guessLang(lines.slice(index + 1, code.end).map(part => part.text).join("\n"));
					appendReadingCode(parent, lines, { ...code, lang });
					index = code.end + 1;
				} else if (kind === "blank") {
					parent.append(readingEmptyLine("div", line, "dsh-cl-reading-blank"));
					index++;
				} else if (kind === "heading") {
					const [prefix, hashes] = /^ {0,3}(#{1,6})[ \t]*/.exec(line.text);
					const start = prefix.length;
					const text = line.text.slice(start).replace(/(?:^|[ \t]+)#+[ \t]*$/, "");
					const heading = readingElement(`h${hashes.length}`, line.start, line.end);
					if (text) appendReadingInline(heading, text, line.start + start);
					else heading.append(readingEmptyLine("span", { text: "", start: line.end, end: line.end }, "dsh-cl-reading-empty"));
					parent.append(heading);
					index++;
				} else if (kind === "rule") {
					parent.append(readingAtomic("hr", line.start, line.end));
					index++;
				} else if (kind === "quote") {
					const quote = readingElement("blockquote", line.start, line.end);
					const inner = [];
					for (let prefix = /^ {0,3}>[ \t]?/.exec(lines[index]?.text ?? ""); prefix; prefix = /^ {0,3}>[ \t]?/.exec(lines[index]?.text ?? "")) {
						inner.push(readingLineSlice(lines[index++], prefix[0].length));
					}
					quote.dataset.clEnd = inner[inner.length - 1].end;
					appendReadingBlocks(quote, inner, depth + 1);
					parent.append(quote);
				} else if (kind === "list") {
					index = appendReadingList(parent, lines, index, depth);
				} else {
					const table = readingTableHead(lines, index);
					if (table) {
						index = appendReadingTable(parent, lines, index, table);
						continue;
					}
					let end = index + 1;
					while (end < lines.length && !codeBlocks.has(end) && !readingBlockKind(lines[end].text) && !readingTableHead(lines, end)) end++;
					const paragraph = readingElement("p", line.start, lines[end - 1].end);
					appendReadingLines(paragraph, lines.slice(index, end));
					parent.append(paragraph);
					index = end;
				}
			}
		}

		function buildReadingSurface(src) {
			const fragment = document.createDocumentFragment();
			if (!src) return fragment;
			const lines = [];
			let start = 0;
			for (const match of src.matchAll(/\r\n|\n/g)) {
				const end = match.index;
				const next = end + match[0].length;
				lines.push({ text: src.slice(start, end), start, end, next });
				start = next;
			}
			lines.push({ text: src.slice(start), start, end: src.length, next: src.length });
			appendReadingBlocks(fragment, lines);
			return fragment;
		}

		function readingSurfaceCss() {
			return `
				.dsh-cl-reading {
					--dsh-cl-r-mono: "Maple Mono NF CN", "Cascadia Mono", Consolas, monospace;
					color: var(--dsh-cl-ink,var(--dsw-alias-label-primary,currentColor));
					box-sizing: border-box; min-width: 0; max-width: 100%;
					font-family: "HarmonyOS Sans SC", "Microsoft YaHei", system-ui, sans-serif;
					line-height: 1.64; overflow-wrap: anywhere; white-space: pre-wrap;
					user-select: text; cursor: text;
				}
				.dsh-cl-reading :where(p, ul, ol, blockquote) { margin: .56em 0; }
				.dsh-cl-reading > :first-child, .dsh-cl-reading :where(blockquote, .dsh-cl-reading-item) > :first-child { margin-block-start: 0; }
				.dsh-cl-reading > :last-child, .dsh-cl-reading :where(blockquote, .dsh-cl-reading-item) > :last-child { margin-block-end: 0; }
				.dsh-cl-reading :is(h1,h2,h3,h4,h5,h6) { margin: .7em 0 .18em; line-height: 1.34; font-weight: 700; color: var(--dsh-cl-heading,var(--dsh-cl-ink,currentColor)); }
				.dsh-cl-reading :is(h1,h2,h3,h4,h5,h6) + p { margin-block-start: .2em; }
				.dsh-cl-reading h1 { font-size: 1.35em; }
				.dsh-cl-reading h2 { font-size: 1.19em; }
				.dsh-cl-reading h3 { font-size: 1.08em; }
				.dsh-cl-reading :is(h4,h5,h6) { font-size: 1em; }
				.dsh-cl-reading strong { font-weight: 700; }
				.dsh-cl-reading em { font-style: italic; }
				.dsh-cl-reading del { text-decoration: line-through; }
				.dsh-cl-reading :not(pre) > code {
					padding: .08em .32em; border-radius: 4px;
					background: var(--dsh-cl-inline-bg,var(--dsw-alias-markdown-inline-code,color-mix(in srgb,currentColor 12%,transparent)));
					color: var(--dsh-cl-inline-fg,currentColor);
					box-shadow: inset 0 0 0 1px var(--dsh-cl-inline-edge,transparent);
					font-family: var(--dsh-cl-r-mono); font-size: .91em;
					-webkit-box-decoration-break: clone; box-decoration-break: clone;
				}
				.dsh-cl-reading .dsh-cl-reading-list { padding: 0; list-style: none; }
				.dsh-cl-reading .dsh-cl-reading-list > li {
					display: grid; grid-template-columns: var(--dsh-cl-reading-marker-width) minmax(0, 1fr);
					gap: .45em; align-items: start; margin: .16em 0; padding: 0;
				}
				.dsh-cl-reading .dsh-cl-reading-marker {
					text-align: end; font-variant-numeric: tabular-nums; color: var(--dsh-cl-marker,currentColor);
				}
				.dsh-cl-reading .dsh-cl-reading-item > .dsh-cl-reading-list { margin-block: .14em 0; }
				.dsh-cl-reading .dsh-cl-reading-checkbox {
					display: inline-grid; place-items: center; vertical-align: -.04em;
					box-sizing: border-box; width: .95em; height: .95em; border: 1px solid currentColor;
					border-radius: .18em; color: var(--dsh-cl-check,var(--dsw-alias-label-secondary,currentColor)); cursor: pointer;
				}
				.dsh-cl-reading .dsh-cl-reading-checkbox[aria-checked="true"] { background: currentColor; }
				.dsh-cl-reading .dsh-cl-reading-checkbox[aria-checked="true"]::after {
					content: ""; width: .47em; height: .26em; transform: translateY(-.06em) rotate(-45deg);
					border-inline-start: 2px solid var(--dsh-cl-card-bg,var(--dsh-cl-fallback-card-bg,Canvas));
					border-block-end: 2px solid var(--dsh-cl-card-bg,var(--dsh-cl-fallback-card-bg,Canvas));
				}
				.dsh-cl-reading .dsh-cl-reading-done > .dsh-cl-reading-item > :not(ul,ol) {
					text-decoration: line-through; color: var(--dsh-cl-secondary,var(--dsw-alias-label-secondary,currentColor));
				}
				.dsh-cl-reading .dsh-cl-reading-done > .dsh-cl-reading-item > p code { color: inherit; text-decoration: line-through; }
				.dsh-cl-reading blockquote {
					padding: .28em .62em; color: var(--dsh-cl-quote-fg,currentColor);
					border-inline-start: 2px solid var(--dsh-cl-quote-edge,var(--dsw-alias-border-l4,currentColor));
					background: var(--dsh-cl-quote-bg,transparent);
				}
				.dsh-cl-reading hr { margin: .73em 0; border: 0; border-block-start: 1px solid var(--dsh-cl-rule,var(--dsw-alias-border-l4,currentColor)); }
				.dsh-cl-reading .dsh-cl-reading-link { color: var(--dsh-cl-link,var(--dsw-alias-link,LinkText)); text-decoration: underline; text-underline-offset: .16em; cursor: pointer; }
				.dsh-cl-reading .dsh-cl-reading-link:hover { background: var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,currentColor 8%,transparent)); }
				.dsh-cl-reading :is(.dsh-cl-reading-link,.dsh-cl-reading-checkbox):focus-visible {
					outline: 2px solid var(--dsh-cl-link,var(--dsw-alias-link,Highlight)); outline-offset: 2px;
				}
				.dsh-cl-reading :is(.dsh-cl-reading-code,.dsh-cl-reading-table) {
					box-sizing: border-box; max-width: 100%; margin-block: .55em;
				}
				.dsh-cl-reading .dsh-cl-reading-code {
					border: 1px solid var(--dsh-cl-block-edge,var(--dsw-alias-border-l3,transparent)); border-radius: 6px;
					background: var(--dsh-cl-block,var(--dsw-alias-markdown-code-block,color-mix(in srgb,currentColor 8%,transparent)));
				}
				.dsh-cl-reading .dsh-cl-reading-language {
					display: block; padding: 3px 9px; border-radius: 5px 5px 0 0;
					background: var(--dsh-cl-banner,var(--dsw-alias-markdown-code-block-banner,transparent));
					color: var(--dsh-cl-caption,var(--dsw-alias-label-secondary,currentColor)); font: 12px/1.6 var(--dsh-cl-r-mono);
				}
				.dsh-cl-reading .dsh-cl-reading-fence {
					display: block; padding: 3px 9px; color: var(--dsh-cl-caption,var(--dsw-alias-label-secondary,currentColor));
					font: 12px/1.6 var(--dsh-cl-r-mono); white-space: pre-wrap;
				}
				.dsh-cl-reading .dsh-cl-reading-fence[data-cl-fence-line="open"] { border-block-end: 1px solid var(--dsh-cl-block-edge,var(--dsw-alias-border-l3,transparent)); }
				.dsh-cl-reading .dsh-cl-reading-fence[data-cl-fence-line="close"] { border-block-start: 1px solid var(--dsh-cl-block-edge,var(--dsw-alias-border-l3,transparent)); }
				.dsh-cl-reading :is(.dsh-cl-reading-fence,.dsh-cl-reading-language)[hidden] { display: none !important; }
				.dsh-cl-reading pre {
					box-sizing: border-box; max-width: 100%; margin: 0; padding: 7px 9px;
					overflow-x: auto; white-space: pre; overflow-wrap: normal; tab-size: 2;
					color: var(--dsh-cl-code-ink,currentColor); font: .89em/1.58 var(--dsh-cl-r-mono);
				}
				.dsh-cl-reading pre > code { display: block; font: inherit; color: inherit; padding: 0; background: transparent; }
				.dsh-cl-reading .dsh-cl-reading-code-line { display: block; min-block-size: 1lh; }
				.dsh-cl-reading .dsh-cl-reading-table { overflow-x: auto; }
				.dsh-cl-reading table { width: 100%; border-collapse: collapse; font-size: .93em; white-space: normal; }
				.dsh-cl-reading :is(td,th) {
					min-width: 7em; padding: .27em .62em; vertical-align: top;
				}
				.dsh-cl-reading th {
					background: var(--dsh-cl-head,var(--dsw-alias-bg-layer-2,color-mix(in srgb,currentColor 8%,transparent)));
					border-block-end: 1px solid var(--dsh-cl-table-rule,var(--dsw-alias-border-l3,currentColor)); font-weight: 700;
				}
				.dsh-cl-reading td { border-block-end: 1px solid var(--dsh-cl-row-rule,var(--dsw-alias-border-l1,currentColor)); }
				.dsh-cl-reading :is(.dsh-cl-reading-blank,.dsh-cl-reading-empty) { display: block; min-block-size: 1lh; }
				.dsh-cl-reading .dsh-cl-reading-blank + * { margin-block-start: 0; }
				.dsh-cl-reading :has(+ .dsh-cl-reading-blank) { margin-block-end: 0; }
				.dsh-cl-reading::selection, .dsh-cl-reading ::selection,
				.dsh-cl-reading::highlight(dsh-cl-selection), .dsh-cl-reading ::highlight(dsh-cl-selection) {
					background: var(--dsh-cl-selection-bg,var(--dsw-alias-bg-document-selection,Highlight));
					color: var(--dsh-cl-selection-fg,HighlightText);
				}
			`;
		}
		//#endregion

		function findCard() {
			return document.querySelector(CARD_SEL);
		}

		function toast(card, message) {
			if (!card) return;
			let el = card.querySelector("." + TOAST);
			if (!el) {
				el = document.createElement("div");
				el.className = TOAST;
				el.setAttribute("aria-hidden", "true");
				card.appendChild(el);
			}
			el.textContent = message;
			void el.offsetWidth;
			el.classList.add("dsh-cl-toast-on");
			clearTimeout(el.__dshClToastTimer);
			el.__dshClToastTimer = setTimeout(() => el.classList.remove("dsh-cl-toast-on"), 2500);
		}

		/** aria-label 命中提示集合的按钮查找（限定 root 内）。 */
		function findButtonByHint(root, hints) {
			if (!root || !root.querySelectorAll) return null;
			for (const b of root.querySelectorAll("button")) {
				const label = b.getAttribute("aria-label") || "";
				for (const h of hints) {
					if (label === h || label.indexOf(h) !== -1) return b;
				}
			}
			return null;
		}

		/** 官方候选建议/弹层是否开着（开着时 Enter/Tab/Esc/粘贴一律归官方）。 */
		function menuOpen(card) {
			if (!card || !card.querySelector) return false;
			return card.querySelector(MENU_SEL) !== null;
		}

		function iconSvg(kind) {
			const S = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
			const icons = {
				bold: '<path d="M4 2.5h4.2a2.4 2.4 0 0 1 0 4.8H4zm0 4.8h4.8a2.6 2.6 0 0 1 0 5.2H4z"/>',
				italic: '<path d="M10.5 2.5h-4M9.5 13.5h-4M9.8 2.5L6.2 13.5"/>',
				code: '<path d="M9.5 4L5.5 8l4 4M13 4L9 8l4 4"/>',
				link: '<path d="M6.5 9.5l3-3M5 7L3.8 8.2a2.4 2.4 0 0 0 3.4 3.4L8.4 10.4M11 9l1.2-1.2a2.4 2.4 0 0 0-3.4-3.4L7.6 5.6"/>',
				list: '<path d="M5.5 4h8M5.5 8h8M5.5 12h8"/><circle cx="2.8" cy="4" r=".9" fill="currentColor" stroke="none"/><circle cx="2.8" cy="8" r=".9" fill="currentColor" stroke="none"/><circle cx="2.8" cy="12" r=".9" fill="currentColor" stroke="none"/>',
				block: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M5.5 6.5L4 8l1.5 1.5M10.5 6.5L12 8l-1.5 1.5"/>',
				expand: '<path d="M3 6V3h3M13 10v3h-3M3 10v3h3M13 6V3h-3"/>',
				collapse: '<path d="M6 10v3H3M10 6V3h3M6 6V3H3M10 10v3h3"/>',
				// 选区浮动条开关：T 字 + 下方选区块（「选中文字出格式条」的语义）
				floatbar: '<path d="M4 3.5h8M8 3.5V9"/><rect x="4.5" y="11" width="7" height="2" rx="1" fill="currentColor" stroke="none"/>',
				// 源码模式开关：尖括号对（</>，全文显示 Markdown 标记的源码形态）
				srcmode: '<path d="M6 4.5L2.5 8 6 11.5M10 4.5L13.5 8 10 11.5"/>'
			};
			return S + (icons[kind] || icons.expand) + "</svg>";
		}
		//#endregion

		//#region dsh-composer-live: 编辑器「投影文本」与 DOM Selection 映射
		/**
		 * 0.1.5 编辑器的真实 DOM 形态（实测于 dsh 0.1.5 web 应用）：**单个 <p> + <br>（Lexical
		 * LineBreakNode）分 行**，文本在 <span data-lexical-text> 里，chip 宿主是
		 * <span data-composer-chip|data-composer-text-ref>。setDraft（程序化灌入）
		 * 才会产生多个 <p>。因此「行」按 br 与 p 边界切，不按 p 元素切。
		 *
		 * buildAnchors 深度遍历编辑器根，产出锚表：
		 *   {kind:'text', node, len}   文本节点（投影=nodeValue）
		 *   {kind:'br', len:1}         行分隔（投影=\n）
		 *   {kind:'chip', el, len:1}   chip 宿主（投影=￼，与官方 detectText 同构）
		 *   {kind:'para', len:1}       p 元素边界（投影=\n）
		 * 投影文本 = 锚表顺序拼接；行序列 = 投影文本 split("\n")。
		 * 光标/选区与投影 offset 的互查全部基于锚表。
		 */
		function buildAnchors(input) {
			const anchors = [];
			// 官方文本引用装饰（[data-composer-text-ref]，0.2.x 用于 / 命令与技能名）的
			// 投影区间：渲染层据此给字符上引用色（编辑器文字已透明，官方 color 不可见）。
			const refs = [];
			if (!input) return anchors;
			let firstPara = true;
			const visit = (node) => {
				for (let c = node.firstChild; c; c = c.nextSibling) {
					if (c.nodeType === Node.TEXT_NODE) {
						if (c.nodeValue.length > 0) anchors.push({ kind: "text", node: c, len: c.nodeValue.length });
					} else if (c.nodeType === Node.ELEMENT_NODE) {
						if (c.tagName === "BR") {
							// Lexical 的行尾 managed br（data-lexical-managed-linebreak）是
							// 「让空行可见」的占位标记，不产生新行——不计为行分隔。
							if (c.getAttribute && c.getAttribute("data-lexical-managed-linebreak") != null) continue;
							anchors.push({ kind: "br", el: c, len: 1 });
							continue;
						}
						if (c.tagName === "P") {
							if (!firstPara) anchors.push({ kind: "para", el: c, len: 1 });
							firstPara = false;
							visit(c);
							continue;
						}
						if (c.matches && c.matches(CHIP_HOST_SEL)) { anchors.push({ kind: "chip", el: c, len: 1 }); continue; }
						if (c.matches && c.matches(TEXT_REF_SEL)) {
							// 引用/命令装饰：内容仍是普通文本（非原子 chip），记录投影区间
							// 供渲染层染色；文本照常下钻进锚表。
							const start = anchorsText(anchors).length;
							visit(c);
							const end = anchorsText(anchors).length;
							if (end > start) refs.push({ start, end });
							continue;
						}
						// 其余元素（B/I/STRONG/DIV 等富文本粘贴产物、装饰壳）一律继续
						// 下钻收集文字——「忽略内容」会把粘贴的富文本结构整个漏掉：锚表
						// 空转 → 渲染层空白 + 透明化已生效 = 大段粘贴「一片空白」（文字
						// 在编辑器里透明不可见，发送时却在）。chip 宿主已在上面拦截。
						visit(c);
					}
				}
			};
			visit(input);
			anchors.refs = refs;
			return anchors;
		}

		/** 锚表 → 投影文本。 */
		function anchorsText(anchors) {
			let s = "";
			for (const a of anchors) {
				if (a.kind === "text") s += a.node.nodeValue;
				else if (a.kind === "chip") s += CHIP_CHAR;
				else s += "\n";
			}
			return s;
		}

		/**
		 * DOM Selection 某端（node, offset）→ 投影 offset。文本端点按字符数，
		 * 元素端点按子节点位置，保留文本和换行锚之间的边界。
		 */
		function offsetFromSelection(input, anchors, node, off) {
			if (!node || !input.contains(node)) return null;
			const onElement = node.nodeType === Node.ELEMENT_NODE;
			const nextChild = onElement ? node.childNodes[off] : null;
			let acc = 0;
			for (const a of anchors) {
				const anchorNode = a.node || a.el;
				if (a.kind === "text" && anchorNode === node) return acc + Math.min(off, a.len);
				if ((a.kind === "br" && anchorNode === node) || (a.kind === "chip" && anchorNode.contains(node))) return acc;
				if (nextChild && (nextChild === anchorNode || nextChild.compareDocumentPosition(anchorNode) & Node.DOCUMENT_POSITION_FOLLOWING)) return acc;
				if (onElement && !nextChild && !node.contains(anchorNode)
					&& node.compareDocumentPosition(anchorNode) & Node.DOCUMENT_POSITION_FOLLOWING) return acc;
				acc += a.len;
			}
			return acc;
		}

		/** DOM Selection 的 anchor/focus 端 → 投影 offset。 */
		function domOffsetOf(input, anchors, useAnchor) {
			const sel = window.getSelection();
			if (!sel || sel.rangeCount === 0) return null;
			const node = useAnchor ? sel.anchorNode : sel.focusNode;
			const off = useAnchor ? sel.anchorOffset : sel.focusOffset;
			return offsetFromSelection(input, anchors, node, off);
		}

		/** 投影 offset → DOM Range 起点（沿锚表走到目标；br/chip 处取其后）。 */
		function rangeAtOffset(input, anchors, absOffset) {
			let acc = 0;
			const range = document.createRange();
			for (const a of anchors) {
				if (a.kind === "text") {
					if (absOffset <= acc + a.len) {
						try { range.setStart(a.node, Math.max(0, absOffset - acc)); } catch (err) { return null; }
						return range;
					}
					acc += a.len;
				} else {
					if (absOffset <= acc + 1) {
						try {
							if (absOffset <= acc) range.setStartBefore(a.el);
							else if (a.kind === "para") range.setStart(a.el, 0);
							else range.setStartAfter(a.el);
						} catch (err) { return null; }
						return range;
					}
					acc += 1;
				}
			}
			// 超尾：落在最后一个文本锚尾
			for (let i = anchors.length - 1; i >= 0; i--) {
				if (anchors[i].kind === "text") {
					try { range.setStart(anchors[i].node, anchors[i].len); } catch (err) { return null; }
					return range;
				}
			}
			try { range.selectNodeContents(input); range.collapse(false); } catch (err) { return null; }
			return range;
		}

		/** 设置 DOM Selection（投影文本 offset 区间）。 */
		function setSelectionByOffset(input, start, end) {
			const anchors = buildAnchors(input);
			const ra = rangeAtOffset(input, anchors, start);
			const rb = end == null || end === start ? ra : rangeAtOffset(input, anchors, end);
			if (!ra || !rb) return;
			const sel = window.getSelection();
			sel.removeAllRanges();
			const full = document.createRange();
			full.setStart(ra.startContainer, ra.startOffset);
			full.setEnd(rb.startContainer, rb.startOffset);
			sel.addRange(full);
		}
		//#endregion

		//#region dsh-composer-live: 渲染引擎
		/** 从编辑层复制影响排版与对齐的度量到 overlay（签名变化才重写）。
		 * font/行高度量优先从编辑器首个 <p>（行的真实排版容器）读——行高用 p 的
		 * computed line-height（行盒高，不是字形高；合成栈的 normal 行高不同但
		 * overlay 行 div 走同一 computed 值即可对齐）；padding 从 input 读；
		 * 首行常量垂直偏差（实测 ~2px）用动态 top 偏移吸收。 */
		const METRIC_KEYS = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing",
			"tabSize", "whiteSpace", "wordBreak", "overflowWrap", "wordWrap",
			"boxSizing", "textAlign", "textIndent"];
		/** 轻段主题度量（v0.4.0）：input 文字色（transparent 沿父链取一档）+ padding。
	 * 每键必读（两者都进渲染签名），单次 getComputedStyle 两个属性。 */
	function readThemeMetrics(input) {
		const cs = getComputedStyle(input);
		let color = cs.color;
		if (!color || color === "transparent" || color === "rgba(0, 0, 0, 0)") {
			color = getComputedStyle(input.parentElement).color;
		}
		return { color, padding: cs.padding };
	}

	function syncMetrics(input, ov) {
			const cs = getComputedStyle(input);
			const fp = input.querySelector(":scope > p:not(." + MONO + ")");
			const fc = fp ? getComputedStyle(fp) : cs;
			let color = cs.color;
			if (!color || color === "transparent" || color === "rgba(0, 0, 0, 0)") {
				color = getComputedStyle(input.parentElement).color;
			}
			const sig = [fc.fontFamily, fc.fontSize, fc.fontWeight, fc.lineHeight, cs.padding, color].join("|");
			if (ov.__dshClSig === sig) return color;
			for (const k of METRIC_KEYS) ov.style[k] = fc[k];
			ov.style.padding = cs.padding;
			ov.style.setProperty("--dsh-cl-line-margin", fc.marginTop + " 0 " + fc.marginBottom);
			ov.style.color = `var(--dsh-cl-ink, ${color})`;
			ov.__dshClSig = sig;
			return color;
		}

		/**
		 * 主渲染（幂等；所有同步路径必经）：
		 * 锚表收集（br/p 切行）→ 增量渲染 overlay 行 → 编辑器 p 打 class（chip 恢复
		 * 优先 / 代码行等宽）→ 度量/主题/工具栏高亮。
		 *
		 * 行对齐说明：编辑器是单 p + br 分行，行高由 font/line-height 决定——overlay
		 * 与编辑器同字体同行高（syncMetrics 复制），行高天然一致，无需逐行高度对齐。
		 */
		/** 摘透明化回官方原样显示（v0.5.0 三处共用：渲染降级 / 源码模式进入 / 清理）。
		 * 官方文字与渲染段同字体同坐标，来回切换无视觉跳变。 */
		function stripToOfficial(card, input, ov) {
			input.classList.remove(HOST, "dsh-cl-native");
			clearCodeFonts(input);
			input.querySelectorAll("." + KEEP).forEach((el) => el.classList.remove(KEEP));
			ov.innerHTML = "";
			card.__dshClRenderSig = ""; // 兜底/源码态不入签名（退出时全量恢复）
		}

		function clearCodeFonts(input) {
			for (const el of input.__dshClCodeHosts || []) el.classList.remove(MONO);
			input.__dshClCodeHosts = null;
		}

		/** 给现有原生节点设字体。一个文字宿主混有代码和正文时，它们继续共用原字体。 */
		function markCodeFonts(input, anchors, states, lines) {
			if (!states.some((st) => st.inCode)) {
				clearCodeFonts(input);
				return "";
			}
			const hosts = new Map();
			const runs = [];
			let row = 0, col = 0;
			for (const anchor of anchors) {
				if (anchor.kind === "chip") { col++; continue; }
				if (anchor.kind !== "text") { row++; col = 0; continue; }
				const host = anchor.node.parentElement;
				const parts = anchor.node.nodeValue.split("\n");
				for (let i = 0; i < parts.length; i++) {
					if (i) { row++; col = 0; }
					const len = parts[i].length;
					if (!len) continue;
					if (!hosts.has(host)) {
						// 只标记自身承载文字的节点，避免字体沿树传到其它内容。
						hosts.set(host, host !== input && Array.from(host.children).every((child) => child.tagName === "BR"));
					}
					if (!states[row].inCode || paraHasChip(lines[row])) hosts.set(host, false);
					runs.push({ host, row, start: col, end: col + len });
					col += len;
				}
			}
			const next = new Set();
			for (const [host, eligible] of hosts) {
				if (!eligible) continue;
				host.classList.add(MONO);
				next.add(host);
			}
			for (const prev of input.__dshClCodeHosts || []) {
				if (!next.has(prev)) prev.classList.remove(MONO);
			}
			input.__dshClCodeHosts = next;

			// 整行等宽时签名与字符数无关，代码内普通输入仍可复用其它行的度量。
			const fontRuns = [];
			for (const run of runs) {
				if (!next.has(run.host)) continue;
				const prev = fontRuns[fontRuns.length - 1];
				if (prev && prev.row === run.row && prev.end === run.start) prev.end = run.end;
				else fontRuns.push(run);
			}
			return fontRuns.map(({ row, start, end }) =>
				start === 0 && end === lines[row].length ? String(row) : row + ":" + start + "-" + end
			).join(",");
		}

		// 排版层只保存视图和原文位置。焦点、粘贴、撤销、草稿和发送始终由同一个官方输入框管理。
		function readingLayoutCss() {
			return `
				.dsh-cl-reading[hidden], .dsh-cl-reading-caret[hidden] { display:none!important }
				.dsh-cl-reading { position:relative; padding:var(--cl-reading-padding,0); }
				.dsh-cl-reading-on { position:relative; overflow:clip }
				.dsh-cl-reading-on > [data-composer-input] { position:absolute!important; inset:0 0 auto!important; width:100%!important; max-height:100%!important; overflow:clip!important; opacity:0!important; pointer-events:none!important; }
				.dsh-cl-reading-on > .dsh-cl-live, .dsh-cl-reading-on > .dsh-cl-sentinel { visibility:hidden }
				.dsh-cl-live:has(~ [data-composer-input]:is(.dsh-cl-composing,.dsh-cl-native)) { visibility:hidden }
				.dsh-cl-reading-on > :is([data-composer-input], .dsh-cl-live) { translate:var(--cl-input-x,0px) var(--cl-input-y,0px); }
				.dsh-cl-reading ::highlight(dsh-cl-composition) { text-decoration:underline; }
				.dsh-cl-reading-caret { position:absolute; pointer-events:none; width:1.5px; background:var(--dsh-cl-ink,currentColor); z-index:2; }
				.dsh-cl-link-editor {
					box-sizing:border-box; width:min(26rem,90vw); padding:1rem;
					border:1px solid var(--dsh-cl-control-border); border-radius:.65rem;
					background:var(--dsh-cl-control-bg); color:var(--dsh-cl-ink,var(--dsw-alias-label-primary,CanvasText));
				}
				.dsh-cl-link-editor h3 { margin:0 0 .7em; font-size:1.05em }
				.dsh-cl-link-editor label { display:grid; gap:.25em; margin:.65em 0 }
				.dsh-cl-link-editor input { font:inherit; color:inherit; padding:.4em; min-width:0; border:1px solid var(--dsh-cl-control-border); border-radius:.3em; background:transparent }
				.dsh-cl-link-editor footer { display:flex; justify-content:flex-end; gap:.55em; margin-top:1em }
				.dsh-cl-link-editor button {
					font:inherit; color:inherit; padding:.3em .7em; cursor:pointer;
					border:1px solid var(--dsh-cl-control-border); border-radius:.3em; background:transparent;
				}
				.dsh-cl-link-editor button:hover { background:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,currentColor 12%,transparent)); }
				.dsh-cl-link-editor button:active { background:var(--dsw-alias-interactive-bg-active,color-mix(in srgb,currentColor 20%,transparent)); }
				.dsh-cl-link-editor :is(input,button):focus-visible {
					outline:2px solid var(--dsh-cl-link,var(--dsw-alias-link,Highlight)); outline-offset:1px;
				}
				.dsh-cl-link-editor input::selection {
					background:var(--dsh-cl-selection-bg,var(--dsw-alias-bg-document-selection,Highlight));
					color:var(--dsh-cl-selection-fg,HighlightText);
				}
				.dsh-cl-link-editor::backdrop { background:var(--dsw-alias-bg-mask-1,color-mix(in srgb,CanvasText 30%,transparent)); }`;
		}

		function hideReading(card) {
			const view = card.__dshClReading;
			if (!view) return;
			clearReadingSelection(view);
			view.hidden = true;
			view.parentElement?.classList.remove("dsh-cl-reading-on");
			clearReadingOffset(view);
			if (card.__dshClReadCaret) card.__dshClReadCaret.hidden = true;
		}

		function editReadingRange(card, input, original, start, end, text) {
			if (findCard() !== card || card.querySelector(INPUT_SEL) !== input || !input.isContentEditable
				|| anchorsText(buildAnchors(input)) !== original) return false;
			input.focus({ preventScroll: true });
			setSelectionByOffset(input, start, end);
			queueInputEdit(card, input, { start, end, insert:text, paste:true, cursor:start + text.length });
			return true;
		}

		function activateReadingControl(card, input, control) {
			const src = card.__dshClReading.__source;
			if (control.hasAttribute("data-cl-task-offset")) {
				const pos = Number(control.dataset.clTaskOffset);
				editReadingRange(card, input, src, pos, pos + 1, src[pos] === " " ? "x" : " ");
				return;
			}
			card.__dshClLinkDialog?.close();
			const { clLinkStart, clLinkEnd, clLinkLabel, clLinkUrl } = control.dataset;
			const dialog = document.createElement("dialog");
			dialog.className = "dsh-cl-link-editor";
			dialog.setAttribute("aria-label", "编辑链接");
			dialog.innerHTML = '<form><h3>编辑链接</h3><label>名称<input name="label" required></label><label>地址<input name="url" required></label><footer><button type="button">取消</button><button type="submit">保存</button></footer></form>';
			const form = dialog.firstElementChild;
			const label = form.elements.namedItem("label");
			const url = form.elements.namedItem("url");
			label.value = clLinkLabel;
			url.value = clLinkUrl;
			form.querySelector('[type="button"]').onclick = () => dialog.close();
			form.oninput = () => { label.setCustomValidity(""); url.setCustomValidity(""); };
			form.onsubmit = (event) => {
				event.preventDefault();
				const address = url.value.trim();
				const replacement = "[" + label.value + "](" + address + ")";
				const parsed = Array.from(scanMarkdownLinks(replacement))[0];
				if (!safeHref(address) || !parsed || parsed.end !== replacement.length || parsed.label !== label.value || parsed.url !== address) {
					url.setCustomValidity("请检查链接名称、地址以及括号是否成对。");
					form.reportValidity();
					return;
				}
				dialog.close();
				if (!editReadingRange(card, input, src, Number(clLinkStart), Number(clLinkEnd), replacement)) toast(card, "草稿已变化，请重新选择链接");
			};
			dialog.addEventListener("close", () => {
				dialog.remove();
				if (card.__dshClLinkDialog === dialog) card.__dshClLinkDialog = null;
			}, { once:true });
			document.body.append(dialog);
			card.__dshClLinkDialog = dialog;
			dialog.showModal();
			label.select();
		}

		function readingHit(view, x, y) {
			const target = document.elementFromPoint(x, y);
			const chip = target?.closest(".dsh-cl-reading-reference");
			if (chip && view.contains(chip)) {
				const rect = chip.firstElementChild.getBoundingClientRect();
				return readingSourceOffset(view, chip, x >= rect.left + rect.width / 2);
			}
			const range = document.caretRangeFromPoint?.(x, y);
			const line = target?.closest(READING_CARET_LINE);
			if (line && view.contains(line) && (!range || !line.contains(range.startContainer))) return readRange(line).start;
			return range ? readingSourceOffset(view, range.startContainer, range.startOffset) : null;
		}

		function setActiveReadingFence(view, fence) {
			if (fence === view.__fence) return;
			if (view.__fence) {
				const previous = view.__fence;
				previous.hidden = true;
				if (previous.dataset.clFenceLine === "open" && previous.nextElementSibling?.matches(".dsh-cl-reading-language")) {
					previous.nextElementSibling.hidden = false;
				}
			}
			view.__fence = fence;
			if (fence) {
				fence.hidden = false;
				if (fence.dataset.clFenceLine === "open" && fence.nextElementSibling?.matches(".dsh-cl-reading-language")) {
					fence.nextElementSibling.hidden = true;
				}
			}
		}

		function editableReadingPoint(view, src, pos) {
			if (view.__point?.pos === pos && view.__point.src === src) return view.__point.value;
			const fence = Array.from(view.querySelectorAll(READING_FENCE)).find((line) => {
				const { start, end } = readRange(line);
				return start <= pos && pos <= end;
			});
			setActiveReadingFence(view, fence);
			const token = view.__token;
			if (token && (pos < token.start || pos > token.end || !token.raw.isConnected)) {
				if (token.raw.parentNode) token.raw.replaceWith(token.formatted);
				view.__token = null;
			}
			let point = readingPointForOffset(view, pos);
			if (point && readingSourceOffset(view, point.node, point.offset) !== pos) {
				// 在隐藏的星号、反引号或网址中打字时，只展开包含光标的那一个行内元素。
				let formatted;
				for (const el of view.querySelectorAll("strong,em,del,:not(pre) > code[data-cl-start],[data-cl-link-start]")) {
					if (Number(el.dataset.clStart) <= pos && pos <= Number(el.dataset.clEnd)) formatted = el;
				}
				if (formatted) {
					const start = Number(formatted.dataset.clStart), end = Number(formatted.dataset.clEnd);
					if (formatted.querySelector(".dsh-cl-reading-reference")) return null;
					const raw = readingElement("span", start, end);
					appendReadingText(raw, src.slice(start, end), start);
					formatted.replaceWith(raw);
					view.__token = { formatted, raw, start, end };
					point = { node:raw.firstChild, offset:pos - start };
				} else point = null;
			}
			view.__point = { src, pos, value:point };
			return point;
		}

		function readingCaretRect(point) {
			if (point.node.__clReference) {
				const r = point.box.getBoundingClientRect();
				return new DOMRect(point.offset ? r.right : r.left, r.top, 0, r.height);
			}
			if (point.box) return point.box.getBoundingClientRect();
			const range = document.createRange();
			range.setStart(point.node, point.offset);
			range.collapse(true);
			return range.getClientRects()[0];
		}

		function clearReadingSelection(view) {
			if (!view.__selection) return;
			CSS.highlights.delete("dsh-cl-selection");
			view.__selection = null;
		}

		// 原生编辑器仍持有有方向的选区。只在阅读层绘制对应的可见文字，
		// 不展开选区经过的 Markdown 标记，也不往文字节点里插入高亮标签。
		function readingSelectionRange(view, anchor, focus) {
			if (!CSS.highlights || typeof Highlight !== "function" || anchor == null || focus == null) return null;
			const start = Math.min(anchor, focus), end = Math.max(anchor, focus);
			const previous = view.__selection;
			if (previous?.start === start && previous.end === end) return previous.range;
			const from = readingPointForOffset(view, start);
			const to = readingPointForOffset(view, end);
			if (!from || !to) return null;
			const range = document.createRange();
			range.setStart(from.node, from.offset);
			range.setEnd(to.node, to.offset);
			// 仅选中了隐藏标记时，回到原文显示实际选中的字符。
			if (range.collapsed || !range.toString()) return null;
			view.__selection = { start, end, range };
			CSS.highlights.set("dsh-cl-selection", new Highlight(range));
			return range;
		}

		function mountReading(card, input) {
			const view = document.createElement("div");
			view.className = "dsh-cl-reading";
			view.hidden = true;
			const caret = document.createElement("span");
			caret.className = "dsh-cl-reading-caret";
			caret.setAttribute("aria-hidden", "true");
			caret.hidden = true;
			input.before(view, caret);
			card.__dshClReading = view;
			card.__dshClReadCaret = caret;
			const controls = "[data-cl-link-start],[data-cl-task-offset]";
			const finishPointer = (e) => {
				const press = view.__dragStart;
				if (!press || e.pointerId !== press.id) return;
				press.events.abort();
				view.__dragStart = null;
				if (e.type === "pointercancel" || !view.isConnected || !input.isConnected) return;
				const drag = Math.hypot(e.clientX - press.x, e.clientY - press.y) > 4;
				const inside = view.contains(e.target);
				const reference = inside && e.target.closest(".dsh-cl-reading-reference")?.__clReference;
				const control = inside && e.target.closest(controls);
				if (!drag && control && !e.shiftKey) { activateReadingControl(card, input, control); return; }
				const selection = window.getSelection();
				const selected = !selection.isCollapsed && view.contains(selection.anchorNode) && view.contains(selection.focusNode);
				const bounds = view.getBoundingClientRect();
				const hit = e.clientY >= bounds.bottom ? view.__source.length : e.clientY < bounds.top ? 0 :
					readingHit(view, Math.max(bounds.left + 1, Math.min(bounds.right - 1, e.clientX)), e.clientY);
				const a = press.anchor ?? (selected ? readingSourceOffset(view, selection.anchorNode, selection.anchorOffset) : (drag ? press.hit : hit));
				const b = selected && !e.shiftKey ? readingSourceOffset(view, selection.focusNode, selection.focusOffset) : hit;
				if (a == null || b == null) return;
				input.focus({ preventScroll:true });
				const anchors = buildAnchors(input);
				const start = rangeAtOffset(input, anchors, a);
				const end = rangeAtOffset(input, anchors, b);
				if (start && end) selection.setBaseAndExtent(start.startContainer, start.startOffset, end.startContainer, end.startOffset);
				// 文件的打开行为仍由宿主判断，会话引用不自行导航。
				if (reference && !drag && !e.shiftKey && input.contains(reference)) reference.click();
				render(card);
			};
			view.addEventListener("pointerdown", (e) => {
				if (e.button !== 0 || !e.isPrimary) return;
				// 加粗等操作已写入原文，下一帧排版可能还没运行。命中测试必须用最新偏移。
				const anchors = buildAnchors(input);
				if (view.__source !== anchorsText(anchors)) render(card);
				if (view.hidden) return;
				clearReadingSelection(view);
				const anchor = e.shiftKey ? domOffsetOf(input, anchors, true) : null;
				view.__dragStart?.events.abort();
				const events = new AbortController();
				view.__dragStart = { id:e.pointerId, x:e.clientX, y:e.clientY, anchor, hit:readingHit(view, e.clientX, e.clientY), events };
				// 拖到卡片外松手也将选区交回官方编辑器，复制与剪切才会得到原文。
				for (const type of ["pointerup","pointercancel"]) window.addEventListener(type, finishPointer, { capture:true, signal:events.signal });
			});
			view.addEventListener("keydown", (e) => {
				const control = e.target.closest(controls);
				if (control && (e.key === "Enter" || e.key === " ")) {
					e.preventDefault(); e.stopPropagation();
					activateReadingControl(card, input, control);
				}
			}, true);
			return view;
		}

		// 浏览器按原文的换行位置处理方向键。阅读状态则沿屏幕上实际看到的上一行/下一行移动。
		function moveReadingCaret(card, input, e) {
			if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
			const direction = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
			const view = card.__dshClReading, caret = card.__dshClReadCaret;
			if (!direction || !view || view.hidden || !caret || caret.hidden || e.target !== input) return;
			const r = caret.getBoundingClientRect();
			const bounds = view.getBoundingClientRect();
			const srcPos = card.__dshClCaret;
			const scroll = card.querySelector(SCROLL_SEL);
			const viewport = scroll.getBoundingClientRect();
			const oldScroll = scroll.scrollTop;
			const x = card.__dshClArrowX ?? r.left;
			let y = direction > 0 ? r.bottom + 2 : r.top - 2;
			// 只走过当前行及紧邻的段落间距，实际命中的正文必须在阅读区里面。
			for (let n = 0; n < 12 && y >= bounds.top && y <= bounds.bottom; n++, y += direction * 4) {
				const scrollBy = y < viewport.top ? y - viewport.top - 3 : y > viewport.bottom ? y - viewport.bottom + 3 : 0;
				if (scrollBy) { scroll.scrollTop += scrollBy; y -= scroll.scrollTop - oldScroll; }
				const offset = readingHit(view, x, y);
				if (offset == null || offset === srcPos) continue;
				e.preventDefault(); e.stopImmediatePropagation();
				setSelectionByOffset(input, offset, offset);
				card.__dshClArrowX = x;
				render(card);
				return;
			}
			scroll.scrollTop = oldScroll;
		}

		function hasReadingMarkup(src) {
			return /(?:^[ \t]*(?:#{1,6}\s|>|[-+*]\s|\d+[.)]\s|[~`]{3}|[-*_]{3}|\|)|[*_`~\[])/m.test(src);
		}

		// 一枚引用只占一个原文位置。按原生节点定位，正文里粘贴的 U+FFFC 不是引用。
		function readingReferences(anchors, filler = -1) {
			const refs = [];
			let offset = 0;
			for (const a of anchors) {
				if (a.kind === "chip") {
					const face = a.el.firstElementChild;
					if (a.el.dataset.composerChip !== "reference" || !face?.matches("span[title]")) return null;
					refs.push({ start: offset - Number(filler >= 0 && offset > filler), face,
						label: face.title, style: face.className });
				}
				offset += a.len;
			}
			return refs;
		}

		// 在 Markdown 解析完之后才放入宿主的图标和标题。标题不参与 Markdown 解析，
		// 也不复制编辑器的节点标志。无法一一对应时保留真实输入框，避免隐藏引用。
		function placeReadingReferences(fragment, refs) {
			const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
			const nodes = [];
			for (let n = walker.nextNode(); n; n = walker.nextNode()) {
				if (n.data.includes(CHIP_CHAR)) nodes.push(n);
			}
			let i = 0;
			for (const node of nodes) {
				const range = readRange(node);
				if (!range || range.end - range.start !== node.length) return false;
				const parts = document.createDocumentFragment();
				let pos = 0;
				while (i < refs.length && refs[i].start < range.end) {
					const { face, start } = refs[i++];
					const at = start - range.start;
					if (at < pos || node.data[at] !== CHIP_CHAR || node.parentElement.closest("[data-cl-link-start]")) return false;
					appendReadingText(parts, node.data.slice(pos, at), range.start + pos);
					const chip = readingAtomic("span", start, start + 1);
					chip.className = "dsh-cl-reading-reference";
					chip.__clReference = face;
					chip.append(face.cloneNode(true));
					parts.append(chip);
					pos = at + 1;
				}
				appendReadingText(parts, node.data.slice(pos), range.start + pos);
				node.replaceWith(parts);
			}
			return i === refs.length;
		}

		function refreshReading(view, src, refs) {
			const previous = view.__references;
			if (view.__source === src && previous?.length === refs.length && refs.every((ref, i) => {
				const old = previous[i];
				return ref.start === old.start && ref.face === old.face && ref.label === old.label && ref.style === old.style;
			})) return true;
			const fragment = buildReadingSurface(src);
			if (refs.length && !placeReadingReferences(fragment, refs)) return false;
			// 输入时会替换排版节点，保留未改变的代码和表格的横向阅读位置。
			const blocks = "pre, .dsh-cl-reading-table";
			const scrolled = [];
			for (const [i, block] of view.querySelectorAll(blocks).entries()) {
				if (block.scrollLeft) scrolled.push({ i, left: block.scrollLeft, text: block.textContent });
			}
			clearReadingSelection(view);
			view.replaceChildren(fragment);
			if (scrolled.length) {
				const next = view.querySelectorAll(blocks);
				for (const { i, left, text } of scrolled) {
					if (next[i]?.textContent === text) next[i].scrollLeft = left;
				}
			}
			view.__source = src;
			view.__references = refs;
			view.__token = view.__point = view.__fence = null;
			return true;
		}

		function syncReading(card, input, composition) {
			const src = composition?.src ?? card.__dshClSrc;
			const epoch = card.__dshClReading;
			if (epoch && epoch.__input !== input) {
				hideReading(card);
				epoch.remove();
				card.__dshClReadCaret?.remove();
				card.__dshClReading = null;
			}
			if (!src || !input.isContentEditable || !input.classList.contains(HOST)
				|| (menuOpen(card) && !card.querySelector("[data-trigger-menu]")) || (input.dataset.phase && input.dataset.phase !== "plain")
				|| (!composition && !hasReadingMarkup(src))) { hideReading(card); return; }
			const refs = src.includes(CHIP_CHAR) ? readingReferences(composition?.anchors || buildAnchors(input), composition?.filler) : [];
			if (!refs) { hideReading(card); return; }
			const view = card.__dshClReading || mountReading(card, input);
			view.__input = input;
			if (!refreshReading(view, src, refs)) { hideReading(card); return; }
			const focused = document.activeElement === input;
			let pos = composition ? composition.focus : card.__dshClCaret;
			// 拖选期间焦点会短暂离开输入框。保持已展开的标记，直到松手交还选区。
			if (!focused && !view.__dragStart && view.__token) {
				view.__token.raw.replaceWith(view.__token.formatted);
				view.__token = view.__point = null;
			}
			if (!focused && !view.__dragStart && view.__fence) {
				setActiveReadingFence(view, null);
				view.__point = null;
			}
			let collapsed = !!composition || window.getSelection()?.isCollapsed;
			const pending = card.__dshClReadingDelete;
			if (!composition && focused && pending?.input === input) {
				// 删除空列表/引用标记时，插件先替宿主选中字符。这个临时选区和
				// 宿主提交正文后尚未落位的光标都只影响绘制，原生选区仍由宿主管理。
				if (src === pending.after) {
					if (collapsed && pos === pending.start) card.__dshClReadingDelete = null;
					pos = pending.start;
					collapsed = true;
				} else if (src === pending.before) {
					if (pos == null || (!collapsed && pos === pending.start && domOffsetOf(input, buildAnchors(input), false) === pending.end)) {
						pos = pending.caret;
						collapsed = true;
					}
				} else card.__dshClReadingDelete = null;
			}
			let range = null, point = null;
			if (focused && !collapsed) {
				range = readingSelectionRange(view, pos, card.__dshClFocus);
				if (!range) { hideReading(card); return; }
			} else {
				clearReadingSelection(view);
				if (focused) {
					point = pos != null && editableReadingPoint(view, src, pos);
					if (!point || readingSourceOffset(view, point.node, point.offset) !== pos) { hideReading(card); return; }
				}
			}
			if (view.hidden) {
				view.style.setProperty("--cl-reading-padding", getComputedStyle(input).padding);
				view.hidden = false;
				view.parentElement.classList.add("dsh-cl-reading-on");
			}
			const caret = card.__dshClReadCaret;
			caret.hidden = !point;
			if (range) {
				// 宿主的复制菜单读取原生选区坐标。将其中心和上沿对准阅读区。
				const visible = range.getBoundingClientRect();
				const native = window.getSelection().getRangeAt(0).getBoundingClientRect();
				alignInputOffset(view, visible.left + visible.width / 2 - native.left - native.width / 2, visible.top - native.top);
				if (card.__dshClFloat) updateFloat(card, card.__dshClFloat);
				return;
			}
			if (!point) return;
			let rect = readingCaretRect(point);
			if (!rect?.height) { hideReading(card); return; }
			const moved = caret.__lastPos !== pos || caret.__lastSrc !== src;
			const pointElement = point.node.nodeType === Node.ELEMENT_NODE ? point.node : point.node.parentElement;
			const horizontal = pointElement?.closest("pre, .dsh-cl-reading-table");
			if (horizontal) {
				const left = horizontal.getBoundingClientRect().left + horizontal.clientLeft;
				const right = left + horizontal.clientWidth;
				if (moved || composition?.starting || caret.__lastHorizontalWidth !== horizontal.clientWidth) {
					if (rect.left < left + 2) horizontal.scrollLeft += rect.left - left - 2;
					else if (rect.left > right - 2) horizontal.scrollLeft += rect.left - right + 2;
					rect = readingCaretRect(point);
				}
				caret.__lastHorizontalWidth = horizontal.clientWidth;
				// 手动滚动以查看别处时，光标跟随滚动视口裁剪。
				if (rect.left < left || rect.left >= right) { caret.hidden = true; return; }
			} else {
				caret.__lastHorizontalWidth = null;
			}
			const parent = caret.offsetParent.getBoundingClientRect();
			caret.style.left = rect.left - parent.left + "px";
			caret.style.top = rect.top - parent.top + "px";
			caret.style.height = rect.height + "px";
			if (moved) {
				const scroll = card.querySelector(SCROLL_SEL);
				const bounds = scroll?.getBoundingClientRect();
				if (bounds && rect.top < bounds.top) scroll.scrollTop += rect.top - bounds.top;
				else if (bounds && pos === src.length && rect.bottom >= bounds.bottom - 1) {
					// 最后一行贴着下沿时一并露出底部留白，避免开始拖选时浏览器再滚一小段。
					scroll.scrollTop = scroll.scrollHeight;
				} else if (bounds && rect.bottom > bounds.bottom) scroll.scrollTop += rect.bottom - bounds.bottom;
				caret.__lastPos = pos;
				caret.__lastSrc = src;
			}
			// Lexical 和浏览器会主动把原生选区滚进视野。让它们看到阅读层的光标位置，
			// 避免按一次键时先滚向原文，再由阅读层滚回来。
			alignInputCaret(view, input, window.getSelection(), readingCaretRect(point), pos);
		}

		function clearReadingOffset(view) {
			if (!view.__inputX && !view.__inputY) return;
			view.parentElement?.style.removeProperty("--cl-input-x");
			view.parentElement?.style.removeProperty("--cl-input-y");
			view.__inputX = view.__inputY = 0;
		}

		function alignInputCaret(view, input, selection, rect, focus) {
			if (!rect || !input.contains(selection?.focusNode)) return;
			const nativeRange = document.createRange();
			nativeRange.setStart(selection.focusNode, selection.focusOffset);
			nativeRange.collapse(true);
			let nativeRect = nativeRange.getClientRects()[0];
			const next = selection.focusNode.childNodes[selection.focusOffset];
			if (!nativeRect?.height && next?.nodeName === "BR") nativeRect = next.getBoundingClientRect();
			if (!nativeRect?.height) {
				const textRange = rangeAtOffset(input, buildAnchors(input), focus);
				nativeRect = textRange?.getClientRects()[0];
			}
			if (!nativeRect?.height) return;
			alignInputOffset(view, rect.left - nativeRect.left, rect.bottom - nativeRect.bottom);
		}

		function alignInputOffset(view, dx, dy) {
			if (Math.abs(dx) > .1) {
				view.__inputX = (view.__inputX || 0) + dx;
				view.parentElement.style.setProperty("--cl-input-x", view.__inputX + "px");
			}
			if (Math.abs(dy) > .1) {
				view.__inputY = (view.__inputY || 0) + dy;
				view.parentElement.style.setProperty("--cl-input-y", view.__inputY + "px");
			}
		}

		function clearCompositionPosition(input) {
			input.classList.remove("dsh-cl-composing");
			CSS.highlights?.delete("dsh-cl-composition");
		}

		// Chromium 上 Lexical 会在组字节点尾暂放一个零宽空格。仅在其余原文和
		// 本轮输入法文字完全吻合时认作占位符，草稿里原有的零宽字符照常保留。
		function compositionPlaceholder(raw, expected) {
			if (raw.length !== expected.length + 1) return -1;
			let i = 0;
			while (i < expected.length && raw[i] === expected[i]) i++;
			return raw[i] === "\u200b" && raw.slice(i + 1) === expected.slice(i) ? i : -1;
		}

		function syncReadingComposition(card, input, composition, starting = false) {
			if (!composition.reading) return;
			const selection = window.getSelection();
			if (!input.contains(selection?.focusNode)) return;
			const anchors = buildAnchors(input);
			const raw = anchorsText(anchors);
			const nativeFocus = domOffsetOf(input, anchors, false);
			if (nativeFocus == null) return;
			const { prefix, suffix } = composition;
			const expected = prefix + composition.text + suffix;
			const filler = compositionPlaceholder(raw, expected);
			const src = filler < 0 ? raw : expected;
			const focus = filler >= 0 && nativeFocus > filler ? nativeFocus - 1 : nativeFocus;
			syncReading(card, input, { src, focus, starting, anchors, filler });
			// 空段落的原生选区暂时可能没有矩形。只在阅读层自身无法定位时回退。
			if (card.__dshClReading?.hidden) {
				composition.reading = false;
				CSS.highlights?.delete("dsh-cl-composition");
				return;
			}
			if (!CSS.highlights || typeof Highlight !== "function") return;
			const name = "dsh-cl-composition";
			const end = src.length - suffix.length;
			if (end <= prefix.length || !src.startsWith(prefix) || !src.endsWith(suffix)) {
				CSS.highlights.delete(name);
				return;
			}
			const view = card.__dshClReading;
			const from = readingPointForOffset(view, prefix.length);
			const to = readingPointForOffset(view, end);
			if (!from || !to) { CSS.highlights.delete(name); return; }
			const range = document.createRange();
			range.setStart(from.node, from.offset);
			range.setEnd(to.node, to.offset);
			CSS.highlights.set(name, new Highlight(range));
		}

		function render(card) {
			// v0.5.0 渲染保险丝（主体级）：paint layer 路线下主链任何段抛错 =
			// 「文字已透明 + overlay 未画」= 用户面对空输入框——比崩溃更隐蔽。
			// 壳负责降级（摘透明化回官方显示 + 页面级标志防每键重抛 + console 留痕），
			// inner 负责渲染主体（含既有三类自愈型兜底，见其内部注释①②③——自愈型
			// 不设标志，下一轮重判；只有这里接住的真异常进入页面级降级，刷新重置）。
			const input0 = card.querySelector(INPUT_SEL);
			const ov0 = card.querySelector("." + LIVE);
			if (!input0 || !ov0) return;
			const composition = card.__dshClComposing;
			if (composition && composition.input !== input0) {
				clearCompositionPosition(card.__dshClComposing.input);
				card.__dshClComposing = null;
			}
			if (!card.__dshClComposing && input0.classList.contains("dsh-cl-composing")) clearCompositionPosition(input0);
			if (card.__dshClDegraded) return;
			// v0.5.0 源码模式（全局开关）：开启=全文显示 Markdown 标记的官方原样形态
			// （不透明化、无 overlay、无焦点行渲染——「看全部标记/检查结构」用）。
			// 首轮进入做一次清理，之后每轮直接早退；关闭时清标志，签名已空 → 全量恢复。
			if (sourceModeEnabled()) {
				hideReading(card);
				if (!card.__dshClSrcMode) {
					card.__dshClSrcMode = true;
					stripToOfficial(card, input0, ov0);
				}
				return;
			}
			if (card.__dshClSrcMode) card.__dshClSrcMode = false;
			try {
				if (card.__dshClComposing) {
					syncReadingComposition(card, input0, composition, composition.starting);
					composition.starting = false;
					return;
				}
				const readingLayout = input0.parentElement?.classList.contains("dsh-cl-reading-on");
				renderInner(card, input0, ov0);
				syncReading(card, input0);
				// 阅读层退出后，原生编辑器回到普通文档流。先按实际位置重画，
				// 避免露出按隐藏态输入框位置计算的坐标。
				if (readingLayout && !input0.parentElement?.classList.contains("dsh-cl-reading-on")) {
					renderInner(card, input0, ov0);
				}
			} catch (renderErr) {
				hideReading(card);
				stripToOfficial(card, input0, ov0);
				card.__dshClDegraded = true;
				console.error("[dsh-composer-live] render failed; degraded to native display until page reload:", renderErr);
			}
		}

		function renderInner(card, input, ov) {
			fixTriggerMenuPos(card); // 官方菜单悬空兜底（图片附件在场时 @// 菜单定位）
			const editable = input.getAttribute("contenteditable") === "true";
			input.classList.toggle(HOST, editable);
			if (!editable) {
				input.classList.remove("dsh-cl-native");
				clearCodeFonts(input);
				ov.innerHTML = "";
				card.__dshClRenderSig = "";
				card.__dshClRowCache = null;
				return;
			}
			const anchors = buildAnchors(input);
			const src = anchorsText(anchors);
			const lines = src.split("\n");
			const caret = domOffsetOf(input, anchors, true);
			const caretF = domOffsetOf(input, anchors, false);
			card.__dshClFocus = caretF;
			const cursorLine = caret == null ? -1 : src.slice(0, caret).split("\n").length - 1;

			// 焦点行（v0.3.0）：选区覆盖行=源码形态，其余行=阅读形态；无焦点全阅读。
			// states 上移到签名前（computeEditLines 需要；O(行数) 遍历，短路路径无感）。
			const states = computeBlockStates(lines);
			const editSet = computeEditLines(lines, caret, caretF, document.activeElement === input);

			// 度量与主题（v0.2.17 上移到短路点之前：主题色是签名的组成部分）。
			// v0.4.0 拆轻重段：轻段每键只读 color+padding（进签名），重段（度量全量
			// 复制到 ov 的 syncMetrics）挪到签名 miss 之后——签名命中路径（空闲轮询/
			// 同行光标移动/selectionchange 噪音）从 2-3 次 getComputedStyle×6 属性降
			// 为 1 次×2 属性。padding 必须进签名：input 内距变化要能击穿签名让重段
			// 跑（原实现靠每键跑 syncMetrics 的守卫捕捉，拆开后由签名承担）。
			const scrollEl0 = card.querySelector(SCROLL_SEL);
			const themeMetrics = readThemeMetrics(input);
			const color0 = themeMetrics.color;
			if (scrollEl0) {
				scrollEl0.classList.toggle("dsh-cl-light", isLightColor(color0));
				document.body.classList.toggle("dsh-cl-light", isLightColor(color0));
			}

			// v0.4.0 慢通道：字体栈合成 + 卡底实测只随「主题/字体设置/换肤」变（分钟
			// 级频率），共用 slowKey（color0 变化即时失效 + 2s 时间桶兜底不改文字色的
			// 换肤场景）——key 未变直接用上轮结果，把每键 3-6 次祖先链/哨兵
			// getComputedStyle 从打字路径移除。旧宿主的卡面后备色写在 body 级：工具栏
			// 在卡外（v0.2.14），沿 DOM 继承全可达。
			const slowKey = color0 + "|" + Math.floor(Date.now() / 2000);
			const sentinel = card.__dshClSentinel;
			if (sentinel && sentinel.isConnected && card.__dshClFontKey !== slowKey) {
				card.__dshClFontKey = slowKey;
				const sc = getComputedStyle(sentinel);
				const merged = buildCodeFont(sc.getPropertyValue("--ds-font-family-code"), sc.fontFamily);
				if (card.__dshClFontSig !== merged) {
					card.__dshClFontSig = merged;
					card.style.setProperty("--dsh-cl-code-font", merged);
				}
			}
			if (card.__dshClBgKey !== slowKey) {
				card.__dshClBgKey = slowKey;
				const cardBg = effectiveCardBg(card);
				if (document.body.__dshClCardBg !== cardBg) {
					document.body.__dshClCardBg = cardBg;
					document.body.style.setProperty("--dsh-cl-fallback-card-bg", cardBg);
				}
			}

			// 原生节点字体须在测量之前确定。
			const codeFontSig = markCodeFonts(input, anchors, states, lines);
			// 纯文本始终由同一个原生文字层绘制，避免组字时切换到相差半像素的行盒。
			// 含引用时，阅读层退出（如拖选）也要整层让位，不能叠画其它行。
			const hasChip = src.includes(CHIP_CHAR);
			input.classList.toggle("dsh-cl-native", hasChip || !hasReadingMarkup(src));
			for (const p of input.querySelectorAll(":scope > p")) p.classList.toggle(KEEP, hasChip);

			// ===== 渲染签名短路（v0.2.17 性能优化的核心） =====
			// 视觉输出只依赖：内容(src) + 光标行(围栏高亮) + 几何（相对 overlay——渲染
			// 输出本身用相对坐标，滚动时字符与 overlay 视口坐标同步变化、差值不变，用
			// 相对量保证滚动零重渲染）+ 字体栈 + 主题色 + 节点用字体的范围。全部相同 → 逐字符
			// 测量与 innerHTML 重建整体跳过（只更新随精确光标变的工具栏高亮）。idle 轮询 /
			// selectionchange / 页面 DOM 噪音路径的无效全量渲染由此消除（优化前 200 行
			// 文档空闲实测 16 次/秒全量 × ~60ms = 98% 主线程占用、打字 6fps）。
			const irx = input.getBoundingClientRect();
			const orx = ov.getBoundingClientRect();
			const geometry = [(irx.left - orx.left).toFixed(3), (irx.top - orx.top).toFixed(3),
				irx.width.toFixed(3), themeMetrics.padding, input.parentElement?.classList.contains("dsh-cl-reading-on")].join("|");
			// editSig：选区行集合的指纹（焦点行切换/拖选跨行/焦点进出都要重渲染——
			// cursorLine 只覆盖「光标所在行变化」，选区另一端变化与焦点态变化由它捕捉）
			const editSig = editSet ? "e" + Array.from(editSet).join(",") : "r";
			const renderSig = [src, cursorLine, editSig, geometry, card.__dshClFontSig || "", color0, codeFontSig].join("\u0000");
			if (card.__dshClRenderSig === renderSig) {
				updateToolbarMarks(card, src, caret);
				card.__dshClCaret = caret;
				return;
			}
			card.__dshClRenderSig = renderSig;
			syncMetrics(input, ov);
			if (!card.__dshClRowCache) card.__dshClRowCache = { gen: "", prevLines: [], entries: [], rowEls: [] };
			// 字体、几何或主题改变后，行缓存必须重新测量。
			const layoutGen = [geometry, ov.__dshClSig, card.__dshClFontSig || "", color0, codeFontSig].join("|");

			// 字符锚定渲染：逐字符测量编辑器 rect，渲染字符绝对定位画在同一坐标。
			// 三类兜底（都回退官方显示——移除透明化，保证任何情况都有文字可读；
			// 官方文字与渲染段同字体同坐标，来回切换无视觉跳变，下一轮渲染自愈）：
			// ① 锚表漏收检测：编辑器有文字但投影文本全空（未来官方结构变化/未知
			//    元素吞内容）——继续渲染就是「一片空白」；
			// ② 渲染抛错：测量/解析异常时 overlay 停在空白态 + 透明化已生效，同样空白；
			// ③ 批量插入中间态：粘贴等大段内容进入的窗口期（官方插入是异步的，渲染
			//    尚未跟上），「编辑器已有字但渲染段为 0」——此前用户看到的「粘贴后
			//    一片空白」正是这个约 1 秒的空窗（诊断实测：粘贴 1 秒后渲染正常）。
			const fallbackToOfficial = () => stripToOfficial(card, input, ov);
			const hasContent = input.textContent.replace(/￼/g, "").trim() !== "";
			if (hasContent && src.replace(/￼/g, "").trim() === "") {
				fallbackToOfficial();
			} else {
				try {
					renderCharOverlay(ov, input, anchors, lines, states, anchors.refs || [], card.__dshClRowCache, layoutGen, editSet);
					if (hasContent && ov.querySelectorAll(".dsh-cl-c").length === 0) fallbackToOfficial();
				} catch (err) {
					fallbackToOfficial();
				}
			}

			// 工具栏高亮（随精确光标位置变化——独立于签名，同行移动也更新）
			updateToolbarMarks(card, src, caret);
			card.__dshClSrc = src;
			card.__dshClCaret = caret;
		}

		/** 工具栏格式键高亮（依赖精确 caret——与重渲染签名解耦，selectionchange 轻路径用）。
		 * v0.4.2 只轮转 FMT_KEYS 白名单：浮动条开关/展开键的 active 是开关态不是
		 * 「光标处格式命中」语义，且复用工具栏路径会把它们收进 __dshClBtns——
		 * 无差别 toggle 会把展开键高亮清掉（既有小 bug，一并修复）。 */
		function updateToolbarMarks(card, src, caret) {
			if (card.__dshClBtns && caret != null) {
				const marks = decideActiveMarks(src, caret);
				for (const kind of FMT_KEYS) {
					const btn = card.__dshClBtns[kind];
					if (btn) btn.classList.toggle("dsh-cl-active", marks.indexOf(kind) !== -1);
				}
			}
		}
		//#endregion

		//#region dsh-composer-live: 插入通道
		/** 在当前选区插入单行文本，或在折叠光标处补多个 Lexical 换行。 */
		function insertInline(input, text) {
			if (!text.includes("\n")) {
				document.execCommand("insertText", false, text);
				return;
			}
			const lines = text.split("\n");
			for (let i = 0; i < lines.length; i++) {
				if (i > 0) dispatchBeforeInput(input, "insertParagraph");
				if (lines[i]) dispatchBeforeInput(input, "insertText", lines[i]);
			}
		}

		function dispatchBeforeInput(input, inputType, data) {
			input.dispatchEvent(new InputEvent("beforeinput", { inputType, data, bubbles: true, cancelable: true }));
		}

		function replayTextPaste(input, text) {
			const dt = new DataTransfer();
			dt.setData("text/plain", text);
			const replay = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt });
			replay.__dshClSynthetic = true;
			return !input.dispatchEvent(replay);
		}

		function draftSelection(input) {
			const anchors = buildAnchors(input);
			const anchor = domOffsetOf(input, anchors, true);
			const focus = domOffsetOf(input, anchors, false);
			if (anchor == null || focus == null) return null;
			return { text: anchorsText(anchors), start: Math.min(anchor, focus), end: Math.max(anchor, focus) };
		}

		function sameDraftSelection(before, current) {
			return !!current && before.text === current.text && before.start === current.start && before.end === current.end;
		}

		function invalidateInputEdit(card) {
			card.__dshClEditRevision = (card.__dshClEditRevision || 0) + 1;
			card.__dshClReadingDelete = null;
		}

		/** 延后等宿主提交时，用户的新操作优先。替换草稿和恢复选区各自检查。 */
		function queueInputEdit(card, input, edit, snapshot = draftSelection(input)) {
			if (!snapshot || snapshot.text.slice(edit.start, edit.end).includes(CHIP_CHAR)) return;
			invalidateInputEdit(card);
			const revision = card.__dshClEditRevision;
			const stillEditing = () => card.__dshClEditRevision === revision && !card.__dshClComposing
				&& input.isConnected && card.contains(input) && document.activeElement === input
				&& input.getAttribute("contenteditable") === "true"
				&& (!input.getAttribute("data-phase") || input.getAttribute("data-phase") === "plain");
			const apply = () => {
				if (!stillEditing() || !sameDraftSelection(snapshot, draftSelection(input))) {
					if (edit.cancelMessage && input.isConnected && card.contains(input)) toast(card, edit.cancelMessage);
					return;
				}
				const movedSelection = edit.start !== snapshot.start || edit.end !== snapshot.end;
				if (movedSelection && snapshot.start === snapshot.end && !edit.insert && edit.start < edit.end) {
					const pending = { input, before: snapshot.text, after: snapshot.text.slice(0, edit.start) + snapshot.text.slice(edit.end),
						start: edit.start, end: edit.end, caret: snapshot.start };
					card.__dshClReadingDelete = pending;
					let frames = 3;
					const settle = () => {
						if (card.__dshClReadingDelete !== pending) return;
						if (--frames > 0) { requestAnimationFrame(settle); return; }
						card.__dshClReadingDelete = null;
						if (stillEditing()) render(card);
					};
					requestAnimationFrame(settle);
				}
				if (movedSelection) setSelectionByOffset(input, edit.start, edit.end);
				const write = () => {
					if (!stillEditing() || (movedSelection && !sameDraftSelection(
						{ text: snapshot.text, start: edit.start, end: edit.end }, draftSelection(input)))) return;
					card.__dshClWritingEdit = true;
					try {
						if (edit.paste) {
							if (!replayTextPaste(input, edit.insert)) return;
						}
						else if (edit.insert) insertInline(input, edit.insert);
						else dispatchBeforeInput(input, "deleteContentBackward");
					} catch (err) {
						console.warn("[dsh-composer-live] draft edit failed:", err);
						return;
					} finally {
						card.__dshClWritingEdit = false;
					}
					if (edit.message) toast(card, edit.message);
					const insertedEnd = edit.start + edit.insert.length;
					const selectionEnd = edit.selectionEnd ?? edit.cursor;
					if (edit.cursor == null || (edit.cursor === insertedEnd && selectionEnd === insertedEnd)) return;
					const expected = snapshot.text.slice(0, edit.start) + edit.insert + snapshot.text.slice(edit.end);
					setTimeout(() => {
						if (!stillEditing()) return;
						const after = draftSelection(input);
						if (sameDraftSelection({ text: expected, start: insertedEnd, end: insertedEnd }, after)) {
							setSelectionByOffset(input, edit.cursor, selectionEnd);
						}
					}, edit.caretDelay ?? 0);
				};
				// 手动移动到另一段原文时，让 Lexical 先同步 DOM 范围，再写入。
				if (movedSelection) setTimeout(write, 0);
				else write();
			};
			if (edit.immediate) apply();
			else setTimeout(apply, edit.delay ?? 0);
		}

		/** 工具栏格式动作执行（value/选区基于「投影文本」）。 */
		function applyWrapAction(card, input, kind) {
			if (card.__dshClComposing) return;
			const snapshot = draftSelection(input);
			if (!snapshot) return;
			const { text, start, end } = snapshot;
			const act = decideWrapAction(text, start, end, kind);
			if (!act) return;
			input.focus();
			const multiline = act.insert.includes("\n");
			// 已选中的原文就地替换，紧接着的点击只能取消后续光标恢复。
			const replaceSelection = act.at == null && start !== end;
			queueInputEdit(card, input, {
				start: act.at ?? start,
				end: act.at ?? end,
				insert: act.insert,
				paste: replaceSelection,
				immediate: replaceSelection,
				cursor: act.cursorEnd ?? act.cursorStart,
				caretDelay: multiline ? 120 : 0,
			}, snapshot);
		}
		//#endregion

		//#region dsh-composer-live: 候选菜单定位修正（官方 bug 兜底）
	/**
	 * 官方 input-trigger 候选菜单（[data-trigger-menu]，@ 引用与 / 命令共用）向上
	 * 展开时锚定「输入组件容器顶」——输入框带图片附件（附件栏占编辑器上方
	 * 66px+）时锚点不随之下移，菜单悬空 84px、整体浮出输入卡 300px+ 盖在
	 * 消息流上（2026-09-25 三组对照实测：无图 gap=12px 正常 / 有图 gap=84px /
	 * 抵消插件 padding-top 不变 → 官方自身定位问题，非本插件引入）。
	 *
	 * 兜底：菜单底边与编辑器顶的间隙 > 30px 时，用 transform:translateY 平移
	 * 到贴住编辑器上沿（同无附件形态，gap≈12px）。**必须用 translateY**：
	 * 实测官方菜单是 absolute + bottom:4px 锚定——bottom 锚定时 margin-top
	 * 零位移（首版 marginTop 方案实测不动，且 gap 不收敛导致叠加正反馈失控
	 * 累积到 7704px）、top 会与 bottom 冲突拉伸高度；官方无 transform（无弹出
	 * 动画冲突），getBoundingClientRect 含 transform——每轮重测实测 rect 天然
	 * 幂等收敛（gap 修到 12 即停），官方重开菜单是新元素修正不残留。只管与
	 * 输入卡横向重叠且向上展开（底边在编辑器上方）的菜单，向下展开与其他
	 * 组件弹层不碰；600px 上限防不可控场景的无限叠加。
	 */
	function fixTriggerMenuPos(card) {
		const menus = document.querySelectorAll("[data-trigger-menu]");
		if (!menus.length) return;
		const input = card.querySelector(INPUT_SEL);
		if (!input) return;
		const inputTop = input.getBoundingClientRect().top;
		const cardRect = card.getBoundingClientRect();
		for (const menu of menus) {
			if (!menu.isConnected) continue;
			const mr = menu.getBoundingClientRect();
			if (mr.width === 0 || mr.height === 0) continue;
			if (mr.right < cardRect.left || mr.left > cardRect.right) continue; // 与输入卡无关的弹层
			const gap = inputTop - mr.bottom;
			if (gap <= 30) continue; // 12px 正常贴边；向下展开 gap 为负
			const applied = parseFloat(menu.dataset.dshClTy) || 0;
			const total = applied + (gap - 12);
			if (total > 600) continue; // 防御：修不动（官方定位法变化）就别叠加
			menu.style.transform = "translateY(" + total + "px)";
			menu.dataset.dshClTy = String(total);
		}
	}
	//#endregion

	//#region dsh-composer-live: 选区浮动格式条
		/** 选区浮动条开关（v0.4.2 起默认关闭，工具栏按钮切换，localStorage 持久化）。 */
		function floatBarEnabled() {
			try { return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}").floatBar === true; }
			catch (err) { return false; }
		}

		/** v0.5.0 偏好合并写：多开关共存（floatBar/sourceMode/…），整对象覆盖写会互相
		 * 清掉对方的键（v0.4.2 单键时代无感，v0.5.0 起必须合并）。 */
		function setPrefs(patch) {
			let cur = {};
			try { cur = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") || {}; } catch (err) { /* 解析失败从空对象开始 */ }
			try { localStorage.setItem(PREFS_KEY, JSON.stringify(Object.assign(cur, patch))); } catch (err) { /* 隐私模式等写入失败 */ }
		}

		/** 源码模式开关（v0.5.0，默认关闭）：开启=全文显示 Markdown 标记的官方原样
		 * 形态——竞品与 ChatGPT 双重验证的刚需（检查标记结构/精确复制源码）。 */
		function sourceModeEnabled() {
			try { return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}").sourceMode === true; }
			catch (err) { return false; }
		}

		function updateFloat(card, floatBar) {
			if (card.__dshClComposing || !floatBarEnabled()) { floatBar.classList.remove("dsh-cl-float-on"); return; }
			const input = card.querySelector(INPUT_SEL);
			if (!input || input.getAttribute("contenteditable") !== "true") { floatBar.classList.remove("dsh-cl-float-on"); return; }
			if (menuOpen(card)) { floatBar.classList.remove("dsh-cl-float-on"); return; }
			const sel = window.getSelection();
			if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.anchorNode || !input.contains(sel.anchorNode)) {
				floatBar.classList.remove("dsh-cl-float-on");
				return;
			}
			const text = String(sel);
			if (!text.trim()) { floatBar.classList.remove("dsh-cl-float-on"); return; }
			const rect = (card.__dshClReading?.__selection?.range || sel.getRangeAt(0)).getBoundingClientRect();
			if (!rect || (rect.width === 0 && rect.height === 0)) { floatBar.classList.remove("dsh-cl-float-on"); return; }
			floatBar.style.left = Math.round(rect.left + rect.width / 2 - 70) + "px";
			floatBar.style.top = Math.round(rect.top - 40) + "px";
			floatBar.classList.add("dsh-cl-float-on");
		}
		//#endregion

		//#region dsh-composer-live: Esc 分发
		function handleEscape(e, card) {
			if (menuOpen(card)) return; // 候选/弹层开着 → 归官方
			const scroll = card.querySelector(SCROLL_SEL);
			if (scroll && scroll.classList.contains(EXPANDED)) {
				const btn = card.querySelector('[data-cl="expand"]');
				if (btn) btn.click();
				e.preventDefault();
				e.stopPropagation();
				return;
			}
			const stop = findButtonByHint(card, STOP_BTN_HINTS);
			if (stop) {
				e.preventDefault();
				e.stopPropagation();
				stop.click();
			}
		}
		//#endregion

		//#region dsh-composer-live: DOM wiring
		function bindToolbarButton(button, action) {
			let pressedWhileComposing = false;
			button.addEventListener("pointerdown", () => {
				pressedWhileComposing = !!findCard()?.__dshClComposing;
			});
			button.addEventListener("mousedown", (event) => {
				pressedWhileComposing ||= !!findCard()?.__dshClComposing;
				event.preventDefault();
			});
			button.addEventListener("click", (event) => {
				const ignore = findCard()?.__dshClComposing || (event.detail !== 0 && pressedWhileComposing);
				pressedWhileComposing = false;
				if (!ignore) action();
			});
		}

		function setupCard(card, scheduleRender) {
			if (!card) return;
			const input = card.querySelector(INPUT_SEL);
			if (!input) return;

			if (card.getAttribute(READY_KEY) !== "1") {
				card.setAttribute(READY_KEY, "1");
				const scroll = card.querySelector(SCROLL_SEL);
				if (scroll) scroll.classList.add("dsh-cl-anchor");

				// 卡外工具栏复用（v0.2.14）：card 重建（hero 切换/会话切换/官方重挂）后，
				// 旧工具栏仍留在 card 的父容器里——不能建第二份，找到即接管，
				// __dshClToolbar/__dshClBtns 指向既有节点（按钮闭包一律 findCard() 现查，
				// 无需重绑监听）。
				let toolbar = card.parentElement ? card.parentElement.querySelector("." + TOOLBAR) : null;
				if (toolbar) {
					card.__dshClToolbar = toolbar;
					card.__dshClBtns = {};
					for (const b of toolbar.querySelectorAll(".dsh-cl-btn")) {
						if (b.dataset.cl) card.__dshClBtns[b.dataset.cl] = b;
					}
					// 浮动条开关态从 localStorage 恢复（card 重建复用工具栏后按钮是旧节点，
					// class 还在；此调用幂等，防的是「复用前用户改过偏好」的边缘时序）
					const fb0 = toolbar.querySelector('[data-cl="floatbar"]');
					if (fb0) {
						const on0 = floatBarEnabled();
						fb0.classList.toggle("dsh-cl-active", on0);
						fb0.setAttribute("aria-pressed", on0 ? "true" : "false");
					}
					// 源码模式开关态同款恢复（v0.5.0）
					const sb0 = toolbar.querySelector('[data-cl="srcmode"]');
					if (sb0) {
						const onS = sourceModeEnabled();
						sb0.classList.toggle("dsh-cl-active", onS);
						sb0.setAttribute("aria-pressed", onS ? "true" : "false");
					}
				} else {
				// 常驻格式工具栏（6 格式键 + 展开键）
				toolbar = document.createElement("div");
				toolbar.className = TOOLBAR;
				toolbar.setAttribute("role", "toolbar");
				toolbar.setAttribute("aria-label", "格式工具栏");
				const fmtBtn = (kind, icon, label) => {
					const b = document.createElement("button");
					b.type = "button";
					b.className = "dsh-cl-btn";
					b.dataset.cl = kind;
					b.title = label;
					b.setAttribute("aria-label", label);
					b.innerHTML = iconSvg(icon);
					bindToolbarButton(b, () => {
						const c = findCard();
						const i = c && c.querySelector(INPUT_SEL);
						if (!i) return;
						applyWrapAction(c, i, kind);
						render(c);
					});
					card.__dshClBtns = card.__dshClBtns || {};
					card.__dshClBtns[kind] = b;
					return b;
				};
				toolbar.appendChild(fmtBtn("bold", "bold", "粗体 **文字**"));
				toolbar.appendChild(fmtBtn("italic", "italic", "斜体 *文字*"));
				toolbar.appendChild(fmtBtn("code", "code", "行内代码 `代码`"));
				toolbar.appendChild(fmtBtn("link", "link", "链接 [文字](地址)"));
				toolbar.appendChild(fmtBtn("list", "list", "列表项 - "));
				toolbar.appendChild(fmtBtn("block", "block", "代码块 ```"));
				// 选区浮动格式条开关（v0.4.2 起默认关闭——用户 2026-11-21 拍板：跟随选区
				// 浮出的格式条对部分用户是干扰，改为按需开启）。偏好存 localStorage 跨会话
				// 记住；开启瞬间若编辑器里恰有选区，主动刷一次让它立即浮现（selectionchange
				// 不会因点击按钮再触发）。
				const floatBtn = document.createElement("button");
				floatBtn.type = "button";
				floatBtn.className = "dsh-cl-btn";
				floatBtn.dataset.cl = "floatbar";
				floatBtn.title = "选区浮动格式条（选中文字时浮现 B/I/code/link）";
				floatBtn.setAttribute("aria-label", "选区浮动格式条开关");
				floatBtn.setAttribute("aria-pressed", "false");
				floatBtn.innerHTML = iconSvg("floatbar");
				{
					const on0 = floatBarEnabled();
					floatBtn.classList.toggle("dsh-cl-active", on0);
					floatBtn.setAttribute("aria-pressed", on0 ? "true" : "false");
				}
				bindToolbarButton(floatBtn, () => {
					const on = !floatBarEnabled();
					setPrefs({ floatBar: on }); // v0.5.0 合并写（整对象覆盖会清掉 sourceMode 等其它键）
					floatBtn.classList.toggle("dsh-cl-active", on);
					floatBtn.setAttribute("aria-pressed", on ? "true" : "false");
					const c = findCard();
					if (!c) return;
					if (on) { if (c.__dshClFloat) updateFloat(c, c.__dshClFloat); }
					else if (c.__dshClFloat) c.__dshClFloat.classList.remove("dsh-cl-float-on");
				});
				toolbar.appendChild(floatBtn);
				// 源码模式开关（v0.5.0）：开启=全文显示 Markdown 标记的官方原样形态
				// （不透明化/无渲染——检查标记结构、精确复制源码用；竞品与 ChatGPT 双重
				// 验证的刚需）。切换即时生效：开=摘渲染回官方，关=清签名全量恢复渲染。
				const srcBtn = document.createElement("button");
				srcBtn.type = "button";
				srcBtn.className = "dsh-cl-btn";
				srcBtn.dataset.cl = "srcmode";
				srcBtn.title = "源码模式（全文显示 Markdown 标记，停用实时渲染）";
				srcBtn.setAttribute("aria-label", "源码模式开关");
				srcBtn.setAttribute("aria-pressed", "false");
				srcBtn.innerHTML = iconSvg("srcmode");
				{
					const on1 = sourceModeEnabled();
					srcBtn.classList.toggle("dsh-cl-active", on1);
					srcBtn.setAttribute("aria-pressed", on1 ? "true" : "false");
				}
				bindToolbarButton(srcBtn, () => {
					const on = !sourceModeEnabled();
					setPrefs({ sourceMode: on });
					srcBtn.classList.toggle("dsh-cl-active", on);
					srcBtn.setAttribute("aria-pressed", on ? "true" : "false");
					const c = findCard();
					if (!c) return;
					if (on) {
						const i = c.querySelector(INPUT_SEL);
						const o = c.querySelector("." + LIVE);
						if (i && o) { stripToOfficial(c, i, o); c.__dshClSrcMode = true; }
					} else {
						c.__dshClSrcMode = false; // render 的源码分支已清签名 → 全量恢复
						render(c);
					}
				});
				toolbar.appendChild(srcBtn);
				const expandBtn = document.createElement("button");
				expandBtn.type = "button";
				expandBtn.className = "dsh-cl-btn";
				expandBtn.dataset.cl = "expand";
				expandBtn.title = "展开 / 收起（70vh 写作区）";
				expandBtn.setAttribute("aria-label", "展开或收起写作区");
				expandBtn.innerHTML = iconSvg("expand");
				bindToolbarButton(expandBtn, () => {
					// 现查 card：工具栏跨 card 重建存活（复用），闭包里的 card 可能已换实例
					const c = findCard();
					const s = c && c.querySelector(SCROLL_SEL);
					if (!s) return;
					const on = s.classList.toggle(EXPANDED);
					expandBtn.classList.toggle("dsh-cl-active", on);
					expandBtn.title = on ? "收起（恢复自动高度）" : "展开（70vh 写作区）";
					expandBtn.innerHTML = iconSvg(on ? "collapse" : "expand");
				});
				toolbar.appendChild(expandBtn);
				card.__dshClToolbar = toolbar; // 只创建不挂载——卡外挂载见下方搬正逻辑
				} // else（新建工具栏）结束

				// 选区浮动格式条（body 级 fixed）
				const floatBar = document.createElement("div");
				floatBar.className = FLOAT;
				floatBar.setAttribute("role", "toolbar");
				floatBar.setAttribute("aria-label", "选区格式");
				const mkFloatBtn = (kind, icon, label) => {
					const b = document.createElement("button");
					b.type = "button";
					b.className = "dsh-cl-btn";
					b.title = label;
					b.setAttribute("aria-label", label);
					b.innerHTML = iconSvg(icon);
					bindToolbarButton(b, () => {
						const c = findCard();
						const i = c && c.querySelector(INPUT_SEL);
						if (!i) return;
						applyWrapAction(c, i, kind);
						render(c);
					});
					return b;
				};
				floatBar.appendChild(mkFloatBtn("bold", "bold", "粗体"));
				floatBar.appendChild(mkFloatBtn("italic", "italic", "斜体"));
				floatBar.appendChild(mkFloatBtn("code", "code", "行内代码"));
				floatBar.appendChild(mkFloatBtn("link", "link", "链接"));
				document.body.appendChild(floatBar);
				card.__dshClFloat = floatBar;

				// 事件监听（挂 card capture，React/Lexical 替换内部节点后依然有效）
				if (card.__dshClDisposables) {
					for (const d of card.__dshClDisposables) { try { d(); } catch (err) { /* 已失效 */ } }
				}
				const disposables = card.__dshClDisposables = [];
				const on = (type, fn, opts) => {
					card.addEventListener(type, fn, opts);
					disposables.push(() => card.removeEventListener(type, fn, opts));
				};

				const liteRaf = () => scheduleRender(false);

				const plainPaste = plainPasteGestureTracker();
				card.__dshClPlainPaste = plainPaste;
				on("keydown", (e) => {
					if (e.key !== "ArrowDown" && e.key !== "ArrowUp") card.__dshClArrowX = null;
					else if (!card.__dshClComposing && !menuOpen(card)) moveReadingCaret(card, card.querySelector(INPUT_SEL), e);
				}, true);
				on("pointerdown", () => { card.__dshClArrowX = null; }, true);
				on("input", liteRaf, true);
				on("beforeinput", (e) => {
					if (e.isTrusted && !card.__dshClWritingEdit) invalidateInputEdit(card);
				}, true);
				const endComposition = (e) => {
					if (!card.__dshClComposing?.input.contains(e.target)) return;
					card.__dshClComposing = null;
					liteRaf();
				};
				on("focusout", (e) => {
					endComposition(e);
					invalidateInputEdit(card);
					plainPaste.reset();
				}, true);
				on("compositionstart", (e) => {
					const composer = card.querySelector(INPUT_SEL);
					if (!composer?.contains(e.target)) return;
					if (composer.classList.contains("dsh-cl-composing")) clearCompositionPosition(composer);
					const reading = card.__dshClReading;
					const anchors = buildAnchors(composer);
					const src = anchorsText(anchors);
					const anchor = domOffsetOf(composer, anchors, true);
					const focus = domOffsetOf(composer, anchors, false);
					card.__dshClComposing = {
						input: composer,
						reading: reading?.__input === composer && !reading.hidden && anchor != null && focus != null,
						starting: true,
						text: e.data || "",
						prefix: src.slice(0, Math.min(anchor, focus)),
						suffix: src.slice(Math.max(anchor, focus)),
					};
					composer.classList.add("dsh-cl-composing");
					if (card.__dshClComposing.reading) render(card);
					else hideReading(card);
					invalidateInputEdit(card);
					plainPaste.reset();
					floatBar.classList.remove("dsh-cl-float-on");
				}, true);
				on("compositionupdate", (e) => {
					const composition = card.__dshClComposing;
					if (composition?.input.contains(e.target)) composition.text = e.data;
				}, true);
				on("compositionend", endComposition, true);
				on("scroll", liteRaf, { capture: true, passive: true });

				on("paste", (e) => {
					if (e.__dshClSynthetic) return;
					invalidateInputEdit(card);
					const input2 = card.querySelector(INPUT_SEL);
					const plain = plainPaste.consume(input2);
					if (plain || card.__dshClComposing || !input2?.contains(e.target)
						|| input2.getAttribute("contenteditable") !== "true" || !e.clipboardData) return;
					const phase = input2.getAttribute("data-phase");
					if (phase && phase !== "plain") return;
					if (menuOpen(card)) return;
					if (clipboardHasFiles(e.clipboardData)) return;
					const snapshot = draftSelection(input2);
					if (!snapshot) return;
					// 事件返回后浏览器会收回剪贴板数据，必须在这里读出。
					const paste = decideClipboardPaste({
						html: e.clipboardData.getData("text/html"),
						plain: e.clipboardData.getData("text/plain"),
					}, plain, snapshot.text, snapshot.start);
					if (paste.action === "native") return;
					if (paste.action === "references") {
						if (insertReferenceParts(input2, paste.parts)) {
							e.preventDefault();
							e.stopPropagation();
						}
						return;
					}
					if (snapshot.text.slice(snapshot.start, snapshot.end).includes(CHIP_CHAR)) return;
					e.preventDefault();
					e.stopPropagation();
					let message = "已将富文本粘贴转换为 Markdown（Ctrl+Z 撤销）";
					if (paste.action === "quote") message = "已将 " + paste.lines + " 行内容并入引用块（Ctrl+Z 撤销）";
					else if (paste.action === "wrap") message = "已将 " + paste.lines + " 行文本包成代码块（Ctrl+Z 撤销）";
					queueInputEdit(card, input2, {
						start: snapshot.start, end: snapshot.end, insert: paste.markdown ?? paste.insert, paste: true,
						delay: 120, message, cancelMessage: "光标或草稿已变化，请在当前位置重新粘贴。",
					}, snapshot);
				}, true);

				// 键盘：Enter 围栏补全 / Tab 块内缩进 / Esc 分发
				on("keydown", (e) => {
					invalidateInputEdit(card);
					const input2 = e.target && e.target.closest ? e.target.closest(INPUT_SEL) : null;
					if (!input2 || input2.getAttribute("contenteditable") !== "true" || e.isComposing
						|| e.keyCode === 229 || card.__dshClComposing) { plainPaste.reset(); return; }
					if (plainPaste.keydown(e, input2)) return;
					if (e.key === "Escape") { handleEscape(e, card); return; }
					const phase = input2.getAttribute("data-phase");
					if (phase && phase !== "plain") return;
					if (menuOpen(card)) return; // 候选菜单开着 → 全归官方
					// v0.4.0 白名单早退：decideKeyAction 只关心 Enter/Tab/ArrowDown（Ctrl/Cmd
					// 组合的 B/I/E 分支在后面单独判），其余键——普通打字占绝对多数——不需要
					// buildAnchors+anchorsText+domOffsetOf 的 O(文档) 前置，直接放行官方。
					if (!e.ctrlKey && !e.metaKey && !e.altKey && KEY_ACTS.indexOf(e.key) === -1) return;
					const anchors = buildAnchors(input2);
					const src = anchorsText(anchors);
					const caret = domOffsetOf(input2, anchors, true);
					if (caret == null) return;
					const sel = window.getSelection();
					// Ctrl+B/I/E 格式快捷键（选区态包裹/光标态插空标记——applyWrapAction
					// 内部分派，与工具栏按钮同通道）。拦截同时挡掉浏览器对 contenteditable
					// 的默认 execCommand('bold')——那会插真 <b> 富文本标签进编辑器。
					if (e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey
						&& (e.key === "b" || e.key === "B" || e.key === "i" || e.key === "I" || e.key === "e" || e.key === "E")) {
						e.preventDefault();
						e.stopPropagation();
						applyWrapAction(card, input2, e.key.toLowerCase() === "b" ? "bold" : (e.key.toLowerCase() === "i" ? "italic" : "code"));
						liteRaf();
						return;
					}
					// 选区跨行 Tab/Shift+Tab：整块每行 ±2 空格（缩进完选区恢复为新块，
					// 连按 Tab 可逐级缩进）
					if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey && sel && !sel.isCollapsed) {
						const focus = domOffsetOf(input2, anchors, false);
						if (focus != null) {
							const bact = decideTabBlock(src, caret, focus, e.shiftKey);
							e.preventDefault();
							e.stopPropagation();
							if (bact.type === "block-indent") {
								queueInputEdit(card, input2, {
									start: bact.rangeStart, end: bact.rangeEnd, insert: bact.insert, paste: true,
									cursor: bact.selStart, selectionEnd: bact.selEnd, caretDelay: 120,
								});
							} else if (bact.type !== "tab-noop") {
								queueInputEdit(card, input2, { start: Math.min(caret, focus), end: Math.max(caret, focus), insert: bact.insert });
							}
							liteRaf();
							return;
						}
					}
					if (sel && !sel.isCollapsed) return;
					const act = decideKeyAction(src, caret, e.key, {
						shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey
					});
					if (!act) return;
					e.preventDefault();
					e.stopPropagation();
					if (act.type === "jumpout") {
						setSelectionByOffset(input2, act.cursor, act.cursor);
					} else if (act.type !== "tab-noop") {
						queueInputEdit(card, input2, {
							start: act.rangeStart ?? act.at ?? caret,
							end: act.rangeEnd ?? act.at ?? caret,
							insert: act.insert ?? (act.type === "indent-at" ? "  " : ""),
							cursor: act.cursor, caretDelay: 80,
						});
					}
					liteRaf();
				}, true);
			}

			// 卡外工具栏搬正（v0.2.14）：挂 card 的父容器、card 前一格——输入卡外正上方。
			// 未挂载/被 React 重排挤错位（官方重建 children 时不认识外来节点）都拉回；
			// 宽度从 card 同步（父容器内容宽 ≠ card 宽，CSS width:100% 会比卡突出），
			// 有差异才写 style，避免每次 run 都触发样式失效。
			const tb = card.__dshClToolbar || (card.parentElement && card.parentElement.querySelector("." + TOOLBAR));
			if (tb && card.parentElement && (tb.parentElement !== card.parentElement || tb.nextElementSibling !== card)) {
				card.parentElement.insertBefore(tb, card);
			}
			if (tb) {
				const w = card.offsetWidth + "px";
				if (tb.style.width !== w) tb.style.width = w;
			}

			// 确保 overlay 与哨兵在位（插在编辑层之前，画在其下不挡光标）
			const grow = input.parentElement;
			if (grow) {
				let ov = grow.querySelector("." + LIVE);
				if (!ov) {
					ov = document.createElement("div");
					ov.className = LIVE;
					ov.setAttribute("aria-hidden", "true");
					grow.insertBefore(ov, input);
				}
				if (!card.__dshClSentinel || !card.__dshClSentinel.isConnected) {
					const s = document.createElement("div");
					s.className = SENTINEL;
					s.setAttribute("aria-hidden", "true");
					grow.appendChild(s);
					card.__dshClSentinel = s;
				}
			}
			render(card);
		}
		//#endregion

		// Read the host renderer itself: skins can style Markdown elements directly, in
		// addition to changing theme variables. A private sample also works in an empty chat.
		function watchMarkdownPalette() {
			let React, MarkdownText, createRoot;
			try {
				React = require("react");
				({ MarkdownText } = require("@deepseek-ai/dsh-client-ui-primitives"));
				({ createRoot } = require("react-dom/client"));
			} catch { return; } // Older hosts use the CSS theme aliases directly.
			if (!MarkdownText || typeof createRoot !== "function") return;
			const sample = document.createElement("div");
			sample.inert = true;
			sample.setAttribute("aria-hidden", "true");
			// The host highlights a fence only after it enters the viewport. Keep the
			// sample unpainted and outside the editor's layout while giving it real bounds.
			sample.style.cssText = "position:fixed;inset:0 auto auto 0;width:min(30rem,100%);max-height:100%;overflow:clip;opacity:0;pointer-events:none;contain:layout style paint;background:var(--dsw-alias-bg-base,Canvas);color:var(--dsw-alias-label-primary,CanvasText)";
			document.body.appendChild(sample);
			const sheet = document.createElement("style");
			sheet.textContent = "body {}";
			document.head.appendChild(sheet);
			const palette = sheet.sheet.cssRules[0].style;
			const root = createRoot(sample);
			const text = ["```js\nconst count = 42;\nfunction label() { return \"ready\"; } // note\nconst enabled = true;\n```",
				"## Heading", "Text `inline` [link](https://example.com)", "> Quote", "1. Item\n2. Item", "- [x] Task", "| A | B |\n|---|---|\n| A | B |\n| C | D |", "---"].join("\n\n");
			const labels = { code: { copyLabel: "Copy", copiedLabel: "Copied", toolbarLabels: { codeLabel: "Code", wrapLabel: "Wrap", unwrapLabel: "Unwrap" } }, footnotes: "Footnotes" };
			root.render(React.createElement(MarkdownText, { text, labels }));
			const canvas = document.createElement("canvas");
			canvas.width = canvas.height = 1;
			const painter = canvas.getContext("2d", { willReadFrequently: true });
			function channels(layers) {
				painter.clearRect(0, 0, 1, 1);
				for (const layer of layers) { painter.fillStyle = layer; painter.fillRect(0, 0, 1, 1); }
				return painter.getImageData(0, 0, 1, 1).data;
			}
			function visibleBackground(node) {
				const layers = [];
				for (; node; node = node.parentElement) {
					const color = getComputedStyle(node).backgroundColor;
					const alpha = channels([color])[3];
					if (alpha) layers.unshift(color);
					if (alpha === 255) break;
				}
				const [r, g, b] = channels(["Canvas", ...layers]);
				return `rgb(${r}, ${g}, ${b})`;
			}
			function luminance(color) {
				const [r, g, b] = Array.from(channels([color]), c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
				return .2126 * r + .7152 * g + .0722 * b;
			}
			let card, frame = 0, settled = 0;
			function read() {
				frame = 0;
				const element = selector => sample.querySelector(selector);
				const inline = element("p code"), quote = element("blockquote"), pre = element("pre"), th = element("th"), hr = element("hr"), plain = element("p");
				if (!pre || !inline || !quote || !th || !hr || !plain || !painter) return;
				const style = node => getComputedStyle(node || plain);
				const codeBG = visibleBackground(pre), cardBG = visibleBackground(card || document.body);
				const l1 = luminance(codeBG), l2 = luminance(cardBG);
				const selection = getComputedStyle(plain, "::selection");
				const customSelection = channels([selection.backgroundColor])[3] !== 0;
				const check = element('input[type="checkbox"]');
				const values = {
					ink: style(plain).color, heading: style(element("h2") || plain).color, link: style(element("a")).color, "card-bg": cardBG,
					"inline-bg": style(inline).backgroundColor, "inline-fg": style(inline).color,
					"inline-edge": style(inline).borderTopStyle === "none" ? "transparent" : style(inline).borderTopColor,
					"quote-bg": style(quote).backgroundColor, "quote-fg": style(quote).color, "quote-edge": style(quote).borderLeftColor,
					block: codeBG, "block-edge": (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05) < 1.15 ? style(th).borderBottomColor : "transparent",
					"code-ink": style(element("pre code") || pre).color, head: style(th).backgroundColor,
					"table-rule": style(th).borderBottomColor, "row-rule": style(element("td")).borderBottomColor,
					rule: channels([style(hr).backgroundColor])[3] ? style(hr).backgroundColor : style(hr).borderTopColor,
					marker: getComputedStyle(element("ol li") || plain, "::marker").color, check: check && style(check).accentColor !== "auto" ? style(check).accentColor : "var(--dsw-alias-label-secondary,currentColor)",
					"selection-bg": customSelection ? selection.backgroundColor : "Highlight", "selection-fg": customSelection ? selection.color : "HighlightText",
				};
				const leaves = Array.from(sample.querySelectorAll("*")).filter(n => !n.childElementCount);
				const caption = leaves.find(n => n.textContent.trim() === "js" && !pre.contains(n));
				values.banner = caption ? visibleBackground(caption.parentElement) : codeBG;
				values.caption = caption ? style(caption).color : "";
				const tokens = { kw: "const", str: '"ready"', num: "42", fn: "label", lit: "true", com: "// note" };
				for (const [key, token] of Object.entries(tokens)) {
					const leaf = leaves.find(n => pre.contains(n) && n.textContent.trim() === token);
					values["tok-" + key] = leaf ? style(leaf).color : "";
				}
				for (const [key, value] of Object.entries(values)) {
					const name = "--dsh-cl-" + key;
					if (palette.getPropertyValue(name) !== value) palette.setProperty(name, value);
				}
			}
			function schedule() { if (!frame) frame = requestAnimationFrame(read); }
			function themeChanged() {
				schedule();
				clearTimeout(settled);
				settled = setTimeout(schedule, 300); // Allow theme transitions to reach their final colors.
			}
			const theme = new MutationObserver(themeChanged);
			theme.observe(document.documentElement, { attributes: true });
			theme.observe(document.body, { attributes: true });
			theme.observe(document.head, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["href", "media", "disabled"] });
			const content = new MutationObserver(schedule); // Shiki highlights code after the first render.
			content.observe(sample, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "style"] });
			const media = matchMedia("(prefers-color-scheme: dark)");
			media.addEventListener("change", themeChanged);
			document.head.addEventListener("load", themeChanged, true);
			schedule();
			return {
				setCard(next) { if (card !== next) { card = next; schedule(); } },
				dispose() {
					theme.disconnect(); content.disconnect(); clearTimeout(settled); cancelAnimationFrame(frame);
					media.removeEventListener("change", themeChanged);
					document.head.removeEventListener("load", themeChanged, true);
					root.unmount(); sample.remove(); sheet.remove();
				}
			};
		}

		//#region dsh-composer-live: apply
		function apply(ctx) {
			ctx.effect(() => {
				let styleEl = document.getElementById(STYLE_ID);
				if (!styleEl) {
					styleEl = document.createElement("style");
					styleEl.id = STYLE_ID;
					styleEl.textContent = styleText() + readingSurfaceCss() + readingLayoutCss();
					document.head.appendChild(styleEl);
				}

				const palette = watchMarkdownPalette();
				let frame = 0, needsSetup = false;
				function scheduleRender(setup) {
					needsSetup ||= setup;
					if (frame) return;
					frame = requestAnimationFrame(() => {
						frame = 0;
						const full = needsSetup;
						needsSetup = false;
						const card = findCard();
						if (full) palette?.setCard(card);
						if (full) setupCard(card, scheduleRender);
						else if (card) render(card);
					});
				}
				const initialCard = findCard();
				palette?.setCard(initialCard);
				setupCard(initialCard, scheduleRender);

				// 只读调试钩子（E2E 测试交叉验证用）：暴露投影文本/行数/锚构成/渲染
				// 段数/透明化状态。纯读取无写入面，不违反零服务依赖原则；cleanup 移除。
				window.__dshClDebug = () => {
					const card = findCard();
					const input = card ? card.querySelector(INPUT_SEL) : null;
					if (!input) return { found: false };
					const anchors = buildAnchors(input);
					const src = anchorsText(anchors);
					const ov = card.querySelector("." + LIVE);
					const segs = ov ? ov.querySelectorAll(".dsh-cl-c").length : -1;
					return {
						found: true,
						src,
						lineCount: String(src || "").split("\n").length,
						anchorKinds: anchors.reduce((m, a) => { m[a.kind] = (m[a.kind] || 0) + 1; return m; }, {}),
						segs,
						host: input.classList.contains(HOST),
						editable: input.getAttribute("contenteditable") === "true",
						rows: card.__dshClRowCache ? card.__dshClRowCache.rowEls.length : 0, // 行容器数（应与 lineCount 一致）
						rowEntries: card.__dshClRowCache ? card.__dshClRowCache.entries.length : 0
					};
				};

				// MutationObserver 回调 rAF 合帧 + card 过滤（v0.2.17）：每次击键 Lexical
				// 的 DOM commit 会触发多次 observer 回调（文本+结构），合并到下一帧只跑
				// 一次；**只认发生在输入卡内的变更**——观察的是整个 body，dsh 页面上
				// 其它组件（skin-center/cost-meter/React 渲染）的 DOM 活动会高频触发
				// 回调，不过滤的话页面噪音全部转化为本插件的全量渲染（优化前实测空闲
				// 16 次/秒）。card 外的变化由 500ms 兜底轮询覆盖（card 重建等场景）。
				const observer = new MutationObserver((muts) => {
					const cardNow = findCard();
					if (!cardNow) return;
					let inputChanged = false;
					for (const { target } of muts) {
						if (!cardNow.contains(target)) continue;
						const el = target.nodeType === 1 ? target : target.parentElement;
						if (el?.closest(".dsh-cl-live,.dsh-cl-reading,.dsh-cl-toast")) continue;
						if (!el?.closest(INPUT_SEL)) { scheduleRender(true); return; }
						inputChanged = true;
					}
					if (inputChanged) scheduleRender(false);
				});
				observer.observe(document.body, { childList: true, subtree: true, characterData: true });

				// 窗口尺寸变化：字符锚定渲染的坐标随布局重算（DOM 无变化不触发 MO）
				const onResize = () => scheduleRender(true);
				window.addEventListener("resize", onResize);

				// selectionchange（v0.2.17 加 rAF 合帧）：拖选/光标移动时该事件以指针
				// 级频率触发，直接同步 render 会造成每帧多次全量渲染（优化前拖选 20 次
				// 扩选实测 75 次渲染）——合帧 + render 内的签名短路（光标同行移动不重
				// 渲染，仅更新工具栏高亮）。
				const onSelChange = () => {
					const card = findCard();
					if (!card) return;
					const input = card.querySelector(INPUT_SEL);
					if (!input || document.activeElement !== input) {
						if (card.__dshClFloat) card.__dshClFloat.classList.remove("dsh-cl-float-on");
						return;
					}
					if (card.__dshClFloat) updateFloat(card, card.__dshClFloat);
					scheduleRender(false);
				};
				document.addEventListener("selectionchange", onSelChange);

				const onDocDown = (e) => {
					const card = findCard();
					if (!card) return;
					invalidateInputEdit(card);
					card.__dshClPlainPaste?.reset();
					if (!card.__dshClFloat) return;
					if (card.__dshClFloat.contains(e.target)) return;
					if (e.target.closest && (e.target.closest(CARD_SEL) || e.target.closest(MENU_SEL))) return;
					card.__dshClFloat.classList.remove("dsh-cl-float-on");
				};
				document.addEventListener("pointerdown", onDocDown, true);

				const timer = setInterval(() => scheduleRender(true), 500);

				return () => {
					palette?.dispose();
					delete window.__dshClDebug;
					clearInterval(timer);
					if (frame) cancelAnimationFrame(frame);
					observer.disconnect();
					window.removeEventListener("resize", onResize);
					document.removeEventListener("selectionchange", onSelChange);
					document.removeEventListener("pointerdown", onDocDown, true);
					document.body.classList.remove("dsh-cl-light");
					document.body.style.removeProperty("--dsh-cl-fallback-card-bg");
					delete document.body.__dshClCardBg;
					const card = findCard();
					if (card) {
						if (card.__dshClDisposables) {
							for (const d of card.__dshClDisposables) { try { d(); } catch (err) { /* 已失效 */ } }
							card.__dshClDisposables = null;
						}
						if (card.__dshClFloat) { card.__dshClFloat.remove(); card.__dshClFloat = null; }
						card.removeAttribute(READY_KEY);
						hideReading(card);
						card.__dshClReading?.remove();
						card.__dshClReadCaret?.remove();
						card.__dshClLinkDialog?.close();
						// v0.2.14：工具栏在 card 外（父容器内），先引用/父容器找，找不到再全局兜底
						const tb = card.__dshClToolbar || (card.parentElement && card.parentElement.querySelector("." + TOOLBAR));
						if (tb) tb.remove();
						card.__dshClToolbar = null;
						const input = card.querySelector(INPUT_SEL);
						if (input) {
							clearCompositionPosition(input);
							input.classList.remove(HOST, "dsh-cl-native");
							clearCodeFonts(input);
							input.querySelectorAll("p").forEach((p) => p.classList.remove(KEEP));
						}
						const ov = card.querySelector("." + LIVE);
						if (ov) ov.remove();
						const ts = card.querySelector("." + TOAST);
						if (ts) ts.remove();
						if (card.__dshClSentinel) { card.__dshClSentinel.remove(); card.__dshClSentinel = null; }
						const scroll = card.querySelector(SCROLL_SEL);
						if (scroll) scroll.classList.remove(EXPANDED, "dsh-cl-anchor", "dsh-cl-light");
						card.style.removeProperty("--dsh-cl-code-font");
					}
					CSS.highlights?.delete("dsh-cl-composition");
					CSS.highlights?.delete("dsh-cl-selection");
					const s = document.getElementById(STYLE_ID);
					if (s) s.remove();
					// 卡外工具栏全局兜底：card 已随会话切换消失时上面的引用清不到
					document.querySelectorAll("." + TOOLBAR).forEach((el) => el.remove());
				};
			});
		}
		//#endregion

		exports.apply = apply;
		exports.inject = [];
		/** 测试/调试用纯函数导出（生产无副作用）。 */
		exports._renderInline = renderInline;
		exports._compositionPlaceholder = compositionPlaceholder;
		exports._readingReferences = readingReferences;
		exports._computeBlockStates = computeBlockStates;
		exports._lineClass = lineClass;
		exports._lineContent = lineContent;
		exports._blockKindOf = blockKindOf;
		exports._renderBlockLine = renderBlockLine;
		exports._stateKey = stateKey;
		exports._isLightColor = isLightColor;
		exports._effectiveCardBg = effectiveCardBg;
		exports._decideActiveMarks = decideActiveMarks;
		exports._decideKeyAction = decideKeyAction;
		exports._decideTabBlock = decideTabBlock;
		exports._highlightLine = highlightLine;
		exports._guessLang = guessLang;
		exports._buildCodeFont = buildCodeFont;
		exports._decideWrapAction = decideWrapAction;
		exports._isCursorInCodeBlock = isCursorInCodeBlock;
		exports._decidePasteWrap = decidePasteWrap;
		exports._decideQuotePaste = decideQuotePaste;
		// v0.5.0 富文本粘贴转 Markdown（纯函数导出供单测；convert 依赖 DOMParser，
		// 单测环境经 vm 注入 mock 后可用，mdNode 亦可直接以手写节点树喂入）
		exports._decideRichPaste = decideRichPaste;
		exports._referenceParts = referenceParts;
		exports._insertReferenceParts = insertReferenceParts;
		exports._decideClipboardPaste = decideClipboardPaste;
		exports._queueInputEdit = queueInputEdit;
		exports._invalidateInputEdit = invalidateInputEdit;
		exports._applyWrapAction = applyWrapAction;
		exports._convertHtmlToMarkdown = convertHtmlToMarkdown;
		exports._mdNode = mdNode;
		exports._plainPasteGestureTracker = plainPasteGestureTracker;
		exports._clipboardHasFiles = clipboardHasFiles;
		exports._codeParaFlags = codeParaFlags;
		exports._lineIndexOfOffset = lineIndexOfOffset;
		exports._computeEditLines = computeEditLines;
		exports._toReadingForm = toReadingForm;
		exports._tokenizeViaDom = tokenizeViaDom;
		exports._markCodeFonts = markCodeFonts;
		exports._paraHasChip = paraHasChip;
		exports._styleText = styleText;
		return module.exports;
	}
});
