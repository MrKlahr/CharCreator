# Formwright · Trial 23

This private study examines 100 already-seen references. Of those, 43 reached a training figure in the earlier blind experiment. The other 57 keep their hold. No output is a character recipe, fitted body or approved portrait. Neither game nor editor loads this folder.

## Using the review

Open the generated **Trial-23.html** locally. Start in **Guided cuts**. Compare the source with the old automatic cut and a new trace. Select **Full figure** to see the body. Under **All portraits** you can also view sources that never reached a cut. Orange marks show the original registration. Yellow circles show a second automatic search where one exists. Teal marks describe a separately reviewed reference. Dots can overlap.

**Adjust review marks** allows click, tap and keyboard changes to feature locations. Select a feature first. **Save review JSON** downloads all decisions for the next local run. The review does not modify the source, persist in browser storage, redraw the outlines or recompute scores as you click. Edit the outline separately if the cut needs to change. Replaying a revised JSON file is a new assisted review.

## What was measured

- The runner checks the archived inventory digest, the individual files it reads, both groups of 50 and all 100 distinct source hashes. It reads data files only from the Trial 20–21 backup. Earlier scripts are unnecessary. Historical body and cut holds in the main branch stay attached by source hash. The two-digit identifiers in the two groups are unrelated.
- The eye check compares colours around each proposed pair with the local cheeks. It separately accepts the pattern of two dark pupils surrounded on at least three sides by lighter material. Weak evidence triggers a second search slightly lower in the source at four scales for eligible body types. Suggested eyes never silently replace the first pair. The eye search receives no marks or names. A suggested pair is scored against the marks only after the search.
- The coverage check compares actual source alpha with the union of the two old head layers. It counts missing pixels above the cut near the face, tests discs at the marked features and samples the facial interior. The mark tolerances are 19% of eye spacing for each pupil and 24% for the lower jaw height. Those are review heuristics. Scores are not probabilities.
- Body choice is a manual assessment of **frame compatibility**, not an automatic species prediction. Only a confirmed standard frame with marks and no remaining flags can reach **Inspect**. Broad, compact, animal, mixed and special silhouettes need their own review. Absent evidence holds. No route permits automatic approval.
- A guided PNG retains source RGBA inside its hand-traced outline at the original size. It uses no synthesized pixels. The operator supplied the new eyes and jaw, so comparing a guided registration with its own anchors gives no accuracy measurement. Coverage of those anchors is still checked. Outfits, linked body shapes, new poses and expressions remain separate work.

## Reproduce

Use Node 24, the repository's existing sharp dependency and the unmodified private Trial 20–21 backup. The private Trial 23 package supplies the reviewed marks, keyed by source SHA-256, outside version control. The previous archive already has a dependency lock for replay. From the project root after installing the dependencies, run the following with private paths and a new output directory.

```sh
node --test trial23/check.test.cjs
node trial23/run.cjs /private/study-20-21 /private/reviewed.json /private/new-review
CHROME=/path/to/chromium node trial23/browser.cjs /private/new-review /private/reviewed.json
```

The optional Chromium test uses Playwright Core as shipped with the development tools. Review the counts and per-feature findings in **audit.json**. All mark coordinates are source pixels from the top left. The first four points are the viewer's left eye and right eye, mouth and lower jaw. Remaining points protect details such as a beard or side lock. An outline is a closed list of polygon vertices in the same coordinates. Keep it inside the canvas. A trace preserves any clothing accidentally enclosed, and cannot restore hair hidden by a shoulder. Inspect silhouettes and edges by eye.

## Limits

The original and second groups are both regression data. The checks were developed after looking at these images. A new locked sample is necessary to estimate performance on unseen portraits. A clean label still needs visual judgement. Keep the existing artwork in play.
