#!/usr/bin/env bash
set -euo pipefail
mkdir -p logs
sha256sum --check --quiet gate/locked.sha256
if [ -f gate/precomputed ]; then sha256sum --check --quiet gate/precomputed; else bash source/replay.sh; fi
node code/metrics.cjs >logs/met
node code/routes.cjs >logs/routes
for n in 0 1 2;do SHARDS=3 SLOT=$n node --expose-gc code/matte.cjs >logs/cut$n & jobs[$n]=$!;done
for p in "${jobs[@]}";do wait "$p";done
node code/holds.cjs
node --expose-gc code/fit.cjs >logs/fit
node code/proportions.cjs
for n in 0 1 2;do node --expose-gc code/run.cjs "$n" >logs/render$n & jobs[$n]=$!;done
for p in "${jobs[@]}";do wait "$p";done
node code/run.cjs merge
sha256sum --check --quiet gate/locked.sha256
node code/atlas.cjs

