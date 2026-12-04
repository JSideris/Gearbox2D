// GitHub Pages cannot supply the isolation headers required by shared WASM memory.
// Worker scripts live outside the page path, so the scope includes the site directory.
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	const benchmark = new URL("benchmarks.html", self.registration.scope);
	if (url.pathname !== benchmark.pathname && request.destination !== "worker") return;
	event.respondWith(
		(async () => {
			const response = await fetch(request);
			if (!response.ok) return response;
			const headers = new Headers(response.headers);
			headers.set("Cross-Origin-Opener-Policy", "same-origin");
			headers.set("Cross-Origin-Embedder-Policy", "require-corp");
			return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
		})(),
	);
});
