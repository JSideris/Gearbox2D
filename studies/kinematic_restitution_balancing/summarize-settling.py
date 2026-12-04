"""Summarize paired WASM runs. Times to sleep have one-second resolution."""
import csv
from itertools import groupby
from pathlib import Path
from statistics import median

data = Path(__file__).parent / "data" / "settling"
print("Historical pre-fix capture (0bfd117). See data/settling/README.md for the corrected-engine rerun.")
for filename in ("density-e0.1-sleep1", "stacks", "stacks-e0-sleep1", "stacks-e0.3-sleep0"):
    with (data / (filename + ".csv")).open() as handle:
        rows = list(csv.DictReader(handle))
    n = 500 if rows[0]["scene"] == "density" else 40
    stats = {}
    for (seed, krb), run in groupby(rows, lambda row: (row["seed"], int(row["krb"]))):
        run = list(run)
        last = run[-1]
        # First sample in the final unbroken run of all-asleep samples.
        awake = [int(row["second"]) for row in run if int(row["sleeping"]) < n]
        full = awake[-1] + 1 if int(last["sleeping"]) == n else None
        stats[seed, krb] = (full, int(last["awake_body_steps"]),
                            sum(float(row["step_ms"]) for row in run),
                            float(last["rms_speed"]), float(last["mean_height"]),
                            float(last["max_floor_overlap"]))
        assert all(int(row["escaped"]) == 0 for row in run)
    print(filename)
    for mode in (1, 0):
        values = [s for (_, k), s in stats.items() if k == mode]
        times = [s[0] for s in values if s[0] is not None]
        print(f"  KRB={mode}: {len(times)}/{len(values)} fully asleep; seconds {times}; "
              f"terminal medians (awake body-steps, total ms, RMS speed, COM height, floor overlap):",
              *(round(median(s[i] for s in values), 6) for i in range(1, 6)))
    reductions = [1 - on[1] / stats[seed, 0][1] for (seed, k), on in stats.items() if k]
    print("  paired awake-body-step reduction (min, median, max):",
          *(round(f(reductions), 4) for f in (min, median, max)))

with (data / "density-timing.csv").open() as handle:
    times = {(r["seed"], r["repeat"], int(r["krb"])): float(r["total_step_ms"])
             for r in csv.DictReader(handle)}
pairs = [times[s, r, 0] / on for (s, r, k), on in times.items() if k]
print("Uninstrumented High Density, paired off/on elapsed-time ratios (min, median, max):",
      *(round(f(pairs), 3) for f in (min, median, max)))
for k in (1, 0):
    print("  KRB", k, "median ms for 1800 steps:", median(t for (_, _, mode), t in times.items() if mode == k))
