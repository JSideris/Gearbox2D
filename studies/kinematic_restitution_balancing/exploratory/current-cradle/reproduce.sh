#!/usr/bin/env bash
# Usage: bash reproduce.sh /absolute/path/to/new-results
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
study=$(cd "$here/../.." && pwd)
root=$(git -C "$study" rev-parse --show-toplevel)
revision=71b66a7e7b06d58c621b34fab111c59269b475ac
out=$(realpath -m "${1:?supply a new output directory}")
mkdir "$out"
flags=(-std=c++17 -O2 -DGEARBOX_MT -pthread -Icpp/include -Ithird_party/highway)

scene() {
    local directory=$1 hz=$2 release=$3 balls=$4 seconds=$5 stride=$6
    "$out/$build-log-energy" --scene cradle --seconds "$seconds" --hz "$hz" --release-x "$release" \
        --balls "$balls" --sample-every "$stride" --out "$out/$directory"
}

for build in stock off rod transfer combined meter combined-meter rod-A rod-B rod-neither no-history current-ke; do
    tree="$out/source/$build"
    mkdir -p "$tree/third_party" "$tree/objects"
    git -C "$root" archive "$revision" cpp Makefile .gitignore | tar -x -C "$tree"
    cd "$tree"
    ln -s "$root/third_party/highway" third_party/highway
    ln -s "$root/studies" studies
    git init -q
    case "$build" in
        combined|combined-meter)
            git apply "$here/rod.patch"
            git apply "$here/transfer.patch"
            if [[ $build == combined-meter ]]; then git apply "$here/combined-meter.patch"; fi ;;
        stock|off) ;;
        *) git apply "$here/$build.patch" ;;
    esac
    extra=()
    if [[ $build == off ]]; then extra=(-DGEARBOX_DISABLE_KRB); fi
    sources=(cpp/src/*.cpp cpp/src/world/*.cpp cpp/src/world/island/*.cpp cpp/src/solvers/*.cpp cpp/src/nav/*.cpp)
    for src in "${sources[@]}"; do
        g++ "${flags[@]}" "${extra[@]}" -c "$src" -o "objects/$(basename "$src" .cpp).o"
    done
    g++ "${flags[@]}" "${extra[@]}" "$study/log-energy.cpp" objects/*.o -o "$out/$build-log-energy"
    if [[ $build == stock || $build == combined ]]; then
        g++ "${flags[@]}" "$study/log-rod-energy.cpp" objects/*.o -o "$out/rods"
        "$out/rods" 600 > "$out/cycles-$build.csv"
        make test > "$out/test-$build.log"
        ./runTests --gtest_filter='JointSimdParity.*:ContactSimdParity.*:ChainResidual.ElasticPairExchangesNormalSpeedsInMovingFrames' > "$out/parity-$build.log"
        g++ "${flags[@]}" "$here/moving-path_tests.cpp" objects/*.o -lgtest_main -lgtest -o "$out/moving-path"
        if [[ $build == stock ]]; then
            if "$out/moving-path" > "$out/moving-path-stock.log"; then exit 1; fi
            grep -q 'momentum evaluates to 4' "$out/moving-path-stock.log"
        else
            "$out/moving-path" > "$out/moving-path-combined.log"
        fi
    fi
    case "$build" in
        stock|rod|transfer|combined|off)
            long="$build-60-3-5-28800"
            if [[ $build == stock || $build == off ]]; then long="$build-long"; fi
            single="$build-60-3-1-600"
            if [[ $build == stock ]]; then single=one; fi
            scene "$single" 60 3 1 600 1
            scene "$long" 60 3 5 28800 60
            if [[ $build != off ]]; then
                for hz in 30 60 120; do
                    for x in 0.4 1.5 3 3.8; do scene "$build-$hz-$x-5-600" "$hz" "$x" 5 600 15; done
                done
                wasm="$out/wasm/$build"
                make BUILD_DIR="$wasm" "$wasm/gearbox-module-st.js"
            fi ;;
        combined-meter) scene combo-instrumented 60 3 5 15800 60 2> "$out/stages-combined.csv" ;;
        meter)
            for b in 1 5; do scene "meter-$b" 60 3 "$b" 600 1 2> "$out/stages-$b.csv"; done ;;
        *)
            for b in 1 5; do scene "$build-$b" 60 3 "$b" 600 60; done ;;
    esac
done

# Repeat the history and orbit regressions against stock with the candidate test sources.
cd "$out/source/stock"
g++ "${flags[@]}" "$out/source/combined"/cpp/tests/{chain-residual,distance-joint}_tests.cpp \
    objects/*.o -lgtest_main -lgtest -o "$out/red-regressions"
if "$out/red-regressions" --gtest_filter='*AnElasticTransferCannotSpendAnEarlierReleaseHeight:*CenteredRodPreservesFreeOrbitAndIndependentSpin' > "$out/red.log"; then exit 1; fi
grep -q '2 FAILED TESTS' "$out/red.log"

for build in rod transfer combined; do
    pair="$out/web-$build"
    mkdir "$pair"
    ln -s "$out/wasm/stock" "$pair/baseline"
    ln -s "$out/wasm/$build" "$pair/candidate"
    for session in 1 2; do
        python3 "$root/studies/kinematic_restitution_balancing/run-browser.py" "$pair" --benchmark "$study/browser-finite-step.js" \
            > "$out/browser-$build-$session.json"
    done
done
python3 "$here/summarize.py" "$out" "$out/summary"
