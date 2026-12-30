#!/usr/bin/env node
/**
 * dsh-composer-live E2E 主 runner：拉起独立 Chrome（默认 headless）→ CDP 直连被测页面
 * → 逐场景注入 → 校验十条不变量 → 报告（report-last-<端口>.json + 控制台摘要 + 退出码）。
 *
 * 用法（要求被测实例已部署当前源码；多实例/非默认布局用环境变量指向它）：
 *   node run-e2e.mjs                    # 跑全场景（默认端口 8124、部署副本按 DSH_HOME 推导）
 *   node run-e2e.mjs --only crlf        # 只跑名字含 "crlf" 的场景
 *   node run-e2e.mjs --headed           # 有头模式（人工观察；会弹浏览器窗口）
 *   node run-e2e.mjs --keep-browser     # 结束后不关浏览器（调试用）
 *   node run-e2e.mjs --with-deploy      # 先跑 deploy.mjs 再测（仅私有开发环境：deploy.mjs
 *                        随私有仓库分发，本包不含，缺失时提示并退出）
 *
 * 环境变量（不设用默认值）：
 *   DSH_CL_PORT          被测实例端口（默认 8124）
 *   DSH_CL_DSH_HOME      被测实例的 DSH_HOME（默认取 DSH_HOME，再默认 ~/.dsh）——推导部署
 *                        副本位置 <home>/profiles/web/node_modules/dsh-composer-live/…
 *   DSH_CL_DST_PKG       部署副本 package.json 的完整路径（优先于推导；文件不存在时跳过
 *                        版本对照不阻塞）
 *   DSH_CL_E2E_PROFILE   E2E 专用 Chrome profile 目录（默认 ~/.dsh-cl-e2e-profile-<端口>）
 *   DSH_CL_TARGET        目标别名（--target <name> 同效；仅用于报告文件名/日志/传给
 *                        deploy.mjs，默认 default）
 *   DSH_CL_E2E_LOCALSTORAGE  JSON 对象；页面脚本运行之前逐项写入 localStorage（刷新同样生效）。
 *                        用来把「会和服务端/别的浏览器同步状态」的第三方插件在测试浏览器里隔离掉
 *   DSH_CL_TEST_WORKSPACE    用此名称锁定专用空白会话（默认 dsharness-test）
 *   DSH_CL_E2E_CLIENT        可选本地客户端文件，只替换独立测试浏览器加载的代码
 *
 * 测试环境隔离（2026-12-04 起，都是对被测实例上第三方插件的防御，不改本插件行为）：
 *   ① 关弹窗只点「跳过向导 / 跳过 / 稍后 / 关闭 / ✕」，带「整理 / 发布团队」字样的按钮一律不点——
 *      有的插件首启弹窗里有一点就真的启动后台任务的按钮；
 *   ② 自动关闭 dsh-prompt-history 的「AI 续写」：它默认开启，打字停顿约 2 秒就向模型请求续写，
 *      补全字出现时 Tab 被「接受补全」占用，Tab 缩进场景会失败，而且每次停顿都是一次真实的模型请求。
 *
 * 鉴权：cookie 注入法（token 拿不到——launchToken 是进程内存随机）。cookie 来源优先级：
 *   ① 环境变量 DSH_CL_AUTH_COOKIE；② 本目录 cookie-<端口>.txt；
 *   ③ 自动获取——直接 GET 根路径，服务端对无 cookie 的本机请求会在 Set-Cookie 里发一个
 *   合法的 30 天授权 cookie（0.1.5 与 0.2.0 均如此），拿到后写入 cookie-<端口>.txt 复用。
 *   手动兜底：用户浏览器 DevTools → 应用 → Cookies → http://127.0.0.1:<端口> → 复制
 *   dsh-auth- 开头那行的「名=值」。
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SCENARIOS } from "./scenarios.mjs";
import { blockComposerSubmissions } from "./submit-guard.mjs";
import { composerClientOverride } from "./client-override.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);

// ---------- 测试目标 ----------
// 全部由环境变量推导：端口默认 8124；部署副本按标准安装位置从 DSH_HOME 推导（DSH_CL_DST_PKG
// 可整体覆盖）。--target 只是「目标别名」——用在报告文件名、日志与传给 deploy.mjs，不影响路径。
const targetKey = process.env.DSH_CL_TARGET
	|| (process.argv.join(" ").match(/--target\s+(\S+)/) || [])[1]
	|| "default";
const PORT = Number(process.env.DSH_CL_PORT) || 8124;
const BASE = `http://127.0.0.1:${PORT}/`;
const DSH_HOME = process.env.DSH_CL_DSH_HOME || process.env.DSH_HOME || path.join(os.homedir(), ".dsh");
const T = {
	label: `DSH 实例（${BASE}，DSH_HOME=${DSH_HOME}）`,
	cookieFile: `cookie-${PORT}.txt`,
	report: `report-last-${PORT}.json`,
};
const PROFILE_DIR = process.env.DSH_CL_E2E_PROFILE // 本地目录（绝不放网盘同步目录）
	|| path.join(os.homedir(), `.dsh-cl-e2e-profile-${PORT}`);
const DST_PKG = process.env.DSH_CL_DST_PKG
	|| path.join(DSH_HOME, "profiles", "web", "node_modules", "dsh-composer-live", "package.json");
const CHROME_CANDIDATES = [
	"C:/Program Files/Google/Chrome/Application/chrome.exe",
	"C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
	process.env.LOCALAPPDATA + "/Google/Chrome/Application/chrome.exe",
	"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
	"C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];
// INV-8 已知无害噪音（基线收集后维护；按子串匹配）
// dsh 0.2.0-rc.2 刷新页面时 sidebar.footer slot 第三方插件的 React #130 渲染崩溃（官方
// 错误边界兜住、无功能损失，与本插件无关）
// dsh-cost-meter（2026-10-05 装 8124）页面加载期注册 conversation.chat.turnTail slot 未传
// options.select，0.1.5 chain slot API 直接 throw——注册期一次、无功能损失，与本插件无关
const KNOWN_NOISE = ["Minified React error #130", 'chain slot "conversation.chat.turnTail" requires options.select'];

const argv = process.argv.slice(2);
const opt = {
	withDeploy: argv.includes("--with-deploy"),
	headed: argv.includes("--headed"),
	keepBrowser: argv.includes("--keep-browser"),
	only: (argv.join(" ").match(/--only\s+(\S+)/) || [])[1] || "",
	diagDy: argv.includes("--diag-dy"),
};

const log = (s) => console.log(s);
const die = (s) => { console.error("失败: " + s); process.exit(1); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clientFile = process.env.DSH_CL_E2E_CLIENT;
if (clientFile && opt.withDeploy) die("浏览器客户端替换与 --with-deploy 请分别运行");
const clientOverride = clientFile ? composerClientOverride(fs.readFileSync(path.resolve(clientFile), "utf8")) : null;

// ---------- cookie ----------
// 优先级：环境变量 > cookie-<端口>.txt > 自动获取（服务端对无 cookie 的本机请求直接在
// Set-Cookie 发 30 天授权 cookie——0.1.5/0.2.0 均实测如此）。
async function autoCookie() {
	try {
		const res = await fetch(BASE, { redirect: "manual", signal: AbortSignal.timeout(5000) });
		const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
		const pair = list.map((s) => s.split(";")[0]).find((s) => s.startsWith("dsh-auth-"));
		if (pair) {
			fs.writeFileSync(path.join(HERE, T.cookieFile), `# 自动获取（${new Date().toISOString()}）——服务端 Set-Cookie 直发\n${pair}\n`);
			log(`自动获取鉴权 cookie 成功，已存 ${T.cookieFile}`);
		}
		return pair || "";
	} catch { return ""; }
}
let cookiePairs = String(process.env.DSH_CL_AUTH_COOKIE || "")
	.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
if (!cookiePairs.length) {
	try { cookiePairs = fs.readFileSync(process.env.DSH_CL_COOKIE_FILE || path.join(HERE, T.cookieFile), "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")); } catch { /* 文件不存在 */ }
}
// 自动获取放在部署/探活之后（--with-deploy 时实例可能尚未启动，得先拉起来才拿得到 Set-Cookie）

