"""Redraw the archived pre-fix figure from the paired WASM traces."""
import csv
from pathlib import Path
from statistics import median

import matplotlib.pyplot as plt

root = Path(__file__).resolve().parent
if root.name == "plots":  # Supplemental archive layout
    root = root.parent
fig, axes = plt.subplots(1, 2, figsize=(7.2, 2.7), layout="constrained")
fig.suptitle("Historical capture before solver and sleep fixes (0bfd117)", fontsize=11)
for ax, filename, title, bodies in zip(
    axes, ("density-e0.1-sleep1.csv", "stacks.csv"),
    ("500 circles in a bin · 6 layouts", "8 stacks of 5 boxes · 12 layouts"), (500, 40),
):
    with (root / "data" / "settling" / filename).open() as handle:
        rows = list(csv.DictReader(handle))
    for k, label, color in (("1", "KRB on", "#126867"), ("0", "KRB off", "#974211")):
        samples = [[int(r["sleeping"]) for r in rows if r["krb"] == k and int(r["second"]) == t]
                   for t in range(31)]
        ax.fill_between(range(31), list(map(min, samples)), list(map(max, samples)),
                        step="post", color=color, alpha=0.2, linewidth=0)
        ax.step(range(31), list(map(median, samples)), where="post", label=label,
                color=color, linewidth=1.8)
    ax.set(title=title, xlabel="Simulated time (s)", xlim=(0, 30), ylim=(-0.04*bodies, 1.06*bodies))
    ax.set_yticks(range(0, bodies + 1, 100 if bodies == 500 else 10))
    ax.grid(axis="y", alpha=0.2)
    ax.spines[["top", "right"]].set_visible(False)
axes[0].set_ylabel("Sleeping dynamic bodies")
axes[1].legend(loc="center right", frameon=False)
for fmt in ("pdf", "png"):
    fig.savefig(root / "figures" / ("fig-settling." + fmt), dpi=180)
