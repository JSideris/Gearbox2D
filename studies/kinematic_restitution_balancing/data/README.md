# KRB measurements for the Gearbox2D 1.0.0 candidate

The December 4, 2026 rerun uses engine and website sources at [0837a08](https://github.com/JSideris/Gearbox2D/tree/0837a08738ad6fa11941e34bf8633ceeb60915af). The public snapshot omits private studies and a source comment. Package metadata and study files changed for this candidate. No experimental solver changes enter these measurements. The revision identifies the engine independently of any release tag.

## Reading the traces

* A contains 600 s matched native runs at 60 Hz, sampled once per second. The disabled enclosure escapes at step 161. Its final comment is an event, with no measured energy at that instant.
* B contains fresh native rows and browser adapter outputs for the floor and cradle. The website meter uses translational kinetic energy. The native A/C meter includes rotation. Potential zeros depend on the scene. Compare like references. Engine defaults, joint implementations and platforms differ.
* C contains enabled runs from release through 28,800 s at ten-second intervals. Plot windows start at zero and exclude the right endpoint. The raw last sample is outside the final complete window.
* D lives in timing. Both optimized native binaries ran all four scenes, enabled first, three repeats per scene. Each row reports mean and p95 milliseconds for 1,000 steps following 100 warmup steps. Average the three means for the paper. Trajectories and active contacts can diverge. These are descriptive wall times.
* Controls include every completed floor step, a one-bob cradle, deliberate initial penetration, and a passive loaded stack. The latter two report joules directly. The floor column named peak_height is instantaneous height relative to release. Take its maximum for the sampled apex.
* The repository also retains earlier exploratory current-cradle, finite-step-audit and settling material. Those directories are historical and separate from the paper rerun.

## Reproduction

Use the repository's native build prerequisites, npm dependencies, Google Chrome and Python with Matplotlib. The capture used Linux x86-64, Intel Core i9-9900KF, GCC 13.3, Chrome 157 and Matplotlib 3.11.2. Native energy builds use the Makefile test flags without optimization. Timing uses the Makefile BENCH_FLAGS including -O3, -march=native and -mfma. Floating point, scheduling and browser versions can affect results.

From the repository root run the following in Bash. When reproducing from the zip, first copy its capture files into studies/kinematic_restitution_balancing/ in a clean checkout of the revision above. Install repository dependencies with npm ci. The commands write to a fresh temporary directory.

```bash
set -eu
s=studies/kinematic_restitution_balancing
d=$(mktemp -d)
mkdir -p "$d"/{controls,dataset-c,timing}
for mode in krb nokrb; do
  suffix=; disable=0
  if [ "$mode" = nokrb ]; then suffix=-nokrb; disable=1; fi
  make -B log-energy log-timing GEARBOX_DISABLE_KRB=$disable
  ./logEnergy$suffix --out "$d" --seconds 600
  ./logEnergy$suffix --out "$d/controls" --scene floor-bounce --seconds 600 --sample-every 1
  ./logEnergy$suffix --out "$d/controls" --scene cradle --balls 1 --seconds 600
  for name in resting-lift loaded-control; do
    make -B log-energy GEARBOX_DISABLE_KRB=$disable LOG_ENERGY_SRC="$s/log-$name.cpp" LOG_ENERGY_BIN="$d/$name"
    "$d/$name" >"$d/controls/$name-$mode.csv"
  done
done
./logEnergy --out "$d" --format b --scene floor-bounce,cradle --seconds 600
npm install --prefix "$d/peers" matter-js@0.19.0 p2@0.7.1 box2d-wasm@7.0.0
node "$s/capture-peers.mjs" "$d/peers" "$d"
for scene in cradle bounce-circle; do
  ./logEnergy --out "$d/dataset-c" --scene "$scene" --seconds 28800 --sample-every 600
done
for bin in logTiming logTiming-nokrb; do
  ./$bin --out "$d/timing" --scene paper+dense --repeats 3
done
python3 "$s/check-results.py" "$d"
```

Run check-results.py against the archived data directory to check the published traces. Run the three plot-energy scripts beside the repository data directory to regenerate PDF and PNG figures. The zip has equivalent scripts under plots, adapted to the archive layout.
