# Why the five-box stacks stayed awake

On the website's displayed Pile Settling layout, Gearbox2D took 191 steps to put all 40 boxes to sleep. Changing the friction impulse used to start the next solve reduced that to 143 steps, or 2.38 simulated seconds. The improvement persisted with sleeping disabled. The starting tree already included stable box contact IDs and the revised KRB-off rebound cutoff. Its displayed result was faster than the older five-second browser capture in the [original pile study](pile-sleep.md).

These timings describe the friction change in isolation. The subsequent grounded-load-path study reports the later solver’s settling times and peer comparison. [Follow-up measurements](../../pile-settling/load-paths.md)

## Friction left over from landing

A box face usually has two contact points. Both resist the same slide, while the normal loads at the two ends can change independently as a stack rocks. Gearbox copied each point's final normal and tangential impulses into the next solve. A useful estimate of the normal load can persist for many steps. The shear impulse that arrested a particular slide can also be replayed after that slide has stopped. With a fixed iteration budget, subsequent constraints have to undo some of this work. Residual horizontal and angular motion can restart the entire stack's quiet interval.

A temporary instrument measured the work of applying each cached tangent impulse immediately after its row's normal impulse. For impulse $j$, tangent speed $v_t$ at that instant, and inverse tangent effective mass $K_t$, the kinetic-energy increment is $j v_t + K_t j^2/2$. Across steps 60–120 of the sleep-disabled piles, median summed positive increments fell from 8.93 to 1.53 J per layout. Summed negative increments went from −44.00 to −2.00 J. These sums describe intermediate solver work. The speed measurement below is taken after completing each step.

The new cache learns one eighth of the difference between the previous guess and solved shear, then clips the result between zero and the solved shear, in either direction. Falling loads release immediately. One eighth is an empirical predictor weight. PGS still solves the full normal and Coulomb friction constraints at both endpoints every iteration. Feature IDs still control reuse. Single-point manifolds keep their existing predictor. A separate regression exposed cached traction surviving a material or world friction shutdown. A frictionless material or disabled world friction now starts with zero shear.

## Tests that distinguished the explanations

- **Change the timer alone.** On seed 1 a 0.5 s quiet interval moved the original result from step 191 to 160. With the new predictor the same diagnostic moved step 143 to 112. The shipped quiet interval is 1 s.
- **Remove restitution.** With restitution zero, median awake body-steps still fell from 7,095 to 5,315. The KRB on/off arms agreed exactly on this control. At the scenario's restitution of 0.3, the KRB-off median fell from 7,428 to 5,418.
- **Change the warm start.** In exploratory 12-layout runs, dropping all cached impulses cost about 23,992 awake body-steps out of 24,000 possible over ten seconds. Dropping only cached friction cost 9,350. Full normal support and some persistent shear both matter.
- **Couple the two normals.** A prototype that solved both normal impulses as a block before the ordinary rows reached 5,905 median awake body-steps, at the cost of extra work per sweep. Substituting a block and two friction rows for the original rows reached 7,913. These results are specific to the tested row orders. Box2D 2.4 also uses a two-point normal block, with a different friction order and contact generation.
- **Try the predictor on every contact.** The early filter reduced five-box work, but pushed median awake body-steps in six 500-circle piles from 214,332 to 393,750. Using the previous manifold's two-point count limits the change to face supports. All six dense-circle layouts then reached full sleep on their original frames.
- **Try fresh layouts.** Seeds 13–36 were held back during prototype selection. Every one reached sustained full sleep earlier. Median time fell from 3.38 to 2.44 s and median awake body-steps from 7,210 to 5,308. With sleep disabled, median RMS speed during seconds one through two dropped from 0.02277 to 0.00543 m/s. At 30 and 120 Hz the six tested layouts also reached full sleep earlier.

## How the other engines compare

The table uses seeds 1–12 at 60 Hz. Each time is the median first step of sustained full sleep through ten seconds, divided by 60. Awake body-steps count each awake box after each step. A fresh sleep-disabled world supplied the RMS translation speed over all 40 boxes and steps 60–120 inclusive. Each column takes its median across layouts.

| Engine | All asleep (s) | Awake body-steps | RMS speed (m/s) |
| --- | ---: | ---: | ---: |
| Gearbox2D before | 3.39 | 7,288 | 0.02280 |
| Gearbox2D after | 2.43 | 5,440 | 0.00617 |
| Box2D-WASM 7.0.0 | 2.71 | 4,773 | 0.00966 |
| Matter.js 0.19.0 | 2.63 | 4,062 | 0.09766 |
| p2.js 0.7.1 | 1.82 | 4,040 | 0.02429 |

