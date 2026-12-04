"""Reduce the native stage logs, sampled trajectories, and paired browser timings."""
import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path
from statistics import mean, median, quantiles

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("runs", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
runs, out = args.runs, args.output
out.mkdir(parents=True, exist_ok=True)


def save(name, rows):
    rows = list(rows)
    with (out / name).open("w") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def read_scene(name):
    path, = (runs / name).glob("cradle-*.csv")
    with path.open() as f:
        next(f)  # Configuration
        return list(csv.DictReader(f))


def ratios(name):
    return [float(r["e_over_e0"]) for r in read_scene(name)]


builds = ["stock", "rod", "transfer", "combined"]
long_rows, windows, cases = [], [], []
for build in [*builds, "off"]:
    directory = f"{build}-long" if build in ("stock", "off") else f"{build}-60-3-5-28800"
    values = ratios(directory)
    assert len(values) == 28801
    for end in range(600, len(values), 600):
        window = values[end - 599:end + 1]
        windows.append(dict(build=build, end_s=end, mean=mean(window), low=min(window), high=max(window)))
    means = [w["mean"] for w in windows if w["build"] == build]
    long_rows.append(dict(build=build, low=min(values), high=max(values), peak_s=values.index(max(values)),
                          end=values[-1], min_window_mean=min(means), max_window_mean=max(means),
                          final_window_mean=means[-1]))
    single = ratios("one" if build == "stock" else f"{build}-60-3-1-600")
    cases.append(dict(build=build, one_bob=single[-1], five_bobs=values[600]))
for build in ("rod-A", "rod-B", "rod-neither", "no-history", "current-ke"):
    cases.append(dict(build=build, one_bob=ratios(build+"-1")[-1], five_bobs=ratios(build+"-5")[-1]))
save("controls.csv", cases)
save("eight-hours.csv", long_rows)
save("windows.csv", windows)

grid = []
for build in builds:
    for hz in (30, 60, 120):
        for x in (0.4, 1.5, 3, 3.8):
            values = ratios(f"{build}-{hz}-{x}-5-600")
            assert len(values) == 1 + hz * 600 // 15
            grid.append(dict(build=build, hz=hz, release_x=x, low=min(values), high=max(values), end=values[-1]))
save("releases.csv", grid)
rod_rows = []
for build in ("stock", "combined"):
    with (runs / f"cycles-{build}.csv").open() as f:
        rod_rows.extend(dict(build=build, **row) for row in csv.DictReader(f))
save("rods.csv", rod_rows)

# Differences telescope from consecutive completed states. Solver-buffer snapshots
# use the current positions. A map delta is subtracted once from the solve interval.
ledger, events, examples = [], [], []
row_work = defaultdict(float)
for build, balls, trace in [("stock", 1, "1"), ("stock", 5, "5"), ("combined", 5, "combined")]:
    records, maps = {}, defaultdict(list)
    sums, counts = defaultdict(lambda: defaultdict(float)), defaultdict(int)
    with (runs / f"stages-{trace}.csv").open() as f:
        for tag, frame, *fields in csv.reader(f):
            step = int(frame)
            if tag == "rows":
                rod, contact, measured = map(float, fields)
                row_work["rod_work"] += rod
                row_work["contact_work"] += contact
                row_work["measured_work"] += measured
                row_work["abs_closure_residual_sum"] += abs(rod + contact - measured)
            elif tag == "record":
                body, value = fields
                records[int(body), float(value)] = step
            elif tag == "map":
                size, body, before, after, budget, peak = map(float, fields)
                maps[step].append(after - before)
                if build == "combined":
                    continue  # This build has no historical launch budget.
                events.append(dict(step=step, count=int(size), donor=int(body), pre_map_ke=before,
                                   post_map_ke=after, launch_budget=budget, stored_peak=peak,
                                   donor_peak_recorded_step=records.get((int(body), peak), "")))
            elif tag == "step":
                start, kicked, setup, mapped, snapped, drift, repaired, contacts = map(float, fields)
                group = "far_end_map" if step in maps else "contact_rows" if contacts else "no_contacts"
                segment = "0-600" if step <= 36000 else "15300-15794" if step <= 15794*60 else "15794-15800"
                bucket = (segment, group)
                map_work = sum(maps.get(step, []))
                row = dict(force=kicked-start, setup=setup-kicked, solve_other=mapped-setup-map_work,
                           far_end_map=map_work, tangent=snapped-mapped, drift=drift-snapped,
                           repair=repaired-drift, net=repaired-start)
                for key, work in row.items():
                    sums[bucket][key] += work
                counts[bucket] += 1
                if step in (1, 26, 64):
                    examples.append(dict(build=build, balls=balls, step=step, start=start, kicked=kicked, setup=setup,
                                         mapped=mapped, tangent=snapped, drift=drift, completed=repaired))
    assert sum(counts.values()) == (66000 if build == "combined" else 36000)
    for (segment, group), totals in sums.items():
        assert abs(sum(v for k,v in totals.items() if k != "net") - totals["net"]) < 1e-7
        ledger.append(dict(build=build, balls=balls, interval_s=segment, frames=group,
                           count=counts[segment, group], **totals))
save("ledger.csv", ledger)
save("stage-examples.csv", examples)
save("far-end-events.csv", events)
save("peak-impulse-work.csv", [dict(start_s=15300, end_s=15794, **row_work)])
instrumented = ratios("combo-instrumented")
assert instrumented == ratios("combined-60-3-5-28800")[:len(instrumented)]

raw, summary, activity = [], [], []
for build in ("rod", "transfer", "combined"):
    paired = defaultdict(dict)
    for session in (1, 2):
        path = runs / f"browser-{build}-{session}.json"
        result = json.loads(path.read_text())
        for row in result["rows"]:
            scene, repeat, module = row["scene"], row["repeat"], row["build"]
            us = 1000 * row["ms"]
            raw.append(dict(candidate=build, session=session, scene=scene, repeat=repeat, module=module, us=us))
            paired[scene, session, repeat][module] = us
        for module, counters in result["activity"].items():
            activity.append(dict(candidate=build, session=session, module=module, **counters))
    for scene in sorted({key[0] for key in paired}):
        pairs = [p for k,p in paired.items() if k[0] == scene]
        changes = [100 * (p["candidate"]/p["baseline"]-1) for p in pairs]
        q1, _, q3 = quantiles(changes, n=4, method="inclusive")
        summary.append(dict(candidate=build, scene=scene, pairs=len(pairs),
                            baseline_us=median(p["baseline"] for p in pairs),
                            candidate_us=median(p["candidate"] for p in pairs),
                            median_pct=median(changes), q1_pct=q1, q3_pct=q3))
if raw:
    save("browser-repeats.csv", raw)
    save("browser-summary.csv", summary)
    save("impact-activity.csv", activity)
