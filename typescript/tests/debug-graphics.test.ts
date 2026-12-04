import { DebugGraphics } from "../src/debug-graphics.js";
import type { World } from "../src/gearbox.js";

jest.mock("../src/gearbox.js", () => ({}));

test("host-controlled drawing stays synchronous across custom example switches", () => {
	const frames = jest.fn(() => 1);
	const clearRect = jest.fn();
	const ctx = { clearRect, save() {}, restore() {}, translate() {}, scale() {} };
	const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement;
	const world = { getBodyCount: () => 0, iterateBodies() {}, jointsById: {} } as unknown as World;
	const debug = new DebugGraphics();
	const original = {
		requestAnimationFrame: globalThis.requestAnimationFrame,
		ResizeObserver: globalThis.ResizeObserver,
	};
	try {
		Object.assign(globalThis, {
			requestAnimationFrame: frames,
			ResizeObserver: class {
				observe() {}
				disconnect() {}
			},
		});
		debug.autoAnimate = false;
		debug.enableDebugGraphics(canvas, world);
		debug.drawFrame();
		debug.disableDebugGraphics();
		debug.drawFrame();
		expect(clearRect).toHaveBeenCalledTimes(1);
		debug.enableDebugGraphics(canvas, world);
		debug.drawFrame();
		expect(clearRect).toHaveBeenCalledTimes(2);
		expect(frames).not.toHaveBeenCalled();
	} finally {
		debug.disableDebugGraphics();
		Object.assign(globalThis, original);
	}
});
