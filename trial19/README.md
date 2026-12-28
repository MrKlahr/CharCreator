# Trial 19 · Recovery checkpoint

[Read the project handover](../HANDOVER.md) for the goal, source history, releases, prior trials and manual review criteria. The editor and the private experiments have independent version numbers.

## Status

This branch preserves the new rules and the exact two groups. The baseline archive is confirmed in the owner’s saved files. The execution workspace failed before it could be restored here. The rebuilt core has passed 14 synthetic and manifest checks in an isolated JavaScript runtime. There are **no verified Trial 19 renders or batch scores yet**.

## Start with the small checks

From the repository root with Node 22.12 or newer

~~~sh
node trial19/check.cjs
node trial19/preflight.cjs
npm run verify:trial
~~~

The first command exercises this checkpoint. The second checks the original roster against 100 saved detector files. The third reproduces the older Trial 16 decisions using stored measurements. None of these commands runs image inference or scores Trial 19.

| File | Contract |
| --- | --- |
| [cohorts.json](cohorts.json) | Exactly 50 original neutral image SHA-256 values plus 50 new entries in fixed order. A two-digit key is local to one cohort. |
| [archives.json](archives.json) | SHA-256 of each new **ZIP file**, keyed by the fresh cohort. The extracted neutral has a different hash. Goo, Hara and Gorobe each have several ZIPs of the same name. |
| [boundary.cjs](boundary.cjs) | Pure source-coordinate cut processing. Accepts RGBA front, back and source, two aligned one-channel semantic maps, face measurements, object boxes and the optional inherited reconstruction mask. Returns new arrays and a change report. |
| [join.cjs](join.cjs) | Samples cheek and neck colours. Adjusts the body RGB below the chin only where supported, by at most 12 levels per channel. Leaves the alpha, head drawing, size and pose intact. |
| [policy.cjs](policy.cjs) | Checks identities and disallows automatic promotion of an earlier hold or review. A fitted body needs all ten tests. Estimated tips, recovered edges and clothing trims require inspection. |
| [check.cjs](check.cjs) | Synthetic edge cases and roster checks. Has no dependency on original artwork, real model weights or the released editor. |

## Resume on a machine with the private files

The adapter below has been syntax checked. It has **not** been run with the private archive, native image libraries or model data. The restoration and inference steps are still pending. Before scoring, compare its expected layout and rendering assumptions with the actual Trial 18 files.

1. Use a separate working copy on Linux. Install the root dependencies with npm install. Restore Formwright-Trial-18-Pipeline.zip to a private folder. Read its own replay instructions and verify the saved baseline.
2. Run node trial19/preflight.cjs /private/zips to validate both the old evidence and the fresh ZIPs. Place the selected files at /private/zips/NPCs and /private/zips/Characters using their exact original names. Do not select among duplicates by appearance.
3. Prepare the fresh group with the same prior stages as the original group. This requires new model outputs, training body sheets, cutouts, registrations, fits and review decisions. The new group must have its own inputs in the layout below. A folder of ZIPs alone cannot run through the adapter.
4. Save the verified code and data checkpoint, including the private inputs and their hashes, before either scoring command. Use the same checkout and dependencies for both commands. The following paths are examples.

~~~sh
node --expose-gc trial19/replay.cjs original /private/original-prepared t19a
node --expose-gc trial19/replay.cjs fresh /private/fresh-prepared t19a /private/zips
~~~

[replay.cjs](replay.cjs) reads the supplied folders. It never writes to the editor. It writes under trial19/out/RUN/GROUP and refuses to overwrite a run. It records input hashes in started.json, requires an original completion record with matching code hashes before the fresh run, and writes complete.json last. If a batch fails, retain its diagnostics and use a new run ID. The fresh source digest checks cover the supplied original 50 and duplicates within the new group. Recheck older history separately if available.

Expected files below each prepared root, where NN is a two-digit local key

~~~text
source/sample.json
source/inputs/NN.png
source/output/NN/labels.png
baseline/crop.json
baseline/output/NN/labels.png
detections/NN-parts.json
detections/NN-body.json
cuts/NN/front.png
cuts/NN/back.png
cuts/NN/inferred.png       (where reconstruction occurred)
layers/NN/study.png        (fitted bodies only)
evidence.json
quality.json
balanced.json
review/results.json
~~~

The adapter uses the tracked renderer under pipeline/engine on both sides of the comparison. Confirm that these unmodified fits match the saved Trial 18 reference before accepting results. If the private replay has different transforms, adapt the loader once for both groups and restart the comparison. The adapter assumes a one-channel inferred.png mask on the source grid. Inspect any previous reconstruction record to verify the mask exists. A missing file must never be treated as proof that an image is original.

