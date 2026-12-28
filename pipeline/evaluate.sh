#!/usr/bin/env bash
# Run in pipeline/. Source and cut caches are mounted read-only by convention.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p logs review renders
if [ ! -f baseline/source/inputs/01.png ]; then
  archive="${TRIAL15:-../Formwright-Trial-15-Pipeline.zip}"
  if [ ! -f "$archive" ]; then echo "Place Formwright-Trial-15-Pipeline.zip in the repository root or set TRIAL15 to its absolute path."; exit 2; fi
  sha256sum "$archive" | cut -d' ' -f1 | grep -Fxq "$(cat gate/archive.sha256)" || { echo "Unexpected input archive"; exit 2; }
  unzip -qn "$archive" 'source/inputs/??.png' 'source/output/*' 'source/layers/??/reference.webp' 'output/*' 'layers/*' 'cuts/*' 'renders/*' -d baseline
fi
for d in source cuts layers;do if [ ! -e "$d" ];then ln -s "baseline/$d" "$d";fi;done
sha256sum -c --quiet gate/fit.sha256 gate/cuts.sha256
node --test code/*.test.cjs
node code/inspect.cjs
node code/bodies.cjs
node code/mask.cjs
node --expose-gc code/run.cjs
node code/decide.cjs
node code/verify.cjs
node code/publish.cjs
node code/boards.cjs
sha256sum -c --quiet gate/fit.sha256 gate/cuts.sha256