Box2D slept more boxes earlier across these runs even though Gearbox put the *last* stack to sleep sooner on the median layout. On the displayed seed, p2 slept at step 103, Box2D at 119, Gearbox at 143 and Matter at 158. The Chrome CSV, sampled once per second, consequently shows 2, 2, 3 and 3 seconds. The adapters use native contact laws and material mixing. The speed window measures motion after landing and supports comparison alongside each engine's sleep flags. [Per-layout observations](../data/settling/face-traction.csv)

Gearbox checks 0.005 m/s and 0.005 rad/s along with accumulated movement, and each island member must accrue its quiet interval. Box2D uses 0.01 m/s, about 0.035 rad/s and 0.5 s. p2 tests combined squared linear and angular speed against a 0.2 speed limit with a 1 s idle time. Matter smooths motion, increments a per-body counter and allows it to decrease gradually on an active frame. These policies explain why an earlier sleep flag can coexist with more motion in the awake control. [Box2D defaults](https://github.com/erincatto/box2d/blob/v2.4.1/include/box2d/b2_common.h) · [Box2D contact solve](https://github.com/erincatto/box2d/blob/v2.4.1/src/dynamics/b2_contact_solver.cpp) · [p2 body](https://unpkg.com/p2@0.7.1/src/objects/Body.js) · [Matter sleeping](https://unpkg.com/matter-js@0.19.0/src/core/Sleeping.js)

## Cost and limits

The cache lookup and writeback already visit each contact. The change replaces an unused cached contact position with a scalar and removes the transform that computed that position. Both scalar and SIMD rows consume the prediction through their shared warm-start path.

On an i9-9900KF, median fully awake step time across 24 paired layouts was 63.37 µs before and 63.36 µs after for the 40 boxes. The 500-circle awake control measured 1.260 and 1.219 ms/step. With sleeping enabled over ten simulated seconds, the box workload cost 22.2% less wall time by median paired ratio. Measurements used two production ST modules in one Node process pinned to one logical CPU, four warm-up layouts per workload, alternating arm order and fresh worlds. Only adapter steps were timed. Individual active-stack ratios ranged from 0.79 to 1.20, so the active result establishes comparable cost at this precision. [Paired wall and process CPU times](../data/settling/face-traction-timing.csv)

At ten seconds, the primary layouts had median maximum floor overlap of 0.0156 m before and 0.0160 m after. Median center-of-mass height fell by 0.0020 m. All 40 boxes remained over the floor on every layout.

In six additional isolated ten-box columns, the median last awake frame dropped from 1,649 to 746. A harder fifteen-box offset column stayed awake for the entire 30 s on all six seeds. Three baseline layouts fell off the floor. After the change all six retained their columns, with maximum horizontal excursion under 0.53 m. The remaining motion in tall loads is a reason to investigate coupled normal **and** tangential convergence across several supports. Shortening the quiet interval is a separate gameplay decision that needs slow-rolling and gentle-motion controls.

## Reproduction

The comparison used the site's single-threaded SIMD WASM, Emscripten 5.0.1, Node 22, zero box damping and the website's 8 × 5 scene generator. The before binary was rebuilt from the starting working tree at `0bfd117` plus its existing uncommitted changes. Its SHA-256 starts with `cb270e5faac89086`. The after binary begins with `28a8c8ed20e24ca4`. A clean checkout of that commit alone selects an older contact solver.

From the repo root, the following emits the frame series for the production build. For a saved matching baseline module, set `GEARBOX_SETTLING_WASM` to its absolute WASM path. Use the same Emscripten build settings and JS bindings for both arms. The Gearbox logger includes both KRB arms. Select `krb=1` for the table above.

```sh
make dist/wasm/gearbox-module-st.js
npx tsc
study=studies/kinematic_restitution_balancing
node "$study/log-settling.mjs" stacks 36 10 0.3 1 --frames > stacks-sleep.csv
node "$study/log-settling.mjs" stacks 36 10 0.3 0 --frames > stacks-awake.csv
peers=$(mktemp -d)
npm install --prefix "$peers" box2d-wasm@7.0.0 matter-js@0.19.0 p2@0.7.1
node "$study/log-pile-peers.mjs" "$peers" 12 > peers.csv
```

To reproduce the paired timings, run `node "$study/time-face-traction.mjs" /path/to/before.wasm dist/wasm/gearbox-module-st.wasm` with the paths of the two builds.

The last-step-above-speed column in the paired data uses the Gearbox numeric speed thresholds for every engine in its sleep-disabled run. A value of 600 reaches the observation deadline. This diagnostic omits the displacement and timer predicates. For the speed window, take the square root of the mean of the squared per-frame RMS readings. The native regressions check top-box travel with sleep disabled and immediate release of cached traction when friction is switched off.
