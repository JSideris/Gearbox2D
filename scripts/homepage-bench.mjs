import { chromium } from "playwright";
import { createServer } from "vite";
import { cpus, platform } from "node:os";
import { readFile, writeFile, rename } from "node:fs/promises";
import { createHash } from "node:crypto";

const server = await createServer({ server: { open: false, host: "127.0.0.1", port: 0 } });
let browser;
try {
	await server.listen();
	browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
	const page = await browser.newPage();
	await page.route("**/capture", (route) =>
		route.fulfill({
			contentType: "text/html",
			body: "<title>Capture</title>",
			headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" },
		}),
	);
	await page.goto(server.resolvedUrls.local[0] + "capture");
	const results = await page.evaluate(async () => {
		const { GearboxAdapter } = await import("/utils/adapters/gearbox-adapter.ts");
		const { scenarios, SIM_DT } = await import("/benchmarks/scenarios.ts");
		const adapter = new GearboxAdapter();
		await adapter.init();
		const output = {};
		for (const key of ["pile-sleep", "floor-bounce", "high-density"]) {
			const scenario = scenarios[key];
			const timing = key === "high-density";
			const stride = timing ? 12 : key === "floor-bounce" ? 1 : 6;
			const seconds = timing ? 6 : 30;
			const runs = [];
			for (let trial = 0; trial <= 5; trial++) {
				const state = { time: 0 };
				scenario.setup(adapter, state);
				const samples = [];
				if (!timing) samples.push(scenario.getMetric(adapter, state));
				for (let step = stride; step <= seconds / SIM_DT; step += stride) {
					const start = performance.now();
					for (let offset = 0; offset < stride; offset++) adapter.step(SIM_DT);
					const elapsed = performance.now() - start;
					state.time = step * SIM_DT;
					const value = timing ? elapsed / stride : scenario.getMetric(adapter, state);
					if (!Number.isFinite(value) || value < 0) throw Error("Invalid " + key + " measurement");
					samples.push(timing ? +value.toFixed(6) : value);
				}
				if (trial) runs.push(samples);
			}
			output[key] = {
				seconds,
				sampleSeconds: stride * SIM_DT,
				metric: scenario.csvMetric ?? "ms_per_step",
				runs,
			};
		}
		return output;
	});
	const snapshot = {
		date: new Date().toISOString().slice(0, 10),
		version: JSON.parse(await readFile("package.json")).version,
		wasm: createHash("sha256")
			.update(await readFile("dist/wasm/gearbox-module-st.wasm"))
			.digest("hex"),
		cpu: cpus()[0].model.trim(),
		platform: platform(),
		browser: browser.version(),
		results,
	};
	const path = "site/public/measurements.json";
	await writeFile(path + ".tmp", JSON.stringify(snapshot, null, 1) + "\n");
	await rename(path + ".tmp", path);
	console.log("Updated " + path);
} finally {
	await browser?.close();
	await server.close();
}
