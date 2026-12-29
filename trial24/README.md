# Formwright · Trial 24

This offline study proposes starting bodies and extracts visible scalp hair. Every proposal needs review. No character is admitted to a game, saved to the editor or published. The experiment is independent of the pending integration and earlier experimental branches.

## Review a portrait

Open **results/Trial-24.html** in a browser. The private kit also contains the 50 full-size hair PNGs. The index includes all held and incorrect picks. Each portrait opens in a head crop. Turn off **Head crop** to inspect the full body. Switch between the highlighted mask, hair, remainder and old cutter. The optional marks are yellow on hair and pink on other features. The pictures are scaled previews.

Choose **Correct the hair mask** and paint on the right picture. A focused picture also accepts arrow keys, Shift for larger steps and Space to stamp. **Undo** removes the last stroke. Choose a corrected frame if needed, then **Save corrections** before leaving the tab. That file is separate from the experiment and contains only changed portraits. The full-size replay uses integer pixel coordinates and round brushes. Small edge differences from the antialiased preview are possible.

## Reproduce the private run

Use Node 24 and npm with the private kit on Linux. Trial code in Git has no portraits, private labels or fitted weights. All study paths below are local. Use a fresh destination for each run. The private lockfile pins Sharp 0.35.6 and Playwright Core 1.66.1. The repository already uses Sharp. Playwright Core is only needed for the browser test. No inference service is required.

```sh
sha256sum --quiet -c SHA256SUMS
sha256sum --quiet -c rules.sha256
npm ci --ignore-scripts --no-audit --no-fund
npm test
node trial24/run.cjs . replay
cmp results/audit.json replay/audit.json
node trial24/score.cjs . replay
cmp results/report.json replay/report.json
node trial24/gallery.cjs . replay
CHROME=/path/to/chrome node trial24/browser.cjs . replay browser-check
node trial24/correct.cjs . replay Trial-24-corrections.json corrected
```

With a populated npm cache, add `--offline` to the install command. The last two commands are optional. Use the actual path to your saved corrections. A corrected run writes new full-size layers and a choices file with approval disabled. The original measurements remain unchanged. The kit omits the large, reproducible remainder and baseline PNGs. The replay creates them and verifies the rejoined decoded RGBA values against every source. This includes hidden colour under transparent pixels. Encoded PNG bytes may vary with the Sharp platform.

For retraining use a fresh directory, copy in **dev**, **dev.json** and **guides.json**, then run `node trial24/train.cjs /path/to/that/directory`. Compare its **model.json** with the kit. The optional `--preview` reserves one in five development slots for hair inspection and writes a model unsuitable for the final run.

## Protocol

- Development uses 100 earlier neutral PNGs and their visual body labels. An additional 77 rough hand traces include bald and covered heads. The traces live on a 270 × 404 grid. Training skips the uncertain boundary and uses fixed random seeds. No source-specific rule is applied during inference.
- The private source schedule alternates 25 NPCs and 25 characters. Sort eligible single archives in each folder by the SHA-256 of a fixed prefix and normalized title. Exclude earlier names, studio entries, duplicate titles, obvious alternate or split archives and files outside the 8–68 MB selection window. Use the first 25 in each list. File hashes are checked for reuse. This does not exclude every visually similar variant.
- **locked.json** records the development, model, input and rule digests before visual inspection of the new group. The runner receives only two-digit keys, expected hashes and the corresponding neutral PNGs. It rejects duplicate or training hashes. Only the scorer reads **marks.json**, a separate visual assessment made before viewing the predictions.
- Body features include silhouette bands, gaps, shoulder and head ratios, cropping and face detector evidence. The classifier estimates four vote shares. A special winner, special share of at least 22%, winning share under 50% or lead below 16 percentage points causes a hold. A separate compact rule can override these thresholds for strongly supported large, centrally aligned eyes over a narrow torso with less than 55% special and under 20% broad votes. The geometry flag records this override. Standard suggests average, broad suggests stocky and compact suggests short with average build. These are starting settings. They do not determine sex, species or an exact fit. The model includes a five-fold development confusion matrix with standard, broad, compact and special rows. Columns use the same order with hold last.
- Hair features include colour, contrast, position relative to the head, colour occurrence across the subject and existing hair geometry. Neighbouring pixels exchange evidence along similar colours. Only connected groups with enough strong support survive. Colour similarity guides transfer to 1024 × 1536. Hair and remainder are disjoint. The latter has transparent holes where hair was removed. It cannot reveal unseen skin.
- The comparator combines the released cutter's hair and two side-lock regions using the same grid and source-pixel projection. Point F1 is twice the correctly selected hair count divided by twice that count plus misses and false inclusions. These targeted probes do not measure boundary quality, complete hair coverage or how much manual repair is required. The reviewer is a single observer. Neither vote shares nor point scores establish readiness for unsupervised roster creation.

Read **results/report.json** for individual decisions, hashes and point outcomes. Keep source material, fitted data, browser downloads and reports private.

## Trial 24 findings

The final sample contains 25 NPCs and 25 characters. The first draw contained a character from a separate legacy wardrobe list missed by the catalog filter. This was discovered after the first scoring run. Slot 38 was replaced with the first preselected character reserve, schedule position 52. Its visual reference was recorded before running the frozen model on it. The original 50 yielded 21 matches in 26 frame proposals, 24 holds and a hair point F1 of 78.7%. The kit preserves that original receipt, manifests, marks, source 38 and reports in **initial**. The other 49 reports and layer hashes agreed exactly on replay. The rules, model and training data did not change.

| Visual reference | Standard pick | Broad pick | Compact pick | Held |
| --- | ---: | ---: | ---: | ---: |
| Standard | 14 | 2 | 0 | 5 |
| Broad | 0 | 4 | 0 | 7 |
| Compact | 1 | 0 | 2 | 2 |
| Special | 2 | 0 | 0 | 11 |

Of 25 proposed frames, 20 matched the visual assessment. Agreement was 13 of 14 proposals for characters and 7 of 11 for NPCs. Both special bodies that received a standard proposal have tails. Inspect the lower body before fitting.

| Cutter | Hair points selected out of 74 | Other points included out of 100 | Point F1 |
| --- | ---: | ---: | ---: |
| Existing | 40 | 30 | 55.6% |
| Trial 24 | 48 | 1 | 78.0% |

These scores miss visible mistakes away from the marked points. For example, portrait 18 passes the four probes but includes gold shoulder trim. The new cutter created 42 nonempty masks, including 9 of 13 portraits without visible scalp hair. Four subjects with visible hair had an empty cut. All 50 pairs rejoined exactly. No result is approved for the full roster.

**visual.json** contains the post-run review notes bound to each source checksum. The page starts with the first matching frame whose nonempty hair cut passes all marked points. Every result remains in the index. Use **Unexpected hair cuts** to inspect false masks and **Clear mask** to remove them.

A separate, optional first round of corrections in **reviewed.json** applies the visual body choices to 19 rows, holds special bodies and clears nine unexpected masks. It affects 27 distinct portraits. The file does not repaint incomplete hair. To inspect those choices separately from your own edits, use a fresh destination.

```sh
node trial24/correct.cjs . results reviewed.json first-review
```

All three outputs remain separate. The automatic report is the measurement. The visual notes describe where to check the artwork. The corrections are a starting point for manual work. For a future trial, check headgear, feather and fur exclusion across the full mask and test unusual lower bodies before scaling up.
