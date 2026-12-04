import { readFileSync } from "node:fs";
import gearbox from "../../dist/js/gearbox.js";

const wasmBinary = readFileSync(
	process.env.GEARBOX_SETTLING_WASM ?? new URL("../../dist/wasm/gearbox-module-st.wasm", import.meta.url),
);
await gearbox.init({
	mode: "st",
	wasmBinary,
	instantiateWasm(imports, done) {
		WebAssembly.instantiate(wasmBinary, imports).then(({ instance }) => done(instance));
		return {};
	},
});
export default gearbox;
