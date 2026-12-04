// One shallow, stationary circle-floor contact. Penetration is below slop,
// so the expected position work is zero and the launch tests Component A.
import gearbox from "./settling-world.mjs";
console.log("g,dt,restitution,krb,predicted_up_m_s,measured_up_m_s");
for (const g of [0, 4.9, 9.8]) {
	for (const dt of [1 / 60, 1 / 120]) {
		for (const e of [0, 0.1, 0.3]) {
			for (const krb of [0, 1]) {
				const world = gearbox.createWorld();
				try {
					world.setGravity(0, g);
					world.setTimeStep(dt);
					world.setHasKrb(!!krb);
					const opts = { restitution: e, linearDamping: 0, angularDamping: 0, canSleep: false };
					world.createBody({
						...opts,
						type: gearbox.bodyTypes.FIXED_OBJECT,
						shape: gearbox.shapes.BOX,
						width: 4,
						height: 1,
						y: 0.5,
					});
					const disk = world.createBody({ ...opts, shape: gearbox.shapes.CIRCLE, radius: 0.2, y: -0.199 });
					world.step();
					console.log([g, dt, e, krb, krb ? 0 : e * g * dt, -disk.vy].join(","));
				} finally {
					world.destroy();
				}
			}
		}
	}
}