// ---------- 前置：部署 / 探活 / 版本 ----------
if (opt.withDeploy) {
	const deployScript = path.join(ROOT, "deploy.mjs");
	if (!fs.existsSync(deployScript)) {
		die("--with-deploy 需要 deploy.mjs（它随私有开发环境分发，不在本包内）。请手动把当前源码部署进被测实例后直接运行 run-e2e.mjs");
	}
	log("== 先部署（deploy.mjs）==");
	const r = spawnSync(process.execPath, [deployScript, "--target", targetKey], { stdio: "inherit" });
	if (r.status !== 0) die("deploy.mjs 失败");
}

// ---------- 部署后补取 cookie ----------
if (!cookiePairs.length) {
	const pair = await autoCookie();
	if (pair) cookiePairs = [pair];
}
if (!cookiePairs.length || !cookiePairs[0]) {
	die(`缺少鉴权 cookie。获取方法：\n  用户浏览器打开 ${BASE} → F12 → 应用(Application) → Cookies → http://127.0.0.1:${PORT}\n  → 复制 dsh-auth- 开头那行的「名=值」→ 存入 ${path.join(HERE, T.cookieFile)}（每行一个，不进 git）\n  或临时用环境变量 DSH_CL_AUTH_COOKIE="名=值"`);
}

try {
	const res = await fetch(BASE, { redirect: "manual", signal: AbortSignal.timeout(5000) });
	if (![200, 303, 401].includes(res.status)) die(`${PORT} 探活异常（HTTP ${res.status}）`);
	log(`目标 ${targetKey}（${T.label}）`);
	log(`${PORT} 探活通过（HTTP ${res.status}）`);
} catch (e) {
	die(`${PORT} 未启动（${e.message}）。先把实例跑起来（部署了当前源码），再运行测试`);
}

const srcVer = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
let dstVer = null;
try { dstVer = JSON.parse(fs.readFileSync(DST_PKG, "utf8")).version; } catch { /* 部署副本不存在 */ }
if (clientOverride) log(`独立窗口将按 SHA-256 核对指定客户端；工作区 v${srcVer}，磁盘部署版本 ${dstVer ?? "未知"}`);
else if (dstVer == null) log(`插件版本 v${srcVer}（未找到部署副本，跳过版本对照：${DST_PKG}）`);
else if (srcVer !== dstVer) die(`源码 v${srcVer} 与部署副本 v${dstVer} 不一致——先部署（--with-deploy）再测`);
else log(`插件版本 v${srcVer}（源码=部署副本）`);

