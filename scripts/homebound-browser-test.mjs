// With Playwright and Chromium available, start npm run site, then run
// node scripts/homebound-browser-test.mjs [origin]
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.argv[2] ?? "http://localhost:5173";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
try {
	for (const viewport of [
		{ width: 1360, height: 900 },
		{ width: 390, height: 844 },
	]) {
		const page = await browser.newPage({ viewport });
		const errors = [];
		page.on("pageerror", (error) => errors.push(error.message));
		await page.goto(new URL("/showcase.html#homebound", origin).href, { waitUntil: "domcontentloaded" });
		for (const entry of ["direct", "sidebar"]) {
			if (entry === "sidebar") {
				// Open the menu when the narrow layout collapses it.
				const link = page.getByText("Homebound · Island Post", { exact: true }).first();
				if (!(await link.isVisible())) await page.locator("#sidebar-toggle").click();
				await link.click();
			}
			const stage = page.locator(".hb-stage");
			await stage.waitFor();
			// An unstyled overlay can have a nonempty bounding box below the clipped debug canvas.
			// Check the actual hit targets before Playwright can scroll them into view.
			for (const selector of [".homebound canvas", ".hb-stage"]) {
				assert.ok(
					await page.locator(selector).evaluate((node) => {
						const r = node.getBoundingClientRect();
						return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === node;
					}),
					`${entry} at ${viewport.width}px hides ${selector}`,
				);
			}
			await stage.click();
			await page.getByText("Powered ascent", { exact: true }).waitFor();
			if (entry === "direct") {
				await page.goto(new URL("/showcase.html#sandbox", origin).href);
				await stage.waitFor({ state: "detached" });
			}
		}
		assert.deepEqual(errors, []);
		await page.close();
	}
	console.log("Homebound overlays and launch passed on desktop and mobile.");
} finally {
	await browser.close();
}
