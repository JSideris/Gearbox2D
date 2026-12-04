const assert = require("node:assert/strict");
const { test } = require("node:test");
require("ts-node").register({ transpileOnly: true, compilerOptions: { module: "CommonJS" } });
const { scenarios, SIM_DT } = require("../site/benchmarks/scenarios");

for (const [key, gravity, start, floor] of [
	["floor-bounce", 10, 0, 9],
	["bouncy-circle", 400, -0.85, 0],
]) {
	test(key + " removes free-flight phase error but preserves energy loss", () => {
		const scenario = scenarios[key];
		const state = {};
		let position = start;
		let speed = 0;
		const adapter = { getPosition: () => ({ x: 0, y: position }), getVelocity: () => ({ x: 0, y: speed }) };
		assert.equal(scenario.getMetric(adapter, state), 1);
		speed += gravity * SIM_DT;
		position += speed * SIM_DT;
		assert.ok(Math.abs(scenario.getMetric(adapter, state) - 1) < 1e-12);
		const raw = (speed ** 2 / 2 + gravity * (floor - position)) / (gravity * (floor - start));
		assert.equal(scenario.csvExtras.raw_e_over_e0(state), raw);
		assert.ok(raw < 1);
		speed = 0;
		assert.ok(scenario.getMetric(adapter, state) < raw);
	});
}
