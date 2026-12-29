# Creator Review · Trial 25

A private comparison of two scalp-hair cutters and body suggestions for 25 characters and 25 NPCs. Reviewers can score the results, describe what matters and choose which mask to keep for further work. Nothing is admitted to a game. The in-game editor, owner preview on port 3000 and saved campaigns are untouched.

## How to review

1. Open the private page in the running Codespace on port 3025. Select a portrait or use the index. Turn on **Full body** to inspect the lower silhouette, shoulder trim and the ends of long locks. **Source** shows the original scaled portrait.
2. **Highlight** uses mint for the selected hair. **Compare to trace** shows agreement in mint, missed hair in pink and extra material in orange. The checkerboard in **Remainder** shows the empty space where hair was removed. No hidden skin is synthesized.
3. Read the Codex review and choose your own hair and body scores. A 1 means redo, a 3 means the choice is useful but needs work and a 5 means it looks right. A sensible hold can earn 5. The body rating assesses the suggestion or decision to hold. The study does not render a new body. Both ratings count toward progress. Tap a selected number again to remove it.
4. Type a description or explain a correction. Notes can be saved on their own. Use **Change frame or mask** for a specific choice. Filter by your notes, different ratings, missing scores or the problem you want to inspect. **Next unrated** returns to the first incomplete review after the current portrait.
5. The served version saves each change in the private Codespace. Wait for the saved message before leaving. If another tab changed the portrait, export your draft and reload to see the other version. **Export reviews** makes a private JSON backup. A downloaded HTML copy has its own import and export controls and does not connect to the server.

Scores and comments remain separate from the automatic data. The owner can ask for a later review of the stored notes. There is no background model call, publication, live DM connection, or automatic training. Treat comments as reviewer feedback and plain text only. Never copy them into Git or an issue.

## Private server

This single-owner app relies on the private Codespaces forward for access. Use only a trusted, owner-only Codespace and keep the port private. The server binds to loopback and uses Node 24 built-ins. Point it at a private directory outside Git with the following layout.

```text
app/Creator-Review.html   generated review page
app/blind.json            ordered IDs and source digests
private/feedback.json     created on the first saved change
```

Run `node trial25/server.cjs /path/to/private-review`. The app uses port 3025. Stop the process before replacing its server code. A Codespace restart requires starting the process again. The owner’s private directory persists separately from the ephemeral study. Never replace the private directory with a test fixture. A revision check prevents stale edits, and each save replaces the data file atomically. The server has no directory listing, wildcard file route or campaign access. HTTP review records contain the slot, source digest, version, timestamps, two scores, optional frame and mask decisions and the plain-text note.

## Study method

The experiment uses the accepted release detector. Trial 24 runs independently as a historical comparator on the same newly selected portraits. No pending experimental module is imported into Trial 25. The Git branch contains no reference art, fitted models, owner feedback, personal exports or access tokens.

- Training uses 150 earlier sources for body decisions. 140 include hand-traced hair examples or negative examples. The deterministic model uses portrait-level tree votes and boosted pixel classifications. Evidence includes local colour, gradients, texture, contour geometry and relative head position.
- A strong patch must connect to a plausible temple or hairline. A lock passing the jaw toward a shoulder needs colour evidence near the scalp. Fur evidence can suppress a cut. Body checks look for off-centre shapes, single tapers, flares and sweeps below the waist. Absent evidence can leave a body on hold.
- Single ZIP candidates in the two owner folders were screened for earlier titles, catalog entries, the inspection set, legacy wardrobe names, ambiguous duplicates and split or alternate packages. The size window was 8–68 MB. Sorting used SHA-256 of a fixed Trial 25 prefix and normalized title within each group. Each selected archive supplied only its neutral PNG. A landscape file failed the portrait input contract before review. The first reserve in the same folder replaced that slot. It stayed a separate rejection test.
- A source digest cannot recur in the training and test lists. The inference runner receives only ordered anonymous slots, expected digests and pixel data. The two frozen runs finished independently of the visual marks. The reviewer drew the new outlines on source-only sheets before inspecting predictions. This is a single reviewer's approximate judgment. Headgear, shoulder trim, fur or feathers and unusual anatomy can overlap.
- The area comparison uses a 256 × 384 grid with a source-alpha threshold of 128. It omits cells within a three-cell radius of a hand-traced boundary. Pooled F1 counts twice the matched area divided by twice the matched area plus misses and false inclusions. It cannot certify individual edges. Empty references get a separate count of any nonempty mask. These values use a different metric from the earlier isolated point probes.
- Body matches are reported among the proposals, with held cases shown separately. Native RGBA bytes are partitioned into two disjoint full-size layers. Rejoining the decoded PNGs must recover every source byte. That verifies pixel ownership independently of artistic quality.

