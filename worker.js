// Keeps the whole game on the device, so that it opens without internet.
// FILES is filled in by site_page.py: every file with the fingerprint (SHA-256) of its content.
// A new version downloads only the files that changed, checks them, and is used the next time the
// game is opened. A download that is cut or mixed up changes nothing: the old version stays.
const FILES = {
	"app.json": "2148b10231a701a57f07ed550fe7c792a682a9412ec6231f018510ab5fc2ca59",
	"boot.js": "aa3b4252bc8390d6e7960716718c17adc4159ccc985bde74db6aae2e0854eee5",
	"index.apple-touch-icon.png": "5dc4e05fd9bed8e5b8f2b812cd385b4a5777504cbc1928a6a51b2adbfd6b9771",
	"index.audio.position.worklet.js": "9563a71ccf01e408b2ca37f5a0c9945a49f03c24971c3c7b88bc0c8f047a74a9",
	"index.audio.worklet.js": "5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3",
	"index.html": "94644fd236d3f6d8522e7a7a9da0d15d6f86e8adba79937a28d258bb54a212f0",
	"index.icon-192.png": "0f764f102dbd5a08b8e40decceae343da984e71b5c11f3d1bb7a046b71a79e07",
	"index.icon.png": "264754bfcef55808e2f8773e2aaecf6f91d98576fce95d278cb45615bedcc59e",
	"index.js": "c430d0e8fbfdbb756b1809ef7b5bb5a3131325ed100bd23c8ff9f353129bbd16",
	"index.pck": "f9320fa4a0c1f7c2576a5ac3be35e1bda9151b189ce8e8c668329ba3e466bb9b",
	"index.wasm": "ff9a6dd128625680e56144c68144397c3ae8118f7b4af23ade85e5adee4446e0",
	"shell.js": "c624c7067e8b0ad8e76fbc191f1a67ef316d881ae9198933b9378cf663566218"
};
const STORE = "sock-toss-files";
const ASIDE = "sock-toss-aside"; // what the page has just downloaded, see shell.js

const keyOf = (name) => `${name}?v=${FILES[name]}`;

async function printOf(response) {
	const digest = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function keep(store, name) {
	const key = keyOf(name);
	if (await store.match(key)) return;
	// the page has just loaded most files, so they are not downloaded twice
	let response = await (await caches.open(ASIDE)).match(name) || await fetch(name, { cache: "force-cache" }).catch(() => null);
	if (!response || !response.ok || await printOf(response) !== FILES[name]) response = await fetch(key, { cache: "no-cache" });
	if (!response.ok) throw new Error(`${name}: ${response.status}`);
	if (await printOf(response) !== FILES[name]) throw new Error(`${name} is not the expected version yet`);
	await store.put(key, response);
}

self.addEventListener("install", (event) => {
	event.waitUntil((async () => {
		const store = await caches.open(STORE);
		// one after the other: all of them at once is too much memory for a telephone that is just starting the game
		for (const name of Object.keys(FILES)) await keep(store, name);
		await caches.delete(ASIDE);
		await self.skipWaiting();
	})());
});

self.addEventListener("activate", (event) => {
	event.waitUntil((async () => {
		const wanted = new Set(Object.keys(FILES).map((name) => new URL(keyOf(name), self.location).href));
		const store = await caches.open(STORE);
		for (const request of await store.keys()) if (!wanted.has(request.url)) await store.delete(request);
		// the race that was at this address before, on a device that had kept it
		for (const old of ["living-room-rally-files", "living-room-rally-aside"]) await caches.delete(old);
	})());
});

function restored(event, work) {
	try { event.waitUntil(work); } catch { /* the page is already gone */ }
}

self.addEventListener("fetch", (event) => {
	const url = new URL(event.request.url);
	const folder = new URL("./", self.location);
	if (event.request.method !== "GET" || url.origin !== folder.origin || !url.pathname.startsWith(folder.pathname)) return;
	const name = url.pathname.slice(folder.pathname.length) || "index.html";
	if (!Object.hasOwn(FILES, name)) return;
	event.respondWith((async () => {
		const store = await caches.open(STORE);
		const kept = await store.match(keyOf(name));
		if (kept) return kept;
		// the other games at this web address may have cleared the files: keep this one again
		restored(event, keep(store, name).catch(() => {}));
		return fetch(event.request);
	})());
});
