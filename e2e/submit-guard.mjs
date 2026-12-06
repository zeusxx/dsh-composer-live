const paths = ["/api/session/prompt", "/api/session/updateQueue"];

// 注册在导航之前。Chromium 会先暂停请求，只有恢复它才会发给服务端。
export async function blockComposerSubmissions(cdp, base) {
	const origin = new URL(base).origin;
	const blocked = [];
	let stage = "启动预检";
	cdp.onRequestPaused = ({ requestId, request }) => {
		const url = new URL(request.url);
		if (url.origin === origin && paths.includes(url.pathname)) {
			blocked.push({ stage, path: url.pathname });
			// 不恢复请求。关闭或重载页面时若命令失效，浏览器会一并取消该请求。
			void cdp.send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }).catch(() => {});
		} else {
			void cdp.send("Fetch.continueRequest", { requestId }).catch(() => {});
		}
	};
	await cdp.send("Fetch.enable", {
		patterns: paths.flatMap((path) => [origin + path, origin + path + "\\?*"].map((urlPattern) => ({
			urlPattern, requestStage: "Request",
		}))),
	});
	return { blocked, setStage(next) { stage = next; } };
}
