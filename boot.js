(function () {
	const config = {"args":[],"canvasResizePolicy":2,"emscriptenPoolSize":8,"ensureCrossOriginIsolationHeaders":false,"executable":"index","experimentalVK":false,"fileSizes":{"index.pck":2008124,"index.wasm":32012415},"focusCanvas":true,"gdextensionLibs":[],"godotPoolSize":4};
	const french = /^fr/i.test(navigator.language || "");
	const part = (id) => document.getElementById(id);
	document.documentElement.lang = french ? "fr" : "en";
	part("name").textContent = french ? "Lance-chaussette" : "Sock Toss";
	const bar = part("done"); // kept: progress can still come in after the page is gone
	const trouble = (error) => {
		console.error(error);
		part("trouble").style.display = "block";
		part("trouble").textContent = french ? "Oups! Le jeu n'a pas pu s'ouvrir." : "Oops! The game could not open.";
	};
	// On a phone the first tap in the game takes the whole screen, held on its side. Where the browser does not
	// allow it (an iPhone, for one), the game simply goes on in the page.
	const fill = async () => {
		if (!part("loading") && matchMedia("(pointer: coarse)").matches) {
			removeEventListener("touchend", fill, true);
			try {
				await document.documentElement.requestFullscreen({ navigationUI: "hide" });
				await screen.orientation.lock("landscape");
			} catch { /* no whole screen here */ }
		}
	};
	addEventListener("touchend", fill, true);
	const missing = Engine.getMissingFeatures({ threads: false });
	if (missing.length) { trouble(missing.join(" ")); return; }
	// The game draws everything once behind this page, so that nothing stops the climb later (WarmUp). It says when it is done;
	// a device that takes very long for it begins anyway.
	const drawn = new Promise((done) => { window.gameIsReady = done; });
	const patience = () => new Promise((done) => setTimeout(done, 12000));
	new Engine(config).startGame({
		onProgress: (now, all) => { if (all > 0) bar.style.transform = `translateX(${Math.min(now / all, 1) * 100 - 100}%)`; },
	}).then(() => Promise.race([drawn, patience()])).then(() => {
		part("loading").classList.add("over");
		setTimeout(() => part("loading").remove(), 600);
	}, trouble);
}());
