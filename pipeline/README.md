# Formwright · Trial 16

This is an automatic repeat test of the 50 sources used in Trial 15. It was developed against a known sample after visual feedback. Use a new sample to estimate generalization. No roster-specific settings are applied and no result enters the editor.

## Reproduce the decisions

With Node 22.12 or later, run **npm run verify:trial** from the repository root. This checks all 50 source hashes against both sets of detections, replays the body and cutout decisions from stored measurements, and compares each generated fit with the recorded fit. **npm run test:trial** runs synthetic checks without portraits. See [the results](review/results.csv) for each character and [the counts](review/totals.json) for the batch.

## Render the private comparison

Use Linux with Node 24, npm, Bash, sha256sum and unzip. Put your unchanged **Formwright-Trial-15-Pipeline.zip** in the repository root, or set TRIAL15 to its absolute path. Install the root dependencies with **npm install**. Run **npm run trial**. This verifies the archive on first extraction and reuses the saved registration maps, training bodies and head cuts. It writes the HTML viewer, comparison sheets and CSV under pipeline. Output files in that working copy are regenerated. The imported portraits, model weights, training body sheets and rendered trial artwork are excluded from Git.

The editor does not need the private trial archive. The default experiment uses the original model detections stored in detections. No service credentials, network requests or GPU are required for replay after package installation. For a browser check, run **node code/browser.cjs** from this folder with Playwright and a Chromium installation. CHROME may point to a local browser executable.

## How it works

1. **code/locate.py** runs Grounding DINO Tiny on each original neutral twice. The first query addresses bodies and attachments. The second checks faces, garments, hands and props. Scores are cues. They are not calibrated probabilities. Prior face, head and semantic maps come from the frozen baseline.
2. **code/inspect.cjs** measures transparency, hard seams, landmark support and agreement between semantic maps. **code/whole.cjs** checks whether feet are visible. It can accept shoes on the bottom edge if an ankle gap and a wider toe outline precede the taper.
3. **code/plan.cjs** separates standing bodies from unusual silhouettes, mixed subjects and uncertain cases. A small or winged figure can look human to the detector. The rules use box position, face landmarks, relative size and silhouette together. The fitter adjusts compact builds and carries forward the proportional correction for overstated head size. All scaling uses the same front and back transform.
4. **code/mask.cjs** checks the actual extracted pixels inside proposed regions. **code/decision.cjs** flags a hollow chin, clipped facial hair, flat neck edges and probable props. Body and cut are judged independently. The final display prioritizes a body hold, then a cut hold, then review. An entry without a previous cut is unavailable for that test.
5. The geometry tests cover four builds at both heights and two neck extremes. Even a perfect geometry score cannot rule out a missing chin or a wrong body type. A held cut has a diagnostic render with export disabled. A held body has no Trial 16 fit.

## Optional new inference

The archived model is [Grounding DINO Tiny](https://huggingface.co/IDEA-Research/grounding-dino-tiny). To reproduce model inference rather than replay the saved detections, first prepare the private inputs. Use an isolated Python 3.12 environment with requirements.txt and libseccomp on Linux. Place the matching downloaded checkpoint and tokenizer under dino and verify gate/model.sha256. From this folder, run **HF_HUB_OFFLINE=1 TOKENIZERS_PARALLELISM=false python code/offline.py code/locate.py** before the trial. It replaces cached detections in that working copy. The files under baseline preserve the previous implementation for reference. Use the complete Trial 15 archive for its full standalone workflow.

The fit and cut checksums under gate protect the recorded experiment. Run modifications in a new experiment folder and record its own checksums. The current thresholds are provisional. A strong response to an object does not ensure the mask actually contains it. Clothing, thick hair and unusual anatomy can confuse both stages.
