// Loaded before the game: keeps the game on the device for playing without internet (offline_worker.js), and makes the engine
// quicker in a browser. The same way as in Sky Machines.
// The two big files are put aside while the page loads them, so that they are not downloaded a second time to be kept.
(() => {
	const worker = navigator.serviceWorker;
	if (!worker || worker.controller || !window.caches) return;
	const real = window.fetch;
	window.fetch = async (what, how) => {
		const response = await real(what, how);
		const name = String(what && what.url || what).split("?")[0].split("/").pop();
		if (response.ok && /^index\.(wasm|pck)$/.test(name)) {
			const copy = response.clone();
			caches.open("sock-toss-aside").then((store) => store.put(name, copy)).catch(() => {});
		}
		return response;
	};
})();

// The engine first builds every 3D shader for all kinds of lamps, and only then the one it draws with. The game has a
// sun and no lamps; without the others each of those is built faster, and the start with it. An OmniLight3D, SpotLight3D or
// AreaLight3D in the game would stay dark on the web: take its word out here first.
(() => {
	const gl = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
	if (!gl) return;
	const give = gl.shaderSource;
	const none = ["LIGHT_OMNI", "LIGHT_SPOT", "LIGHT_AREA", "LIGHTMAP"].map((lamp) => `#define DISABLE_${lamp}\n`).join("");
	gl.shaderSource = function (shader, text) {
		// the first line has to stay the first: #version
		if (text.includes("DISABLE_LIGHT_AREA")) text = text.replace("\n", "\n" + none);
		give.call(this, shader, text);
	};
})();

// After every picture the engine asks the graphics card whether SCISSOR_TEST is on, and the browser then waits until the
// card has done everything before it. It was the engine itself that switched it on or off, so the answer is remembered.
(() => {
	const gl = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
	if (!gl) return;
	const { enable, disable, getParameter } = gl;
	const SCISSOR_TEST = 0x0C11;
	const cuts = new WeakMap(); // for each canvas, once it was switched
	gl.enable = function (what) {
		if (what === SCISSOR_TEST) cuts.set(this, true);
		enable.call(this, what);
	};
	gl.disable = function (what) {
		if (what === SCISSOR_TEST) cuts.set(this, false);
		disable.call(this, what);
	};
	gl.getParameter = function (what) {
		return what === SCISSOR_TEST && cuts.has(this) ? cuts.get(this) : getParameter.call(this, what);
	};
})();

// Telephones have up to 3.5 points in each direction for one of the page. Nobody sees the difference to 2, but the card has to
// fill three times as many.
(() => {
	const real = Object.getOwnPropertyDescriptor(window, "devicePixelRatio");
	if (!real || !real.get) return;
	Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: () => Math.min(real.get.call(window), 2) });
})();

(() => {
	const worker = navigator.serviceWorker;
	if (worker) {
		// a new version is stored beside the game, and used the next time it is opened
		worker.register("worker.js").catch(() => {});
		document.addEventListener("visibilitychange", () => {
			if (!document.hidden) worker.getRegistration().then((r) => r && r.update()).catch(() => {});
		});
	}
	// The browser may throw away what a page stored when the device is full: ask it to keep the cups.
	const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
	if (("onbeforeinstallprompt" in window || apple) && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
