# Gearbox2D — agent notes

Web-first 2D rigid-body engine for **fast, high-fidelity, realtime games**. Not NASA. Performance is a first-class constraint: stay in a single-pass sequential-impulse / PGS pipeline (WASM, fixed iteration counts, SIMD where it already exists).

Fidelity here means **no fake energy, no scene-specific silencing of constraints**, and rules that apply to a whole constraint class. It does **not** mean a new solver family (XPBD, TGS, extra position-solver stacks) unless that is an explicit, measured project.

Kinematic Restitution Balancing (KRB) is the template: a cheap analytic correction that applies to every contact/joint of that class. Read `studies/kinematic_restitution_balancing/KRB_Whitepaper.md` before changing restitution, bias, or force-velocity.

## Non-goals

- Global energy invariants or variational integrators
- Per-demo solver modes (`if (example === "motorcycle")`)
- Passing one gtest by starving another constraint class
- “Just damp it” as a substitute for a model (see also future aerodynamics vs `linearDamping`)

## Solver policy

- **Contacts** are hard unilateral constraints. **Soft springs** (`frequencyHz > 0`) are CFM / Baumgarte+gamma in velocity space. A mouse joint is a spring to a kinematic/fixed body, not a new solver.
- Do **not** add island-wide or scene-wide weaken/kill switches for springs (or any joint) because *some* contact in the island overlaps. That glued sandbox grabs and pancaked suspension.
- Do **not** reuse `MAX_POSITION_CORRECTION`, `PENETRATION_SLOP`, or other *length* constants as force or impulse caps. Wrong units, global blast radius.
- PGS **order is a bias**, not physics. The velocity loop currently solves joints/springs, then contacts, then springs again so contacts-last does not fully cancel bilateral springs. Treat that as interleave, not “springs always win.” Do not add `if (motorcycle)` next to it. Do not reintroduce contacts-always-last without a spring turn.
- Position correction and `BAUMGARTE_FACTOR` still exist. KRB **taxes** the energy of that displacement; it does not mean “delete stabilization.” Do not add more velocity bias to hide a bug. Do not rip out position correction without replacing the energy story.
- `constants.h` solver knobs are hand-tuned. Do not retune them to pass one test or one showcase.

## Engine vs examples

Showcases (motorcycle, sandbox, clockwork) are **models**. If the bike wheelies or bottoms, retune that scene (mass, rest length, `frequencyHz`, torque, wheel inertia). If sandbox junk will not extract, reproduce with a **minimal gtest** (see `cpp/tests/regression_pile_extraction_tests.cpp`), then fix the engine.

A bug that only appears in a demo is not a license to special-case the island solver.

## Tests

State an **invariant**, not a frozen hack:

- Good: packed 3 Hz mouse pull still displaces; resting `e = 1` bounce does not gain energy; SIMD lane matches scalar.
- Bad: “impulse equals `MAX_POSITION_CORRECTION`” (that enshrined spring-weaken).

When you touch contacts, springs, islands, or KRB:

- Run native `make test` (or the focused suite you changed).
- Keep SIMD/scalar parity (`cpp/tests/joint-simd-parity_tests.cpp`). A fix that lives in only one path is invalid.
- Add a regression that would fail if the old special case came back.

Failing motorcycle **throttle** penetration tests are not a reason to cap every dynamic spring. Failing distance-joint gtests when examples look fine: investigate, do not “fix” by loosening unrelated constraints.

## Forbidden (by name)

- Gate inner-loop behavior on island overlap, showcase key, or body name
- Skip `solvePosition` or zero a constraint “because it fights terrain”
- Raise `velocityIterations` / substeps to hide one scene
- Change default friction / restitution / mass to paper over stacking
- Leave diagnostic flags or commented “Test C/D” policy in production
- Scalar-only or SIMD-only constraint math

## Workflow

1. Minimal repro in a gtest when the bug is engine-level.
2. Prefer one rule for all springs, all contacts, all mouse joints.
3. If an example still looks wrong after a correct engine change, calibrate the example.
4. Performance: no extra passes over the world unless measured and justified; do not regress the single-pass SI profile KRB is built for.

Later work (aerodynamics replacing linear drag, less Baumgarte) must follow the same bar: general, cheap, tested — not a showcase patch.

## Research policy v2.0

Apply these rules to new and resumed research, including delegated work. They supersede conflicting older local guidance. Keep private records in verified ignored study paths. Never force-add them or edit the frozen KRB paper as part of a campaign.

For directed work, run the specified experiments through their completion criteria without default time boxes or batch renewals. Respect explicit limits, pauses, scientific stopping rules and genuine blockers. Bound open-ended exploration by questions, runs or decision cycles, using time boxes only when useful. Monitor progress during long runs and investigate stalled jobs promptly.

### Before measuring outcomes

1. Freeze the standing pass rule from the applicable `METHODS.md` as primary. If the file is missing, recover and record the existing rule there. If no rule exists, establish one prospectively and identify it as new. In a dated `PREREG.md`, freeze cases, hypotheses, controls, output matching, tolerances, resource limits and stopping criteria. Only an explicitly justified stricter rule may replace the primary rule. Always report the standing result alongside it. Label retrospective analyses and protect independent cases from tuning.
2. Evaluate pass rules against an output-matched blind or control envelope on the same cases. Specify the useful output to match and its tolerance. A no-motion floor is never the pass baseline. Report unmatched cases and withhold a pass where the comparison is missing.
3. Assert at module import that primary arm names are disjoint from all control and envelope arm names. Include a unit test that introduces a collision and verifies that import fails.
4. Before each compute-capped stage, run one pilot per unit type and log its measured cost in the cap's units. Account for pilot work and reserve in-flight costs. Admit work only when `used + measured_unit_cost <= cap` using the next unit’s type and total stage usage. Never substitute a fixed estimate. Report unfinished work when the cap binds.
5. On a shared machine, run one active research row at a time with at most four concurrent worker processes across all jobs. Set BLAS and OpenMP threads to one before launch. Check `ps` after every stage and reconcile leftover workers before continuing.

### Evaluation and reporting

- Guard physical invariants and meaningful motion. Inspect full trajectories, first divergences and reference convergence. Time clean builds with warmed, paired, alternating runs and identical-binary noise controls. Keep non-dominated trade-offs after hard gates. Assess draft readiness separately from engine readiness.
- Before claiming independent replication across runs or seeds, compare the actual output bytes or their hashes, excluding run labels, timestamps and other metadata. Investigate identical outputs for inert seeds or deterministic replay. Record duplicates and do not count them as independent evidence.
- Include an evidence package in **every checkpoint and final report**. For each deciding claim give raw log paths, the output-matched blind or control comparison on the same cases, and per-step trajectory and pose capture status. Identify missing evidence explicitly. Without per-step trajectories, mark settling versus instability as **unverifiable**.
- Write checkpoints atomically and preserve prior evidence. Record revisions, hashes, commands, inputs, environment, job state, ownership, limitations and exact resume steps. Verify links and reconstruction inputs, retain failures and independently reproduce decisive checks before closing a question.
