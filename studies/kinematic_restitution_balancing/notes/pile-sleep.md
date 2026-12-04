# Pile sleep and KRB revisited

**The corrected solver did not reproduce the reported 3.48× High Density speedup.** In the November 26 rerun, the median paired wall-time ratio (KRB off / on) was **0.99×** across 18 pairs. Over six layouts the median paired reduction in awake body-steps was **0.66%**. The paper withdrew the sleep-optimization claim. The original measurements below document the behavior that led to the bug investigation.

At 30 simulated seconds, all 500 circles slept on every KRB-on layout. With KRB off, five layouts had 500 asleep and one had 499. On 12 five-box-stack layouts, median full-sleep time was 1.89 s on and 1.94 s off. The shallow disk probe that formerly launched at 0.049 m/s with KRB off stayed still in both modes. The rerun used the fixed working-tree WASM with SHA-256 `c6230f1ed57f7bc00b85c0113a11f55bf2ec02abfd0be1554abfa5b6a9418ded`. [Rerun endpoints and timing pairs](../data/settling/README.md)

The follow-up studies trace how cached friction, support through stacked bodies, rotating contacts and the final pose check affected settling. [Two-point friction study](face-traction.md) · [Load paths and sleep checks](../../pile-settling/load-paths.md)

## Follow-up on Circle Pile

Dataset E below describes the original off-mode contact solver. To reproduce its predictions and CSVs, use the recorded WASM build. The current off-mode solver has a gravity-dependent cutoff for small rebounds.

In the website’s 30-second Circle Pile capture, the original off arm used all 68,400 possible awake body-steps. One disk on a level floor reproduced the failure. At 60 Hz a disk initially at rest sees 0.1633 m/s of downward velocity after gravity integration. At restitution 0.35 the old contact solver requested a 0.0572 m/s upward rebound. This motion exists with sleeping disabled. The revised off solver tests whether relative gravity along the contact normal would reverse a proposed launch within one substep. If so it handles the contact as support. A qualifying impact still uses its raw impact speed. This deliberately loses some real, small rebounds in the uncorrected solver. KRB uses its analytic impact and work corrections.

