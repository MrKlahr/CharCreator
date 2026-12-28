# Formwright · Project handover

**28 December 2026 · OPV-App · Private development**

Formwright is a character creator for players and NPCs in One Piece Valor (OPV). It is also the workshop for turning a large collection of illustrated portraits into reusable parts. A player should be able to change clothes, hair, expression or form and still recognise the person underneath. The longer-term aim is to reuse the editor with original characters and worlds.

**Start here.** The working editor is release 18. The main branch contains the automatic pipeline through Trial 16. The owner has the private Trial 17 and 18 archives separately. This private recovery branch contains a **partial rebuild of Trial 19** after the compute workspace failed. No full Trial 19 result has been verified. No trial output from this work has entered the creator.

[Editor guide](creator/README.md) · [Automatic pipeline](pipeline/README.md) · [Trial 16 results](pipeline/review/README.md) · [Two locked cohorts](trial19/cohorts.json) · [Trial 19 checkpoint](trial19/README.md)

## 1. What we want the player to experience

Imagine putting Luffy’s hat on Conis. Her head should stay the same size, her ears should remain hers, and the hat should sit on her crown. Taking off the hat or her hair should reveal a complete head. Putting on a high collar should place the back of the collar behind the neck and its front fold across the chest. Switching from an average body to a stocky one should change the wearer and refit the outfit.

The target is a phone-friendly, front-facing editor. It supports character recipes, portraits, full-body illustrations and transparent, static map sprites. A recipe stores appearance choices. OPV remains responsible for game rules, inventory and permissions. Existing game portraits and saves should keep working while this is developed.

The production ambition is roughly **735 characters and NPCs**. That is a planning estimate. The Drive library contains duplicate archive names, alternate forms and variants. Count unique identities and forms separately before estimating remaining work.

## 2. What exists today

The editor already works. The current challenge is producing assets of consistent quality at scale. There are several levels of completeness in the gallery.

| Group in the editor | Entries | What is actually available |
| --- | ---: | --- |
| Original studio presets | 14 | The most editable group. Separate facial choices, layered hair, traits, individual wardrobe illustrations and equipment. Some skin and garment details still share paintings. |
| Layered builds | 12 | Trial 08. Includes animal and Mink work, regular and Sulong options for Wanda and Carrot, and another Randolph build. |
| New trials | 25 | Trial 09. Fitted standing outfits and six supplied portrait expressions each. These outfits are single clothed figures. |
| Fitted candidates | 35 | Earlier promising fits. They do not have the full wardrobe and feature coverage of the studio group. |
| Portraits | 33 | Source portraits retained while poor body fits are withheld. |
| **Total** | **119** | **118 distinct names. Randolph is present in two groups.** |

The 50-character experiments from Trial 15 onward are separate from that gallery. Gallery inclusion, a successful render and approval for production are three different decisions.

### Editing and output

- The studio started with four builds per male and female frame. Lean, average, muscular and stocky describe build. Standard and short describe height. Neck length is a separate control. Trial fitting also tests narrow and wide necks.
- Face sets, expression and individual features can be changed independently where assets exist. Eyewear, markings, scars and accessories have their own slots. A base appearance can have sparse alternate-form overrides.
- The editor saves locally in the browser. JSON moves recipes between devices. It can export transparent PNGs and a stack of visible layers. Some output layers combine clothing and body artwork.
- Game integration remains separate. For a future integration, map approved game equipment IDs to appearance slots and use the existing portrait when a character has no recipe.

## 3. Where the work came from

| Source | What it provides | Important limit |
| --- | --- | --- |
| Owner’s Google Drive, OPV → Cutout ZIPs → Characters and NPCs | Original character archives. Use the neutral expression for alignment and the other expressions for comparison. | A portrait may hide an eye, the neck, limbs or boots. A ZIP name alone is not a unique identifier. |
| OPV → Formwright - Body Parts | Earlier extracted material for Conis, Isuka, Baby 5, Deuce, Monet, Momonga, Prodi and Randolph. | Historical eight-character pilot. It is not the whole wardrobe library. |
| [Creator source](creator/README.md), creator/masters and the artwork packs | Registered facial drawings, studio hair, tailored outfits, accessory art, alignment data and browser code. | These are private working assets. The release includes illustrated extensions to incomplete reference pictures. |
| [Original portrait cutter](creator/tools/portrait-cutter/README.md) | Guided and blind approaches to the first six faces, landmarks, cut lines and alignment diagnostics. | A hand-marked hidden eye in the guided Sanji example is not evidence that automatic detection succeeded. |
| [Trial 15 baseline](pipeline/baseline/README.md) and [Trial 16](pipeline/README.md) | Source identities, body classification, fit calculations, saved detections, quality checks, comparison code and review data. | Raw trial portraits and model weights are outside the Git checkout. |
| Owner’s ChatGPT Library, OPV-App | Private replay packages and offline HTML comparisons. Exact names are below. | Access to GitHub alone does not give access to these files. |

