/** On static hosting, reload under the benchmark page's isolation service worker once. */
export async function ensureBenchmarkThreads(isCurrent: () => boolean): Promise<boolean> {
	if (crossOriginIsolated && typeof SharedArrayBuffer !== "undefined") return true;
	const unavailable = "This benchmark requires a browser with cross-origin isolation and shared WebAssembly memory.";
	if (!navigator.serviceWorker || history.state?.attemptedBenchmarkIsolation) throw new Error(unavailable);
	const registration = await navigator.serviceWorker.register("./benchmark-isolation.js", { scope: "./" });
	const worker = registration.installing ?? registration.waiting ?? registration.active;
	if (!worker) throw new Error(unavailable);
	if (worker.state !== "activated") {
		await new Promise<void>((resolve, reject) => {
			function check() {
				if (worker.state === "activated") resolve();
				else if (worker.state === "redundant") reject(new Error(unavailable));
				else return;
				worker.removeEventListener("statechange", check);
			}
			worker.addEventListener("statechange", check);
			check();
		});
	}
	if (isCurrent()) {
		history.replaceState({ ...history.state, attemptedBenchmarkIsolation: true }, "");
		location.reload();
	}
	return false;
}