// ---------- Chrome ----------
const exe = CHROME_CANDIDATES.find((p) => p && fs.existsSync(p));
if (!exe) die("找不到 Chrome/Edge 可执行文件：" + CHROME_CANDIDATES.join(" ; "));
const dbgPort = 9400 + Math.floor(Math.random() * 400); // 避开 superpowers-chrome 的 9222
const chromeArgs = [
	opt.headed ? "" : "--headless=new",
	`--remote-debugging-port=${dbgPort}`,
	`--user-data-dir=${PROFILE_DIR}`,
	"--no-first-run", "--no-default-browser-check", "--disable-extensions",
	"--window-size=1440,900", "about:blank",
].filter(Boolean);
const chrome = spawn(exe, chromeArgs, { stdio: ["ignore", "pipe", "pipe"], windowsHide: !opt.headed });
const killChrome = () => { try { process.kill(-chrome.pid); } catch { try { chrome.kill(); } catch { /* 已退 */ } } };
process.on("exit", () => { if (!opt.keepBrowser) try { chrome.kill(); } catch { /* 已退 */ } });

// 等调试端口就绪
let pageWs = null;
for (let i = 0; i < 40 && !pageWs; i++) {
	await sleep(400);
	try {
		const list = await (await fetch(`http://127.0.0.1:${dbgPort}/json`)).json();
		const page = list.find((t) => t.type === "page");
		if (page) pageWs = page.webSocketDebuggerUrl;
	} catch { /* 还没起来 */ }
}
if (!pageWs) { killChrome(); die("Chrome 调试端口 30s 未就绪"); }
log(`Chrome 就绪（${path.basename(exe)}，CDP 端口 ${dbgPort}）`);

// ---------- CDP ----------
class CDP {
	constructor(url) {
		this.ws = new WebSocket(url);
		this.id = 0;
		this.pending = new Map();
		this.consoleErrors = [];
		this.targetGone = false;
		this.ready = new Promise((res, rej) => {
			this.ws.onopen = () => res();
			this.ws.onerror = (e) => rej(new Error("CDP WebSocket 错误"));
		});
		this.ws.onmessage = (ev) => this._onMsg(String(ev.data));
		this.ws.onclose = () => this.disconnect("CDP WebSocket 已关闭");
	}
	get connected() {
		return !this.targetGone && this.ws.readyState === WebSocket.OPEN;
	}
	disconnect(reason) {
		this.targetGone = true;
		for (const { rej, timer } of this.pending.values()) {
			clearTimeout(timer);
			rej(new Error(reason));
		}
		this.pending.clear();
	}
	_onMsg(text) {
		let msg;
		try { msg = JSON.parse(text); } catch { return; }
		if (msg.id && this.pending.has(msg.id)) {
			const { res, rej, timer } = this.pending.get(msg.id);
			clearTimeout(timer);
			this.pending.delete(msg.id);
			msg.error ? rej(new Error(msg.error.message || JSON.stringify(msg.error))) : res(msg.result);
		} else if (msg.method === "Inspector.targetCrashed" || msg.method === "Inspector.detached") {
			this.disconnect(msg.method);
		} else if (msg.method === "Fetch.requestPaused") {
			this.onRequestPaused?.(msg.params);
		} else if (msg.method === "Runtime.consoleAPICalled" && ["error", "assert"].includes(msg.params.type)) {
			const args = (msg.params.args || []).map((a) => a.value != null ? String(a.value) : (a.description || a.type)).join(" ");
			this.consoleErrors.push(args.slice(0, 300));
		} else if (msg.method === "Runtime.exceptionThrown") {
			const d = msg.params.exceptionDetails;
			this.consoleErrors.push(String((d.exception && d.exception.description) || d.text || "exception").slice(0, 300));
		}
	}
	send(method, params = {}, timeout = 30000) {
		if (!this.connected) return Promise.reject(new Error("CDP 页面连接已断开"));
		return new Promise((res, rej) => {
			const id = ++this.id;
			const timer = setTimeout(() => {
				this.pending.delete(id);
				const error = new Error(`CDP 超时: ${method}`);
				error.code = "CDP_TIMEOUT";
				rej(error);
			}, timeout);
			this.pending.set(id, { res, rej, timer });
			this.ws.send(JSON.stringify({ id, method, params }));
		});
	}
	async eval(expression, awaitPromise = false, timeout = 30000) {
		const r = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise }, timeout);
		if (r.exceptionDetails) {
			const d = r.exceptionDetails;
			throw new Error("页面执行异常: " + String((d.exception && d.exception.description) || d.text).slice(0, 500));
		}
		return r.result && r.result.value;
	}
}

const cdp = new CDP(pageWs);
await cdp.ready;
await cdp.send("Runtime.enable");
await cdp.send("Page.enable");
await cdp.send("Inspector.enable");
await cdp.send("Network.enable");
const submissions = await blockComposerSubmissions(cdp, BASE);

// ---------- 打开页面 + cookie ----------
for (const pair of cookiePairs) {
	const eq = pair.indexOf("=");
	const name = pair.slice(0, eq), value = pair.slice(eq + 1);
	const ok = await cdp.send("Network.setCookie", { name, value, url: BASE });
	if (!ok.success) die(`cookie 设置失败: ${name}`);
}
log(`已注入 ${cookiePairs.length} 个 cookie`);
const INPAGE_SRC = fs.readFileSync(path.join(HERE, "inpage.js"), "utf8");
const TEST_WORKSPACE = process.env.DSH_CL_TEST_WORKSPACE || "dsharness-test";
let preset;
try {
	preset = JSON.parse(process.env.DSH_CL_E2E_LOCALSTORAGE || "{}");
	if (!preset || Array.isArray(preset) || typeof preset !== "object") throw new Error("expected object");
} catch { die("DSH_CL_E2E_LOCALSTORAGE 必须是 JSON 对象"); }
await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
	source: "if (location.origin === " + JSON.stringify(new URL(BASE).origin) + ") {\n" +
		INPAGE_SRC + "\nwindow.__e2e.documentStamp = performance.timeOrigin;\n" +
		"window.__e2e.configureBrowser(" + JSON.stringify(preset) + ");\n" + (clientOverride?.script || "") + "\n}",
});