Keep Drive originals unchanged. Never add private archive access tokens, temporary download URLs, credentials or user saves to Git. The recovery branch pins file names, byte counts and hashes. The raw images stay with the owner.

## 4. How we got here

**The first six.** Nami, Zoro, Carina, Sanji, Koby and Luffy established the style and the front-facing pose. Early composites squeezed faces, tilted heads, exposed ear-shaped gaps and made necks look too long or hunched. Four use source crops. Nami and Zoro received frontal redraws. We moved to measured landmarks and independent parts.

**The next eight.** A small See-through experiment and independent detection work led to the eight named portraits in the Drive folder above. Studio cleanup added complete head shapes, separate front and rear hair, detachable traits and individually illustrated outfits. The 14 studio presets represent curated work. Lower garments and shoes outside the source crop are interpretations.

**Bodies, species and clothing.** The team explored broad torsos, shorter limbs and separate animal anatomy. Dirt Boss’s scarf should be a wearable piece. Randolph is a rabbit, Bepo is a polar bear Mink, and Wanda and Carrot need distinct regular and Sulong designs. A generic human underneath every costume fails this test. Some cases in the current pipeline are held until a compatible body exists.

**The automated batches.** Repeated 25-character experiments exposed oversized heads, clipped jaws, shadows that looked pasted on and coats mistaken for body volume. For example, Demalo Black lost facial material. Yorki looked plausible in isolation but his head was too large against the body. The next 50 became the fixed comparison group.

| Stage | What changed | What the evidence says |
| --- | --- | --- |
| Trial 15 | Measured torso centre, neck, shoulders and compact frames. Used matching training bodies to isolate fit. | Of 50, a reviewer initially rated 10 promising, 19 needing work, 16 rebuilds and 5 held. All 450 geometry tests passed, including bad-looking drafts. Yorki and House were later downgraded. |
| Trial 16 | Classified unusual bodies and mixed subjects before fitting. Checked missing face regions, straight cuts, clothing and weapons. | 12 body holds, 8 cut holds, 16 reviews and 14 unflagged. Seven unflagged drafts had previously needed work. 38 fitted bodies passed all 380 mechanical tests. |
| Trial 17 | Used the same portraits and fits to recover facial regions and remove attached objects and clothing. | The private comparison shows 16 versus 17. Beards, long chins and overlap still confuse the masks. |
| Trial 18 | Reconstructed missing regions, tracked estimated pixels separately and strengthened defect detection. | The saved viewer reports 106 of 108 simulated defects caught, up from 78, on 36 previously unblocked heads. This is a controlled detector test. It gives no approval rate for unseen people. |
| Trial 19 | Protect identity, trim attached clothing and props, recover abrupt hair or fur edges and soften the neck join. | The first workspace disconnected during the run. This branch contains a rebuilt core, two pinned rosters and controlled checks. Neither group has a verified Trial 19 visual result. |

**Key lesson.** A head can meet the neck perfectly in every build and still be the wrong size, miss a cheek or carry a sword. Mechanical checks and human visual review answer different questions.

## 5. How the production process works

1. **Identify the reference.** Retain the original archive, the neutral image hash, variant and form. Disambiguate duplicates before processing. Use the same source through a comparison.
2. **Locate the person.** Estimate eyes, head, jaw, neck, shoulders, body extent and subject count. The later CPU workflow runs See-through semantic segmentation on the full image and on a mirrored close crop. It also uses independent face and head evidence and Grounding DINO detections. Earlier 30-step work was a separate experiment.
3. **Choose a body.** Estimate build from anatomy and visible landmarks. A loose coat can extend far beyond the shoulders. Hold an unsupported species, an uncertain crop or multiple subjects instead of silently assigning a human frame.
4. **Create and fit the layers.** Earlier experiments generated one estimated body per subject in opaque navy training clothes in groups of five. Cache those exact sheets. Project the front and back head layers with the same scale and position. Adjust body width, height and neck independently.
5. **Recover boundaries.** Compare masks and the original source. Prefer actual source pixels. Label inferred regions separately and preserve an untouched copy. Keep unresolved areas in review.
6. **Test and inspect.** Run each eligible fit in eight combinations of build and height plus two neck extremes. Check opacity under the cheeks, frame clipping, foot contact, foldovers and neck continuity. Review the portraits and full figures side by side on a phone. Keep every failure in the denominator.
7. **Build the wardrobe separately.** After a body works, recover the person’s own outfit, removable accessories and weapons. Test swaps across builds and body types. A training figure is an anatomy study. It does not complete this stage.

