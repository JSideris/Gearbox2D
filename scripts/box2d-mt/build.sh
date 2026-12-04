#!/usr/bin/env bash
# Rebuild the pinned, site-only Box2D and enkiTS bundle. Requires the Emscripten SDK.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
out="$root/site/public/box2d-mt"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
git clone -q --depth 1 --branch v3.1.1 https://github.com/erincatto/box2d.git
git clone -q --depth 1 --branch v1.11 https://github.com/dougbinks/enkiTS.git enki
test "$(git -C box2d rev-parse HEAD)" = 8c661469c9507d3ad6fbd2fea3f1aa71669c2fe3
test "$(git -C enki rev-parse HEAD)" = 6ffccbdb1000253d8d513dd7a5ae9226e5023a5c
flags=(-O3 -DNDEBUG -pthread -msimd128 -msse2 -Ibox2d/include -Ibox2d/src -Ienki/src)
emcc "${flags[@]}" -std=gnu17 -c box2d/src/*.c
em++ "${flags[@]}" -std=c++17 -c enki/src/TaskScheduler.cpp enki/src/TaskScheduler_c.cpp "$root/scripts/box2d-mt/bridge.cpp"
mkdir -p "$out"
em++ "${flags[@]}" *.o -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker -sPTHREAD_POOL_SIZE=4 -sALLOW_MEMORY_GROWTH -o "$out/box2d.js"
cp box2d/LICENSE "$out/LICENSE-box2d.txt"
cp enki/License.txt "$out/LICENSE-enkiTS.txt"

# The accuracy benchmark runs the same pinned solver without a task scheduler.
mkdir -p serial "$root/site/public/box2d-st"
cd serial
flags=(-O3 -DNDEBUG -msimd128 -msse2 -I../box2d/include -I../box2d/src)
emcc "${flags[@]}" -std=gnu17 -c ../box2d/src/*.c
em++ "${flags[@]}" -std=c++17 -c "$root/scripts/box2d-mt/bridge.cpp"
em++ "${flags[@]}" *.o -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web -sALLOW_MEMORY_GROWTH -o "$root/site/public/box2d-st/box2d.js"
cp ../box2d/LICENSE "$root/site/public/box2d-st/LICENSE-box2d.txt"
