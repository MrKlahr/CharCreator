# Formwright · Trial 15

**Keep the changes in the private trial.** On 50 new entries, 10 look promising as anatomy drafts, 19 need further work, 16 need rebuilding and 5 were held. The original outfits have not been reconstructed. No result has been promoted to the creator.

## Comparison

The new proportions helped more often than they hurt. On the 45 entries that received both fits, I rated 24 better, 19 similar and 2 worse. The median distance from the head anchor to the upper body centre fell from 5.29 pixels to 0.50 on the same canvas. All 450 geometry tests passed, including on the 16 visual rebuilds.

- Akudai Kanzaburo, Wallace and Ishigo Shitemanna benefited from the broader, straighter shoulders.
- Sig and Ganryu regressed. Some outfit width carried into the underlying body or made the face look too small.
- Kop lost part of the chin. Boo Kong retained a club, hand and original shoulder fragments. A simple overlap test misses these failures.
- The system held Horo, Rosario, Gomorrah, Hihimaru and Taroimo. It still put human anatomy under Chuji and Sodom. Of the two compact fits in this sample, both were animals. Neither qualified as a promising draft. Cotton and Bimine illustrate cases that the compact rule missed.

The priorities for the next experiment are to detect body plan and subject count before generating a body, reject obvious gaps and attached props before rendering, then check body width against visible shoulder landmarks instead of coat width alone. Test short human proportions separately on sources with visible legs.

## Earlier examples

These are development checks. They do not contribute to any of the new-sample numbers.

| Subject | Trial 14 | Trial 15 | Remaining issue |
| --- | --- | --- | --- |
| Charlotte Cadenza | 104 px face, 435 px shoulder span | Same scale | The beard still shares a head layer |
| Dotaku | 7.91 px centre offset | 1.00 px | The source expression is slightly asymmetrical |
| Fugetsu Omusubi | 64.92 px face width | 95.68 px | The hair ends in a straight line |
| Fen Bock | 230 px shoulders | 329 px, face unchanged at 78.78 px | The collar still needs a softer edge |

The shorter examples retain their original faces. The fitted hip-to-ground distances dropped from 394 to 293 pixels for Ahho Zurako, 395 to 294 for Ally, 368 to 274 for Doran and 414 to 329 for Flapper. Flapper's tail still follows the head. All eight passed their ten mechanical tests.

## Scope and sample

This is a private anatomy experiment. No live creator files, presets or Drive originals were changed. The archive includes private copies of the reference portraits, so keep it private.

The eight examples on the two small comparison sheets belong to the development batch. The 50 test subjects are new. The selection used the OPV Cutout ZIPs directories, with 25 entries from Characters and 25 from NPCs. After excluding previously used names, duplicate names, obvious variants, split files and archives outside the 12–78 MB range, the script sorted by a seeded hash inside each group and alternated the two lists. The sample is balanced across those folders and excludes some archive types. It is not a random estimate for the entire game. Some subjects are animals or share a portrait with another figure.

The 50 downloaded neutral PNGs have distinct hashes. None appeared among 150 earlier neutral files. A hash can identify a repeated image but cannot detect every alternate depiction of the same subject. The selection was made from file metadata. The first detector and segmentation jobs ran in parallel with work on the old examples. I froze the fit, routing, extraction, generation instructions and neutral files before inspecting the new lineup or generating its bodies. There were no hand corrections, name-specific fitting rules, replacement subjects or selected rerolls. Visual grades were recorded after rendering. They never enter fitting.

## What the two versions share

1. An independent head detector, facial landmarks and the See-through semantic model on the CPU. The model ran once on the neutral and once on a mirrored close crop at 448 pixels. The two maps inform edge-aware extraction at the original resolution. These are semantic passes. There was no 30-step diffusion run, training or fine-tuning.
2. One generated training body per source, created in ten groups of five using the same instructions. The body is a visual estimate of anatomy in an opaque navy training kit. This study does not reconstruct the original costumes, recover hidden anatomy exactly or separate every trait. The generator can mistake species, sex, build, age or the number of people.
3. The same cutouts, body plate and front/rear split in both fits. The older fit runs the Trial 14 positioning rules on these new inputs. The Trial 15 fit measures the centre of the upper torso at several heights, adjusts the shoulders and torso separately from the face, eases the neck into the clavicles and shortens the limbs for compact frames. The head scales uniformly.