In paired Chrome CSV exports with the 10-second refill, the off arm fell to **8,475 awake body-steps** and the on arm measured **8,139** before and after. The ordinary four-engine capture recorded Matter.js 5,050, Box2D-WASM 6,753, Gearbox2D 8,064 and p2.js 10,097. These are body-step counts under each engine’s sleep policy. Box2D uses a default 1 m/s restitution threshold and a 0.5-second quiet interval. p2 applies restitution to the first impact of a body pair. Matter uses separate high-speed and resting impulse handling and a smoothed per-body motion estimate. [Box2D fixture defaults](https://github.com/erincatto/box2d/blob/9ebbbcd960ad424e03e5de6e66a40764c16f51bc/include/box2d/b2_fixture.h) · [p2 contact equation](https://unpkg.com/p2@0.7.1/src/equations/ContactEquation.js) · [Matter resolver](https://unpkg.com/matter-js@0.19.0/src/collision/Resolver.js) · [Matter sleeping](https://unpkg.com/matter-js@0.19.0/src/core/Sleeping.js)

High Density previously left sleeping disabled for Matter and p2. With sleeping enabled on the displayed seed, all 500 circles slept at 3.30 s for Matter, 6.57 s for Gearbox with KRB, 6.65 s for Gearbox without KRB and 29.50 s for Box2D. p2 still had awake circles at 30 s. The denser layout also uses engine-specific material defaults and charts step time. Circle Pile explicitly requests restitution 0.35 and zero damping, then measures cumulative awake bodies.

## Original experiment on the pre-fix solver

High Density releases 500 circles into a bin. The observation was that the same Gearbox2D solver could put the pile to sleep much earlier when KRB was enabled. The proposed mechanism predicts three things. A shallow stationary floor contact should acquire an upward restitution velocity proportional to gravity, step size and restitution with KRB off. A dissipative pile should exhibit less residual motion with KRB on even when the bodies cannot sleep. Removing restitution should remove this particular source of motion.

The archived experiment (originally called Dataset E) used the website's single-threaded SIMD WASM module, engine revision `0bfd117`, at 60 public steps/s, one substep, stock iteration counts and sleep settings. Rebuilding the module with Emscripten 5.0.1 yielded SHA-256 `69f09212c018aebe9f9d09ed0599e0432a11cb44807c80ab53c89788acf6b21f`. Both arms toggle the runtime flag on a fresh world in the same module. The site and logger call the same scene generators. Seeds reset on setup, and run order alternates across seeds. Seed 1 is the displayed layout. The original random-circle generator allowed overlaps at release, which this series preserves.

## From a floor impulse to an island timer

Take the upward normal at a fixed horizontal support. A disk initially at rest has post-force normal velocity $v_n=-g\Delta t$. Above the engine's restitution threshold, the uncorrected target is $+e g\Delta t$, giving a spurious launch energy of $m(e g\Delta t)^2/2$ for this isolated normal impact. A support impulse of $mg\Delta t$ alone would hold the disk still. Component A subtracts the force increment, yielding zero incident speed. Gravity shared by two free dynamic bodies cancels in the relative velocity. A pile can still transmit a floor impulse to its neighbors through normal and friction impulses. The isolated calculation predicts the source and scale of excitation. The subsequent coupled trajectory depends on the contact network.

A disk of radius 0.2 started 0.001 units into the floor, below the 0.016 slop. This makes the predicted correction work zero. Across 36 fresh one-step worlds (three gravities, two step sizes, three restitutions, both modes), the largest absolute prediction error was below 0.00000002 m/s. For gravity 9.8, 60 Hz and restitution 0.3 the measured upward velocities were 0.04900001 m/s off and zero on. Halving the step halved the off result. The separate ten-second disk drop with sleep disabled also had zero sampled speed from second one with KRB on and persistent residual speed with it off. Both modes came to rest at zero restitution.

Gearbox2D's sleep timer resets when motion occurred, accumulated displacement or angle exceeds 0.001, and linear or angular speed exceeds its respective 0.005 threshold. On the final substep every member of an island must have accrued its quiet interval (default 1 s). One repeatedly excited body can delay the whole island. These predicates explain how a small velocity difference can yield a large difference in active work. The pile ablation includes the complete runtime KRB path, including bounce classification, predicted correction work, and resting-contact initialization. Only the shallow disk isolates the force increment. We did not count individual timer resets or attribute each pile impulse to a component.

## Pre-fix paired results

The primary endpoints are the first 1 Hz sample of sustained full sleep through 30 s and cumulative awake body-steps, summed **after every step**. The latter counts a reawakened body again. A run still awake at the deadline is right-censored. Each seed is a layout. Steps and bodies within a layout are correlated.

| Layout | Paired seeds | All asleep with KRB | All asleep without KRB | Median awake body-steps, on / off |
| --- | ---: | --- | --- | ---: |
| High Density, 500 circles, e = 0.1 | 6 | 6–11 s (6/6) | 0/6 by 30 s | 214,332 / 900,000 |
| Eight separated stacks of five boxes, e = 0.3 | 12 | 4–6 s (12/12) | 0/12 by 30 s | 7,860 / 72,000 |
| Same stacks, e = 0 | 6 | 4–6 s (6/6) | 4–6 s (6/6) | 7,912.5 / 7,912.5 |

![Sleeping dynamic bodies over time. Lines show the median across seeded layouts and shading spans the observed minimum and maximum.](../figures/fig-settling.png)

Lines show the median across layouts at one-second intervals. Shading spans the full range across layouts.

All bodies in both positive-restitution off arms were awake at 30 s. The median paired reductions in awake body-steps were 76.2% for High Density (range 66.7–80.7%) and 89.1% for the boxes (87.6–90.6%). We chose separated stacks after six exploratory layouts because multiple islands can settle at different times, the spawn geometry has no initial overlap, and the chart resolves that transition. Six more stack layouts reproduced the separation. At zero restitution every paired 1 Hz count and cumulative awake-body-step sample matched. This control bounds the claim for these loads.

With sleep disabled, the six e = 0.3 stack layouts had median across-layout RMS translational speeds at 10 s of 0.000205 m/s on and 0.0940 m/s off. The solver difference therefore precedes freezing. At 30 s in the sleep-enabled stack trials, median center-of-mass height was 1.207 on and 1.215 off. Median maximum floor overlap was 0.0162 on and 0.0036 off. The quieter piles rested near the contact slop. No sampled body center left the monitored floor bounds or fell below the floor. These diagnostics cover floor support and gross collapse. They do not establish pairwise packing accuracy, response to an impact after sleep, or optimal sleep tolerances.

## Pre-fix runtime and browser comparison

Three timing-only repeats per High Density seed measured one uninterrupted block of 1800 adapter steps on an Intel Core i9-9900KF. Paired off/on elapsed-time ratios ranged from 2.71× to 4.21× (median 3.48× over 18 pairs). Median block times were 723 ms on and 2494 ms off. Each repeat started a fresh Node process and alternated the first mode across seeds. These descriptive timings include JIT and host scheduling variation. Setup, observation and rendering are outside the timed loop.

A game with rubble or stockpiles that spend long periods undisturbed can avoid repeated contact solves once those islands sleep. Awake body-steps measure the opportunity. Whole-step timing includes the work that continues after sleep. Frequent disturbances, continuously powered machinery and worlds that disable sleeping can have very different costs. Dataset D measures a separate active workload.

The original browser capture enabled each engine's native sleeping policy, explicitly enabling Matter.js world sleep and p2.js island sleep. The four engines receive the same box geometry, gravity request, material inputs and seed. Their contact laws, material mixing, units, sleep thresholds and timers differ. On seed 1, the first full-sleep samples were 2 s for Box2D-WASM and p2.js, 3 s for Matter.js, and 5 s for Gearbox2D. The Gearbox2D off arm still had zero asleep at 30 s. Those counts describe the pre-fix build. A shorter timer alone could improve this score. The graph counts dynamic boxes only and CSV records the actual sleep flags.

## Reproducing the historical capture

Use revision `0bfd117` in a separate checkout with the study scripts available, and verify the original module hash above. Running the same commands against the fixed engine measures its behavior instead. From the repository root with dependencies installed, Emscripten available and Node 22 (capture used v22.23.3 on x86-64 Linux):

```sh
make dist/wasm/gearbox-module-st.js
npx tsc
d=studies/kinematic_restitution_balancing
node "$d/probe-support.mjs"
node "$d/log-settling.mjs" density 6 30 0.1 1
node "$d/log-settling.mjs" stacks 12 30 0.3 1
node "$d/log-settling.mjs" stacks 6 30 0 1
node "$d/log-settling.mjs" stacks 6 10 0.3 0
node "$d/log-settling.mjs" disk 1 10 0.3 0
node "$d/log-settling.mjs" disk 1 10 0 0
for repeat in 1 2 3; do node "$d/log-settling.mjs" density 6 30 0.1 1 "$repeat"; done
python3 "$d/summarize-settling.py"
```

The loggers write CSV to stdout. The summarizer reads the archived files in `data/settling/`. Arguments select layout, seed count (sequential from 1), simulated seconds, restitution (fixed to 0.1 by the High Density adapter), sleep permission and optional timing-repeat index. For time series, `step_ms` sums timed adapter steps over the preceding simulated second, excluding observation. RMS and maximum speeds are instantaneous translation magnitudes. Mean height is the equal-mass average center height above the floor. Floor overlap uses the exact vertical extent of a rotated box or circle. The escape indicator counts centers outside the horizontal support bounds or below the floor slab. Timing-only runs time one uninterrupted loop and observe flags after it. Browser captures came from Chrome 157 via the benchmark's Export CSV control in ordinary and KRB modes.

[Raw data and both browser exports](../data/settling/) · [Scene generators](../../../site/benchmarks/piles.ts) · [Paired logger](../log-settling.mjs) · [One-step support probe](../probe-support.mjs)
