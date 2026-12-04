import { readFileSync } from "node:fs";
import gearbox from "../dist/js/gearbox.js";
import { checkTerrain } from "./terrain-regressions.mjs";
const bin = readFileSync(new URL("../dist/wasm/gearbox-module-st.wasm", import.meta.url));
await gearbox.init({
	mode: "st",
	wasmBinary: bin,
	instantiateWasm(imports, done) {
		WebAssembly.instantiate(bin, imports).then((result) => done(result.instance));
		return {};
	},
});
checkTerrain(gearbox);
console.log("Editable terrain navigation, queries, fixture lifetime and batch rejection passed.");