Held references do not receive a final fit. The earlier preparation stages still process their source portraits and sheet columns. A held source remains in the denominator of 50. Animals and mixed subjects are not removed from the review.

## How to read the review

- Promising means the default draft has plausible proportions and a credible head join. It still needs its own outfit and visual approval.
- Needs work means a local edge, neck, dropped detail or body shape remains questionable.
- Rebuild means a serious cut, incorrect body plan or major loss of identity.
- Held means the shared checks stopped the fit. An entry held for review is unresolved.
- Better, Similar and Worse describe my comparison of the two default fits on exactly the same underlying assets. A better fit can still be a rebuild. The grades are one visual review with both versions visible.

Each fitted entry has ten geometry tests. These cover four builds at standard and short heights, a long narrow neck on the lean build and a short wide neck on the stocky build. The checks look for clipping, empty rows, neck overlap, two-foot ground contact and foldovers along each scanline. A broad jaw also triggers an opacity test under the face. The tests cannot verify the species, torso volume, neck anatomy, hair edges or likeness. A geometry pass is never sufficient for approval.

The centre offset is the median absolute distance in pixels from the head anchor to the midpoint of the body silhouette in the upper chest band. The shoulder span uses the median outer width in that band. The estimated face width scales the original face guide by the two transforms. All three are measured on an 864 × 1280 canvas. These are internal measurements. Perfect symmetry alone would not prove the result looks natural.

## Inspect or replay

Open the separate Formwright-Trial-15.html locally. Choose a character or filter by route, visual rating or change. Reference compares the source with the new fit. The comparison view shows both fitting methods. Layers isolates the front, back and body. The PNG export follows the selected layer and current fit. The notes and scores describe the default test. A hold displays its reference alone.

| Path | Contents |
| --- | --- |
| review/audit.csv | Ratings, reasons, change, geometry scores and shoulder measurements for every entry |
| review/summary.json | Counts from this run |
| checks.csv | All ten tests per fitted entry |
| comparison.json | Measurements under both fits |
| source/sample.json | The fixed roster and source archives |
| source/inputs | Original neutral cutouts |
| source/masters | Generated body sheets in the original order |
| source/generation.json | Shared instructions and membership of each sheet |
| source/output and output | Full-view and close-crop semantic data |
| routes.json | Automatic route, measurement flags and hold reasons |
| cuts | Source-sized cutouts and measurements |
| layers | Registered front, back and training body assets |
| old and renders | Earlier and newer fit on the same inputs |
| cal | The earlier development examples, separate from the test |
| gate | Frozen input and code checksums |
| engine and prior | Both versions of the fitting and rendering code |

Use a clean extraction on little-endian Linux, with Node 22.12 or newer, npm, a C++17 compiler and standard Linux tools. The tested host used Node 24.24.0. Install dependencies and verify the included outputs.

~~~sh
npm install
npm run verify
node code/pixels.cjs
~~~

To rebuild the HTML and PNGs from the included layers and renders, run npm run viewer. To rebuild starting with the cached generated sheets, detections and both sets of semantic labels, run npm run replay. Replay replaces derived files inside that working copy. It reuses the saved visual annotations. Reassess them if changing the code or sources. To run the optional browser checks, install Chromium with npx playwright install chromium or set CHROME to an installed executable and run npm run smoke.

Inference and body generation are outside replay. Their outputs are cached so you can test the fitting rules without an account or GPU and without changes in generated artwork. The scripts and original model hashes document the prior steps. To repeat inference from scratch would require the original See-through and anime-face-detector source trees, weights and their Python environments. These are not bundled. The archive does not publish to the creator or upload to Drive.

