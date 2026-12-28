# Formwright · Portrait cutter

Open **pilot/review.html** in a browser after extracting the ZIP. No installation is needed for review. Select Nami or Zoro, then switch between **Source**, **Cut lines**, **Axis**, **Fit** and **Fit axis**. Select a piece to open its transparent PNG. The artwork and review files stay local.

**blind/review.html** is the same six portraits with all saved guides disabled. This shows the quality to expect on first contact with an unfamiliar image. Compare the outlines around the ears, fringe, glasses and hat. Sanji is an example of a failed automatic eye pair. The guided run uses his visible eye and a manually marked estimate for the eye behind his hair. There is no separate hidden eye in the source pixels.

## Run on a new set

Use Node.js 22.2 or newer. From the extracted folder, install the two dependencies once and try the example run.

```sh
npm install
npm test
npm run demo
```

Open demo/review.html. Use a fresh output directory for each run. These commands illustrate three separate runs.

```sh
node cut.cjs "/path/to/Characters part 01 of 14.zip" first-pass --inspect --limit=20
node cut.cjs "/path/to/expressions/Characters" all-drafts
node cut.cjs examples compare-detector --blind --inspect
```

- A source can be a single image, a folder of named PNG, WebP or JPEG portraits, a tree of character folders, a ZIP, or a folder of ZIPs. Inside character folders and archives the reader selects neutral or 01 neutral and skips other expressions. Unpack multipart, ZIP64 or encrypted files first. The reader seeks into ordinary ZIPs one member at a time.
- The script does not read Drive credentials or call an online model. Give it a local copy or a synced folder. It only creates output under the selected new directory.
- **--inspect** skips the separate PNG pieces. **--blind** ignores the profile library. **--limit=20** stops after 20 inputs. **--profiles=PATH** uses a different directory of JSON files.
- An input error is recorded in the report. The batch continues and exits with status 2. Invalid commands and setup failures exit with status 1. Review flags alone keep status 0.

## What to verify

1. **Eye line.** The detector searches multiple scales for paired dark centers, surrounding light areas and face-colored regions. It uses those anchors to define a level frame. A positive offset points to the viewer’s right. Distances use eye spacing as 100%. Source tilt is the original angle, even when the preview is displayed upright.
2. **Contours.** The scanner looks for dark mouth and chin edges, follows the jaw, estimates the hairline and finds likely ear and neck regions. Source pieces divide the visible image into non-overlapping PNGs. The body is a single remainder below the neck. These are visible pixels only. They do not reconstruct hair-covered features, hidden garment regions or missing limbs.
3. **Proportions.** Review the eye line, nose, mouth and chin marks, jaw widths, neck width and shadow drop. Shadow drop measures the median brightness difference under the chin relative to the cheeks. It can reflect intentional lighting, skin tone or a collar. An offset is a 2D landmark measurement, not a 3D estimate of head rotation. Thresholds in lib/layers.cjs are review cues calibrated on this sample.
4. **Review.** Every new automatic outline is a draft. Be particularly careful with sunglasses, large hats, covered eyes, non-human features, unusual colors, profile views and opaque backgrounds. The detector assumes a near-front portrait with warm skin above the torso. Test a diverse subset before a large run. A zero pixel mismatch proves the cut has no loss or overlap. It cannot certify anatomical accuracy.
5. **Lock or revise.** A known source is matched by its SHA-256 checksum. Copy the output landmarks.json into your profiles directory under a unique name. In a saved mask profile, edit paths and anchors together. Coordinates start at the stored origin in source pixels. Left and right mean the viewer’s sides. Set locked to true to prevent optional fits. To retrace a new outline supply just the hash and eyes as a pair of full-image [x,y] points. Optional nose, mouth and chin points work in that same frame. Rerun to another output folder and review again. Avoid duplicate hashes.

## Output

Each portrait has an analysis.json with source dimensions, offsets, flags, statistics, part sizes and original x/y paste coordinates. Place each PNG at its saved offset on an initially transparent canvas for exact reassembly. The script checks visible RGBA bytes after decoding the exported PNGs. The batch summary is in index.json and summary.csv. Filenames are sanitized, and repeated names get separate numbered folders.

The six source profiles reuse hand-traced Formwright contours. Only Nami and Zoro include optional, reversible fit settings. Nami’s nose moves within a feathered interior patch. Zoro’s skin shadows are lifted while retaining dark ink. The proposed PNG and its landmarks are separate from the source pieces. A fit never changes the original file, and the CLI never publishes or promotes a preset.

Luffy is locked. The script makes no universal face template and never forces another character to match his proportions.