## Reproduce the private comparison

The portable package includes measurements, fitted model, both sets of full-resolution hair layers, blind keys, visual assessment, code, tests and a pinned private npm lock. The original owner archives stay separate. Use Node 24, npm and, for extracting the owner archives, Python 3.11 or later. Run the following in a fresh extracted kit. The optional offline install flag assumes a populated npm cache.

```sh
sha256sum --quiet -c SHA256SUMS
sha256sum --quiet -c rules.sha256
sha256sum --quiet -c locked.sha256
npm ci --ignore-scripts --no-audit --no-fund
npm test
node trial25/learn.cjs . measure.json retrained.json
cmp model.json retrained.json
python3 trial25/restore.py . /path/to/owner-archives
node trial25/run.cjs . repeat
cmp out/audit.json repeat/audit.json
node trial25/score.cjs . previous repeat
cmp out/report.json repeat/report.json
node trial25/gallery.cjs . previous repeat
cmp out/Trial-25.html repeat/Trial-25.html
```

The optional extraction command checks the ZIP and neutral PNG digests. It accepts archive stems from **sample.json** or zero-padded study numbers. The fuller working backup includes **src** and **dev**. With the original development set, `node trial25/data.cjs . measurements.json` rebuilds the measurement cache. Exact byte equality is a check for the same platform and library versions.

Run `CHROME=/path/to/chrome node trial25/browser.cjs . previous repeat browser-check` for the standalone and temporary HTTP tests. Run `node trial25/apply.cjs . previous repeat Creator-Review-25.json reviewed` to apply the selected frame and layer decisions to a new folder. It only creates layers for edited portraits, omits held masks and never approves a character. Ratings and descriptions stay in the original review file. Use new output directories for each command.

The code uses the existing Sharp image dependency. Playwright Core is needed only for browser checks. The review server needs neither package.

## Trial 25 findings

The measured tradeoff rules out an unattended roster pass. The new cutter excluded much more non-hair material, but dropped too many true locks. The reference set contained 42 portraits with visible hair and eight without. Five were labeled fur or feathers. All five kept an empty layer in Trial 25.

| Same 50 new portraits | Trial 24 | Trial 25 |
| --- | ---: | ---: |
| Correct body suggestions | 17 of 24 | 23 of 34 |
| Held special bodies | 14 of 18 | 12 of 18 |
| Any false cut on a hairless portrait | 7 of 8 | 2 of 8 |
| No cut despite visible hair | 2 of 42 | 11 of 42 |
| Hair area precision | 66.6% | 80.7% |
| Hair area recall | 55.7% | 45.9% |
| Pooled area F1 | 60.7% | 58.5% |
| Headwear subset F1, 17 portraits | 32.1% | 33.6% |
| Shoulder trim subset F1, 7 portraits | 59.3% | 46.4% |

A lower false-cut count does not establish a better outline. In particular, the hairline support rule can suppress short crops and dark hair under a brim. The lower-body check caught the two known tail mistakes in development, but the new sample still included six special bodies with ordinary proposals. Of 50 new images, the reviewer rated 23 hair results and 35 body decisions at least four out of five. These are subjective assessments after scoring. Owner ratings are separate and do not enter the table.

The next useful experiment is to review disagreements first, then test a fallback for weak roots and an explicit anatomy check on another unseen group. Keep both versions available for individual review.