async function waitForComposer(options, oldDocument = null) {
	const probe = `(() => {
		const e2e = window.__e2e;
		const id = e2e?.documentStamp;
		if (!id || id === ${JSON.stringify(oldDocument)}) return { reason: "等待新页面" };
		if (document.readyState === "loading") return { reason: "等待页面载入" };
		if (${clientOverride ? `window.__dshClE2eClient !== ${JSON.stringify(clientOverride.marker)}` : "false"}) return { reason: "等待当前工作区的 Composer Live 客户端" };
		if (typeof window.__dshClDebug !== "function") {
			const closed = e2e.dismissSafeDialog();
			return { closed, reason: "等待 Composer Live 插件加载" };
		}
		if (!e2e.checkedBootPreferences || !e2e.browserIsolationReady()) {
			e2e.configureBrowser(${JSON.stringify(preset)});
			if (!e2e.browserIsolationReady()) return { failed: true, reason: "无法关闭布局同步或 AI 续写" };
			e2e.checkedBootPreferences = true;
			return { reason: "复核页面启动后的浏览器隔离设置" };
		}
		const state = e2e.testComposerState(${JSON.stringify(options)});
		return { id, ...state };
	})()`;
	const deadline = Date.now() + 60000;
	let reason = "等待页面", readyDocument = null, readySession = null, confirmations = 0;
	while (Date.now() < deadline && cdp.connected) {
		let state;
		try {
			// 轮询不在浏览器中挂起 Promise，页面重载导致旧上下文被回收时可以直接换一轮。
			state = await cdp.eval(probe, false, 2000);
		} catch (err) {
			if (!cdp.connected || (err.code !== "CDP_TIMEOUT"
				&& !/context.*(destroyed|not found)|cannot find.*context|target navigated/i.test(err.message))) throw err;
			reason = `等待新页面或浏览器恢复响应（${err.message}）`;
		}
		if (state?.closed) log("关闭弹窗: " + state.closed);
		if (state?.failed) throw new Error(state.reason);
		if (state?.reason) reason = state.reason;
		if (state?.ready) {
			if (readyDocument !== state.id || readySession !== state.sessionId) {
				readyDocument = state.id;
				readySession = state.sessionId;
				confirmations = 0;
			}
			if (++confirmations >= 3) return state;
		} else confirmations = 0;
		await sleep(350);
	}
	if (!cdp.connected) throw new Error("等待输入框时 CDP 页面连接已断开");
	throw new Error(`60 秒内未等到可编辑的测试输入框（${reason}）`);
}

const navigation = await cdp.send("Page.navigate", { url: BASE });
if (navigation.errorText) die("打开测试页面失败：" + navigation.errorText);
let firstPage;
try {
	firstPage = await waitForComposer({ workspace: TEST_WORKSPACE, requireEmpty: true, pinWorkspace: true, freshWorkspaceSession: true });
} catch (err) { die(err.message); }
const testSession = firstPage.sessionId;
if (submissions.blocked.length) die("启动预检意外尝试提交或更新队列，请求已拦截");
log(`测试工作区「${TEST_WORKSPACE}」的空白会话就绪，已锁定该会话`);
if (clientOverride) log(`独立测试页面已加载工作区客户端（SHA-256 ${clientOverride.marker}）`);

async function clearTestDraft(useKeys = false) {
	// 引用节点有单独的退格处理。直接设置 DOM 选区再模拟删除，可能只删掉一个引用。
	// 遇到引用或首次清理后仍有残留（如自动补行的表格），使用编辑器的全选和退格。
	const guard = `window.__e2e?.currentSessionId() === ${JSON.stringify(testSession)} && window.__e2e.draftStatus()`;
	if (await cdp.eval(`!!(${guard} && (${useKeys} || document.querySelector("[data-composer-input] [data-composer-chip]")))`)) {
		await cdpOp({ type: "cdpKey", key: "a", ctrl: true });
		if (!await cdp.eval(`!!(${guard} && document.activeElement?.matches("[data-composer-input]"))`))
			throw new Error("会话或焦点发生变化，未清理测试草稿");
		await cdpOp({ type: "cdpKey", key: "Backspace" });
		return;
	}
	const result = await cdp.eval(`(() => {
		const e2e = window.__e2e;
		return e2e?.currentSessionId() === ${JSON.stringify(testSession)} && e2e.draftStatus()
			? e2e.clearDraft() : null;
	})()`);
	if (!result?.ok) throw new Error("测试会话已切换或输入框不可编辑，未清理草稿");
}

async function draftBeforeReload(expected) {
	const deadline = Date.now() + 10000;
	let reason = "尚未读取到可编辑草稿";
	while (Date.now() < deadline) {
		const snapshot = await cdp.eval(`(() => {
			const e2e = window.__e2e;
			const draft = e2e.draftCheckpoint();
			return draft && { ...draft, documentStamp: e2e.documentStamp };
		})()`);
		if (snapshot && snapshot.sessionId !== testSession) throw new Error("刷新前会话已切换");
		if (snapshot) {
			if (!snapshot.src || (expected != null && snapshot.src !== expected)) {
				reason = "注入后的原文不完整（实际 " + snapshot.src.length + " 字符）";
			} else if (snapshot.persisted !== snapshot.src) {
				reason = "浏览器保存的草稿与输入框原文不同（输入框 " + snapshot.src.length
					+ " 字符，已保存 " + (snapshot.persisted?.length ?? 0) + " 字符）";
			} else {
				return snapshot;
			}
		}
		await sleep(250);
	}
	throw new Error("刷新前草稿未就绪：" + reason);
}

