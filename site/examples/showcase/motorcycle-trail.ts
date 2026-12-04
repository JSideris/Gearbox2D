import type { World } from "gearbox2d";

// Each span eases into its neighbours with a horizontal tangent. Short climbs
// followed by longer descents form takeoffs with a continuous landing slope.
const hills = [
	[0, 0],
	[9, 1.6],
	[21, -0.6],
	[29, 2.6],
	[43, -1],
	[53, 0.6],
	[60, 0],
	[67, 3.4],
	[83, -1.3],
	[96, 0],
];
export const spacing = 0.5;
export function surface(i: number) {
	const x = i * spacing;
	const distance = Math.max(0, Math.abs(x - 5) - 6) % 96;
	const end = hills.findIndex(([at]) => at > distance);
	const [a, h] = hills[end - 1],
		[b, k] = hills[end];
	const t = (distance - a) / (b - a);
	return { x, y: 6.5 - h - (k - h) * t * t * (3 - 2 * t) };
}

export function createTrail(world: World, id: number) {
	const terrain = world.createTerrain({ id });
	const loaded = new Set<number>();
	let center = Infinity;
	return (x: number) => {
		const chunk = Math.floor(x / 16);
		if (chunk === center) return;
		center = chunk;
		const remove: number[] = [];
		const upsert: Parameters<typeof terrain.applyEdits>[0]["upsert"] = [];
		for (const old of loaded) {
			if (Math.abs(old - center) <= 3) continue;
			for (let i = old * 32; i < (old + 1) * 32; i++) remove.push(2 * i, 2 * i + 1);
			loaded.delete(old);
		}
		for (let c = center - 3; c <= center + 3; c++) {
			if (loaded.has(c)) continue;
			for (let i = c * 32; i < (c + 1) * 32; i++) {
				const a = surface(i),
					b = surface(i + 1),
					d = { x: a.x, y: 12 },
					e = { x: b.x, y: 12 };
				// Only the riding surface is exposed. Neighbour points smooth contacts
				// across triangle and chunk boundaries, including after reversing.
				upsert.push(
					{ id: 2 * i, vertices: [a, b, e], exteriorFaces: [[surface(i - 1), a, b, surface(i + 2)]] },
					{ id: 2 * i + 1, vertices: [a, e, d], exteriorFaces: [] },
				);
			}
			loaded.add(c);
		}
		terrain.applyEdits({ remove, upsert });
	};
}

// Test the same segments used by the terrain fixtures, including sloped
// faces and endpoints. Only needed when the player presses jump.
export function touchesTrail(x: number, y: number, radius: number) {
	for (let i = Math.floor((x - radius) / spacing); i <= Math.floor((x + radius) / spacing); i++) {
		const a = surface(i),
			b = surface(i + 1);
		const dy = b.y - a.y;
		const t = Math.max(0, Math.min(1, ((x - a.x) * spacing + (y - a.y) * dy) / (spacing * spacing + dy * dy)));
		if (Math.hypot(x - a.x - t * spacing, y - a.y - t * dy) <= radius) return true;
	}
	return false;
}
