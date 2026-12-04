# Finite-step energy audit

The reference checkout is `f61365025bb7c8e1f9587971ad9294b8124ae724`. The historical paper datasets use an earlier engine. This series uses fresh native builds and stock solver iteration counts. The experimental variants ran in isolated copies. Native energy runs used GCC 13.3.0 with SSE2 and the multithread-capable build. The endpoint of interest is physical mechanical energy, including spin. Length error, constraint response, phase, sleep, and step time are independent quality measures.

The accepted engine fixes the central two-body impulse and preserves spin during free swing. The standard cradle still finishes 6.28% high after eight simulated hours. A separate rod-target and group-transfer experiment nearly eliminated free-orbit damping, but produced a 62.9% energy excess during the eight-hour cradle. Its source remains in the study. The sections below give the work attribution, the acceptance decision, and the matched browser timings.

## Controls

The paper's five-bob cradle couples swing, impact, and position stabilization. Removing four bobs isolates the swing. At 60 Hz the single bob retained 0.127897 of its release energy after 600 s. The five bobs retained 1.05137. A 0.4-unit release on the same four-unit rod retained 0.263737. Halving the step on the original single bob gave 0.236900 at the same time. The stock native suite passed 260/260.

On the first step, a resting bob released three units sideways has tangential acceleration 7.35. A full kick followed by end-velocity drift loses half the mass times the squared velocity increment, or 0.007503 energy units. The measured first-step ratio of 0.999435 agrees. Before each free-flight position update, the stock engine also overwrites a fixed-rod body's velocity with its projection onto the current tangent and zeros spin. A rod anchored at the center has no moment arm with which to change spin.

The rod controls in `../log-rod-energy.cpp` sample every step in double precision from native float state. The off-center control starts with a translating bob and zero spin. The five-link chain alternates mass 10 and 1. Sphere contacts are disabled in these rod controls. The paper's original scenes retain collisions. Relative potential is referred to the hanging configuration. An excessively stretched chain can have negative potential in that convention. Period is measured from downward crossings of x=0 for a single central fixed rod.

## Isolating the operators

| Change from stock | One bob at 600 s | Five bobs at 600 s |
|---|---:|---:|
| Stock | 0.127897 | 1.05137 |
| Use the group's instantaneous post-PGS kinetic energy in the far-end map | 0.127897 | 0.546572 |
| Remove the free-bob tangent overwrite | -0.008491 | 0.884924 |
| Remove the overwrite and predict radial chord speed from tangential motion | 1.00560 | 231.106 |
| Same chord, post-PGS group budget | 1.00560 | 1.06920 |
| Same chord, pre-PGS tangential group budget | 1.00560 | 0.996011 |

The last row ended at 0.944427 after eight hours. The 600 s endpoint alone would have overstated its accuracy. At 120 Hz the five-link chain and eccentric rotor exposed failures that the single pendulum missed. The chord approximation is a half-step radial speed of approximately `dt * vt² / (2 * radius)`. An exact circular square root for the prescribed tangent speed changes little at resolved speeds. Updating the curvature inside every PGS sweep improved the two-link case but left substantial error in the five-link case.

## Discrete impulse work

For constant gravity and kick–drift integration, define the diagnostic quantity
`H* = K + U + (dt/2) Σ m g·v`. Free flight preserves this quantity in real arithmetic. The difference between H* and physical energy varies over the swing. For positions advanced by solved velocity and impulses Λ applied through rows J, the change in H* is `Σ Λ J(v_old + v_new)/2`, plus the potential change of any subsequent position corrections. This follows by expanding the difference of squared velocities. It assumes fixed mass/inertia and no dissipative or driven work. Translation and spin both enter the impulse-work term.

