# Trial 21 · Two blind registration runs

The 18R evidence belongs only to its original 50 sources. For this test both groups start from neutral PNGs. The same local detector searches four views, measuring visible eye pairs on full and closer, unmirrored and mirrored images. It requires agreement and checks placement, proportions and visible torso support. The cutter produces a provisional head with projected hair and ear masks. Trial 20 refines it and checks source provenance. Every diagnostic fit uses one neutral training card with sampled skin and measured head scale. There is no per-subject training art, saved detector box, manual guide, model call, species recognition or automatic acceptance.

Use the same Node installation as [Trial 20](../trial20/README.md) and Python 3.11 or newer. Preserve the 50 fixed archives as 01.zip through 50.zip in their own private folder, following the fresh keys in trial19/cohorts.json. The intake checks the archive checksums, requires a unique neutral.png and checks extracted hashes across both groups. It extracts no code or user-supplied paths.

~~~sh
mkdir /private/pair
python3 -I trial21/prepare.py /private/archives /private/fresh
# From the reviewed 18R reproduction kit root, generate a generic body card.
node /path/to/CharCreator/trial21/stencil.cjs /private/pair/standard.rgba
# From this repository root, run the two commands in order.
node --expose-gc trial21/blind.cjs original /private/18R/private/prepared/source/inputs /private/pair
node --expose-gc trial21/blind.cjs fresh /private/fresh /private/pair
~~~

Use a fresh output directory for each pair. A complete original run with the same code and renderer versions is required to start the fresh pass. Open each group's review.html locally. Select Body to compare the study alongside the source. Diagnosis is separate from the mechanical decision. Treat every output as unapproved, including those marked Review.

| Group | Portraits | No fit | Study fits | Cuts changed | Geometry |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 50 | 31 | 19 | 13 | 190 / 190 |
| Fresh | 50 | 26 | 24 | 16 | 240 / 240 |

The standard body exposes a serious blind spot. The detector sometimes chooses a hat, emblem or animal feature as the eyes. Broad bodies, long beards, ponytails and wide hats are also poorly served. A passing geometry score says nothing about whether the correct face was selected. Do not process the full collection with this detector. Add an independent face and species check, an abstention path for incomplete head coverage, and a reviewed measurement workflow. Use a further unseen group for any generalisation claim once these examples inform changes.
