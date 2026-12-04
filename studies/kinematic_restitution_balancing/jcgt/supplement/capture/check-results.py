"""Validate sampling and print statistics from repository or supplement CSVs."""
import csv
import math
import sys
from pathlib import Path
from statistics import mean

root = Path(sys.argv[1])
a = root / "dataset-a" if (root / "dataset-a").exists() else root
b = root / "dataset-b" if (root / "dataset-b").exists() else root


def read(path):
    with path.open() as f:
        return list(csv.DictReader(line for line in f if not line.startswith("#")))


def series(rows, key, count, stride=1, time="t_s"):
    assert len(rows) == count, (key, len(rows), count)
    assert all(abs(float(r[time]) - i * stride) < 0.001 for i, r in enumerate(rows))
    values = [float(r[key]) for r in rows]
    assert all(map(math.isfinite, values))
    return values


def report(path, count, stride, width):
    rows = read(path)
    x = series(rows, "e_over_e0", count, stride)
    assert x[0] == 1
    print(path.name, "min/max/end", min(x), max(x), x[-1])
    w = [mean(x[i:i+width]) for i in range(0, len(x)-width, width)]
    if w:
        print("  window min/max/first/last", min(w), max(w), w[0], w[-1])
    if stride < 1:
        print("  maximum height", max(float(r["peak_height"]) for r in rows))
    return x


for scene in ("floor-bounce", "cradle", "bounce-circle"):
    for mode in ("krb", "nokrb"):
        name = f"{scene}-{mode}.csv"
        escaped = name == "bounce-circle-nokrb.csv"
        x = report(a/name, 3 if escaped else 601, 1, 60)
        if escaped:
            assert "escaped_at_step=161 " in (a/name).read_text()
        if scene == "floor-bounce":
            assert report(root/"controls"/name, 36001, 1/60, 3600)[::60] == x
        if scene == "cradle":
            report(root/"controls"/name, 601, 1, 60)
    if scene != "floor-bounce":
        report(root/"dataset-c"/f"{scene}-krb.csv", 2881, 10, 60)
    if scene != "bounce-circle":
        key = "newtons-cradle" if scene == "cradle" else scene
        rows = read(b/f"dataset-b-{key}-600s.csv")
        for engine in ("gearbox2d", "matterjs", "p2js", "box2dwasm"):
            subset = [r for r in rows if r["engine"] == engine]
            print(key, engine, series(subset, "e_over_e0", 601)[-1])

for mode in ("krb", "nokrb"):
    lift = series(read(root/"controls"/f"resting-lift-{mode}.csv"), "total_J", 181, time="step")
    stack = series(read(root/"controls"/f"loaded-control-{mode}.csv"), "above_release_J", 61, time="step")
    print(mode, "lift J", lift[1]-lift[0], "stack peak J and step", max(stack), stack.index(max(stack)))
    rows = read(root/"timing"/f"timing-summary-{mode}.csv")
    for scene in ("floor-bounce", "bounce-circle", "cradle", "large-stack"):
        x = series([r for r in rows if r["scene"] == scene], "mean_ms", 3, time="repeat")
        print(mode, scene, "ms min/mean/max", min(x), mean(x), max(x))
