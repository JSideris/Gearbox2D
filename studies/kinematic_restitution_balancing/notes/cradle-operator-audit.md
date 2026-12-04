# Newton’s cradle on the current solver

**Hold both experimental changes.** The bounded rod impulse recovers the period and energy of an isolated bob, and the instantaneous group exchange removes the historical launch budget. Together they more than double the largest rod-length error in the 120 Hz unequal-mass chain and take the standard cradle to 1.629 times release energy. Faster warmed WASM steps and a final ten-minute mean of 1.0003 do not justify that trade.

The checkout began clean at `71b66a7e7b06d58c621b34fab111c59269b475ac` on master, 60 commits ahead of origin/master. Stock already included the independent-spin and central-pair fixes from the earlier audit. All engine variants and probes ran in separate checkouts. The deliverables here are study sources, results, and a clarification to the paper. [Previous finite-step audit](finite-step-audit.md)

## Where the energy went

The native cradle uses five unit masses, four-unit centered rods, a three-unit horizontal release, downward gravity 9.8, zero friction and damping, and disabled sleep. The one-bob control removes four bobs. We used the stock eight velocity iterations, three position iterations and 60 Hz unless indicated. Physical energy is translational plus rotational kinetic energy plus gravitational potential relative to the hanging configuration. Stretch can put a bob below that reference. A negative reported total then reflects potential energy, while kinetic energy remains nonnegative.

**Free swing.** The one-bob run had no contact rows in 36,000 steps. It finished at 0.127897 of release energy with KRB on and 0.127893 with KRB off. On its first step the force kick took the initial 13.271638 to 13.284977. Tangent projection reduced it to 13.279141. Drifting with that velocity gave 13.264135 and position repair did zero work. The loss of 0.007503 agrees with half the squared tangential kick for a unit mass, ½(7.35/60)². As the rod turns, consecutive tangents differ. Projecting a velocity onto the next tangent discards its normal component. The zero-gravity circular-orbit control still lost 97.53% of its kinetic energy in 600 s. That control removes gravitational drift and gravitational position work from the explanation.

Over the full one-bob run the measured changes in energy units were +542.29 at force integration, −110.84 at setup and warm start, −0.03 in the subsequent velocity solve, −430.45 at the tangent overwrite, −62.14 in drift, and **+49.60** in position repair. Their sum was −11.57. The large opposing terms matter. Charging the entire orbital loss to the first kick, to KRB, or to repair gives the wrong attribution. [Stage examples](../data/current-cradle/stage-examples.csv) · [Telescoping work ledger](../data/current-cradle/ledger.csv)

**Impact transfer.** Step 26 recorded 13.412951 for the donor in the peak cache, after force integration and joint setup. The completed five-bob physical energy on that step was 13.092462. On step 64 the group had 13.216988 kinetic energy immediately before the far-end map. The map launched it with 13.412951. The later position repair changed physical energy by just +0.00000234. The cache records a solver-stage quantity. The velocity assignment in the map does the positive work. Across 286 mapped frames in 600 s, far-end assignments added 66.327 energy units. All operations on those frames together added 89.374. Frames with no contacts lost 77.192, and the other contact frames lost 11.500. This leaves a gain of 0.682 against an initial 13.272. [Every stock map event](../data/current-cradle/far-end-events.csv)

Across the 600 s stock replay, 102 consecutive five-bob transfers used the same launch budget of 13.4931, starting at 47.47 s. The next five-bob transfer raised it at 262.57 s. Successive records brought it to 14.7399 at 374.65 s, and the remaining five-bob transfers reused that value. The plotted quantity is completed-step energy for the whole cradle. Its rise and plateau follow the change in the inherited launch budget. Times here use completed step number divided by 60 and apply to this replay.

| 600 s control | One bob, E/E₀ | Five bobs, E/E₀ |
|---|---:|---:|
| Stock KRB on | 0.127897 | 1.05137 |
| Rod A only, contact KRB on | 0.127890 | 1.34381 |
| Rod B only, contact KRB on | 0.127897 | 1.34914 |
| Neither rod component, contact KRB on | 0.127893 | 1.78196 |
| KRB compiled out throughout | 0.127893 | 1.78196 |
| Drop only the historical maximum | 0.127897 | 0.179074 |
| Use only current donor pre-PGS kinetic energy | 0.127897 | 0.179074 |
| Experimental rod only, historical transfer | 1.00361 | 5.86519 |
| Experimental transfer only, stock rod | 0.127897 | −0.05394 |
| Experimental rod and transfer | 1.00361 | 1.02385 |

A-only retains the radial force offset in the rod velocity target. B-only retains the force-dependent work term under the square root. Neither switch changes the contact row in those two controls. The last two donor-budget controls keep the original far-end velocity assignment. Removing the historical maximum accounts for their measured endpoint change. In this setup the two rod components materially affect the coupled trace despite barely changing the isolated-bob endpoint. [Control results](../data/current-cradle/controls.csv)

