# Trial 19 · Recovery checkpoint

[Read the project handover](../HANDOVER.md) for the goal, source history, releases, prior trials and manual review criteria. The editor and the private experiments have independent version numbers.

## Status

This branch preserves the new rules and the exact two groups. The baseline archive is confirmed in the owner’s saved files. The execution workspace failed before it could be restored here. The rebuilt core has passed 14 synthetic and manifest checks in an isolated JavaScript runtime. There are **no verified Trial 19 renders or batch scores yet**.

## Start with the small checks

From the repository root with Node 22.12 or newer

~~~sh
node trial19/check.cjs
npm run verify:trial
~~~

The first command exercises this checkpoint. The second reproduces the older Trial 16 decisions using stored measurements. Neither command runs image inference or scores Trial 19.

| File | Contract |
| --- | --- |
| [cohorts.json](cohorts.json) | Exactly 50 original neutral image SHA-256 values plus 50 new entries in fixed order. A two-digit key is local to one cohort. |
| [archives.json](archives.json) | SHA-256 of each new **ZIP file**, keyed by the fresh cohort. The extracted neutral has a different hash. Goo, Hara and Gorobe each have several ZIPs of the same name. |
| [boundary.cjs](boundary.cjs) | Pure source-coordinate cut processing. Accepts RGBA front, back and source, two aligned one-channel semantic maps, face measurements, object boxes and the optional inherited reconstruction mask. Returns new arrays and a change report. |
| [join.cjs](join.cjs) | Samples cheek and neck colours. Adjusts the body RGB below the chin only where supported, by at most 12 levels per channel. Leaves the alpha, head drawing, size and pose intact. |
| [policy.cjs](policy.cjs) | Checks identities and disallows automatic promotion of an earlier hold or review. A fitted body needs all ten tests. Estimated tips, recovered edges and clothing trims require inspection. |
| [check.cjs](check.cjs) | Synthetic edge cases and roster checks. Has no dependency on original artwork, real model weights or the released editor. |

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