A rigid rod can request zero work by targeting `J v_new = -J v_old`. A radial kick into a stationary rod reveals the defect of unqualified reflection: it can reverse inadmissible velocity and turn a rod into an elastic stop. Also, measuring the incoming velocity after other rows have applied their cached impulses breaks the work identity. Reading all incoming velocities before warm starting made the eccentric free rotor conserve kinetic energy to the precision of this experiment. Reusing partially warmed state blew up a two-link control. Blindly adding a Baumgarte velocity to the reflection was unstable.

The change in the rod Jacobian provides a local bound on the component attributable to rotation. Let `u = J_now v_old`, `p = J_previous v_old`, with angular terms from both anchors. Subtracting `clamp(p,min(0,u),max(0,u))` from u retains only radial speed newly exposed by the turning row. A stationary row removes a pure axial kick. Historical normals and anchor offsets already exist in each joint.

## Contact controls

An extra evaluation of the post-tax overlap predictor, use of the realized rounded force kick, and a normal-speed correction derived from H* gave identical logged high-rate enclosure results to stock at 30, 60, and 120 Hz over 600 s. These null results describe those scenes. They do not establish equality for arbitrary penetrating impacts.

A matched midpoint drift for constant gravity and shifted elastic launch greatly reduced instantaneous physical energy error in the isolated floor and enclosure at 60 Hz. The enclosure finished at 0.999495 and its maximum observed ratio was 1.00000. The stock envelope in the same run was 0.672637–1.32680. The global midpoint candidate failed 18 of 260 engine tests, including stack support, sleep, suspension, tunneling and basic step kinematics. Midpoint displacement of a supported body requires the continuous support reaction as well as gravity; subtracting half the external kick from drift alone moves a stationary support. This is an integrator research result.

## Impact and position attribution

For an equal-mass path, a diagnostic transfer permuted the force-centered pre-impact tangent components and reflected each incoming radial component. That transfer preserves H* algebraically in isolation. Over 3,600 s, the 1,754 mapped frames had a cumulative change of -0.657697 initial energies. Independently metering the subsequent position pass on those frames gave -8.72912 energy units, or -0.65773 initial energies. The match locates the error after the transfer in this variant. On the other frames contact impulses, joint impulses, and position repair did different amounts of work; the three populations must be measured independently. Reusing a historical peak can hide losses at these later stages.

The final experimental rod target measures the previous residual **including the previous bias**, so the bound above uses `p = J_previous v_old + bias_previous`. It is zero on the first step. Outside the length slop, the stronger correction in the direction of repair wins over the reflected component. Using the sum instead produced unstable feedback. No extra velocity or position iterations were used.

For a centered rod with a fixed pivot the experimental transfer addresses the position work directly. Write `h` for the substep, `f` for its external velocity increment, `r` for the pivot-to-center displacement, and `u = v_launch − f/2`. An equal-mass transfer supplies the donor's instantaneous squared speed in these centered coordinates. A feasible launch satisfies both `u·u = s²` and `|r + hf/2 + hu|² = L²`. Subtracting the equations fixes one component of u. The sign of the remaining component follows the incoming direction. When the circles do not intersect, the construction takes the closest reachable length at the specified speed. At one hour the net change on mapped frames fell to −0.0000050 release energies in this diagnostic. Errors on other frames remained. The full experimental implementation and its regression tests are preserved in the [patch against the reference checkout](../exploratory/finite-step-rod-transfer.patch).

## Performance and quality decision

**Retained in the engine.** The free-swing tangent projection now preserves angular velocity. A centered rod has zero lever arm. With gravity, damping and contacts disabled, the stock bob lost 100% of independent spin energy on its first step. The fix preserved it on every sampled step for 600 s at 30, 60 and 120 Hz. It removes one store and requires no new state. The separate far-end transfer still erases spin on mapped group impacts. Eccentric joint impulses still change angular momentum through the joint solver.