## The candidate and its limits

The rod invariant is that an ideal central constraint does no work on a resolved free orbit and exerts no torque about the center. The rod patch measures the incoming anchor velocities before warming any rod. It uses the turning Jacobian to bound a reflection of the incoming radial velocity, rejects a newly applied axial kick, and allows biased repair outside slop. It removes the fixed-rod tangent overwrite. The scalar and four-lane setup implement the same target.

The impact invariant is that a present elastic exchange between equal masses can spend the incoming kinetic energy, including any motion the recipient already carries. The transfer patch permutes current velocities along eligible paths. For centered fixed rods it solves for launch velocities on the intersection of the constant force-centered speed circle and the next-position rod-length circle. It keeps independent spin. The stock two-body rule and eligibility gates are used throughout. Both proposals keep the existing PGS sweeps. [Rod experiment and regressions](../exploratory/current-cradle/rod.patch) · [Transfer experiment and regression](../exploratory/current-cradle/transfer.patch)

| 600 s physical control | Stock | Rod and transfer |
|---|---:|---:|
| Zero-g orbit at 60 Hz, maximum absolute energy error | 97.53% | 0.000591% |
| Same orbit, mean period (analytic π s) | 11.7181 s | 3.14277 s |
| Same orbit, maximum relative length error | 0.8000% | 0.0564% |
| 0.85 rad pendulum at 60 Hz, mean period (analytic 4.20332 s) | 4.07817 s | 4.20343 s |
| Same pendulum, first → last downward-crossing energy error | −1.973% → −86.94% | −0.03395% → −0.02939% |
| Same pendulum, maximum energy / length error | 87.27% / 0.4000% | 1.254% / 0.01196% |
| Eccentric anchor at 60 Hz, maximum energy / length error | 97.57% / 0.7942% | 0.00139% / 0.2534% |
| Five rods, alternating masses 10 and 1, 120 Hz, maximum energy / length error | 2.853% / 0.8768% | **8.847% / 1.915%** |

The candidate pendulum completed 142 cycles and averaged +0.00144% signed energy error over all steps. Its energy oscillated within each cycle. A centered bob with pure spin preserved its energy exactly in both builds at all three rates. The largest increase in maximum length error across the rod grid occurred at the 30 Hz eccentric anchor, from 0.800% to 2.034%. The fast 0.25-unit rod at 30 Hz still lost 86.88% with the candidate. The grid spans 0.1, 0.85 and 2.4 rad pendulum releases, a free pair, eccentric lever arm, two-link pendulum, heavy chain and under-resolved orbit. [Per-step extrema, period and crossing results](../data/current-cradle/rods.csv)

The existing central-pair test exchanges +3 and −1 to −1 and +3 in three moving frames, preserving independent spin. It passed in both builds. With a stored high release followed by a new unit-speed impact, the stock suspended group launched its recipient at 5.1546 and erased spin 2. The experimental exchange passed the unit-speed and independent-spin checks. The free-orbit and stored-release regressions both failed against the unchanged engine.

A separate three-circle native regression isolates a moving far-end recipient with zero gravity and no rods. With incoming velocities (4, 0, −1), stock produced (0, 0, 4), changing momentum from 3 to 4 and energy from 8.5 to 8. The experimental path produced (0, −1, 4). That conserves both totals, but the first two circles are still approaching after the map. The permutation alone does not solve arbitrary simultaneous impacts. [Minimal moving-recipient gtest](../exploratory/current-cradle/moving-path_tests.cpp)

## Eight hours and timestep sensitivity

Sampled physical energy divided by release energy. Each range includes the initial state and every completed second. Means use disjoint windows of 600 one-second samples, excluding the left endpoint.

| Standard cradle | Sampled min–max | Range of 600 s means | Last mean | Endpoint |
|---|---:|---:|---:|---:|
| Stock KRB on | 0.9353–1.0907 | 1.0090–1.0524 | 1.05227 | 1.06281 |
| Stock KRB off | 0.9760–1.8566 | 1.4207–1.8102 | 1.80896 | 1.83696 |
| Rod only | 0.5945–36.6834 | 1.3674–12.3301 | 12.33007 | 6.35864 |
| Transfer only | −0.0555–1.0000 | −0.0548–−0.0120 | −0.05315 | −0.05315 |
| Rod and transfer | **0.9224–1.6286** | **0.9425–1.3118** | **1.00033** | **1.03853** |

Stock peaked at 324 s. From 361 s onward its one-second samples ranged from 1.03091 to 1.07384, with mean 1.05226. The combination peaked at 15,794 s. In a separately instrumented replay every logged second matched the plain candidate through 15,800 s. From 15,300 s to the peak, physical energy rose from 0.97893 to 1.62857 of release. Far-end map assignments on those frames **removed** 0.770 energy units in total. Position repair contributed less than 0.00002 units net. Completed steps with contact rows and no far-end map added 26.121 units, contact-free steps lost 18.907 and mapped steps added 1.407. [All 600 s windows](../data/current-cradle/windows.csv) · [Global sampled extrema](../data/current-cradle/eight-hours.csv)

