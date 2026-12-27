// e2e/inpage.js — 页面内注入器 + 不变量校验器。
// 由 run-e2e.mjs 经 CDP Runtime.evaluate 注入执行，把 API 挂到 window.__e2e。
//
// 设计原则：**观测者不修复**——如实记录编辑器与渲染层的真实状态。
// 与插件投影（window.__dshClDebug，client.js 暴露）交叉对比的是本文件的「独立投影」
// （对 buildAnchors/anchorsText/measureAnchorChars 的同构复刻）——独立实现降低
// 「两侧同源同错」的漏检概率。行号推进语义与 v0.2.3 一致（字面 \n 推进行号）。
(() => {
	"use strict";
	var CHIP = "￼";
	var CARD_SEL = "[data-composer-card]";
	var INPUT_SEL = "[data-composer-input]";
	var OV_SEL = ".dsh-cl-live";
	var SEG_SEL = ".dsh-cl-c";
	var HOST_CLS = "dsh-cl-host";
	var KEEP_CLS = "dsh-cl-keep";

	function getCardInput() {
		var card = document.querySelector(CARD_SEL);
		if (!card) return null;
		var input = card.querySelector(INPUT_SEL);
		if (!input) return null;
		return { card: card, input: input, ov: card.querySelector(OV_SEL) };
	}

	// These preferences must be in place before the application starts.
	function configureBrowser(preset) {
		Object.entries(preset || {}).forEach(function (entry) { localStorage.setItem(entry[0], entry[1]); });
		localStorage.setItem("dsh.sidebar-organizer.cross-window.v1", "0");
		var key = "dsh-prompt-history.prefs";
		var prefs;
		try { prefs = JSON.parse(localStorage.getItem(key) || "{}"); } catch (err) { prefs = {}; }
		prefs = Object.assign({}, prefs, { aiCompletion: false });
		localStorage.setItem(key, JSON.stringify(prefs));
	}

	function browserIsolationReady() {
		try {
			return localStorage.getItem("dsh.sidebar-organizer.cross-window.v1") === "0"
				&& JSON.parse(localStorage.getItem("dsh-prompt-history.prefs")).aiCompletion === false;
		} catch (err) { return false; }
	}

	function isVisible(el) {
		return el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";
	}

	// null: no modal, empty string: a modal without an allowlisted exit.
	// 3.4.6 的升级向导是普通 div，可能在工作区切换后才出现。
	// 仅允许点右上角的关闭按钮，不选“不再提示”、试算或开始整理。
	function closeUpgradeWizard() {
		const close = document.querySelector("button[data-dam-wizard-close]");
		if (!close || !isVisible(close) || close.disabled || !/^(关闭|close)$/i.test(close.getAttribute("aria-label"))) return false;
		close.click();
		return true;
	}

	function dismissSafeDialog() {
		if (closeUpgradeWizard()) return "关闭升级向导";
		var dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')].filter(isVisible);
		var dialog = dialogs[dialogs.length - 1];
		if (!dialog) return null;
		var allow = /^(跳过向导|跳过|稍后|关闭|✕|×|✖|skip (?:the )?(?:onboarding|tour|wizard)|skip|later|not now|close|dismiss|x)$/i;
		for (var b of dialog.querySelectorAll('button, [role="button"]')) {
			if (!isVisible(b) || b.disabled || b.getAttribute("aria-disabled") === "true") continue;
			var label = (b.getAttribute("aria-label") || b.textContent || "").trim().replace(/\s+/g, " ");
			if (!allow.test(label)) continue;
			b.click();
			return label;
		}
		return "";
	}

	function workspacePicker() {
		return [...document.querySelectorAll('button[aria-haspopup="menu"]')].find(function (el) {
			return isVisible(el) && /^(选择(?:一个)?工作区|choose (?:a )?workspace|select (?:a )?workspace)$/i
				.test((el.getAttribute("aria-label") || el.textContent || "").trim());
		});
	}

	function enterTestWorkspace(name, requireWorkspace) {
		var ci = getCardInput();
		if (!requireWorkspace && ci && ci.input.isContentEditable) return "ready";
		var matches = [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"]')]
			.filter(function (el) {
				return isVisible(el) && el.getAttribute("aria-disabled") !== "true" && !el.disabled
					&& ((el.getAttribute("aria-label") || "").trim() === name || (el.textContent || "").trim() === name);
			});
		if (matches.length === 1) { matches[0].click(); return "selected"; }
		if (matches.length > 1) return "ambiguous";
		var trigger = (ci && ci.input.matches('[aria-haspopup="menu"]') && ci.input) || workspacePicker();
		if (!trigger) return "waiting";
		if (trigger.getAttribute("aria-expanded") === "true") return "menu-open";
		if (!trigger.__e2eWorkspaceRequested) {
			trigger.__e2eWorkspaceRequested = true;
			trigger.click();
			return "opened";
		}
		return "waiting";
	}

	function currentSessionId() {
		try {
			var session = JSON.parse(localStorage.getItem("dsh.sessions.current") || "{}");
			return typeof session?.sessionId === "string" && session.sessionId ? session.sessionId : null;
		} catch (err) { return null; }
	}

	function readLocalDraft(sessionId) {
		try {
			var stored = JSON.parse(localStorage.getItem("dsh.conversation." + sessionId) || "{}");
			if (typeof stored?.draft === "string") return stored.draft;
			return typeof stored?.draft?.text === "string" ? stored.draft.text : null;
		} catch (err) { return null; }
	}

	function draftCheckpoint() {
		var ci = getCardInput();
		var sessionId = currentSessionId();
		if (!ci || !ci.input.isContentEditable || !sessionId) return null;
		return { sessionId: sessionId, src: indProject(buildIndAnchors(ci.input)), persisted: readLocalDraft(sessionId) };
	}

	var workspaceRequest;
	function requestWorkspaceSession(name, oldSessionId) {
		var labels = ["在“" + name + "”中新建会话", "New session in " + name];
		var buttons = [...document.querySelectorAll("button[aria-label]")].filter(function (el) {
			return isVisible(el) && !el.disabled && labels.includes(el.getAttribute("aria-label"));
		});
		if (buttons.length > 1) return "ambiguous";
		if (buttons.length === 1) {
			var button = buttons[0];
			if (!button.__e2eWorkspaceRequested) {
				button.__e2eWorkspaceRequested = true;
				workspaceRequest = { name: name, oldSessionId: oldSessionId };
				button.click();
			}
			return "opening";
		}
		var result = enterTestWorkspace(name, true);
		if (result === "selected") workspaceRequest = { name: name, oldSessionId: oldSessionId };
		return result;
	}

	function draftStatus() {
		var ci = getCardInput();
		if (!ci || !ci.input.isContentEditable || !isVisible(ci.input)) return null;
		var attachments = ci.card.querySelector('[role="group"][class*="_rail"]');
		return { length: indProject(buildIndAnchors(ci.input)).length,
			attachments: attachments ? attachments.children.length : attachCount(ci) };
	}

	function testComposerState(options) {
		if (!browserIsolationReady()) {
			return { failed: true, reason: "测试浏览器未关闭布局同步或 AI 续写" };
		}
		var dialog = dismissSafeDialog();
		if (dialog !== null) {
			return { closed: dialog, reason: dialog ? "等待弹窗关闭" : "有弹窗未提供安全的关闭或跳过按钮" };
		}
		var draft = draftStatus();
		var sessionId = currentSessionId();
		if (draft && options.requireEmpty && (draft.length || draft.attachments)) {
			return { failed: true, reason: "输入框已有草稿或附件，测试已停止" };
		}
		if (options.sessionId) {
			if (sessionId !== options.sessionId) return { reason: "刷新后尚未恢复同一测试会话" };
			if (!draft) return { reason: "测试会话的输入框尚不可编辑" };
			var checkpoint = draftCheckpoint();
			if (typeof options.expectedDraft === "string" && checkpoint?.src !== options.expectedDraft) {
				return { reason: "刷新后原文未完整恢复（期望 " + options.expectedDraft.length + " 字符，实际 " + draft.length + " 字符）" };
			}
			return { ready: true, sessionId: sessionId };
		}
		if (options.pinWorkspace) {
			var picker = workspacePicker();
			var specificallyRequested = workspaceRequest?.name === options.workspace;
			var changing = specificallyRequested && workspaceRequest.oldSessionId === sessionId;
			var needsNewSession = options.freshWorkspaceSession && !specificallyRequested;
			if (draft && sessionId && picker?.textContent.trim() === options.workspace && !changing && !needsNewSession) {
				var hasChat = document.querySelector('[data-chat-flow-kind], [data-composer-card] [aria-label="停止生成"], [data-composer-card] [aria-label="Stop generating"]');
				if (hasChat) return { failed: true, reason: "当前会话已有消息或正在运行，测试已停止" };
				return { ready: true, sessionId: sessionId };
			}
			// A labelled Hero is the workspace's persisted, unsent Session. Allow the
			// official navigation to finish updating its selected Session id first.
			if (picker?.textContent.trim() === options.workspace && !needsNewSession) return { reason: "等待测试工作区的空白会话" };
			var requested = requestWorkspaceSession(options.workspace, needsNewSession || draft ? sessionId : null);
			if (requested === "ambiguous") return { failed: true, reason: "多个工作区同名，无法确认测试工作区" };
			return { reason: requested === "menu-open"
				? "在选单中找不到指定测试工作区「" + options.workspace + "」"
				: "等待测试工作区「" + options.workspace + "」的空白会话" };
		}
		if (draft) {
			return { ready: true, sessionId: sessionId };
		}
		var status = enterTestWorkspace(options.workspace);
		if (status === "ambiguous") return { failed: true, reason: "多个工作区同名，无法确认测试工作区" };
		return { reason: status === "menu-open" ? "在选单中找不到指定测试工作区「" + options.workspace + "」" : "等不到可编辑输入框" };
	}

	async function waitForTestComposer(options) {
		var deadline = Date.now() + 25000;
		var ready = 0, reason = "";
		var closed = [];
		while (Date.now() < deadline) {
			var state = testComposerState(options);
			if (state.failed) return { ok: false, reason: state.reason, closed: closed };
			if (state.ready && ++ready >= 3) return { ok: true, closed: closed, sessionId: state.sessionId };
			if (!state.ready) ready = 0;
			if (state.closed) closed.push(state.closed);
			reason = state.reason;
			await new Promise(function (resolve) { setTimeout(resolve, 350); });
		}
		return { ok: false, reason: reason || "等不到可编辑输入框", closed: closed };
	}

	// ---------- 独立锚表 / 投影（buildAnchors + anchorsText 同构复刻） ----------
	function buildIndAnchors(input) {
		var anchors = [];
		var firstPara = true;
		var visit = function (node) {
			for (var c = node.firstChild; c; c = c.nextSibling) {
				if (c.nodeType === 3) {
					if (c.nodeValue.length > 0) anchors.push({ kind: "text", node: c, len: c.nodeValue.length });
				} else if (c.nodeType === 1) {
					if (c.tagName === "BR") {
						// Lexical 行尾占位 br 不产生新行
						if (c.getAttribute && c.getAttribute("data-lexical-managed-linebreak") != null) continue;
						anchors.push({ kind: "br", el: c, len: 1 });
					} else if (c.tagName === "P") {
						if (!firstPara) anchors.push({ kind: "para", el: c, len: 1 });
						firstPara = false;
						visit(c);
					} else if (c.matches && c.matches("[data-composer-chip]")) {
						anchors.push({ kind: "chip", el: c, len: 1 });
					} else {
						// 富文本粘贴产物（B/I/STRONG/DIV）与装饰壳继续下钻
						visit(c);
					}
				}
			}
		};
		visit(input);
		return anchors;
	}

	function indProject(anchors) {
		var s = "";
		for (var i = 0; i < anchors.length; i++) {
			var a = anchors[i];
			if (a.kind === "text") s += a.node.nodeValue;
			else if (a.kind === "chip") s += CHIP;
			else s += "\n";
		}
		return s;
	}

	// ---------- 投影 offset → DOM Range（rangeAtOffset 同构复刻） ----------
	function rangeAtProj(input, anchors, absOffset) {
		var acc = 0;
		var range = document.createRange();
		for (var i = 0; i < anchors.length; i++) {
			var a = anchors[i];
			if (a.kind === "text") {
				if (absOffset <= acc + a.len) {
					try { range.setStart(a.node, Math.max(0, absOffset - acc)); } catch (e) { return null; }
					return range;
				}
				acc += a.len;
			} else {
				acc += 1;
				if (absOffset <= acc) {
					try { range.setStartAfter(a.el); } catch (e) { return null; }
					return range;
				}
			}
		}
		for (var j = anchors.length - 1; j >= 0; j--) {
			if (anchors[j].kind === "text") {
				try { range.setStart(anchors[j].node, anchors[j].len); } catch (e) { return null; }
				return range;
			}
		}
		try { range.selectNodeContents(input); range.collapse(false); } catch (e) { return null; }
		return range;
	}

	function setSelCollapsed(input, anchors, projOff) {
		var r = rangeAtProj(input, anchors, projOff);
		if (!r) return false;
		var sel = window.getSelection();
		sel.removeAllRanges();
		var r2 = document.createRange();
		r2.setStart(r.startContainer, r.startOffset);
		r2.collapse(true);
		sel.addRange(r2);
		return true;
	}

	// ---------- 编辑器逐字符测量（measureAnchorChars 同构复刻，含字面 \n 行号推进） ----------
	// 返回 chars 流（DOM 序）：{line, off(行内偏移，含 \r 占位), voff(行内可见序，\r 不占位),
	// ch, x, y, w, h}；\n、\r 不入流、chip 不测量。
	// voff 用于行内覆盖检查与 caret 期望位置（\r 是视觉零宽的换行语义，不占可见序）。
	function measureEditor(anchors) {
		var range = document.createRange();
		var chars = [];
		var missed = 0;
		var firstErr = null;
		var lineIdx = 0;
		var off = 0;
		var vis = 0;
		for (var ai = 0; ai < anchors.length; ai++) {
			var a = anchors[ai];
			if (a.kind === "br" || a.kind === "para") { lineIdx++; off = 0; vis = 0; continue; }
			if (a.kind === "chip") { off++; vis++; continue; }
			var node = a.node;
			if (!node || node.nodeType !== 3) continue;
			var val = node.nodeValue;
			var len = val.length;
			try {
				for (var i = 0; i < len; i++) {
					var code = val.charCodeAt(i);
					if (code === 10) { lineIdx++; off = 0 - i - 1; vis = 0; continue; }
					if (code === 13) continue; // \r 视觉零宽（换行语义的一部分），不入对比流
					range.setStart(node, i);
					range.setEnd(node, i + 1);
					var r = range.getBoundingClientRect();
					var rec = { line: lineIdx, off: off + i, voff: vis, ch: val.charAt(i), x: r ? r.left : 0, y: r ? r.top : 0, w: r ? r.width : 0, h: r ? r.height : 0 };
					if (!r || (r.width === 0 && r.height === 0)) { rec.noRect = true; missed++; }
					chars.push(rec);
					vis++;
				}
			} catch (e) {
				if (!firstErr) firstErr = String((e && e.message) || e);
			}
			off += len;
		}
		return { chars: chars, missed: missed, err: firstErr };
	}

	// ---------- overlay 段字符测量 ----------
	function measureOverlay(ov) {
		var segs = ov ? ov.querySelectorAll(SEG_SEL) : [];
		var chars = [];
		var emptySegs = 0;
		var range = document.createRange();
		// The italic skew only changes the paint bounds. Measure the layout box
		// underneath it, then restore the paint style before the browser draws.
		var slanted = [...segs].filter(function (el) { return el.classList.contains("dsh-cl-em"); });
		var transforms = slanted.map(function (el) { return el.style.transform; });
		try {
			slanted.forEach(function (el) { el.style.transform = "none"; });
			for (var si = 0; si < segs.length; si++) {
				var tn = segs[si].firstChild; // 段内容是单个文本节点（renderCharOverlay 纯文本 + escapeHtml）
				if (!tn || tn.nodeType !== 3 || !tn.nodeValue) { emptySegs++; continue; }
				var val = tn.nodeValue;
				for (var i = 0; i < val.length; i++) {
					range.setStart(tn, i);
					range.setEnd(tn, i + 1);
					var r = range.getBoundingClientRect();
					chars.push({ ch: val.charAt(i), x: r ? r.left : 0, y: r ? r.top : 0, w: r ? r.width : 0, h: r ? r.height : 0 });
				}
			}
		} finally {
			slanted.forEach(function (el, index) { el.style.transform = transforms[index]; });
		}
		return { chars: chars, segCount: segs.length, emptySegs: emptySegs };
	}

	// ---------- 输入通道 ----------
	function bi(input, type, data) {
		var init = { inputType: type, bubbles: true, cancelable: true };
		if (data != null) init.data = data;
		input.dispatchEvent(new InputEvent("beforeinput", init));
	}

	function domShape(input) {
		var brs = input.querySelectorAll("br");
		var managed = 0;
		for (var i = 0; i < brs.length; i++) if (brs[i].getAttribute("data-lexical-managed-linebreak") != null) managed++;
		var t = input.textContent;
		return {
			p: input.querySelectorAll(":scope > p").length,
			br: brs.length - managed,
			brManaged: managed,
			nl: (t.match(/\n/g) || []).length,
			cr: (t.match(/\r/g) || []).length,
			textLen: t.length
		};
	}

	/** 注入。spec: {channel, text, html?, caretProjOff?}。
	 * 通道：
	 *  - "bi-text"      单次 beforeinput insertText，text 原样（含 \n 或 \r\n 由场景文本决定；
	 *                   复刻官方 paste 管线「单文本节点字面换行」形态）
	 *  - "bi-lines"     逐行 insertText + 行间 insertParagraph（插件 insertInline 同款）
	 *  - "bi-linebreak" 逐行 insertText + 行间 insertLineBreak（实测产物形态用）
	 *  - "paste-plain"  合成 ClipboardEvent paste（text/plain；官方走「吞 \n 单行」路径）
	 *  - "paste-html"   合成 ClipboardEvent paste（text/html 富文本 → B/STRONG/DIV 形态）
	 */
	function inject(spec) {
		var ci = getCardInput();
		if (!ci) return { ok: false, error: "no-input" };
		var input = ci.input;
		input.focus();
		var anchors = buildIndAnchors(input);
		var src = indProject(anchors);
		var at = spec.caretProjOff != null ? Math.max(0, Math.min(spec.caretProjOff, src.length)) : src.length;
		setSelCollapsed(input, anchors, at);
		var ch = spec.channel;
		var text = String(spec.text == null ? "" : spec.text);
		if (ch === "bi-text") {
			bi(input, "insertText", text);
		} else if (ch === "bi-lines" || ch === "bi-linebreak") {
			var ls = text.replace(/\r\n?/g, "\n").split("\n"); // 手打通道不含 \r
			for (var i = 0; i < ls.length; i++) {
				if (i > 0) bi(input, ch === "bi-lines" ? "insertParagraph" : "insertLineBreak");
				if (ls[i]) bi(input, "insertText", ls[i]);
			}
		} else if (ch === "paste-plain" || ch === "paste-html") {
			var dt = new DataTransfer();
			dt.setData("text/plain", text);
			if (ch === "paste-html" && spec.html) dt.setData("text/html", spec.html);
			var ev = new ClipboardEvent("paste", { bubbles: true, cancelable: true });
			Object.defineProperty(ev, "clipboardData", { value: dt });
			input.dispatchEvent(ev);
		} else {
			return { ok: false, error: "unknown-channel:" + ch };
		}
		return { ok: true, channel: ch, shape: domShape(input) };
	}

	/** 清空草稿：全选 + 合成 beforeinput deleteContentBackward（execCommand delete
	 *  无 user activation 静默 no-op——见 docs/architecture.md §5 删除通道）。 */
	function clearDraft() {
		var ci = getCardInput();
		if (!ci) return { ok: false, error: "no-input" };
		var input = ci.input;
		input.focus();
		var anchors = buildIndAnchors(input);
		if (indProject(anchors) === "") return { ok: true, already: true };
		// Range 框选全部（不用 execCommand selectAll——modal 弹窗/焦点不在位时会溢出
		// 到页面级，020 实测；Range 直指 input 内容不受影响）
		var r = document.createRange();
		r.selectNodeContents(input);
		var sel = window.getSelection();
		sel.removeAllRanges();
		sel.addRange(r);
		bi(input, "deleteContentBackward");
		return { ok: true };
	}

	async function clearPersistedTestDraft(sessionId) {
		if (!sessionId || currentSessionId() !== sessionId || !draftStatus()) {
			return { ok: false, reason: "测试会话已切换或输入框不可编辑，未清理草稿" };
		}
		const cleared = clearDraft();
		if (!cleared.ok) return { ok: false, reason: "未能清理测试草稿" };
		let reason = "等不到清空的测试输入框";
		const deadline = Date.now() + 8000;
		while (Date.now() < deadline) {
			if (currentSessionId() !== sessionId) return { ok: false, reason: "测试会话已切换，无法确认清理结果" };
			const draft = draftCheckpoint();
			const status = draftStatus();
			if (draft && status) {
				const savedLength = draft.persisted?.length || 0;
				if (!draft.src.length && !savedLength && !status.attachments) return { ok: true };
				reason = `输入框剩余 ${draft.src.length} 字符，已保存草稿剩余 ${savedLength} 字符，附件 ${status.attachments} 个`;
			}
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		return { ok: false, reason };
	}

	/** 场景后置操作。o.type:
	 *   "type"         在光标处打字（execCommand insertText）
	 *   "typeChars"    逐字符 execCommand insertText——每字符一次 beforeinput/Lexical
	 *                  update，比单次插入更接近真实逐键打字的 DOM 演进形态
	 *   "backspace"    合成 beforeinput deleteContentBackward
	 *   "deleteKey"    合成 beforeinput deleteContentForward（Delete 前向删除）
	 *   "caret"        设光标（off=null → 末尾）
	 *   "caretRatio"   按投影长度比例设光标
	 *   "caretSweep"   n 个均匀点位连续设置（触发 selectionchange 渲染路径）
	 *   "pasteLiteral" 光标处单次 insertText（字面 \n 形态的编辑期插入）
	 *   "pasteClip"    合成 ClipboardEvent paste（text/plain）——真实 Ctrl+V 同事件
	 *                  管线（过插件 paste handler：引用续前缀/大段包代码块）（async 兼容）
	 *   "selectRange"  投影 offset 区间选中 {from,to}
	 *   "selectLine"   选中光标所在整行
	 *   "selectWord"   选光标所在词（双击选择语义的程序化近似：CJK 逐字 / 拉丁按词边界）
	 *   "enter"        合成 Enter keydown（o.shift）——走插件 keydown 捕获层（列表/引用
	 *                  续项、围栏补全）。只用于会被插件拦截的行：普通行的 Enter 放行
	 *                  官方 keymap 会触发「发送消息」！
	 *   "tab"          合成 Tab keydown（o.shift）——缩进/反缩进（全行境均被插件拦截）
	 *   "key"          合成任意 keydown {key, ctrl?, shift?}（Ctrl+B/I/E 格式快捷键、
	 *                  Ctrl+A 全选、Ctrl+Z/Y 撤销重做——官方 keymap 均处理合成事件）
	 *   "expectSrc"    断言当前投影文本 === o.expect（不匹配返回 ok:false + got）
	 *   "expectSel"    断言选区投影区间 === {from,to}（null=collapsed；分诊选区换算）
	 *   "expectClass"  断言 overlay 内存在 o.selector 的元素至少 1 个（渲染层断言）
	 *   "attachImage"  造 PNG → 合成 paste（drop 序列兜底）挂官方附件管线（async）
	 *   "detachImages" 移除全部附件胶囊（官方删除按钮；删不净返回 ok:false）
	 *   "toolbarClear" 断言工具栏与附件胶囊（card 内 input 外的 img）零重叠
	 *   "scrollToolbar" 滚动容器滚 o.amount，断言工具栏 sticky 钉住、内容上移（async）
	 *   "menuNearInput" 打 o.text（默认 "@"）触发官方候选菜单，断言菜单贴输入框上沿
	 *                  （间隙 ≤ o.maxGap，默认 30px——v0.2.6 fixTriggerMenuPos 回归）（async）
	 *   "snapshotClass" 断言 o.selector 的元素数 ≥ o.min（通用 DOM 断言，不限 overlay）
	 *   "clickBtn"     点击 o.selector 的第一个元素（工具栏按钮，如浮动条开关）（async）
	 *   "expectAbsent" 断言 o.selector 的元素数 === 0（snapshotClass 的反向）
	 *  —— 以下 op 由 run-e2e.mjs 拦截，以 CDP trusted 事件执行（真实浏览器路径，
	 *     合成事件不触发浏览器默认行为——选择扩展/词选择/输入等只有 trusted 事件才有）：
	 *   "cdpType"      Input.insertText 逐字打字 {text, chars?:true 逐字符}
	 *   "cdpKey"       trusted keydown/keyup {key, vk, ctrl?, shift?, alt?}
	 *   "mouseSelect"  真实鼠标拖选 {from,to}（投影 offset → 视口坐标 → press/move/release）
	 *   "dblClick"     真实双击选词 {at}
	 *   "tripleClick"  真实三击选段 {at}
	 *   "shiftClick"   真实 shift+click 扩选 {at}
	 */
	let readingBlockPositions;
	async function op(o) {
		var ci = getCardInput();
		if (!ci) return { ok: false, error: "no-input" };
		var input = ci.input;
		input.focus();
		var anchors = buildIndAnchors(input);
		var src = indProject(anchors);
		var clamp = function (v) { return Math.max(0, Math.min(v == null ? src.length : v, src.length)); };
		if (o.type === "type") {
			document.execCommand("insertText", false, String(o.text || ""));
		} else if (o.type === "typeChars") {
			// 逐字符 execCommand：每字符一个任务边界（连续同步调用从第 2 个起静默失效——
			// execCommand 需要 Lexical commit 间隙），模拟逐键打字的多次 update 形态
			var tcText = String(o.text || "");
			for (var tci = 0; tci < tcText.length; tci++) {
				document.execCommand("insertText", false, tcText.charAt(tci));
				await new Promise(function (r) { setTimeout(r, 10); });
			}
		} else if (o.type === "backspace") {
			bi(input, "deleteContentBackward");
		} else if (o.type === "deleteKey") {
			bi(input, "deleteContentForward");
		} else if (o.type === "enter") {
			input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true, shiftKey: !!o.shift }));
		} else if (o.type === "tab") {
			input.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", code: "Tab", bubbles: true, cancelable: true, shiftKey: !!o.shift }));
		} else if (o.type === "key") {
			input.dispatchEvent(new KeyboardEvent("keydown", { key: o.key, code: o.code || o.key, bubbles: true, cancelable: true, ctrlKey: !!o.ctrl, shiftKey: !!o.shift, altKey: false, metaKey: false }));
		} else if (o.type === "expectClass") {
			var ovEl = document.querySelector(OV_SEL);
			var hits = ovEl ? ovEl.querySelectorAll(o.selector).length : 0;
			if (hits < 1) return { ok: false, got: "0 hits for " + o.selector };
		} else if (o.type === "expectEnterPass") {
			// 在卡片捕获层之后、编辑器收到按键之前截住合成事件，绝不交给真实发送入口。
			for (const mods of [{ctrlKey:true}, {metaKey:true}, {altKey:true},
				{ctrlKey:true, shiftKey:true}, {metaKey:true, shiftKey:true}, {ctrlKey:true, metaKey:true}]) {
				const event = new KeyboardEvent("keydown", { key:"Enter", code:"Enter", bubbles:true, cancelable:true, ...mods });
				let passed = false;
				const intercept = (e) => {
					if (e !== event) return;
					passed = !e.defaultPrevented;
					e.preventDefault();
					e.stopImmediatePropagation();
				};
				input.addEventListener("keydown", intercept, true);
				try { input.dispatchEvent(event); }
				finally { input.removeEventListener("keydown", intercept, true); }
				if (!passed) return { ok:false, got:"插件拦截了 Enter " + JSON.stringify(mods) };
			}
		} else if (o.type === "expectSrc") {
			var srcNow = indProject(buildIndAnchors(input));
			if (srcNow !== String(o.expect == null ? "" : o.expect)) {
				return { ok: false, got: srcNow.length > 160 ? srcNow.slice(0, 160) + "…(" + srcNow.length + ")" : srcNow };
			}
		} else if (o.type === "caret") {
			setSelCollapsed(input, anchors, clamp(o.off));
		} else if (o.type === "scrollEditor") {
			const scroll = ci.card.querySelector("[data-input-scroll]");
			if (!scroll || scroll.scrollHeight - scroll.clientHeight < 64) return { ok: false, got: "测试输入框未形成滚动区域" };
			const before = scroll.scrollTop;
			scroll.scrollTop = before >= 64 ? before - 64 : before + 64;
			if (Math.abs(before - scroll.scrollTop) < 32) return { ok: false, got: "输入框未滚过一行" };
		} else if (o.type === "expectReadingBlocks") {
			const view = ci.card.querySelector(".dsh-cl-reading:not([hidden])");
			if (!view) return { ok: false, got: "选字时排版消失" };
			if (!o.baseline && !CSS.highlights.get("dsh-cl-selection")?.size) return { ok: false, got: "选中文字未高亮" };
			const scroll = ci.card.querySelector("[data-input-scroll]");
			const origin = scroll.getBoundingClientRect().top - scroll.scrollTop;
			if (o.baseline) readingBlockPositions = {};
			for (const selector of [".dsh-cl-reading-code", ".dsh-cl-reading-language", "blockquote", "hr"]) {
				const box = view.querySelector(selector)?.getBoundingClientRect();
				if (!box?.width || !box.height) return { ok: false, got: "排版缺少 " + selector };
				const y = box.top - origin;
				if (o.baseline) readingBlockPositions[selector] = y;
				else if (Math.abs(y - readingBlockPositions[selector]) > 1) return { ok: false, got: selector + " 选字或滚动后错位" };
			}
		} else if (o.type === "expectPaintedBlocks") {
			const overlay = ci.card.querySelector(OV_SEL);
			if (!overlay || getComputedStyle(overlay).visibility !== "visible") return { ok: false, got: "未进入原生选区绘制" };
			const { chars } = measureEditor(anchors);
			for (const { selector, from, to, part } of o.blocks) {
				const el = overlay.querySelector(selector);
				const text = chars.filter(ch => ch.line >= from && ch.line <= to && ch.h > 0);
				if (!el || !text.length) return { ok: false, got: "找不到背景或对应的原文 " + selector };
				const box = el.getBoundingClientRect();
				const top = Math.min(...text.map(ch => ch.y));
				const bottom = Math.max(...text.map(ch => ch.y + ch.h));
				const errors = part === "label" ? [box.top - top] : part === "rule" ? [
					(box.top + box.bottom - top - bottom) / 2
				] : [box.top - top, box.bottom - bottom];
				// 背景比字面略高，容许块的内边距；整行漂移一定超出此范围。
				if (!box.width || !box.height || errors.some(delta => Math.abs(delta) > 5)) {
					return { ok: false, got: selector + " 与原文的纵向偏差（px） " + errors.map(v => v.toFixed(1)).join(", ") };
				}
			}
		} else if (o.type === "expectRows") {
			// v0.4.0 行级差量：行容器数必须与投影行数一致（槽位收缩/DOM 序对齐的
			// 直接断言——经 __dshClDebug 的 rows/lineCount 只读字段）。
			var dbgR = window.__dshClDebug ? window.__dshClDebug() : null;
			if (!dbgR || !dbgR.found) return { ok: false, got: "no debug hook" };
			if (dbgR.rows !== dbgR.lineCount) return { ok: false, got: "rows=" + dbgR.rows + " lineCount=" + dbgR.lineCount };
		} else if (o.type === "caretRatio") {
			setSelCollapsed(input, anchors, clamp(Math.round(src.length * (o.ratio == null ? 1 : o.ratio))));
		} else if (o.type === "caretSweep") {
			var n = o.n || 8;
			for (var i = 1; i <= n; i++) setSelCollapsed(input, anchors, clamp(Math.round(src.length * i / (n + 1))));
		} else if (o.type === "pasteLiteral") {
			bi(input, "insertText", String(o.text || ""));
		} else if (o.type === "pasteClip") {
			// 合成 ClipboardEvent paste（text/plain，可选 text/html）——与真实 Ctrl+V
			// 同事件管线：先经过插件 capture 层 paste handler（引用续前缀/大段包代码块），
			// 未处理才落官方 paste 管线。html 在场 = 从浏览器/Word 复制的富文本形态
			// （Lexical 走富文本解析产出多 p/格式节点——Z 组 2026-11-20 补，纯文本
			// 粘贴测不到这条管线）。pasteLiteral 走的是 beforeinput 编辑期通道不经
			// paste handler。
			var dtP = new DataTransfer();
			dtP.setData("text/plain", String(o.text || ""));
			if (o.html) dtP.setData("text/html", String(o.html));
			var evP = new ClipboardEvent("paste", { bubbles: true, cancelable: true });
			Object.defineProperty(evP, "clipboardData", { value: dtP });
			input.dispatchEvent(evP);
			// 插件的引用续前缀通道是「120ms 延后重放」（避 Lexical paste 竞态）——
			// 等重放插入落定再返回，否则后续断言 op 会跑在插入完成前。
			await new Promise(function (r) { setTimeout(r, 600); });
		} else if (o.type === "wait") {
			// 通用等待（bi 注入后 Lexical 异步 commit + 渲染 rAF 合帧需要一拍——
			// 「注入后立即断言」的场景先 wait 再查）
			await new Promise(function (r) { setTimeout(r, Math.max(0, o.ms || 300)); });
		} else if (o.type === "breakRender") {
			// v0.5.0 渲染保险丝：劫持 input 实例的 getBoundingClientRect 抛错
			// （实例属性遮蔽原型方法）——renderInner 签名段必经此调用，抛错后由
			// render 薄壳接住走降级。等一拍让 rAF 合帧的渲染真正跑过。
			input.getBoundingClientRect = function () { throw new Error("e2e injected render failure"); };
			await new Promise(function (r) { setTimeout(r, 250); });
		} else if (o.type === "restoreRender") {
			// 撤销劫持（删实例属性回到原型方法）——验证「降级后不再重试」用。
			delete input.getBoundingClientRect;
			await new Promise(function (r) { setTimeout(r, 50); });
		} else if (o.type === "expectFuse") {
			// 断言降级态：透明化已摘（官方原样显示）+ overlay 无渲染字符 +
			// 页面级降级标志在场。o.still（可选）= 恢复劫持后再触发渲染，断言
			// 仍降级（入口早退防重抛）。
			await new Promise(function (r) { setTimeout(r, 150); });
			if (input.classList.contains(HOST_CLS)) return { ok: false, got: "host class still on (text stays transparent)" };
			var ovSeg = document.querySelectorAll(OV_SEL + " " + SEG_SEL).length;
			if (ovSeg > 0) return { ok: false, got: "overlay has " + ovSeg + " rendered chars" };
			if (ci.card.__dshClDegraded !== true) return { ok: false, got: "degraded flag missing" };
			if (o.still) {
				if (input.classList.contains(HOST_CLS)) return { ok: false, got: "render retried after restore" };
			}
		} else if (o.type === "resetFuse") {
			// 清场恢复：撤劫持 + 清降级标志 + 清签名后派发 input 事件触发一轮正常
			// 渲染（场景后续的不变量检查需要渲染已回到常态）。
			delete input.getBoundingClientRect;
			ci.card.__dshClDegraded = false;
			ci.card.__dshClRenderSig = "";
			input.dispatchEvent(new InputEvent("input", { bubbles: true }));
			await new Promise(function (r) { setTimeout(r, 200); });
		} else if (o.type === "selectRange") {
			var a = clamp(o.from);
			var b = clamp(o.to);
			var ra = rangeAtProj(input, anchors, a);
			var rb = rangeAtProj(input, anchors, Math.max(a, b));
			if (ra && rb) {
				var sel = window.getSelection();
				sel.removeAllRanges();
				var r2 = document.createRange();
				r2.setStart(ra.startContainer, ra.startOffset);
				r2.setEnd(rb.startContainer, rb.startOffset);
				sel.addRange(r2);
			}
		} else if (o.type === "selectLine") {
			var cur = 0;
			var selN = window.getSelection();
			if (selN.rangeCount && input.contains(selN.focusNode)) {
				// 现光标 → 投影 offset（focus 端近似：遍历锚表）
				cur = projOffsetOf(input, anchors, selN.focusNode, selN.focusOffset) || 0;
			}
			var lineStart = src.lastIndexOf("\n", Math.max(0, cur - 1)) + 1;
			var nl = src.indexOf("\n", cur);
			var lineEnd = nl === -1 ? src.length : nl;
			var ra3 = rangeAtProj(input, anchors, lineStart);
			var rb3 = rangeAtProj(input, anchors, lineEnd);
			if (ra3 && rb3) {
				var sel3 = window.getSelection();
				sel3.removeAllRanges();
				var r3 = document.createRange();
				r3.setStart(ra3.startContainer, ra3.startOffset);
				r3.setEnd(rb3.startContainer, rb3.startOffset);
				sel3.addRange(r3);
			}
		} else if (o.type === "selectWord") {
			// 双击选择语义的程序化近似：定位光标所在词（拉丁按 [A-Za-z0-9_] 词边界，
			// CJK/其它逐字）——双击的原生行为另有 dblClick（CDP trusted）覆盖
			var cur2 = 0;
			var selW = window.getSelection();
			if (selW.rangeCount && input.contains(selW.focusNode)) {
				cur2 = projOffsetOf(input, anchors, selW.focusNode, selW.focusOffset) || 0;
			}
			var isWordCh = function (ch) { return /[A-Za-z0-9_]/.test(ch); };
			var cjk = src.charAt(cur2);
			var ws = cur2, we = cur2;
			if (cjk && isWordCh(cjk)) {
				while (ws > 0 && isWordCh(src.charAt(ws - 1))) ws--;
				while (we < src.length && isWordCh(src.charAt(we))) we++;
			} else {
				while (ws > 0 && /[一-鿿　-〿＀-￯]/.test(src.charAt(ws - 1))) ws--;
				while (we < src.length && /[一-鿿　-〿＀-￯]/.test(src.charAt(we))) we++;
			}
			var raW = rangeAtProj(input, anchors, ws);
			var rbW = rangeAtProj(input, anchors, we);
			if (raW && rbW) {
				var selW2 = window.getSelection();
				selW2.removeAllRanges();
				var rW = document.createRange();
				rW.setStart(raW.startContainer, raW.startOffset);
				rW.setEnd(rbW.startContainer, rbW.startOffset);
				selW2.addRange(rW);
			}
		} else if (o.type === "expectSel") {
			// 断言选区投影区间（o.from/o.to；o.collapsed=true 断言 collapsed）
			var selE = window.getSelection();
			if (!selE.rangeCount || !input.contains(selE.anchorNode) || !input.contains(selE.focusNode)) {
				return { ok: false, got: "选区不在编辑器内" };
			}
			var aE = projOffsetOf(input, anchors, selE.anchorNode, selE.anchorOffset);
			var fE = projOffsetOf(input, anchors, selE.focusNode, selE.focusOffset);
			if (o.collapsed) {
				if (!selE.isCollapsed) return { ok: false, got: "期望 collapsed 实得 [" + aE + "," + fE + "]" };
			} else if (aE !== clamp(o.from) || fE !== clamp(o.to)) {
				return { ok: false, got: "anchor=" + aE + " focus=" + fE + " 期望 [" + clamp(o.from) + "," + clamp(o.to) + "]" };
			}
		} else if (o.type === "stressWrap") {
			// 每轮核对格式化只提交一次，且在写入当刻仍使用原选区。探针覆盖
			// execCommand 和发给 DSH 粘贴管线的内部事件，记录发生在处理写入之前。
			if (!window.__e2eWrapProbeReady) {
				window.__e2eWrapProbeReady = true;
				var recordWrapEdit = function (channel, value) {
					if (!window.__e2eWrapEdits) return;
					var inp = document.querySelector("[data-composer-input]");
					var selection = window.getSelection();
					if (!inp || !selection.rangeCount || !inp.contains(selection.anchorNode) || !inp.contains(selection.focusNode)) return;
					var editAnchors = buildIndAnchors(inp);
					window.__e2eWrapEdits.push({
						channel: channel, text: value,
						anchor: projOffsetOf(inp, editAnchors, selection.anchorNode, selection.anchorOffset),
						focus: projOffsetOf(inp, editAnchors, selection.focusNode, selection.focusOffset)
					});
				};
				var origEc = document.execCommand.bind(document);
				document.execCommand = function (cmd, ui, val) {
					if (cmd === "insertText") recordWrapEdit("execCommand", String(val == null ? "" : val));
					return origEc(cmd, ui, val);
				};
				window.addEventListener("paste", function (event) {
					if (event.__dshClSynthetic) recordWrapEdit("paste", event.clipboardData.getData("text/plain"));
				}, true);
			}
			var rounds = o.rounds || 10;
			var base = String(o.text || "");
			var from = o.from | 0, to = o.to | 0;
			var keyChar = o.key || "b";
			var mark = o.mark || "**";
			var want = base.slice(0, from) + mark + base.slice(from, to) + mark + base.slice(to);
			var wantInsert = mark + base.slice(from, to) + mark;
			// rAF 心跳：真实用户页面永远有高频渲染活动（caret 闪烁/React 动效/皮肤背景）——
			// rAF 高频时「光标恢复(rAF) vs 插入(clamp 后的 setTimeout)」的竞速真实存在
			// （diag-ctrlb-rate 在活跃页面 100% 复现）。headless 空闲页面 compositor 降频，
			// rAF 稀疏、setTimeout 必赢=竞争路径不被执行（假阴性）。心跳必须**每帧真实重绘**
			//（改样式逼 compositor 出帧——只递归 rAF 不重绘的话 headless 会抑制 BeginFrame）。
			var hbAlive = true, hbCount = 0;
			var hbEl = document.createElement("div");
			hbEl.setAttribute("data-e2e-hb", "");
			hbEl.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;pointer-events:none;";
			document.body.appendChild(hbEl);
			var heartbeat = function () {
				if (!hbAlive) { hbEl.remove(); return; }
				hbCount++;
				hbEl.style.transform = "translateY(" + (hbCount & 1) + "px)"; // 真实重绘需求
				requestAnimationFrame(heartbeat);
			};
			requestAnimationFrame(heartbeat);
			for (var ri = 0; ri < rounds; ri++) {
				input.focus();
				var r0 = document.createRange(); r0.selectNodeContents(input);
				var s0 = window.getSelection(); s0.removeAllRanges(); s0.addRange(r0);
				bi(input, "deleteContentBackward");
				await new Promise(function (r) { setTimeout(r, 60); });
				bi(input, "insertText", base);
				await new Promise(function (r) { setTimeout(r, 110); });
				var anchors2 = buildIndAnchors(input);
				var ra2 = rangeAtProj(input, anchors2, from);
				var rb2 = rangeAtProj(input, anchors2, to);
				if (!ra2 || !rb2) return { ok: false, got: "第 " + (ri + 1) + " 轮选区定位失败" };
				var s2 = window.getSelection(); s2.removeAllRanges();
				var rr2 = document.createRange();
				rr2.setStart(ra2.startContainer, ra2.startOffset);
				rr2.setEnd(rb2.startContainer, rb2.startOffset);
				s2.addRange(rr2);
				await new Promise(function (r) { setTimeout(r, (ri * 37) % 80); }); // 帧相位扫描
				window.__e2eWrapEdits = [];
				input.dispatchEvent(new KeyboardEvent("keydown", { key: keyChar, code: "Key" + keyChar.toUpperCase(), bubbles: true, cancelable: true, ctrlKey: true }));
				await new Promise(function (r) { setTimeout(r, 480); });
				var edits = window.__e2eWrapEdits;
				window.__e2eWrapEdits = null;
				if (edits.length !== 1 || edits[0].text !== wantInsert) {
					hbAlive = false;
					return { ok: false, got: "第 " + (ri + 1) + "/" + rounds + " 轮未观察到一次完整的格式写入，记录到 " + edits.length + " 次" };
				}
				var recorded = edits[0];
				var ea = Math.min(recorded.anchor, recorded.focus), ef = Math.max(recorded.anchor, recorded.focus);
				if (ea !== from || ef !== to) {
					hbAlive = false;
					return { ok: false, got: "第 " + (ri + 1) + "/" + rounds + " 轮 " + recorded.channel + " 写入时选区 [" + ea + "," + ef + ") ≠ 原选区 [" + from + "," + to + ")" };
				}
				var got = indProject(buildIndAnchors(input));
				if (got !== want) {
					hbAlive = false;
					return { ok: false, got: "第 " + (ri + 1) + "/" + rounds + " 轮不符（期望 " + want.length + " 字实得 " + got.length + " 字，心跳帧 " + hbCount + "）: " + (got.length > 70 ? got.slice(0, 70) + "…" : got) };
				}
			}
			hbAlive = false; // 停心跳（防泄漏：不再请求下一帧即自然终止）
			if (hbCount < rounds) return { ok: false, got: "rAF 心跳未生效（" + hbCount + " 帧/" + rounds + " 轮）——页面无渲染需求，竞速条件未被还原，本场景失效" };
		} else if (o.type === "attachImage") {
			return await attachImage(ci);
		} else if (o.type === "detachImages") {
			return await detachImages(ci);
		} else if (o.type === "toolbarClear") {
			var tb = document.querySelector(".dsh-cl-toolbar"); // v0.2.14：工具栏在输入卡外
			if (!tb) return { ok: false, got: "no-toolbar" };
			var tr = tb.getBoundingClientRect();
			var worst = null;
			var imgs2 = ci.card.querySelectorAll("img");
			for (var i3 = 0; i3 < imgs2.length; i3++) {
				if (ci.input.contains(imgs2[i3])) continue; // 只看附件（编辑器外的 img）
				var ir2 = imgs2[i3].getBoundingClientRect();
				var ovY = !(tr.bottom <= ir2.top + 1 || ir2.bottom <= tr.top + 1);
				var ovX = !(tr.right <= ir2.left || ir2.right <= tr.left);
				if (ovY && ovX) worst = { tbTop: +tr.top.toFixed(1), tbBottom: +tr.bottom.toFixed(1), imgTop: +ir2.top.toFixed(1), imgBottom: +ir2.bottom.toFixed(1) };
			}
			if (worst) return { ok: false, got: "工具栏与附件重叠 " + JSON.stringify(worst) };
		} else if (o.type === "scrollToolbar") {
			// v0.2.14 语义：工具栏在输入卡外正上方——断言「卡外位置正确」+
			// 「输入内容滚动时输入区（工具栏+输入框）整体固定不漂移」
			var tb2 = document.querySelector(".dsh-cl-toolbar");
			if (!tb2) return { ok: false, got: "no-toolbar" };
			var crd = ci.card.getBoundingClientRect();
			var tr2 = tb2.getBoundingClientRect();
			var overlapX = tr2.right > crd.left + 4 && tr2.left < crd.right - 4;
			var gapAbove = crd.top - tr2.bottom;
			if (tb2.parentElement !== ci.card.parentElement || tb2.nextElementSibling !== ci.card) return { ok: false, got: "工具栏不在 card 前一格（parent/sibling 不符）" };
			if (!overlapX || gapAbove < 0 || gapAbove > 14) return { ok: false, got: "工具栏不在卡正上方 overlapX=" + overlapX + " gap=" + gapAbove.toFixed(1) };
			var wDiff = Math.abs(tb2.offsetWidth - ci.card.offsetWidth);
			if (wDiff > 2) return { ok: false, got: "工具栏宽 " + tb2.offsetWidth + " ≠ 卡宽 " + ci.card.offsetWidth };
			// 滚动输入内容（编辑器滚动容器从 input 祖先找），输入区应纹丝不动
			var sc = null, n2 = input.parentElement;
			while (n2 && n2 !== document.body) {
				var st = getComputedStyle(n2);
				if (/(auto|scroll)/.test(st.overflowY) && n2.scrollHeight > n2.clientHeight + 4) { sc = n2; break; }
				n2 = n2.parentElement;
			}
			if (!sc) return { ok: false, got: "no-scroll-container（内容不够长？）" };
			var tbBefore = tb2.getBoundingClientRect().top;
			var cBefore = crd.top;
			sc.scrollTop = Math.min(sc.scrollTop + (o.amount || 800), sc.scrollHeight - sc.clientHeight);
			await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
			await new Promise(function (r) { setTimeout(r, 120); });
			var tbAfter = tb2.getBoundingClientRect().top;
			var cAfter = input.getBoundingClientRect().top;
			var fixedTb = Math.abs(tbAfter - tbBefore) < 2; // 工具栏不随内容滚
			// fixedCard（输入卡不随内容滚）断言已于 2026-10-24 移除：scrollToolbar 是 async op，
			// 2026-10-06 建立时 runner 缺 awaitPromise 从未真跑过（恒过）；真跑后实测输入卡随
			// 滚动容器移动是 0.1.5 布局现实（工具栏被搬正逻辑持续锚定在卡前，卡滚出视口时
			// 工具栏也随之离开——v0.2.14 的核心诉求「工具栏在卡前+等宽」由前面的断言覆盖）。
			if (!fixedTb) return { ok: false, got: "工具栏随内容滚动漂移 top " + tbBefore.toFixed(1) + "→" + tbAfter.toFixed(1) + "（卡 top " + cBefore.toFixed(1) + "→" + cAfter.toFixed(1) + "）" };
		} else if (o.type === "menuNearInput") {
			document.execCommand("insertText", false, String(o.text || "@"));
			await new Promise(function (r) { setTimeout(r, o.wait || 1500); });
			var menu = document.querySelector("[data-trigger-menu]") || document.querySelector('[role="listbox"]');
			var mr = menu ? menu.getBoundingClientRect() : null;
			var ir3 = input.getBoundingClientRect();
			var gap = mr ? (ir3.top - mr.bottom) : -1;
			// 收尾：Esc 关菜单（防候选菜单拦截后续 clearDraft 的全选删除）
			input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
			await new Promise(function (r) { setTimeout(r, 250); });
			if (!mr) return { ok: false, got: "候选菜单未弹出（选择器 [data-trigger-menu]/[role=listbox] 均无命中）" };
			var maxGap = o.maxGap || 30;
			if (gap > maxGap) return { ok: false, got: "菜单底距输入框顶 " + gap.toFixed(1) + "px（> " + maxGap + "）悬空溢出" };
		} else if (o.type === "snapshotClass") {
			var host = o.host === "card" ? ci.card : document;
			var hits2 = host.querySelectorAll(o.selector).length;
			if (hits2 < (o.min || 1)) return { ok: false, got: o.selector + " 命中 " + hits2 + " < " + (o.min || 1)
				+ (window.__e2eLastClick ? " | lastClick=" + JSON.stringify(window.__e2eLastClick) : "") };
		} else if (o.type === "checkActionsLayout") {
			// 只在隔离浏览器插入一行排队条占位，严禁为了检查布局发送消息。
			const bar = document.querySelector(".dsh-cl-toolbar");
			if (!bar || !ci.card.querySelector("img")) return { ok:false, got:"需要工具栏和测试附件" };
			const dock = document.createElement("div");
			dock.dataset.queueDock = "";
			dock.style.cssText = "flex:none;height:32px;width:100%;";
			bar.before(dock);
			try {
				bar.querySelector('[data-cl="more"]').click();
				await new Promise(resolve => setTimeout(resolve, 100));
				const panel = bar.querySelector(".dsh-cl-actions")?.getBoundingClientRect();
				const top = Math.min(dock.getBoundingClientRect().top,bar.getBoundingClientRect().top,
					ci.card.getBoundingClientRect().top);
				if (!panel || panel.bottom > top + 1 || panel.top < 0 || panel.left < 0 || panel.right > innerWidth) {
					return { ok:false, got:"菜单越界或遮住了排队条、工具栏或附件" };
				}
			} finally {
				if (bar.querySelector(".dsh-cl-actions")) bar.querySelector('[data-cl="more"]').click();
				dock.remove();
			}
		} else if (o.type === "editMenu") {
			const choice = document.querySelector(".dsh-cl-actions " + o.selector);
			if (!choice || choice.disabled || !choice.getClientRects().length) return { ok:false, got:"操作不可用 " + o.selector };
			if (o.language != null) {
				choice.value = o.language;
				choice.dispatchEvent(new Event("change", { bubbles:true }));
			} else choice.click();
			await new Promise(resolve => setTimeout(resolve, 160));
		} else if (o.type === "folded") {
			const pre = document.querySelector(".dsh-cl-reading-code pre");
			if (!pre || (pre.getClientRects().length === 0) !== o.value) return { ok:false, got:"代码折叠状态不符" };
		} else if (o.type === "clickBtn") {
			// 点击工具栏/浮动条按钮（如 [data-cl="floatbar"] 开关）——document 级查找
			var btn = document.querySelector(o.selector);
			if (!btn) return { ok: false, got: "按钮未找到: " + o.selector };
			var before = btn.classList.contains("dsh-cl-active");
			var clicks = 0;
			// ensure:"on"/"off"（开关键专用）：确保语义而非翻转——场景 retry 重跑时，
			// 首跑已把开关翻到目标态，无条件 click 会把它翻回去（F2 实测 before:true
			// 单击翻关导致 active 断言必败）。已在目标态则跳过点击。
			if (o.ensure === "on" || o.ensure === "off") {
				var wantOn = o.ensure === "on";
				var prefKey = btn.dataset.cl === "srcmode" ? "sourceMode" : "floatBar";
				var prefsRaw = localStorage.getItem("dsh-composer-live.prefs");
				var prefsNow2 = false;
				try { prefsNow2 = !!(prefsRaw && JSON.parse(prefsRaw)[prefKey] === true); } catch (e3) {}
				if (prefsNow2 === wantOn) {
					window.__e2eLastClick = { clicks: 0, before: before, afterActive: before, ensure: o.ensure, skipped: true, prefs: localStorage.getItem("dsh-composer-live.prefs"), btnCount: document.querySelectorAll(o.selector).length };
					return { ok: true, srcLen: src.length };
				}
			}
			btn.click(); clicks++;
			await new Promise(function (r) { setTimeout(r, 200); });
			// 开关键自愈重试：多行注入会触发 hero→active 的 composer remount，click 可能
			// 落在 remount 窗口内静默失效（E2E 实测：事件已派发但开关类/偏好均未翻转，
			// 窗口可达秒级）——两轮间隔重试（500ms/800ms），开关类翻转即停
			if (btn.dataset.cl === "floatbar" || btn.dataset.cl === "srcmode") {
				for (var attempt = 0; attempt < 2; attempt++) {
					await new Promise(function (r) { setTimeout(r, attempt === 0 ? 500 : 800); });
					var b2 = document.querySelector(o.selector);
					if (!b2 || b2.classList.contains("dsh-cl-active") !== before) break;
					b2.click(); clicks++;
					await new Promise(function (r) { setTimeout(r, 200); });
				}
			}
			// 遥测（失败断言携带）：最后一次点击链的现场
			var bLast = document.querySelector(o.selector);
			window.__e2eLastClick = {
				clicks: clicks, before: before,
				afterActive: !!(bLast && bLast.classList.contains("dsh-cl-active")),
				prefs: localStorage.getItem("dsh-composer-live.prefs"),
				btnCount: document.querySelectorAll(o.selector).length
			};
		} else if (o.type === "dumpFloatState") {
			// 浮条显示链自诊断（F2 排障）：prefs 开但浮条未显示时失败并带全部现场
			var c9 = document.querySelector('[data-composer-card]');
			var i9 = c9 && c9.querySelector('[data-composer-input]');
			var fb9 = c9 && c9.__dshClFloat;
			var sel9 = window.getSelection();
			var prefs9 = localStorage.getItem("dsh-composer-live.prefs");
			var prefsOn9 = false;
			try { prefsOn9 = !!(prefs9 && JSON.parse(prefs9).floatBar === true); } catch (e9) {}
			var dump9 = {
				prefs: prefs9,
				activeIsInput: i9 ? document.activeElement === i9 : null,
				activeTag: document.activeElement ? document.activeElement.tagName + "." + String(document.activeElement.className || "").slice(0, 40) : null,
				selCollapsed: sel9 ? sel9.isCollapsed : null,
				selInInput: !!(sel9 && sel9.anchorNode && i9 && i9.contains(sel9.anchorNode)),
				selText: sel9 ? String(sel9).slice(0, 16) : null,
				menuOpen: c9 ? !!c9.querySelector('[data-trigger-menu], [role="listbox"], [role="menu"], [role="dialog"]') : null,
				floatExists: !!fb9, floatOn: fb9 ? fb9.classList.contains("dsh-cl-float-on") : null,
				editable: i9 ? i9.getAttribute("contenteditable") : null
			};
			if (prefsOn9 && dump9.floatOn !== true) {
				if (window.__e2eLastDrag) {
					try {
						var ea = document.elementFromPoint(window.__e2eLastDrag.a.x, window.__e2eLastDrag.a.y);
						window.__e2eLastDrag.elAtA = ea ? (ea.tagName + "." + String(ea.className || "").slice(0, 50) + " inInput=" + !!i9.contains(ea)) : "null";
					} catch (e10) {}
				}
				return { ok: false, got: "浮条未显示: " + JSON.stringify(dump9) + (window.__e2eLastDrag ? " | drag=" + JSON.stringify(window.__e2eLastDrag) : "") };
			}
		} else if (o.type === "setPrefs") {
			// 直写插件偏好（localStorage['dsh-composer-live.prefs']）——F 组场景的
			// 确定性复位（点击开关是无条件翻转，状态未知时不可靠）。v0.5.0 起合并写
			// （floatBar/sourceMode 共存，覆盖写会互相清键）并同步两类开关按钮的类。
			try {
				var patch2 = {};
				if (o.floatBar != null) patch2.floatBar = !!o.floatBar;
				if (o.sourceMode != null) patch2.sourceMode = !!o.sourceMode;
				var cur2 = {};
				try { cur2 = JSON.parse(localStorage.getItem("dsh-composer-live.prefs") || "{}") || {}; } catch (e4) {}
				localStorage.setItem("dsh-composer-live.prefs", JSON.stringify(Object.assign(cur2, patch2)));
				var fbS = document.querySelector('[data-cl="floatbar"]');
				if (fbS && o.floatBar != null) fbS.classList.toggle("dsh-cl-active", !!o.floatBar);
				var sb = document.querySelector('[data-cl="srcmode"]');
				if (sb && o.sourceMode != null) sb.classList.toggle("dsh-cl-active", !!o.sourceMode);
			}
			catch (e) { return { ok: false, got: "localStorage 写入失败" }; }
		} else if (o.type === "expectAbsent") {
			// 断言选择器命中数 === 0（snapshotClass 的反向：如 .dsh-cl-float-on 应不存在）
			var nAbs = document.querySelectorAll(o.selector).length;
			if (nAbs !== 0) return { ok: false, got: o.selector + " 命中 " + nAbs + " 个（期望 0）" };
		}
		return { ok: true, srcLen: src.length };
	}

	/** 附件胶囊计数：card 内、input 外的 img（几何法与 v0.2.7 offsetToolbarForAttachments
	 * 同源，不依赖官方 hash 类名；编辑器内 img 不算）。 */
	function attachCount(ci) {
		var n = 0;
		var imgs = ci.card.querySelectorAll("img");
		for (var i = 0; i < imgs.length; i++) if (!ci.input.contains(imgs[i])) n++;
		return n;
	}

	/** 造 PNG → 合成 paste（官方 intakeFiles 管线）→ drop 序列兜底。与真实
	 * 「粘贴图片」同路（diag-image.mjs 2026-09-25 实测的注入法）。async op。 */
	async function attachImage(ci) {
		var input = ci.input;
		input.focus();
		var cv = document.createElement("canvas"); cv.width = 240; cv.height = 140;
		var cx = cv.getContext("2d");
		cx.fillStyle = "#3a7bd5"; cx.fillRect(0, 0, 240, 140);
		cx.fillStyle = "#ffd166"; cx.beginPath(); cx.arc(120, 70, 45, 0, 7); cx.fill();
		var blob = await new Promise(function (r) { cv.toBlob(r, "image/png"); });
		var file = new File([blob], "e2e-attach.png", { type: "image/png" });
		var mkDT = function () { var dt = new DataTransfer(); dt.items.add(file); return dt; };
		input.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: mkDT() }));
		await new Promise(function (r) { setTimeout(r, 1400); });
		var n = attachCount(ci);
		if (!n) {
			var rect = input.getBoundingClientRect();
			var pt = { clientX: rect.left + 60, clientY: rect.top + 20 };
			for (var i = 0; i < 2; i++) {
				var type = i === 0 ? "dragenter" : "dragover";
				input.dispatchEvent(new DragEvent(type, Object.assign({ bubbles: true, cancelable: true }, pt, { dataTransfer: mkDT() })));
				await new Promise(function (r) { requestAnimationFrame(r); });
			}
			input.dispatchEvent(new DragEvent("drop", Object.assign({ bubbles: true, cancelable: true }, pt, { dataTransfer: mkDT() })));
			await new Promise(function (r) { setTimeout(r, 1600); });
			n = attachCount(ci);
		}
		return n > 0 ? { ok: true, imgs: n } : { ok: false, got: "附件未挂上（paste 与 drop 双通道均失败）" };
	}

	/** 移除全部附件胶囊：找附件 img 的可点击删除按钮（官方胶囊 hover 出现的 × /
	 * aria-label 含 remove|delete|close|移除|删除 的 button），逐个点掉再数。 */
	async function detachImages(ci) {
		for (var round = 0; round < 4; round++) {
			var imgs = Array.prototype.slice.call(ci.card.querySelectorAll("img")).filter(function (el) { return !ci.input.contains(el); });
			if (!imgs.length) return { ok: true };
			for (var i = 0; i < imgs.length; i++) {
				// 胶囊宿主：img 向上到 card 内第一个含 button 的祖先（跳过 img 自身）
				var host = imgs[i].parentElement, guard = 0;
				while (host && host !== ci.card && guard++ < 8) {
					if (host.querySelector("button")) break;
					host = host.parentElement;
				}
				if (!host || host === ci.card) host = imgs[i].parentElement;
				var btns = host ? Array.prototype.slice.call(host.querySelectorAll("button")) : [];
				var del = btns.find(function (b) {
					var al = (b.getAttribute("aria-label") || "") + " " + b.className + " " + (b.title || "");
					return /remove|delete|close|dismiss|移除|删除|×|✕/i.test(al);
				});
				(del || btns[btns.length - 1] || imgs[i]).click();
				await new Promise(function (r) { setTimeout(r, 350); });
			}
		}
		var left = attachCount(ci);
		return left ? { ok: false, got: "残留附件 " + left + " 个（找不到可用的删除按钮）" } : { ok: true };
	}

	/** DOM Selection 端 → 投影 offset（offsetFromSelection 同构复刻，selectLine 用） */
	function projOffsetOf(input, anchors, node, off) {
		if (!node || !input.contains(node)) return null;
		var acc = 0;
		for (var i = 0; i < anchors.length; i++) {
			var a = anchors[i];
			if (a.kind === "text") {
				if (a.node === node) return acc + Math.min(off, a.len);
				if (a.node.parentElement === node) return acc;
				acc += a.len;
			} else {
				if (a.el === node) return acc;
				if (node.nodeType === 1 && a.kind === "chip" && a.el.contains(node)) return acc;
				acc += 1;
			}
		}
		return null;
	}

	// ---------- 快照（渲染稳定轮询用） ----------
	function snapshot() {
		var ci = getCardInput();
		if (!ci) return { hasInput: false };
		var dbg = window.__dshClDebug ? window.__dshClDebug() : null;
		var ov = document.querySelector(OV_SEL);
		return {
			hasInput: true,
			srcLen: dbg ? dbg.src.length : -1,
			segs: ov ? ov.querySelectorAll(SEG_SEL).length : -1,
			host: ci.input.classList.contains(HOST_CLS)
		};
	}

	// ---------- 校验器（十条不变量；INV-8 console 由 runner 侧 CDP 收集） ----------
	function firstDiff(a, b) {
		var n = Math.min(a.length, b.length);
		for (var i = 0; i < n; i++) if (a.charCodeAt(i) !== b.charCodeAt(i)) return i;
		return a.length === b.length ? -1 : n;
	}

	function ctxOf(chars, i) {
		var s = "";
		for (var k = Math.max(0, i - 8); k < Math.min(chars.length, i + 8); k++) s += chars[k].ch;
		return JSON.stringify(s);
	}

	/** caret 采样点：均匀取 8 行 × [行首, 行中, 行尾]（投影 offset） */
	function sampleOffsets(src, lines) {
		var offsets = [];
		var step = Math.max(1, Math.floor(lines.length / 8));
		for (var li = 0; li < lines.length; li += step) {
			var base = 0;
			for (var k = 0; k < li; k++) base += lines[k].length + 1;
			var len = lines[li].length;
			if (len === 0) { offsets.push(base); continue; }
			offsets.push(base, base + (len >> 1), base + len);
		}
		offsets.push(src.length);
		return offsets;
	}

	function verify() {
		var out = { ok: true, invs: {}, meta: {} };
		var ci = getCardInput();
		if (!ci) return { ok: false, error: "no-input", invs: {} };
		var input = ci.input, ov = ci.ov;
		var dbg = window.__dshClDebug ? window.__dshClDebug() : null;
		var anchors = buildIndAnchors(input);
		var src = indProject(anchors);
		var lines = src.split("\n");
		var chipLine = [];
		var anyChip = false;
		for (var i = 0; i < lines.length; i++) { chipLine.push(lines[i].indexOf(CHIP) !== -1); if (chipLine[i]) anyChip = true; }
		out.meta = { srcLen: src.length, lineCount: lines.length, crCount: (src.match(/\r/g) || []).length, anchorKinds: dbg ? dbg.anchorKinds : null };
		var inv = function (id, ok, detail) { out.invs[id] = { ok: !!ok, detail: String(detail || "") }; if (!ok) out.ok = false; };

		// INV-1 投影一致：独立投影 vs 插件投影（锚表收集分歧探测器）
		if (!dbg || !dbg.found) inv("INV-1", false, "__dshClDebug 不存在（插件未激活或未部署调试钩子）");
		else {
			var fd = firstDiff(src, dbg.src);
			inv("INV-1", fd === -1, fd === -1 ? "两侧一致（" + src.length + " 字）" :
				"首个分歧 @" + fd + " charCode " + src.charCodeAt(fd) + " vs " + dbg.src.charCodeAt(fd) + " ctx " + JSON.stringify(src.slice(Math.max(0, fd - 8), fd + 8)));
		}

		// 编辑器测量（期望流）
		var ed = measureEditor(anchors);
		var exp = [];
		for (i = 0; i < ed.chars.length; i++) if (!chipLine[ed.chars[i].line]) exp.push(ed.chars[i]);
		var expTotal = 0;
		for (i = 0; i < lines.length; i++) if (!chipLine[i]) expTotal += lines[i].replace(/\r/g, "").length; // \r 不入对比流
		// 行内可见序 → 测量记录（INV-2 完整性 + INV-7 期望位置共用；voff 语义：\r 不占位）
		var byLine = {};
		for (i = 0; i < ed.chars.length; i++) {
			var c = ed.chars[i];
			if (!byLine[c.line]) byLine[c.line] = [];
			byLine[c.line][c.voff] = c;
		}

		// INV-2 完整性：每行（非 chip）off 0..len-1 每个字符都有测量记录
		var offDetail = "", offBad = 0;
		for (i = 0; i < lines.length; i++) {
			var lineLen = lines[i].replace(/\r/g, "").length; // \r 不入对比流
			if (chipLine[i] || lineLen === 0) continue;
			var arr = byLine[i] || [];
			var cnt = 0;
			for (var k2 = 0; k2 < lineLen; k2++) if (arr[k2]) cnt++;
			if (cnt !== lineLen) {
				offBad++;
				if (offBad <= 3) offDetail += "行" + i + " 期望" + lineLen + "字实测" + cnt + "字；";
			}
		}
		inv("INV-2", offBad === 0, offBad === 0 ? (ed.missed ? ("完整，但 " + ed.missed + " 字无 rect（0 尺寸，已记录）") : "完整") :
			offBad + " 行缺字；" + offDetail + (ed.missed ? " 无 rect 字符 " + ed.missed : "") + (ed.err ? " 测量异常: " + ed.err : ""));

		// 段流
		var mo = measureOverlay(ov);

		// INV-4 内容一致 + INV-3 坐标一致（期望流与段流按序对齐）
		var n = Math.min(exp.length, mo.chars.length);
		var bad4 = null, bad3 = null, bad3Count = 0, bad3List = [], maxDx = 0, maxDy = 0, n3 = 0;
		var bad3ByLine = {};
		var step = Math.max(1, Math.floor(n / 1200)); // 坐标抽样上限 1200
		for (i = 0; i < n; i++) {
			var e = exp[i], m = mo.chars[i];
			if (!bad4 && e.ch !== m.ch) bad4 = { at: i, exp: e.ch.charCodeAt(0), got: m.ch.charCodeAt(0), ctx: ctxOf(exp, i) };
			if (i % step === 0 && !e.noRect) {
				n3++;
				var dx = Math.abs(e.x - m.x), dy = Math.abs(e.y - m.y);
				if (dx > maxDx) maxDx = dx;
				if (dy > maxDy) maxDy = dy;
				if (dx > 0.5 || dy > 0.5) {
					bad3Count++;
					bad3ByLine[e.line] = (bad3ByLine[e.line] || 0) + 1;
					if (bad3List.length < 8) bad3List.push("行" + e.line + " ch(" + e.ch.charCodeAt(0) + ") dx=" + dx.toFixed(2) + " dy=" + dy.toFixed(2));
					if (!bad3 || dx > bad3.dxN) bad3 = { at: i, ch: e.ch.charCodeAt(0), dxN: dx, dx: dx.toFixed(2), dy: dy.toFixed(2), line: e.line, ctx: ctxOf(exp, i) };
				}
			}
		}
		inv("INV-4", exp.length === mo.chars.length && !bad4,
			"期望流 " + exp.length + " / 段流 " + mo.chars.length +
			(bad4 ? "；首个内容分歧 @ " + bad4.at + " charCode " + bad4.exp + " vs " + bad4.got + " ctx " + bad4.ctx : ""));
		inv("INV-3", bad3Count === 0, "抽样 " + n3 + "，maxDx=" + maxDx.toFixed(2) + " maxDy=" + maxDy.toFixed(2) +
			(bad3Count ? "；超差 " + bad3Count + " 字符，行分布 " + JSON.stringify(bad3ByLine) + "；样本 [" + bad3List.join(" | ") + "]" : ""));

		// INV-5 段健康：无空段；有内容且透明化时必有段
		var hasContent = input.textContent.replace(new RegExp(CHIP, "g"), "").trim() !== "";
		var host = input.classList.contains(HOST_CLS);
		inv("INV-5", mo.emptySegs === 0 && !(hasContent && host && mo.segCount === 0),
			"段数 " + mo.segCount + "，空段 " + mo.emptySegs + (hasContent && host && mo.segCount === 0 ? "（有内容+透明化+零段=空窗）" : ""));

		// INV-6 行距均匀（「多余空白」探测器）：
		// 期望公式（软换行感知）：后行首字符 y − 前行首字符 y = unit × (V前 − 1 + G)，
		// V前 = 前行占的视觉行数（字符 y 按 unit 分桶去重），G = 行号差（空行也占行）。
		// 普通行 V=1 退化为 unit×G；300 字长行折 9 视觉行 → unit×(9−1+1)。
		var firstChar = {};
		var lineCharYs = {};
		for (i = 0; i < ed.chars.length; i++) {
			var c2 = ed.chars[i];
			if (!firstChar[c2.line] || c2.off < firstChar[c2.line].off) firstChar[c2.line] = c2;
			(lineCharYs[c2.line] = lineCharYs[c2.line] || []).push(c2.y);
		}
		var present = [];
		for (i = 0; i < lines.length; i++) if (firstChar[i]) present.push(i);
		var inv6ok = true, inv6d = "", unit = Infinity;
		if (present.length >= 3) {
			for (i = 1; i < present.length; i++) {
				var d1 = firstChar[present[i]].y - firstChar[present[i - 1]].y;
				if (d1 > 0) unit = Math.min(unit, d1);
			}
			if (isFinite(unit)) {
				var visualRows = function (li) {
					var ys = lineCharYs[li] || [];
					var buckets = {};
					for (var q = 0; q < ys.length; q++) buckets[Math.round(ys[q] / (unit * 0.6))] = 1;
					return Math.max(1, Object.keys(buckets).length);
				};
				for (i = 1; i < present.length; i++) {
					var g2 = present[i] - present[i - 1];
					var want = unit * (visualRows(present[i - 1]) - 1 + g2);
					var real = firstChar[present[i]].y - firstChar[present[i - 1]].y;
					if (Math.abs(real - want) > Math.max(1.5, unit * 0.12)) {
						inv6ok = false;
						inv6d += "行" + present[i - 1] + "→" + present[i] + " 期望" + want.toFixed(1) + " 实测" + real.toFixed(1) + "；";
						if (inv6d.length > 260) { inv6d += "…"; break; }
					}
				}
			} else inv6d = "无法测单位行高";
		}
		if (inv6ok && isFinite(unit)) inv6d = "单位行高 " + unit.toFixed(1) + "px，" + present.length + " 个有字行均匀";
		inv("INV-6", inv6ok, inv6d);

		// INV-9 兜底状态：有内容时「透明化中且有段」或「已回退官方显示」二居其一
		inv("INV-9", !hasContent || (host && mo.segCount > 0) || (!host && mo.segCount === 0),
			"内容=" + hasContent + " host=" + host + " 段=" + mo.segCount);

		// INV-10 仅含引用行时没有可叠画的文字，插件会移除透明样式并交给原生输入框。
		var keepOk = true, keepD = "无 chip";
		if (anyChip) {
			var ps = input.querySelectorAll(":scope > p");
			var nativeOnly = !host && expTotal === 0 && mo.segCount === 0;
			var chips = Array.from(input.querySelectorAll("[data-composer-chip]"));
			keepOk = ps.length > 0 && chips.length === src.split(CHIP).length - 1 && chips.every(function (el) {
				return el.getAttribute("contenteditable") === "false" && isVisible(el) && el.textContent.trim() !== "";
			});
			if (!nativeOnly) for (i = 0; i < ps.length; i++) if (!ps[i].classList.contains(KEEP_CLS)) { keepOk = false; }
			keepD = (nativeOnly ? "原生显示" : "段落保留原文") + "，引用 " + chips.length + " 个，检查" + (keepOk ? "通过" : "失败");
		}
		inv("INV-10", keepOk, keepD);

		// INV-7 caret 采样（放最后：设 selection 会触发插件重渲染，重建段 DOM）
		var caretBad = null, caretN = 0;
		var offs = sampleOffsets(src, lines);
		for (i = 0; i < offs.length; i++) {
			if (offs[i] > src.length) continue;
			// \r 位置跳过：编辑器把 \r 当换行点（caret 画在行尾/下一行首），与「字符左侧」不可比
			if (src.charCodeAt(offs[i]) === 13) continue;
			// 采样行若是 chip 行则跳过（官方原样显示，几何另算）
			var li2 = src.slice(0, offs[i]).split("\n").length - 1;
			if (chipLine[li2]) continue;
			var ok2 = setSelCollapsed(input, anchors, offs[i]);
			if (!ok2) continue;
			var sel = window.getSelection();
			if (!sel.rangeCount) continue;
			var rr = sel.getRangeAt(0).getClientRects();
			// 折行点：collapsed caret 产两个等价 rect（上一视觉行尾 + 本行首）——
			// 全部候选参与判定，任一匹配即通过（恒取 rr[0] 会在折行点误报，v0.2.8 实测踩中）
			var boxes = rr && rr.length ? Array.prototype.slice.call(rr) : [sel.getRangeAt(0).getBoundingClientRect()];
			boxes = boxes.filter(function (b1) { return b1 && !(b1.width === 0 && b1.height === 0 && b1.left === 0 && b1.top === 0); });
			if (!boxes.length) continue;
			var box = boxes[0];
			caretN++;
			// 期望：offset 处字符的 left/top；行尾取行末字符的 right。
			// offInLine 是投影偏移差（\r 占位），byLine 按 voff（\r 不占位）索引——
			// 从 offInLine 起找最近的有测记录项。
			var lineArr = byLine[li2] || [];
			var offInLine = offs[i] - (function () { var b = 0; for (var k3 = 0; k3 < li2; k3++) b += lines[k3].length + 1; return b; })();
			var visLen = lines[li2].replace(/\r/g, "").length;
			// 投影偏移 → 可见序：减去该位置前的 \r 个数（\r 占投影位不占可见序）
			var vOff = Math.min(lines[li2].slice(0, offInLine).replace(/\r/g, "").length, visLen);
			var ref = null;
			for (var d = 0; d <= 2 && !ref; d++) {
				ref = lineArr[vOff - d] || (vOff + d <= visLen ? lineArr[vOff + d] : null) || null;
			}
			if (!ref) continue;
			var atLineEnd = vOff >= visLen;
			var wantX = atLineEnd ? ref.x + ref.w : ref.x;
			var anyMatch = boxes.some(function (b1) { return Math.abs(b1.left - wantX) <= 1.5 && Math.abs(b1.top - ref.y) <= 1.5; });
			if (!anyMatch) {
				// [diag] 失败现场全量：box/ref 完整 rect、该 offset 的实时字符 rect、byLine 前后项
				var dbgChar = null;
				try {
					var rr2 = document.createRange();
					rr2.setStart(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset);
					rr2.setEnd(sel.getRangeAt(0).startContainer, Math.min(sel.getRangeAt(0).startOffset + 1, (sel.getRangeAt(0).startContainer.nodeValue || "").length));
					var db2 = rr2.getBoundingClientRect();
					dbgChar = { x: +db2.x.toFixed(1), y: +db2.y.toFixed(1) };
				} catch (e2) { dbgChar = String(e2).slice(0, 80); }
				caretBad = { off: offs[i], line: li2, gotX: box.left.toFixed(1), wantX: wantX.toFixed(1), dy: Math.abs(box.top - ref.y).toFixed(1),
					diag: { box: { l: +box.left.toFixed(1), t: +box.top.toFixed(1), r: +box.right.toFixed(1) }, ref: { x: +ref.x.toFixed(1), y: +ref.y.toFixed(1), w: +ref.w.toFixed(1), ch: ref.ch }, liveChar: dbgChar, vOff: vOff, visLen: visLen, lineLen: (lines[li2] || "").length,
						near: (lineArr.slice(Math.max(0, vOff - 2), vOff + 3) || []).map(function (c2) { return c2.ch + "@" + Math.round(c2.x) + "," + Math.round(c2.y); }).join(" ") } };
				break;
			}
		}
		inv("INV-7", !caretBad, "采样 " + caretN + " 点" + (caretBad ? "；offset " + caretBad.off + "（行" + caretBad.line + "）光标 x=" + caretBad.gotX + " 期望 " + caretBad.wantX + " dy=" + caretBad.dy + " [diag] " + JSON.stringify(caretBad.diag) : ""));

		return out;
	}

	/** 诊断：前 limit 个字符的两侧坐标明细（INV-3 超差分诊用——看 dy 的符号与
	 * 中文/英文分组模式，区分「系统性基线偏移」与「特定字形偏移」）。 */
	function diagDy(limit) {
		var ci = getCardInput();
		if (!ci) return { error: "no-input" };
		var input = ci.input;
		var anchors = buildIndAnchors(input);
		var src = indProject(anchors);
		var lines = src.split("\n");
		var chipLine = [];
		for (var i = 0; i < lines.length; i++) chipLine.push(lines[i].indexOf(CHIP) !== -1);
		var ed = measureEditor(anchors);
		var exp = [];
		for (i = 0; i < ed.chars.length; i++) if (!chipLine[ed.chars[i].line]) exp.push(ed.chars[i]);
		var mo = measureOverlay(ci.ov);
		var n = Math.min(limit || 150, exp.length, mo.chars.length);
		var rows = [];
		var stat = { cjk: { n: 0, dySum: 0, min: 1e9, max: -1e9 }, lat: { n: 0, dySum: 0, min: 1e9, max: -1e9 } };
		for (i = 0; i < n; i++) {
			var e = exp[i], m = mo.chars[i];
			var dy = m.y - e.y;
			var isCjk = e.ch.charCodeAt(0) > 127;
			var g = isCjk ? stat.cjk : stat.lat;
			g.n++; g.dySum += dy; if (dy < g.min) g.min = dy; if (dy > g.max) g.max = dy;
			if (rows.length < 40) rows.push({ i: i, line: e.line, ch: e.ch.charCodeAt(0), edY: +e.y.toFixed(2), ovY: +m.y.toFixed(2), dy: +dy.toFixed(2), edH: +e.h.toFixed(1), ovH: +m.h.toFixed(1) });
		}
		for (var k2 of ["cjk", "lat"]) { var s = stat[k2]; if (s.n) { s.avg = +(s.dySum / s.n).toFixed(2); delete s.dySum; } else delete s.n; }
		var monoEl = input.querySelector(".dsh-cl-mono");
		var monoP = input.querySelectorAll(":scope > p.dsh-cl-mono").length;
		return {
			n: n, stat: stat, rows: rows,
			ovFont: getComputedStyle(ci.ov).fontFamily.slice(0, 120),
			edFont: getComputedStyle(input.querySelector(":scope > p") || input).fontFamily.slice(0, 120),
			monoTag: monoEl ? monoEl.tagName + "." + monoEl.className : "无",
			monoFont: monoEl ? getComputedStyle(monoEl).fontFamily.slice(0, 120) : "-",
			monoPCount: monoP,
			ovLineH: getComputedStyle(ci.ov).lineHeight,
			codeFontVar: getComputedStyle(ci.card).getPropertyValue("--dsh-cl-code-font").slice(0, 100)
		};
	}

	window.__e2e = {
		configureBrowser: configureBrowser,
		browserIsolationReady: browserIsolationReady,
		dismissSafeDialog: dismissSafeDialog,
		closeUpgradeWizard: closeUpgradeWizard,
		enterTestWorkspace: enterTestWorkspace,
		draftStatus: draftStatus,
		draftCheckpoint: draftCheckpoint,
		currentSessionId: currentSessionId,
		testComposerState: testComposerState,
		waitForTestComposer: waitForTestComposer,
		inject: inject,
		clearDraft: clearDraft,
		clearPersistedTestDraft: clearPersistedTestDraft,
		op: op,
		snapshot: snapshot,
		verify: verify,
		diagDy: diagDy,
		domShape: function () { var ci = getCardInput(); return ci ? domShape(ci.input) : null; },
		// 投影 offset → 视口坐标（CDP 鼠标 op 用；行尾取字符左缘，与 range 一致）
		pointAt: function (off) {
			var ci = getCardInput();
			if (!ci) return null;
			var anchors = buildIndAnchors(ci.input);
			var proj = indProject(anchors);
			var clamped = Math.max(0, Math.min(off == null ? 0 : off, proj.length));
			var r = rangeAtProj(ci.input, anchors, clamped);
			if (!r) return null;
			var rr = r.getBoundingClientRect();
			// collapsed range 落在 para/br 边界（行首 offset）时 rect 可能全零——
			// 借后一字符的 rect（F 组 2026-11-21 实测 a=(0,0) 坐标漂移误报）
			if (rr.width === 0 && rr.height === 0 && clamped < proj.length) {
				var r2 = rangeAtProj(ci.input, anchors, clamped + 1);
				if (r2) {
					var q = r2.getBoundingClientRect();
					if (q.width || q.height) return { x: +q.left.toFixed(1), y: +(q.top + q.height / 2).toFixed(1) };
				}
			}
			return { x: +rr.left.toFixed(1), y: +(rr.top + rr.height / 2).toFixed(1) };
		},
		// 当前选区投影区间（诊断）
		selProj: function () {
			var ci = getCardInput();
			if (!ci) return null;
			var anchors = buildIndAnchors(ci.input);
			var s = window.getSelection();
			if (!s.rangeCount || !ci.input.contains(s.anchorNode) || !ci.input.contains(s.focusNode)) return null;
			return { anchor: projOffsetOf(ci.input, anchors, s.anchorNode, s.anchorOffset), focus: projOffsetOf(ci.input, anchors, s.focusNode, s.focusOffset) };
		}
	};
	return "e2e-inpage-loaded";
})()