The two-body transfer previously sent both incoming normal speeds into one body. For unit masses with speeds +3 and −1, that prescription produces 0 and +2. Momentum is 2 in either case, but kinetic energy falls from 5 to 2. For an elastic central collision the normal impulse is `2(u₀−u₁)/(im₀+im₁)`. Equal masses exchange speeds, giving −1 and +3 with energy 5. Adding a common velocity to the setup adds that velocity to each output. The regression checks three such frames. The pair map now leaves eccentric impacts and islands with additional contacts to PGS, observes the low-speed restitution threshold, and the chain maps respect the world's restitution switch. The existing mixed rod/free impact regression still exercises joint reprojection. This change replaces a potential square root with a division, adds fixed-cost eligibility checks in the existing dispatch, and introduces no allocation, traversal, iteration or substep.

**Experimental only.** The bounded rod reflection and circle transfer passed all 265 tests in their native suite. The 600 s free-orbit test at 60 Hz went from 97.53% energy loss to a maximum absolute error of 0.000591%. Its measured period went from 11.718 s to 3.14277 s against the analytic π seconds. In the 0.85-radian gravity swing, the candidate's largest physical-energy deviation was 1.254%, its mean signed error was +0.00144%, and its maximum relative length error was 0.01196%. Physical energy oscillates through the swing even with nearly zero signed mean. The 120 Hz five-link chain with alternating masses exposed a regression. Maximum energy error increased from 2.85% to 8.85%, and maximum length error from 0.877% to 1.915%. A fast, short rod at 30 Hz still lost 86.9% of its energy.

The five-bob release grid gave encouraging results at 120 Hz, especially for the standard three-unit release (sampled range 0.9921–1.0063). At 30 Hz and a 3.8-unit release, the candidate reached 1.949 times its initial energy. The stock build reached 106.58 in the same case. At 60 Hz the small 0.4-unit release still gained 44.7% at 600 s. Relative error is particularly sensitive here because the release energy is small. Negative stock ratios in the CSV reflect the hanging-height potential reference and violated constraints. They are not negative kinetic energies.

| Eight simulated hours, 60 Hz | Stock range | Experimental range | Stock end | Experimental end |
|---|---:|---:|---:|---:|
| Five-bob cradle | 0.9353–1.0907 | 0.9224–1.6286 | 1.06281 | 1.03853 |
| Floor bounce | 0.9877–1.0135 | 0.9877–1.0135 | 1.00314 | 1.00314 |
| Enclosure | 0.6585–1.3268 | 0.6585–1.3268 | 1.05064 | 1.05064 |

![Physical energy throughout eight hours for stock, accepted and experimental builds](../figures/finite-step-cradle.png)

The two spin erasures needed separate experiments. Removing both while retaining the historical group transfer produced a peak of 886.625 at 30 Hz and a 1.5-unit release. Removing the erasure from free-swing tangent projection alone reduced that peak to 238.815. In 24 fresh processes with the same inputs, stock peaked between 222.719 and 264.093 (median 222.719), projection-only peaked at 238.815 in all 24, and removing both peaked at 886.625 in all 24. The full experimental rod and instantaneous transfer peaked at 1.06657 in all 24. The large stock and projection-only errors are a failure of the under-resolved cradle. The accepted change preserves spin during free swing and leaves the mapped-impulse spin issue open. These measurements justify treating the two fixes independently. The `pair_only` control retains both stock spin erasures. [Independent-launch results](../data/finite-step-audit/repeatability.csv)

The accepted engine matched all three stock eight-hour traces at every logged sample in this comparison. The cradle ended at 1.06281, with a final 600-second mean of 1.05227. Its original long-run bias remains. All twelve accepted release/rate controls are in the release grid, including the unstable 30 Hz cases. Five native regressions cover independent free spin, moving-frame exchange, eccentric impact torque, disabled restitution, and differential acceleration. The standard native suite also exercises mixed rod/free impact, sleeping, suspension, piles, and scalar/SSE2 parity.

The candidate reached its cradle maximum at 15,794 s. Its final 600 one-second samples averaged 1.00033. Both that mean and the final endpoint miss the excursion. Given the measured chain and cradle regressions, the rod and group-transfer replacement stays in the study. The production changes do not eliminate historical-peak injection or single-bob orbital decay.