### Layer ownership

| Part | Required behaviour |
| --- | --- |
| Head and face | A full scalp and jaw remain when bald. Hair must never stretch, compress or move the face. The same transform moves the facial features together. |
| Hair and ears | Put continuous rear hair behind the ears and intact head. Draw fringe in front. Ears may be hidden without leaving cutouts. Long hair can pass behind shoulders. |
| Traits and equipment | Glasses, markings, scars, facial hair, hats, jewellery and weapons belong to their own controls. Luffy needs a complete crown under his hat. Randolph’s plume belongs to his hat. Prodi’s beard belongs in facial hair. |
| Neck and collar | Place the rear collar behind the neck and the front fold over the chest. Blend colour within supported skin only. Keep the outline, chin and shoulder anchors intact. |
| Body and form | Store the underlying build independently of clothing. Preserve species-specific ears, fur, paws, tails and proportions. Choose the active form independently of the outfit. |
| Outfit | Match the owner’s character reference. Check Conis, Baby 5’s maid outfit and Monet against the source. Never silently substitute someone else’s costume. Record what had to be imagined outside the crop. |

## 6. What has actually been checked

| Recovery check | Result | What remains unknown |
| --- | --- | --- |
| Repository identity check | 50 original names matched 50 source hashes and 100 stored body and parts detector records. The tracked historical data has 45 cut records and 38 fitted bodies. | A file match cannot detect a bad visual cut. |
| New archive selection | 25 Characters and 25 NPCs matched 50 different SHA-256 values supplied by Drive. All 100 selected names are distinct. | The archive checksum is different from the extracted portrait checksum. Recheck neutrals and character variants at ingestion. |
| Rebuilt code | 14 synthetic and roster checks passed in a JavaScript runtime. They cover face protection, garment trimming, source hair recovery, inferred tips, prop exclusion, neck colour limits and review rules. | The Node image adapter is syntax checked only. There are no verified scores for real portraits in Trial 19. |

The recovered trial code is under trial19/. No new model training was done. The owner needs a functioning compute workspace with the private archive and dependencies to finish the experiment. The code can be checked out privately without copying any original art to another service.

## 7. Recovery and next decision

The original workspace disconnected before its Trial 19 files could be saved. A subsequent restart also failed. The private repo contains a clean recovery branch. It does not contain a verified copy of the lost run.

| Private file in OPV-App | Role |
| --- | --- |
| Formwright-Trial-18-Pipeline.zip | First recovery target, 223,543,555 bytes. Inspect its actual directory structure and bundled instructions after extraction. |
| Formwright-Trial-18.html | Last saved visual baseline. Use Cuts, Changes, Layers, Full body and Jaw & neck. Teal marks recovered source material and orange marks estimates. |
| Formwright-Trial-17-Pipeline.zip and Formwright-Trial-17.html | Previous repair stage and comparison. |
| Formwright-Trial-15-Pipeline.zip | Earlier private source material and body sheets for the original group. The repository’s Trial 16 replay uses this archive. |

**Resume in this order**

1. Read [the checkpoint instructions](trial19/README.md). Restore the private Trial 18 archive into an isolated working copy. Verify the 50 neutral hashes against [cohorts.json](trial19/cohorts.json). Confirm the old viewer can be reproduced before changing the fit.
2. Check the rebuilt Trial 19 modules against the actual Trial 18 layout. Preserve the existing review decisions and inherited reconstruction masks. Save a versioned copy of the working adapter, parameters and model versions before scoring.
3. Run the original 50 first. Check Jaki’s cheeks, Bimine’s rear hair and collar, Happygun’s hair ends, Kop’s chin, Jorge’s beard, Boo Kong’s weapon and Yorki’s proportions. Use these as inspection examples only.
4. Apply the **identical frozen rules** to the 50 new entries, 25 NPCs and 25 Characters. Check the archives against [archives.json](trial19/archives.json). Recheck the extracted neutral hashes and any alternate identities. No individual corrections, rerolls, name-specific rules, swaps or omitted failures.
5. Return two separate counts and a review gallery. Show original, previous cut, new cut, changed pixels, neck close-up and full figure at the same scale. Identify missing inputs explicitly. Have a reviewer inspect the unflagged cases as well as the warnings. If new examples influence tuning, use another fresh sample for the next generalisation test.

**Promotion decision.** Keep experiments outside the live creator until the owner reviews the results. Only then consider moving approved anatomy into the studio. Character-specific clothing and fully interchangeable pieces still require their own pass. Do not extrapolate production time or readiness for the full roster from geometry checks.