Per eligible subject, the adapter writes the source-space front and back, diagnostic roles and edits, default before and after pictures, and ten geometry checks. All 50 get an audit record. CSV and JSON capture the dispositions. The adapter carries forward the older quality decisions conservatively. It does not recompute the full Trial 18 detector, create a gallery or approve an image. Report geometry separately from visual grades.

## Private replay contract

Start with the unmodified Trial 18 archive. Restore older dependencies if its instructions call for them. The 15 and 17 archives are available as fallbacks. Work on a copy. Do not write to creator, the prior experiment or the original Drive ZIPs.

- Preserve each source at its native resolution. Only use the neutral image. Verify its digest before loading detection results. Never compare a whole archive hash to a PNG hash.
- Each cohort needs the original images, full and mirrored close-up labels, crop transforms, registrations, parts detections, source-sized front and rear cutouts, inherited reconstruction masks, fitted training bodies and the Trial 18 decision records.
- The second segmentation is a mirrored crop. Undo the mirror and project it to original image coordinates with nearest-neighbour sampling. Outside the crop, treat the second vote as unknown. Do not count the first vote twice.
- Pass the same face measurement and scale to both cut layers. Record edit mask values 0 unchanged, 1 attachment removed, 2 original pixel recovered and 3 estimated tip. The role map is diagnostic and only covers the evaluated region.
- The join operates on the projected body before drawing it under the front head. Redraw the composition after any colour change. Do not apply a second shadow. A body with insufficient colour support remains unchanged.
- Compare the ten fit variants with the original geometry tests. Preserve every body hold, cut hold, review, missing input and unflagged draft. Inspect both layers at the original scale and the final character at phone size.
- Save the frozen code revision, source and model digests, environment, exact body sheets, edit maps, per-character CSV and review HTML in a private checkpoint. A repeatable replay depends on the cached model outputs and generated sheets.

The repo’s older [Trial 15 instructions](../pipeline/baseline/README.md) document how the training bodies were made. Cached original-group predictions cannot be reused for new identities. The fresh group still needs its own neutral images, model passes and study bodies before its results can be reported.

## Recover neutral sources and review portraits

The optional source pass works without the lost replay workspace. It does not replace the Trial 18 archive. It reads private ZIPs directly, takes only neutral.png and never extracts archive paths, runs archive code or changes the studio. Use Python 3.11 or newer and the repository's pinned Sharp dependency.

~~~sh
python3 trial19/test_intake.py
node trial19/portraits.test.cjs
python3 trial19/intake.py original /private/archives trial19/private/original/source
node trial19/portraits.cjs trial19/private/original/source trial19/out/portrait-study
~~~

Use a new output directory each time. Original ZIP names may repeat. The neutral image digest determines the original key, even when the file is in a subfolder. A missing, ambiguous or oversized neutral stops completion. Read intake.json for all missing keys and rejected archives. The fresh pass is separate. Use `python3 trial19/intake.py fresh /private/zips trial19/private/fresh/source` with the exact NPCs and Characters subfolders. It checks each selected ZIP digest, size, group and name before accepting its separate PNG digest. Repeats of the old neutrals or within the new group block completion.

Open portraits.html locally. The private page embeds resized WebP previews of the original neutrals. Nothing is uploaded. Search or filter by prior decision and compare framing with the whole source. Zoom and position sliders affect only the current preview. Reset restores the measured frame. Save adjustments exports a private JSON file with the changed source-space centres and square side lengths, keyed by identity and neutral digest. No changes are automatically promoted or used to tune the fresh group. Save PNG exports a study from the preview at 600 × 600, never a production master. Export is disabled on prior body and cut holds. The original, full-resolution PNGs stay in the private inputs directory. frames.json keeps the proposed source coordinates and original hashes.

Choose **Load adjustments** to resume from that JSON file. The workshop checks the group, source hashes and slider ranges before restoring any changes. A different edit to the same portrait blocks the import. Save your work and reopen the HTML file to load the other version separately. Loading never changes a prior decision.

The square crop protects the head, chin and overlapping high-confidence hats, hair and beards. If registration is missing or uncertain, show the full image and leave framing to the reviewer. No changes are made to pixels in the original, inherited masks or previous decisions. Source framing is independent of head separation, body fitting, outfit recovery and visual approval. Never apply original-group detections to fresh sources.