## Other attempts and stopping criterion

- **Roundoff.** Compensated position accumulation slightly improved the enclosure's last-600-s mean (0.98185 versus 0.98059 stock). Compensated velocity made it worse (0.96826), as did compensating both (0.96908). Keeping the small incremental normal impulse directly, instead of reconstructing it by subtracting two rounded accumulated impulses, moved the floor's final mean from 1.00114 to 1.00002, but worsened the enclosure mean to 0.97863 and broke the resting-pile bitwise regression. Extra state or a special rounding path had no consistent benefit across the controls.
- **Joint geometry.** Chord prediction, exact-circle normal speed, reflected incoming velocity, a previous-row residual bound, warm-start ablations and within-sweep curvature updates distinguished the single-rod damping mechanism from violations in a chain. Hard clipping and rigidly enforcing the velocity reflection made length repair or axial-kick response worse. The candidate retained the existing position solver and used the incoming-residual bound for that reason.
- **Coupled impacts.** Re-evaluating elastic local approach on each existing PGS sweep gave a one-hour cradle endpoint of 0.9764 with the group transfer and 0.0711 with the extended transfer disabled. Requiring signed approach on the suspended extended group gave 0.2711 at eight hours. These experiments could not replace the existing group handling while maintaining the transfer. A one-hour success did not predict an eight-hour success.
- **What is fundamental.** Even in uninterrupted free fall, a full velocity kick followed by end-velocity drift gives a one-step physical-energy error of `−m|g|²h²/2` in exact arithmetic. No contact or rod row executes there. For multiple constraints, changing one impulse changes other rows' velocities wherever their Jacobians share a degree of freedom. The discrete work then depends on the final coupled velocities as well as the later position corrections. A scalar local pre-solve tax cannot guarantee the exact final physical energy of every scene under these conditions. Isolated elastic exchange can be exact in real arithmetic. The remaining error in this implementation includes discretization, coupling, projection and float arithmetic. The evidence supplies no justification for a second solve or a global energy correction. Sleep and net throughput gains from such a change have not been demonstrated.

## Reproduction and evidence

Use the revision at the top for the stock comparison. For the experimental build apply the saved patch to that revision in a separate checkout. For the accepted build use the working engine containing the spin and pair fixes. Use the **same** current study harness in all three checkouts. The rod trajectory meter samples every step. The release grid samples every 15 steps and the eight-hour control samples every 60 steps. Sampled extrema can miss between-sample peaks. Period is an average over completed downward crossings. The runs use fixed initial conditions. Separate native processes occasionally selected different long-horizon trajectories in the under-resolved cradle. The independent-launch repetitions below measure that variability.

From each checkout root with the current study sources in place, the following commands reproduce representative runs with the native study optimization level.

```bash
study=studies/kinematic_restitution_balancing
src=(cpp/src/*.cpp cpp/src/world/*.cpp cpp/src/world/island/*.cpp cpp/src/solvers/*.cpp cpp/src/nav/*.cpp)
flags=(-std=c++17 -O2 -DGEARBOX_MT -pthread -Icpp/include -Ithird_party/highway)
g++ "${flags[@]}" "${src[@]}" "$study/log-energy.cpp" -o /tmp/krb-energy
g++ "${flags[@]}" "${src[@]}" "$study/log-rod-energy.cpp" -o /tmp/krb-rods
/tmp/krb-rods 600 > /tmp/rods.csv
/tmp/krb-energy --scene all --seconds 28800 --sample-every 60 --out /tmp/krb-eight-hours
/tmp/krb-energy --scene cradle --seconds 600 --hz 30 --release-x 0.4 --balls 5 --sample-every 15 --out /tmp/krb-small
```

