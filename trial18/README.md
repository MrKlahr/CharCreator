# Formwright · Trial 18R

The original Trial 18 pipeline archive is lost. This replacement rebuilds a private working baseline from the 50 verified original neutrals, tracked Trial 16 measurements and the Formwright 18 template sheet. The standalone editor still has its own version 18. Nothing here changes the editor, OPV, world data, releases or portraits in play.

## See the results

In the private kit, open **Formwright-18R.html** in a browser. It works offline. Search by name or two-digit key, filter by decision, and try the four builds, both heights and independent neck controls. The inspector shows the jaw, front layer, rear layer, body and changes against the first segmentation pass. A draft download uses the current compressed layers and omits the floor shadow. Holds disable export. The full-resolution neutral sources, reconstructed layers and standard training renders stay in the private folders.

- **Body held** preserves the original reference without assigning a training body. Some of these references have a diagnostic cut.
- **Cut held** keeps a diagnostic figure for inspection. It cannot be exported from the viewer.
- **Review** flags an unresolved feature or a prior review requirement.
- **No flag** means the checks did not flag the draft. Every result still needs visual review.

## Reproduce the baseline

Use Node 24, npm and little-endian Linux. New cuts additionally require a C++17 compiler available as g++. Only the tracked, checksum-verified graph solver is compiled. No model download, model API, GPU, private archive from a past trial, sign-in or hosting service is needed. Use a private local directory and keep the inputs and results out of Git.

The private kit includes the exact inputs, prepared tree and results. Its two direct dependencies are pinned to the same versions as CharCreator. From the extracted kit root run the following.

~~~sh
npm ci --ignore-scripts
npm test
npm run verify
~~~

For a repository checkout install the root dependencies and restore the pinned release artwork using the reviewed art script. Supply the verified private input directory from the kit or an original intake. Each file must be named 01.png through 50.png and match the original cohort digest. Create the private parent folder before starting. Use fresh output names on each complete run.

~~~sh
node trial18/rebuild.test.cjs
node --expose-gc trial18/build.cjs private/prepared/source/inputs private/new-prepared
node --expose-gc trial18/render.cjs private/new-prepared private/new-fits
node trial18/verify.cjs private/new-prepared private/new-fits
node --expose-gc trial18/gallery.cjs private/new-prepared private/new-fits private/new-room.html
~~~

The renderer can take a final batch limit such as 8. Repeat the same command until complete.json exists. A checkpoint records the input manifest, code, figure and geometry hashes. Completed figures are reused only when those checks match. Incomplete folders have a .partial- prefix. Choose a new directory after changing inputs or code. Changes to a saved preparation invalidate its checksums.

For the next cutting experiment, pass the prepared directory to the separate Trial 19 adapter. The private kit includes the stricter mask reader and comparison tools from CharCreator commit 71d8440. In that kit, run from its root with a fresh run ID.

~~~sh
node --expose-gc trial19/replay.cjs original private/prepared from18r
~~~

The separate experiment writes under trial19/out/from18r/original. Use its review.html alongside the original sources. It consumes the new proxy labels and study bodies. Treat comparisons as measurements against **18R**. The original Trial 18 model labels, generated sheets, annotations and scores cannot be recovered from this run. The withheld fresh group needs independent detector evidence and body plans. Never transfer registrations by matching key alone.

## How it works

The builder matches all 50 source hashes and both detector files for each key. The historical decisions and cut bounds constrain the new pass. The original and mirrored close crop are sampled independently. Each uses head, face, attachment and garment evidence, local colour distributions, and edge costs in the tracked binary graph solver. The output maps store proxy classes for visible hair, face, neck, clothing and objects. They do not contain the lost learned model predictions. Reprojection reverses the mirror once and leaves uncovered pixels unknown.

The source-sized front and rear layers use the same head transform. Estimate only small, enclosed gaps with opaque supporting edges. Preserve a grayscale inferred.png for every cut, including an explicit all-zero image when there were no estimates. The edits.png codes are 0 unchanged, 1 removed, 2 original pixel recovered, 3 estimated. The verifier checks the source colour and alpha of every retained pixel outside the estimate mask, rejects overlapping layers and validates the individual receipts.

The headless training card is selected from the eight generic Formwright templates using measured spans and detector cues. It is recoloured into a navy training kit and normalized onto the existing 688 × 1080 study grid. The preserved rig projects it onto an 864 × 1280 canvas. The face is rigid. Neck colour adjustment is restricted to supported skin. The ten standard geometry checks cover the four builds at both heights and two neck extremes. The cheek check applies only where a broad-jaw guide exists. Controls outside the ten combinations are exploratory.

## Original group · 18R.1

| Measure | Result |
| --- | --- |
| Source identities / detector records | 50 / 100 |
| Source-sized cuts / training figures | 45 / 38 |
| Geometry / broad-jaw checks | 380 of 380 / 90 of 90 |
| Body held / cut held | 12 / 8 |
| Review / no flag | 23 / 7 |
| New warnings in the synthetic tests | 90 of 114 |

There were 38 added gaps, 38 horizontal truncations and 38 patches beyond the old bounds. Of those, 38, 18 and 34 triggered new warnings. The other 24 controls already had the tested warning. A pre-existing warning receives no credit for detecting a new defect. These controlled checks use new perturbations and a different denominator from the lost experiment. They do not measure approval rate or performance on new sources.

Across the 45 cuts, the two passes restored 132,315 original pixels and removed 14,296. No estimated fill was needed under the conservative rule. A synthetic test exercises that code path. Inspect the remaining hard edges, visible fabric, facial hair and wrong frame choices closely, including unflagged cases. A body template can differ from the source build and is only an anatomy study. Original outfits, wearable separation, species-specific bodies and finished art still need a separate pass.