// ---------- 稳定等待 ----------
async function waitStable(timeoutMs = 10000) {
	const t0 = Date.now();
	let last = "", same = 0;
	while (Date.now() - t0 < timeoutMs) {
		const snap = await cdp.eval("JSON.stringify(window.__e2e.snapshot())");
		if (snap === last) { same++; if (same >= 3) return true; }
		else { same = 0; last = snap; }
		await sleep(150);
	}
	return false; // 超时：不稳定，照常校验（报告标注）
}

// ---------- CDP trusted 输入 op（真实浏览器路径） ----------
// 合成 KeyboardEvent/MouseEvent 的 isTrusted=false 不触发浏览器默认行为（选择扩展、
// 词选择、文本输入等）——日常操作里大量路径只有 trusted 事件才走得到。这组 op 由
// runner 直接以 CDP Input 域执行（2026-10-23 用户 Ctrl+B 丢字 bug 的复现路径）。
const VK = { backspace: 8, delete: 46, enter: 13, tab: 9, a: 65, b: 66, c: 67, d: 68, e: 69, i: 73,
	v: 86, x: 88, y: 89, z: 90, arrowleft: 37, arrowup: 38, arrowright: 39, arrowdown: 40, home: 36, end: 35 };
const CDP_OP_TYPES = new Set(["cdpType", "cdpKey", "mouseSelect", "dblClick", "tripleClick", "shiftClick", "menuNearInput"]);
async function cdpOp(o) {
	if (["mouseSelect","shiftClick","dblClick","tripleClick"].includes(o.type)
		&& await cdp.eval("window.__e2e.closeUpgradeWizard()")) {
		log("关闭弹窗: 关闭升级向导");
		await sleep(250);
	}
	// inpage op 每次都 input.focus()；CDP 路径也要（不聚焦时 insertText/按键无效）
	await cdp.eval("(function(){var i=document.querySelector('[data-composer-input]');if(i&&document.activeElement!==i)i.focus();return true;})()");
	if (o.type === "cdpType") {
		// trusted 打字（Input.insertText 走 IME 提交路径，Lexical 全处理；
		// chars:true 逐字符逐次提交——真实逐键打字的最贴近模拟）
		const text = String(o.text || "");
		if (o.chars) {
			for (const ch of text) {
				await cdp.send("Input.insertText", { text: ch });
				await sleep(o.interval || 0);
			}
		} else {
			await cdp.send("Input.insertText", { text });
		}
		await sleep(150);
		return { ok: true };
	}
	if (o.type === "cdpKey") {
		const keyName = String(o.key || "").toLowerCase();
		if (keyName === "enter" && !o.shift) return { ok: false, got: "测试换行请使用 Shift+Enter" };
		const vk = o.vk || VK[keyName] || (keyName.length === 1 ? keyName.toUpperCase().charCodeAt(0) : 0);
		const modifiers = (o.ctrl ? 2 : 0) | (o.alt ? 1 : 0) | (o.shift ? 8 : 0) | (o.meta ? 4 : 0);
		const ev = { key: String(o.key || ""), code: o.code || (keyName.length === 1 ? "Key" + keyName.toUpperCase() : keyName), windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers };
		await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...ev });
		await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...ev });
		await sleep(o.hold || 120);
		return { ok: true };
	}
	// 鼠标类：pointAt 由 inpage 提供投影 offset → 视口坐标
	if (o.type === "mouseSelect") {
		let a = await cdp.eval(`window.__e2e.pointAt(${o.from})`);
		let b = await cdp.eval(`window.__e2e.pointAt(${o.to})`);
		if (!a || !b) return { ok: false, got: "pointAt 定位失败" };
		// 覆盖层自愈（F 组 2026-11-21 定位）：hero→active 切换的过渡期，官方欢迎层
		// 仍盖在编辑器上方（坐标在输入框 rect 内但 elementFromPoint 命中覆盖层）——
		// 拖选会选中它的文字（selInInput=false）。等按下点命回输入框再拖，最多 3 轮，
		// 每轮重读坐标（布局随切换变化）。仍被盖则明确报错。
		const elAtInput = () => cdp.eval(`(() => { const i = document.querySelector('[data-composer-input]'); const e = document.elementFromPoint(${a.x}, ${a.y}); return !!(i && e && (e === i || i.contains(e))); })()`);
		let covered = !(await elAtInput());
		for (let tries = 0; covered && tries < 3; tries++) {
			await sleep(500);
			a = await cdp.eval(`window.__e2e.pointAt(${o.from})`);
			b = await cdp.eval(`window.__e2e.pointAt(${o.to})`);
			if (!a || !b) return { ok: false, got: "pointAt 定位失败（覆盖层等待重读）" };
			covered = !(await elAtInput());
		}
		if (covered) {
			const cov = await cdp.eval(`(() => { const e = document.elementFromPoint(${a.x}, ${a.y}); if (!e) return "null"; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { tag: e.tagName, cls: String(e.className || "").slice(0, 80), html: e.outerHTML.slice(0, 160), pe: cs.pointerEvents, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, parentCls: e.parentElement ? String(e.parentElement.className || "").slice(0, 80) : "" }; })()`);
			return { ok: false, got: `输入框被覆盖层遮挡: a=(${Math.round(a.x)},${Math.round(a.y)}) 详情=${JSON.stringify(cov)}` };
		}
		// 坐标防漂移校验：pointAt 拿坐标到鼠标事件发出之间页面可能重排（hero↔active
		// 切换等）——坐标落到输入框外时明确报错，而不是把别处文字选中造成假阳/假阴
		const ir = await cdp.eval(`(() => { const i = document.querySelector('[data-composer-input]'); if (!i) return null; const r = i.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
		if (!ir) return { ok: false, got: "输入框不在场（card 重建窗口期）" };
		const inside = (p) => p.x >= ir.x - 2 && p.x <= ir.x + ir.w + 2 && p.y >= ir.y - 2 && p.y <= ir.y + ir.h + 2;
		if (!inside(a) || !inside(b)) return { ok: false, got: `拖选坐标漂移到输入框外: a=(${Math.round(a.x)},${Math.round(a.y)}) b=(${Math.round(b.x)},${Math.round(b.y)}) input=[${Math.round(ir.x)},${Math.round(ir.y)} ${Math.round(ir.w)}x${Math.round(ir.h)}]` };
		// 拖选现场遥测（失败断言携带）：坐标、输入框 rect、按下点顶层元素
		await cdp.eval(`window.__e2eLastDrag = ${JSON.stringify({ a, b, ir })}`);
		await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: a.x, y: a.y, button: "left", buttons: 1, clicks: 1 });
		const steps = 5;
		for (let i = 1; i <= steps; i++) {
			await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(a.x + (b.x - a.x) * i / steps), y: Math.round(a.y + (b.y - a.y) * i / steps), button: "left", buttons: 1 });
			await sleep(25);
		}
		await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: b.x, y: b.y, button: "left", buttons: 0, clicks: 1 });
		await sleep(140);
		return { ok: true };
	}
	const pt = async () => await cdp.eval(`window.__e2e.pointAt(${o.at})`);
	if (o.type === "dblClick" || o.type === "tripleClick") {
		const p = await pt();
		if (!p) return { ok: false, got: "pointAt 定位失败" };
		const clicks = o.type === "dblClick" ? 2 : 3;
		for (let i = 1; i <= clicks; i++) {
			await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: p.x, y: p.y, button: "left", buttons: 1, clicks: i });
			await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: p.x, y: p.y, button: "left", buttons: 0, clicks: i });
			await sleep(100); // 双击判定窗口内但留足 CDP 消息间隔（40ms 实测不触发原生词选择）
		}
		await sleep(140);
		return { ok: true };
	}
	if (o.type === "shiftClick") {
		const p = await pt();
		if (!p) return { ok: false, got: "pointAt 定位失败" };
		await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: p.x, y: p.y, button: "left", buttons: 1, clicks: 1, modifiers: 8 });
		await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: p.x, y: p.y, button: "left", buttons: 0, clicks: 1, modifiers: 8 });
		await sleep(140);
		return { ok: true };
	}
	if (o.type === "menuNearInput") {
		// CDP 版（2026-10-24）：inpage 的 execCommand 版自 10-01 起一直「假绿」——runner
		// 缺 awaitPromise 时 async op 从不真跑；真跑后发现 execCommand 插 "@" 不触发官方
		// input-trigger。改走 Input.insertText（真实输入流，IME 提交路径）。
		const inputSel = "[data-composer-input]";
		await cdp.eval(`(function(){var i=document.querySelector('${inputSel}');if(i&&document.activeElement!==i)i.focus();return true;})()`);
		const before = await cdp.eval(`window.__e2e.snapshot().srcLen`);
		// trusted 键盘输入（keyDown 带 text=字符输入路径）：insertText 版实测不触发
		// 0.1.5 的官方 input-trigger；execCommand 版同样不触发且此 op 曾经长期假绿
		await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "@", code: "Digit2", text: "@", modifiers: 8, unmodifiedText: "@" });
		await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "@", code: "Digit2", modifiers: 8 });
		await sleep(o.wait || 1500);
		const rect = await cdp.eval(`(function () {
			var menu = document.querySelector("[data-trigger-menu]") || document.querySelector('[role="listbox"]');
			if (!menu) return null;
			var input = document.querySelector('${inputSel}');
			var mr = menu.getBoundingClientRect(), ir = input.getBoundingClientRect();
			return { gap: +(ir.top - mr.bottom).toFixed(1) };
		})()`);
		// 收尾：Esc 关菜单 + 删掉触发的字符（光标置末尾后逐个 Backspace）
		await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
		await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
		await sleep(250);
		const after = await cdp.eval("window.__e2e.snapshot().srcLen");
		if (after > before) {
			await cdp.eval(`window.__e2e.op(${JSON.stringify({ type: "caret", off: null })})`);
			for (let i = 0; i < after - before; i++) {
				await cdp.eval(`window.__e2e.op(${JSON.stringify({ type: "backspace" })})`);
				await sleep(40);
			}
		}
		if (!rect) return { ok: false, got: "候选菜单未弹出（[data-trigger-menu]/[role=listbox] 均无命中）" };
		const maxGap = o.maxGap || 30;
		if (rect.gap > maxGap) return { ok: false, got: "菜单底距输入框顶 " + rect.gap + "px（> " + maxGap + "）悬空溢出" };
		return { ok: true };
	}
	return { ok: false, got: "未知 CDP op: " + o.type };
}

// ---------- 场景执行 ----------
function normSteps(sc) {
	if (sc.steps) return sc.steps.map((s) => ({ channel: s.channel, text: s.text, html: s.html, caretProjOff: s.caretProjOff }));
	return [{ channel: sc.channel, text: sc.text, html: sc.html, caretProjOff: sc.caretProjOff }];
}

const todo = SCENARIOS.filter((sc) => !opt.only || sc.name.toLowerCase().includes(opt.only.toLowerCase()));
log(`\n======== E2E 开始：${todo.length} 个场景 ========\n`);

const results = [];
let browserDead = false;
async function runOnce(sc) {
	submissions.setStage(sc.name);
	const row = { name: sc.name, group: sc.group, focus: sc.focus || "", ok: true, invs: {}, injects: [], unstable: false, error: null };
	try {
		const cMark = cdp.consoleErrors.length;
		// 视口控制：场景声明 viewport 则设置（窄视口软折行等），否则恢复默认
		if (sc.viewport) await cdp.send("Emulation.setDeviceMetricsOverride", { width: sc.viewport.width, height: sc.viewport.height, deviceScaleFactor: 1, mobile: false });
		else await cdp.send("Emulation.clearDeviceMetricsOverride");
		if (await cdp.eval("window.__e2e.closeUpgradeWizard()")) {
			log("关闭弹窗: 关闭升级向导");
			await sleep(250);
		}
		await clearTestDraft();
		await sleep(200);
		// 双保险：paste 通道等场景的官方异步处理可能让首次 clearDraft 落空（Q1 全套跑
		// 实测 534 字残留）——投影非空再清一次，仍非空则标错（场景起点必须干净）
		const leftLen = await cdp.eval("(function(){try{return window.__e2e.snapshot().srcLen}catch(e){return -1}})()");
		if (leftLen > 0) {
			await clearTestDraft(true);
			await sleep(250);
			if (await cdp.eval("window.__e2e.snapshot().srcLen") !== 0) throw new Error("上一个场景的草稿未清空");
		}
		if (!(await waitStable())) row.unstable = true;

		const inputs = normSteps(sc).map((step) => ({ ...step, text: step.text ? step.text() : "" }));
		for (const step of inputs) {
			const inj = await cdp.eval(`(() => {
				if (window.__e2e.currentSessionId() !== ${JSON.stringify(testSession)}) return { ok: false, error: "测试会话已切换" };
				return window.__e2e.inject(${JSON.stringify(step)});
			})()`);
			row.injects.push(inj);
			if (!inj || !inj.ok) { row.ok = false; row.error = "注入失败: " + JSON.stringify(inj); break; }
			await waitStable(6000);
		}
		if (row.error) return row;

		if (sc.refresh) {
			const rawInput = inputs.length === 1 && inputs[0].channel === "bi-text" ? inputs[0].text : null;
			const before = await draftBeforeReload(rawInput);
			try { await cdp.send("Page.reload", {}, 5000); } catch (err) {
				// 命令可能已经发到 Chrome；新页面的标记决定重载是否完成。
				if (err.code !== "CDP_TIMEOUT" || !cdp.connected) throw err;
			}
			await waitForComposer({ sessionId: testSession, expectedDraft: before.src }, before.documentStamp);
			row.refresh = { sameSession: true, originalLength: before.src.length, restoredExactly: true };
		}
		// 注入后改视口（resize 重渲染路径）：改完重稳定再校验
		if (sc.resizeAfter) {
			await cdp.send("Emulation.setDeviceMetricsOverride", { width: sc.resizeAfter.width, height: sc.resizeAfter.height, deviceScaleFactor: 1, mobile: false });
			await sleep(600);
		}
		if (!(await waitStable())) row.unstable = true;

		if (opt.diagDy) {
			const d = await cdp.eval("window.__e2e.diagDy(300)");
			log("  [diag] 统计 " + JSON.stringify(d.stat));
			log("  [diag] 前 12 行样本 " + JSON.stringify(d.rows.slice(0, 12)));
			log("  [diag] overlay 字体: " + d.ovFont);
			log("  [diag] 编辑器字体: " + d.edFont);
			log("  [diag] MONO 打点: " + d.monoTag + " | 字体 " + d.monoFont + " | p 级 " + d.monoPCount + " 个");
			log("  [diag] overlay 行高 " + d.ovLineH + " | code-font 变量 " + d.codeFontVar);
		}

		for (const o of sc.ops || []) {
			// awaitPromise=true：op 是 async 函数（stressWrap/attachImage 等）——不等待的话
			// 断言失败值丢失（拿到空对象=恒 PASS，2026-10-24 stressWrap 假阴性的根因）
			const opr = CDP_OP_TYPES.has(o.type) ? await cdpOp(o) : await cdp.eval(`window.__e2e.op(${JSON.stringify(o)})`, true);
			if (opr && opr.ok === false) {
				row.ok = false;
				row.error = "op 断言失败（" + JSON.stringify(o).slice(0, 80) + "）：实际投影 " + JSON.stringify(opr.got || "");
				break;
			}
			await waitStable(6000);
		}
		if (row.error) return row;

		const v = await cdp.eval("window.__e2e.verify()");
		if (!v || v.error) { row.ok = false; row.error = "校验器异常: " + (v && v.error); }
		else {
			row.invs = v.invs;
			row.meta = v.meta;
			row.ok = v.ok;
		}
		// INV-8 console 错误增量（白名单过滤；场景级 allowConsoleErr 豁免——N1 保险丝
		// 场景注入的渲染失败会打出设计内的 console.error 留痕，属场景预期产物而非回归）
		const errs = cdp.consoleErrors.slice(cMark).filter((e) => !KNOWN_NOISE.some((k) => e.includes(k)));
		const inv8ok = errs.length === 0 || sc.allowConsoleErr === true;
		row.invs["INV-8"] = { ok: inv8ok, detail: errs.length ? errs.slice(0, 3).join(" | ") : "零错误" + (sc.allowConsoleErr ? "（场景豁免）" : "") };
		if (!inv8ok) row.ok = false;
		return row;
	} catch (e) {
		row.ok = false;
		row.error = String(e.message || e).slice(0, 300);
		if (!cdp.connected) browserDead = true;
		return row;
	} finally {
		markBlockedSubmissions(row);
	}
}

function markBlockedSubmissions(row) {
	const attempts = submissions.blocked.filter(({ stage }) => stage === row.name);
	if (!attempts.length) return;
	row.ok = false;
	row.unexpectedSubmissions = attempts.length;
	row.error = `拦截到 ${attempts.length} 次意外请求（${[...new Set(attempts.map(({ path }) => path))].join("、")}）`;
}

for (const sc of todo) {
	// 目标级跳过（sc.skipOn: 目标别名数组——官方行为差异使场景在某环境无法成立时用；
	// 跳过的场景记 SKIP 不计入失败，报告保留一行）
	if (sc.skipOn && sc.skipOn.includes(targetKey)) {
		const row = { name: sc.name, group: sc.group, focus: sc.focus || "", ok: true, skipped: true, invs: {}, injects: [], unstable: false, error: null };
		results.push(row);
		log(`[SKIP] ${sc.name}（skipOn ${targetKey}：${sc.focus || ""}）`);
		continue;
	}
	let row = await runOnce(sc);
	if (!row.ok && !row.unexpectedSubmissions && !browserDead) {
		// flaky 竞态重试一次（官方草稿恢复竞态造成的场景间残留等——Q1/U7 全套跑实测单跑
		// 正常；确定性 bug 重跑仍红，不会掩盖真问题），重试结果覆盖并标记
		const firstError = row.error;
		log(`  [retry] ${sc.name} 首跑失败，重试一次${firstError ? "：" + firstError : ""}`);
		row = await runOnce(sc);
		row.retried = true;
		if (firstError) row.firstError = firstError;
	}
	results.push(row);
	logLine(row);
	if (browserDead) { log("\n浏览器连接断开，中止剩余场景"); break; }
}

function logLine(row) {
	const mark = row.ok ? "PASS" : "FAIL";
	const bad = Object.entries(row.invs).filter(([, v]) => v && !v.ok).map(([k, v]) => {
		const d = String(v.detail || "").slice(0, 160);
		return `${k}: ${d}`;
	});
	log(`[${mark}] ${row.name}${row.focus ? "（" + row.focus + "）" : ""}${row.unstable ? " [渲染未稳定]" : ""}${row.retried ? " [重试后]" : ""}`);
	if (!row.ok) {
		if (row.error) log(`       错误: ${row.error}`);
		for (const b of bad.slice(0, 6)) log(`       ${b}`);
		if (bad.length > 6) log(`       …另有 ${bad.length - 6} 条`);
	}
}

// 宿主异步保存草稿，等编辑器和本地副本都清空再关测试浏览器。
submissions.setStage("收尾");
let cleanup;
try {
	if (!browserDead) await clearTestDraft();
	cleanup = browserDead ? { ok: false, reason: "浏览器连接已断开" }
		: await cdp.eval(`window.__e2e.clearPersistedTestDraft(${JSON.stringify(testSession)})`, true);
} catch (error) {
	cleanup = { ok: false, reason: error.message };
}
if (cleanup?.ok) log("已确认测试输入框和本地保存的草稿均为空。");
else log("清理测试草稿未完成：" + (cleanup?.reason || "未返回结果"));

if (!opt.keepBrowser) {
	if (cdp.connected) await cdp.send("Browser.close", {}, 1500).catch(() => {});
	if (chrome.exitCode == null && chrome.signalCode == null) {
		await Promise.race([new Promise((resolve) => chrome.once("exit", resolve)), sleep(2000)]);
	}
	if (chrome.exitCode == null && chrome.signalCode == null) { try { chrome.kill(); } catch { /* 已退 */ } }
}

// ---------- 报告 ----------
for (const row of results) markBlockedSubmissions(row);
if (submissions.blocked.length) log(`共拦截 ${submissions.blocked.length} 次意外请求，明细见 ${T.report}。`);
const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
const byInv = {};
for (const r of results) for (const [k, v] of Object.entries(r.invs)) {
	if (!v || v.ok) continue;
	byInv[k] = byInv[k] || [];
	byInv[k].push(r.name);
}
const report = {
	meta: { time: new Date().toISOString(), pluginVersion: srcVer, clientSha256: clientOverride?.marker, target: targetKey, port: PORT, total: results.length, pass, fail, headed: opt.headed, cleanup },
	byInv,
	blockedSubmissions: submissions.blocked,
	results,
};
fs.writeFileSync(path.join(HERE, T.report), JSON.stringify(report, null, 2));
log(`\n======== 完成：${pass} 过 / ${fail} 失败（共 ${results.length}，目标 ${targetKey}）========`);
if (fail) {
	log("按不变量分布：");
	for (const [k, names] of Object.entries(byInv)) log(`  ${k}: ${names.length} 个场景（${names.slice(0, 5).join(", ")}${names.length > 5 ? "…" : ""}）`);
	log(`明细见 ${path.join(HERE, T.report)}`);
}
process.exitCode = fail || !cleanup?.ok || submissions.blocked.length ? 1 : 0;
// 不 process.exit（detached/spawn 环境下强退有 libuv 句柄断言噪音——deploy.mjs 同款经验）
