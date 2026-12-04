// From the repository root, supply a pinned npm prefix and a native capture directory.
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { join } from "node:path";
import { tmpdir } from "node:os";
const [prefix, out] = process.argv.slice(2);
const assets = new Map();
for (const [pkg, version, file] of [
	["matter-js", "0.19.0", "build/matter.min.js"],
	["p2", "0.7.1", "build/p2.min.js"],
	["box2d-wasm", "7.0.0", "dist/umd/Box2D.simd.js"],
]) {
	const dir = join(prefix, "node_modules", pkg);
	if (JSON.parse(readFileSync(join(dir, "package.json"))).version !== version) throw Error(pkg + " version mismatch");
	assets.set("/" + pkg, readFileSync(join(dir, file)));
	if (pkg === "box2d-wasm") assets.set("/Box2D.simd.wasm", readFileSync(join(dir, "dist/umd/Box2D.simd.wasm")));
}
const browserCode = `
import {scenarios} from './site/benchmarks/scenarios';
import {MatterAdapter,P2Adapter,Box2DAdapter} from './site/utils/adapters/competitor-adapters';
(async()=>{
 const result={};
 for(const key of ['floor-bounce','newtons-cradle']){
  const scene=scenarios[key],rows=[];
  for(const [engine,Adapter] of [['matterjs',MatterAdapter],['p2js',P2Adapter],['box2dwasm',Box2DAdapter]]){
   const adapter=new Adapter(),state={step:0,time:0};
   await adapter.init();adapter.clear();scene.setup(adapter,state);
   for(let step=0;step<=36000;step++){
    if(step)adapter.step(1/60);
    if(step%60===0){
     state.step=step;state.time=step/60;
     const y=scene.getMetric(adapter,state);
     if(!Number.isFinite(y))throw Error(engine+' invalid sample '+step);
     rows.push([engine,state.time,y].join(','));
    }
   }
  }
  result[key]=rows;
 }
 await fetch('/done',{method:'POST',body:JSON.stringify(result)});
})().catch(e=>fetch('/error',{method:'POST',body:e.stack}));
`;
assets.set(
	"/run.js",
	(await build({ stdin: { contents: browserCode, resolveDir: process.cwd() }, bundle: true, write: false }))
		.outputFiles[0].contents,
);
assets.set(
	"/",
	Buffer.from(
		'<script src="/matter-js"></script><script src="/p2"></script><script src="/box2d-wasm"></script><script src="/run.js"></script>',
	),
);
let resolve, reject;
const done = new Promise((ok, fail) => {
	resolve = ok;
	reject = fail;
});
const server = createServer(async (req, res) => {
	if (req.method === "POST") {
		let body = "";
		for await (const chunk of req) body += chunk;
		res.end();
		if (req.url === "/done") resolve(body);
		else reject(Error(body));
		return;
	}
	if (!assets.has(req.url)) {
		res.writeHead(404);
		res.end();
		return;
	}
	res.setHeader(
		"Content-Type",
		req.url === "/" ? "text/html" : req.url.endsWith(".wasm") ? "application/wasm" : "application/javascript",
	);
	res.end(assets.get(req.url));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const profile = mkdtempSync(join(tmpdir(), "krb-browser-"));
const chrome = spawn(
	process.env.CHROME || "google-chrome",
	["--headless", "--disable-gpu", "--user-data-dir=" + profile, "http://127.0.0.1:" + server.address().port],
	{ stdio: "inherit" },
);
chrome.on("error", reject);
chrome.on("exit", () => reject(Error("Browser exited early")));
const timeout = setTimeout(() => reject(Error("Browser timeout")), 180000);
try {
	const results = JSON.parse(await done);
	for (const key of ["floor-bounce", "newtons-cradle"]) {
		const file = join(out, "dataset-b-" + key);
		const native = readFileSync(file + "-gearbox.csv", "utf8")
			.split("\n")
			.filter((x) => x.startsWith("gearbox2d,"));
		if (native.length !== 601 || results[key].length !== 1803) throw Error("Incomplete capture");
		writeFileSync(
			file + "-600s.csv",
			[
				"# scenario=" + key + " capture_s=600 dt=0.016666666666666666 sample_every=60",
				"# Native Gearbox2D and headless Chrome website adapters",
				"engine,t_s,e_over_e0",
				...native,
				...results[key],
				"",
			].join("\n"),
		);
	}
} finally {
	clearTimeout(timeout);
	server.close();
	chrome.kill();
	chrome.once("close", () => {
		try {
			rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
		} catch (e) {
			console.warn("Temporary profile retained:", profile, e.message);
		}
	});
}
