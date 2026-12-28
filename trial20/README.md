# Formwright · Trial 20

This private comparison uses 18R.1 as the input for a new outline pass. Trial 19 estimates are excluded. Compare against the same starting cuts so that each pixel has a known origin. The [paired blind test](../trial21/README.md) uses the same refinement code with automatically measured anchors.

## Reproduce

Use the restored 18R kit for the prepared data. In this repository install the pinned dependencies on Node 24. Choose a new private output folder outside Git. Keep the 18R inputs intact.

~~~sh
npm install --ignore-scripts
node --test --test-isolation=none trial20/refine.test.cjs trial21/blind.test.cjs
node --expose-gc trial20/run.cjs /private/18R/private/prepared /private/study20
node --expose-gc trial20/gallery.cjs /private/18R/private/prepared /private/study20 /private/review20.html
~~~

A final argument such as 5 on run.cjs limits new figures per invocation. Repeat until complete.json exists. The input and code digests, individual receipts and complete marker protect a resumed run. The review file has private image data embedded for offline viewing. Keep it private.

## Method and evidence

Trace the jaw on the full-resolution drawing. Dynamic programming follows dark outlines in a band around the chin using contrast, curvature and a distance penalty. Explicit checks handle exposed neck skin, a light beard, stubble continuing below a broad jaw, contrasting strands and fabric. Keep the original on uncertain registration. Retain the source alpha and colour, record every removal as 1 and every recovered source pixel as 2, and preserve the supplied inferred mask. The verifier compares both layers against the input and the original source. Render with the existing study body, geometry and skin-only neck blend. Keep all earlier holds and route edits to review.

The 50 sources produced 38 diagnostic fits and 12 body holds. Eight cut holds remain in the 38. All 380 fit checks and 90 broad-jaw checks passed. Twenty-six drafts changed, recovering 6,435 source pixels and removing 146,268. No protected loss or new estimates were recorded. The bounded neck blend changed 24 default figures. All 30 non-held results need review. The eyes, central face and earlier estimates have explicit guards. Their coverage cannot certify the entire face. Clothing behind hair, missing hair, sharp edges, unusual anatomy and wrong anchors remain possible.

The two before and after panels in each mode use the same source scale. Check the original portrait for missing features and the fitted neck for an unsupported join. The colour overlay identifies location only. No studio release, live artwork, campaign or world data changes here.
