# Creator Review · Full portrait and assets

The current private review opens on **Full portrait & assets**. The first 25 slots are NPCs and the next 25 are characters. Use `#parts-14` for the worked dress example or `#hair` for the earlier two-cutter page. Everything here is a draft. No game asset is admitted.

1. Choose Body, Clothes, Face or Hair. The left picture is the neutral reference, the middle picture shows what the script found on the full image and the right picture shows a separate hand-guided draft. Select a picture to enlarge it. The twelve expression thumbnails are for checking identity and expression. Only the neutral supplies artwork. The expressions never enter model fitting or the score.
2. **All parts** maps the four classes. **Highlight** shows one on the portrait. **Compare to trace** shows accurate, missed and extra areas. **Isolate** removes the other classes. All four have an area F1 score where measurable. The Codex body decision assesses the starting frame and is separate from the visible body mask.
3. **Single asset** isolates the guided layer. **Bald head** shows the assembly without scalp hair. **Assemble** brings the hair back. Headwear belongs to clothes. For the unobstructed head alone select Face. **Save draft PNG** saves the displayed preview at 512 × 768. Use the private PNG folders for the native 1024 × 1536 art.
4. The 32 subjects with human proportions have a covered fitting form under the clothes and a reconstructed scalp behind the face. The size grid uses the release 18 fit plan for four builds at regular and short heights. It reuses pins for the body and clothes and translates the head. These are preview projections. Cropped references stay cropped. The other 18 drafts have visible pieces only. Treat anatomy, retained hair, seams, disconnected pieces, held items and hidden surfaces as manual review points.
5. The four ratings here apply to the script cuts. The hair rating is shared with the earlier view. The body decision in that view keeps its original value. **Next unrated** and the progress count follow the active set of ratings. Notes belong to the portrait in both views. Old saves and exports may omit the three additional ratings. The server preserves them if an earlier client saves without those fields.

### How the parts are made and checked

The two sets of native PNGs answer different questions.

- `drafts/` contains the hand-guided build. Paint body, clothes, optional contact, face, hair in that order. The form under the clothes is a fitting estimate. The gallery clips it to the reference silhouette when dressed. For slot 14 an extra contact mask puts the hand above the repaired dress. The repair uses neighbouring fabric and the opposite fold. The high resolution hand refinements for 04, 14, 19 and 44 are outside the evaluation. The drafts are derived from neutral artwork with reconstructed areas. They still need finishing, particularly under bangs, hats and overlapping arms.
- `parts/` contains the uncorrected visible cuts. Rejoining those four decoded layers reproduces every neutral RGBA byte. Trials use ordered, digest-bound slots. The frozen Trial 25 hair cut has priority. For the other three classes, five groups are assigned by zero-based slot modulo five. Each group uses only the other 40 portraits for fitting the face and body classifiers. Clothes includes props, gear, accessories and remaining material. A hand trace assigns visible scalp hair first, then face including beards, exposed anatomy, and finally clothes. Manual guides are approximate. These are cross-validated development results on the 50 portraits, not independent production validation.
- The display and scores use 256 × 384 grid decisions. A weak alpha cell below 128 and a three-cell band at changes of class are omitted from scoring. The grid retains the dominant hair area. The native PNGs preserve fine hair edges, assigning spare non-hair pixels in a hair cell to the remainder class. This four-way measure uses a different uncertainty band from the earlier binary hair comparison. Neither gives credit for hidden areas in the reconstructed assets.

| Visible region | Correct cells | Missed | Extra | Pooled F1 |
| --- | ---: | ---: | ---: | ---: |
| Body | 187,480 | 308,061 | 119,290 | 46.7% |
| Clothes | 1,703,756 | 120,218 | 434,770 | 86.0% |
| Face | 55,858 | 68,496 | 31,272 | 52.8% |
| Hair | 95,019 | 109,674 | 21,117 | 59.2% |

The script often assigns skin to clothing. Its hair layer was empty for 17 portraits, including 11 misses. One face layer was empty. Empty layers are preserved as transparent files. Start with the visible body and face misses before any larger batch.

### Recreate this extension

Use Node 24, npm and Python 3.11 or later. Keep the two private layer folders and study inputs in a private directory outside the repository. The numbered ZIP inputs must match the selected sample, including the reserve used in slot 26. The original owner archives, their extracted expressions and reviewer feedback are excluded from the layer downloads. The private guides carry the subject digests, hand outlines, head bounds, seven body pins where supported and optional contact corrections. Use the same frozen comparison files as below. Run the commands in a new private copy with fresh destination paths.

```sh
python3 trial25/references.py . /path/to/numbered-zips expressions
node trial25/expressions.cjs . expressions sheets
node trial25/parts.cjs . out parts
node trial25/assets.cjs . parts drafts
node trial25/gallery.cjs . previous out parts drafts sheets
node --test --test-isolation=none trial25/*.test.cjs
CHROME=/path/to/chrome node trial25/browser.cjs . previous out browser-check
```

The previous hair-only package uses the original instructions below and its own copy of the code. Without the last three directories the gallery builds the hair comparison only.

## Original hair study

A private comparison of two scalp-hair cutters and body suggestions for 25 characters and 25 NPCs. Reviewers can score the results, describe what matters and choose which mask to keep for further work. Nothing is admitted to a game. The in-game editor, owner preview on port 3000 and saved campaigns are untouched.

### How to review hair and frame choices

1. Open the private page in the running Codespace on port 3025. Select a portrait or use the index. Turn on **Full body** to inspect the lower silhouette, shoulder trim and the ends of long locks. **Source** shows the original scaled portrait.
2. **Highlight** uses mint for the selected hair. **Compare to trace** shows agreement in mint, missed hair in pink and extra material in orange. The checkerboard in **Remainder** shows the empty space where hair was removed. No hidden skin is synthesized.
3. Read the Codex review and choose your own hair and body scores. A 1 means redo, a 3 means the choice is useful but needs work and a 5 means it looks right. A sensible hold can earn 5. The body rating assesses the suggestion or decision to hold. This earlier comparison looks only at the frame decision. Both ratings count toward progress. Tap a selected number again to remove it.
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

Run `node trial25/server.cjs /path/to/private-review`. The app uses port 3025. Stop the process before replacing its server code. A Codespace restart requires starting the process again. The owner’s private directory persists separately from the ephemeral study. Never replace the private directory with a test fixture. A revision check prevents stale edits, and each save replaces the data file atomically. The server has no directory listing, wildcard file route or campaign access. HTTP review records contain the slot, source digest, version, timestamps, the original two scores, up to three additional visible-part scores, optional frame and mask decisions and the plain-text note.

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