For the rise to the peak, the impulse-work probe also separated the individual PGS row classes before the map. Each accumulated impulse was dotted with its row’s mean pre-force and post-PGS anchor velocity difference. This measures work on the finite-step diagnostic H* = E + (h/2) Σ m g·v. Over those 494 s, **contact rows added 9.8722 energy units and rod rows removed 1.4888**. The signed sum of 8.3834 differs from the independent solver-velocity measurement by 0.00002 energy units over the interval. Summing the absolute residuals of the individual measurements gives 0.01176 units. This implicates the coupled contact impulses in the excursion. It does not show the same error for an isolated central pair. [Impulse work during the rise](../data/current-cradle/peak-impulse-work.csv)

The combination reduced maximum absolute energy error in every one of the twelve 600 s release/rate comparisons. In that grid, the combined build’s standard 120 Hz trace stayed within 0.9921–1.0063. At 60 Hz the 0.4-unit release ended at 1.4468. At 30 Hz the 3.8-unit release reached 1.9490. Stock itself reached 238.815 at 30 Hz and a 1.5-unit release. These are single trajectories with extrema sampled every 15 steps. They characterize failures at those settings and establish no bound between samples or across processes. [All four builds, four releases and three rates](../data/current-cradle/releases.csv)

## Whole-step runtime

Intel Core i9-9900KF, release single-threaded WASM SIMD, Emscripten 5.0.1, headless Chrome 157.0.8103.78. Stock and candidate modules shared a page. Each comparison used two fresh browser sessions, each with 12 paired repetitions and alternating build order. Standard timings warm 120 steps and time 256 steps in a fresh world. The warmed cradle uses 1,200 and 4,096 respectively. Absolute times below are separate medians in µs per whole world step. Percentage and interquartile range are computed from the within-pair changes.

| Workload, combined build | Stock µs | Candidate µs | Paired median | Middle 50% |
|---|---:|---:|---:|---:|
| Warmed five-bob cradle | 7.00 | 5.88 | −16.8% | −18.5% to −13.5% |
| 256 fixed-to-dynamic rods | 279.39 | 240.95 | −9.7% | −17.4% to −0.02% |
| 256 dynamic-to-dynamic rods | 252.88 | 220.23 | −11.3% | −16.7% to −1.6% |
| 256-box pile | 284.07 | 279.87 | +1.7% | −4.9% to +6.9% |
| 32 identical simultaneous cradle launches | 1,461.72 | 1,447.34 | −1.7% | −8.7% to +5.3% |
| 256 identical pair impacts | 1,323.28 | 1,360.16 | +1.8% | −4.3% to +8.7% |

Each matched first-impact observation averages one whole step in each of 16 freshly constructed worlds and excludes construction. The suspended-group control verifies the far-end velocity in every group after timing. The repeated wall/pair workload also recorded 4,096 horizontal velocity changes and retained 100% of initial horizontal KE in both builds. The matched controls show timing scatter around parity. The warmed cradle improvement includes trajectory-dependent work as well as removed scans. The evidence gives a fidelity reason to withhold the patch even where it ran faster. [Individual candidates and all workloads](../data/current-cradle/browser-summary.csv) · [Paired repeats](../data/current-cradle/browser-repeats.csv) · [Activity replay](../data/current-cradle/impact-activity.csv)

## Reproduction and publication decision

From a checkout containing these study files and the Highway submodule, supply a fresh output path. The runner extracts the pinned engine, applies the study patches, uses GCC C++17 at -O2 for the native meters, and uses the project Makefile for native tests and both release WASM modules in each comparison. It requires GoogleTest, Emscripten, Python 3 and Chrome. Raw trajectories, stage logs, test output, browser JSON and reduced CSVs stay under that path.

```bash
bash studies/kinematic_restitution_balancing/exploratory/current-cradle/reproduce.sh /tmp/cradle-replay
```

Native `make test` passed 297/297 on stock and 301/301 on the combined build. The focused joint/contact scalar-SIMD and moving-frame tests passed 16/16 and 17/17 respectively. The additional free-path study gtest failed on stock and passed on the combination. Its assertions target momentum and kinetic energy. The disagreement in output contact ordering is recorded above.

Retain the paper’s historical cradle figure as a same-engine KRB ablation. Its smaller KRB-on offset measures the coupled system, including a dissipative rod integration and an impact rule that can reissue old solver-stage energy. It cannot establish conservation by the rod or isolate the work of either KRB component. The caption and limitations now identify the cache sampling point and distinguish completion energy from launch budgeting. The observed transition time remains descriptive.
