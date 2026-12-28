import { createHash } from "node:crypto";

function installComposerFactory(candidate, marker, captureRequire, pair) {
	// 只在联动测试页接管两款插件的启停。读取器只接收测试注入的虚构消息。
	function isolated(plugin,reader) {
		return {...plugin,apply(ctx){
			ctx.effect(()=>{
				let dispose;
				const key=reader?"__testToggleReader":"__testToggleComposer";
				window[key]=on=>{
					dispose?.();
					dispose=null;
					if (reader) window.__testReader=null;
					if (on) plugin.apply({
						effect(fn){dispose=fn();},
						slots:{inject:(_,fn)=>fn(),register:(_,view)=>{window.__testReader=view;}}
					});
				};
				window[key](true);
				return ()=>{dispose?.();delete window[key];};
			});
		}};
	}
	let loader = window.__ModuleLoader__;
	function install(target) {
		if (!target || typeof target.load !== "function") return;
		let originalLoad = target.load;
		const load = function (row, ...args) {
			if (pair && row?.id==="dsh-prompt-reader") {
				return originalLoad.call(this,{...row,factory(...params){return isolated(row.factory.apply(this,params),true);}},...args);
			}
			if (row?.id !== "dsh-composer-live" || typeof row.factory !== "function") return originalLoad.call(this, row, ...args);
			return originalLoad.call(this, { ...row, factory(...factoryArgs) {
				if (captureRequire) window.__dshClE2eRequire = factoryArgs[0];
				const result = (candidate?.factory || row.factory).apply(this, factoryArgs);
				if (candidate) window.__dshClE2eClient = marker;
				return pair ? isolated(result,false) : result;
			} }, ...args);
		};
		Object.defineProperty(target, "load", {
			configurable: true,
			get: () => load,
			set: (next) => { originalLoad = next; },
		});
	}
	Object.defineProperty(window, "__ModuleLoader__", {
		configurable: true,
		get: () => loader,
		set: (next) => { if (next !== loader) { loader = next; install(next); } },
	});
	install(loader);
}

// 只替换独立测试页上的客户端工厂，保留宿主加载器的注册参数。
export function composerClientOverride(source, { captureRequire = false, pair = false } = {}) {
	if (source == null) return { script: `(${installComposerFactory.toString()})(null, null, ${captureRequire}, ${pair});` };
	const marker = createHash("sha256").update(source).digest("hex");
	const call = "window.__ModuleLoader__.load({";
	if (source.split(call).length !== 2) throw new Error("找不到唯一的 Composer Live 客户端注册入口");
	const candidate = source.replace(call, "capture({");
	return { marker, script: `(() => {
		let registration;
		const capture = (row) => { registration = row; };
		${candidate}
		if (registration?.id !== "dsh-composer-live" || typeof registration.factory !== "function") {
			throw new Error("测试文件未注册 Composer Live 客户端");
		}
		(${installComposerFactory.toString()})(registration, ${JSON.stringify(marker)}, ${captureRequire}, ${pair});
	})();` };
}
