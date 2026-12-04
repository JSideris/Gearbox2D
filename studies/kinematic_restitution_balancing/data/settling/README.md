# Reading the pile-settling captures

| Files | Measurement |
| --- | --- |
| `recheck-endpoints.csv`, `recheck-timing.csv` | November 26 rerun after the solver and sleep fixes. Each endpoint is the last sample at 30 simulated seconds. Timing rows cover 1800 steps each. Pair by seed and repeat before taking the median off/on ratio. |
| `face-traction.csv`, `face-traction-timing.csv` | Intermediate before/after measurements of the two-point friction change. [Study protocol](../../notes/face-traction.md) |
| All other CSVs in this directory | Historical pre-fix capture at `0bfd117`, including the original four-engine browser exports. The published paper withdrew the KRB sleep-speedup claim after retesting. [Original protocol and corrected results](../../notes/pile-sleep.md) |

The historical figures and `summarize-settling.py` use the pre-fix CSVs. For the later comparison of Gearbox2D, Box2D, Matter and p2, see the [load-path study](../../../pile-settling/load-paths.md).