The [rod controls](../data/finite-step-audit/rods.csv), [cradle release grid](../data/finite-step-audit/cradle-releases.csv), and [eight-hour comparisons](../data/finite-step-audit/eight-hours.csv) include regressions as well as improvements. The `end`, `min` and `max` fields in the cradle and long-run files are physical energy divided by release energy. Rod fields labeled error instead use `(E−E₀)/E₀`. The last-600-sample column spans 600 seconds only in the one-second runs.

## Browser cost

Release single-threaded WASM SIMD, Emscripten 5.0.1, headless Chrome on an Intel i9-9900KF. Stock and each comparison module ran in the same page. For each scene the harness alternated build order over 12 paired repetitions, initialized a fresh world, warmed 120 steps, and measured 256 whole steps. One additional test timed first impacts in identically initialized worlds with 256 incoming pairs, excluding construction. Each of its 12 measurements averages 16 fresh worlds. Two independent browser sessions per final build give 24 paired samples per scene. In the second session a longer cradle timing followed all other measurements, with 1,200 warm-up and 4,096 timed steps across 12 pairs. The table gives the median within-pair percentage change. Separate medians of absolute times need not have the same ratio. This is a one-machine experiment with timing scatter and trajectory differences.

| Workload | Accepted change | Experimental rod and transfer |
|---|---:|---:|
| Five-bob cradle, short interval | +14.2% | +5.0% |
| Five-bob cradle, warmed long interval | −6.3% | −14.0% |
| 256 fixed-to-dynamic rods | −3.4% | −12.8% |
| 256 dynamic-to-dynamic rods | −2.6% | −8.2% |
| 256 pins | −1.0% | −4.7% |
| 256 springs | −1.3% | −3.0% |
| 256-box pile | −0.4% | +0.2% |
| 512 free bodies | +0.3% | +4.1% |
| Repeated pair and wall impacts | +23.9% | +36.0% |
| Identical first impacts | −25.0% | +13.4% |

The repeated-impact workload distinguishes arithmetic cost from the cost of continuing motion. Stock ended with 20% of initial horizontal kinetic energy. Both corrected versions ended with 100%. A separate replay counted 2,048 changes in body horizontal velocity above 0.0001 during the measured steps for stock and 4,096 after the correction. These are changes in velocity, not a narrow-phase contact counter. Even when sleep is disabled, energy loss can reduce subsequent collision work.

Before mitigation the accepted physics ran 14.1% slower on matched first impacts and 37.6% slower over repeated impacts. A one-contact island already supplies both endpoints. The accepted implementation bypasses path-graph construction there, reuses the separation speed computed by contact pre-solve (including force compensation), and skips the extended graph when disconnected single-edge islands have no rods. Both shortcuts use existing island metadata. The matched first-impact result moved to 25.0% faster. The middle two thirds of paired observations ran 20.5% to 31.0% faster. The repeated-impact workload took 23.9% longer with twice as many observed velocity changes. In the longer warmed cradle measurement, stock took 7.3 µs per step and the accepted engine took 6.9 µs. These timings apply to this host and these workloads.

The experimental rod correction has constant setup work per positive-length rod, plus a square root per participating recipient in the **existing** path transfer (linear in group membership). It removes two stock scans. The benchmark gives no evidence that this arithmetic requires another sweep. The energy and constraint excursions prevented adoption even where timing improved.

Build the ST release in each checkout using the normal Makefile, then serve the two directories under `baseline/` and `candidate/` from one parent:

```bash
make BUILD_DIR=/tmp/krb-browser/candidate /tmp/krb-browser/candidate/gearbox-module-st.js
# Run the analogous command in the stock checkout with BUILD_DIR and target under baseline/.
python3 studies/kinematic_restitution_balancing/run-browser.py /tmp/krb-browser --benchmark studies/kinematic_restitution_balancing/browser-finite-step.js
```

[Per-repeat timings](../data/finite-step-audit/browser-timing.csv) · [Timing summary and spread](../data/finite-step-audit/browser-timing-summary.csv) · [Impact activity](../data/finite-step-audit/browser-activity.csv)
