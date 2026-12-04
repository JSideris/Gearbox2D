const copy = document.querySelector("#copy-install");
copy.onclick = async () => {
	const command = copy.previousElementSibling;
	try {
		await navigator.clipboard.writeText(command.textContent);
		copy.textContent = "Copied!";
	} catch {
		const range = document.createRange();
		range.selectNodeContents(command);
		const selection = getSelection();
		selection.removeAllRanges();
		selection.addRange(range);
		copy.textContent = "Select & copy";
	}
};

function median(values) {
	const sorted = [...values].sort((left, right) => left - right);
	const middle = Math.floor(sorted.length / 2);
	return (sorted[middle] + sorted[sorted.length - 1 - middle]) / 2;
}

function chart(key, { runs, seconds, metric }, magnified = false) {
	const sleep = key === "pile-sleep";
	const energy = key === "floor-bounce";
	const timing = !sleep && !energy;
	if (energy && metric !== "aligned_e_over_e0") throw Error("Refresh benchmark snapshot");
	const samples = runs[0].map((_, index) => {
		const value = median(runs.map((run) => run[index]));
		return energy ? (value - 1) * 1e6 : value;
	});
	const series = energy && !magnified ? samples.map((value) => 100 + value / 10000) : samples;
	const last = series.length - 1;
	const stable = series.findLastIndex((value) => value !== 40) + 1;
	const deviation = Math.max(...samples.map((value) => Math.abs(value)));
	const title = sleep ? "Pile settling" : energy ? "Elastic bounce" : "Dense collisions";
	const headline = sleep
		? stable > last
			? "Still moving"
			: ((seconds * stable) / last).toFixed(1) + " s"
		: energy
			? "≤ " + Math.ceil(deviation * 10) / 10 + " ppm"
			: median(series).toFixed(2) + " ms";
	const detail = sleep
		? "Until all 40 boxes stay asleep through the end of the test."
		: energy
			? `Energy stayed within ${Math.ceil(deviation * 10) / 10} parts per million of its starting value over ${seconds} seconds.${samples[last] > 0 ? " The ball ended with a small energy gain." : ""}`
			: "Median step cost as 500 circles settle. Each point averages 12 physics steps.";
	const label = sleep
		? "Sleeping boxes"
		: energy
			? magnified
				? "Change from initial energy (ppm)"
				: "Energy (% of initial)"
			: "Time per step (ms)";
	const span = Math.max(1, Math.ceil(deviation));
	const percentSpan = Math.max(1, Math.ceil(deviation / 10000));
	const low = energy ? (magnified ? -span : 100 - percentSpan) : 0;
	const high = sleep
		? 40
		: energy
			? magnified
				? span
				: 100 + percentSpan
			: Math.max(0.1, Math.ceil(Math.max(...series) * 10) / 10);
	const height = (value) => 159 - (144 * (value - low)) / (high - low);
	const position = (index) => 46 + 290 * (timing ? (index + 1) / series.length : index / last);
	const line = series
		.map((value, index) =>
			index === 0
				? "M" + position(index) + " " + height(value)
				: sleep
					? "H" + position(index) + "V" + height(value)
					: "L" + position(index) + " " + height(value),
		)
		.join(" ");
	const ticks = [low, (low + high) / 2, high]
		.map(
			(value) =>
				`<text x="38" y="${height(value) + 4}" text-anchor="end">${+value.toFixed(2)}</text><path d="M46 ${height(value)}H336" stroke="white" opacity="${energy && value === 0 ? 0.75 : 0.18}" stroke-dasharray="4 4"/>`,
		)
		.join("");
	return `<article class="${key}"><h3>${title}</h3><strong>${headline}</strong><p>${detail}</p>
 ${energy ? '<button type="button" aria-pressed="' + magnified + '">Magnify drift</button>' : ""}
 <figure><figcaption>${label}</figcaption>
 <svg viewBox="0 0 346 192" role="img" aria-label="${label} over ${seconds} simulated seconds, ranging from ${Math.min(...series).toFixed(2)} to ${Math.max(...series).toFixed(2)}">
 <defs><linearGradient id="fill-${key}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
 ${ticks}<path d="${line}V159H${position(0)}Z" fill="url(#fill-${key})"/>
 <path d="${line}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
 <circle cx="336" cy="${height(series[last])}" r="4" fill="currentColor"/>
 <text x="46" y="182">0</text><text x="191" y="182" text-anchor="middle">Simulated time</text><text x="336" y="182" text-anchor="end">${seconds} s</text></svg></figure>
 <a href="benchmarks.html?scenario=${key}&amp;enabled=gearbox2d,box2dwasm">Run ${sleep ? "Pile Settling" : energy ? "Floor Bounce" : "High Density"} →</a></article>`;
}

async function render() {
	const response = await fetch("./measurements.json");
	if (!response.ok) throw Error("Benchmark snapshot unavailable");
	const data = await response.json();
	document.querySelector("#plots").innerHTML = ["pile-sleep", "floor-bounce", "high-density"]
		.map((key) => chart(key, data.results[key]))
		.join("");
	document.querySelector("#plots").onclick = (event) => {
		const button = event.target.closest(".floor-bounce button");
		if (!button) return;
		button.closest("article").outerHTML = chart(
			"floor-bounce",
			data.results["floor-bounce"],
			button.getAttribute("aria-pressed") !== "true",
		);
		document.querySelector(".floor-bounce button").focus({ preventScroll: true });
	};
	const conditions = document.querySelector("#conditions");
	conditions.textContent = `Median of five runs after warm-up · 60 Hz · Single thread · Rendering excluded. Sleep sampled every 0.1 s. Bounce energy includes the half-step gravity correction at every step. Gearbox2D ${data.version} · Chromium ${data.browser} · ${data.cpu} (${data.platform}) · ${data.date}. `;
	const link = document.createElement("a");
	link.href = "./measurements.json";
	link.textContent = "Raw measurements";
	conditions.append(link);
}
render().catch(() => {
	document.querySelector("#conditions").textContent =
		"Reference results unavailable. Run the scenes on your device below.";
});
