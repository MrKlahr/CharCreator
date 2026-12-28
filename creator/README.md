# Formwright

A private, front-view character editor. Serve dist over HTTP. The editor uses browser storage, with no server API, accounts database or runtime package installation.

## Editing

* Body opens a full preset as a separate draft. Undo returns to the preceding draft. Save keeps named characters on this browser. Export a JSON recipe to transfer a character.
* Neck length is below Height in Body. Natural uses the preset's own fit. Shorter and Longer move the head and its accessories together without stretching the face. Older recipes open at Natural. Skeletons keep their fixed proportions.
* Face offers either a set of features or individual choices. Expression and facial shape are independent. Named eyes and hairstyles start with the colors from the original artwork. The color controls can override or restore these.
* Hair previews use the active face. In Face → Ears, choose None to check a haircut without ears. Earrings return with the ears. Bangs can cover features without moving them.
* Outfit sets apply clothes, wristwear, shoes, earrings, headwear, back items and weapons together. Individual categories can replace or remove parts without changing identity. Base layers is a preview and export option.
* Traits controls eyewear, face tattoos, scars, bandages and aviators above the hair. Clear face traits resets those five choices in one undoable step. Facial hair is in Hair. Face sets, expression changes and outfit swaps leave the choices alone.
* Base holds the complete appearance. Alternate is a sparse set of overrides. New scars and equipment on the base carry over unless the alternate form overrides that field. Importing JSON creates a draft and never overwrites an unrelated roster entry.
* PNG outputs have a transparent background. The map sprite is a static front-facing cutout.

## Source and checks

The shared version 2 appearance schema in dist/model.mjs accepts version 1 records and upgrades missing slots. Player and NPC records share this schema. Only appearance choices reach the renderer. World fields are descriptive and grant no equipment, powers or permissions. The private preset list lives in dist/cast.mjs. Its artwork and alignment data are specific to this pack.

dist/draw.mjs takes the eight supplied humanoid templates and calls the layer renderer in dist/paint.mjs. Decode forms.webp and every sheet listed in names, then call prepare(sheet, undefined, imagesByName) once. Pass a canvas, effective(character) and the desired view to render. A fourth true argument hides equipment. dist/equipment.mjs draws the extra weapons from body landmarks. Four presets use lossless crops from the OPV expression sheets. Nami and Zoro use frontal redraws of their previous portraits. dist/neutral.mjs and dist/front.mjs contain the masks and landmarks in source coordinates. dist/hair.mjs covers the separate generic styles. Each costume fits the selected frame using independent horizontal and vertical landmarks. Pieces from separate outfits register at the belt, cuff and boot openings. Art fits are estimates. Overhanging hair, strongly different shapes and contrasting sleeves can leave visible seams. Skeletal faces use a fixed skull.

## Fitted portraits

Every named head has its own scalp, temples and cheeks. Each style has its own rear silhouette and foreground strands. Long styles may also have a layer behind the shoulders. The renderer puts ears and the intact face between the hair layers and places earrings under the fringe. It builds and caches hair by style only. The source cutouts are used to sample texture, never to fit a particular ear. Hidden portions of ears and locks use existing textures, mirrored where necessary. Randolph keeps his tall ears when his hat comes off. A high collar has two passes so the neck covers the inside and the front fold crosses the chest.

Run node pack-lengths.cjs /path/to/Formwright-Layers to rebuild the extended locks for Conis, Monet and Baby 5 from their full portrait and body labels. Commit the generated dist/lengths.mjs and dist/art/length-*.webp together. The original source portraits are unnecessary at runtime.

The fourteen presets include eight additional portraits from the OPV 30-step batch. Conis, Isuka, Baby 5, Deuce, Monet, Momonga, Prodi and Randolph use registered head layers and individual full-length costumes. Each human face and the rabbit head now have their own eye pair with brows, nose and mouth. The older registered drawings still supply details such as earrings, hair, hats, ears and facial hair.

## Clean faces and attachments

The three illustrated master sheets in masters/faces supply fourteen named designs and six studio shapes for each frame. In pack-faces.cjs, each source is aligned at the eye midpoint. Crown and chin heights are calibrated separately. dist/landmarks.mjs and dist/art/heads.webp must change together. Rebuild Isuka's plain fringe and separate goggles from the same directory.

dist/face-parts.mjs places each feature using the receiving face's landmarks. Only the base determines outline alpha. An unmodified neutral face retains the registered pixels. The layer exporter calculates ink and highlight opacity relative to a continuous skin plate so the individual features stack over the same base. Different face shapes require fitting when used outside the studio. The registration data records the centre, eye spacing, nose and lip height.

Whole presets receive traitsFor(name) from dist/cast.mjs. Selecting Face → Sets applies features alone. The appearance reader recognizes legacy recipes without the tattoo key and restores details on matching old face and eye sets once. An explicit None in a current record always wins. The skeletal template keeps its own skull and limited eyewear. A selected fringe may obscure a frame. The old six-portrait inspection page records the original cut lines, before the studio redraws.

To rebuild the earlier packed atlases for legacy accessories from the extracted archive, run node pack-portraits.cjs /path/to/Formwright-Layers before the rebuild commands below. Original Drive data and model inference are unnecessary at runtime.

Run node --test model.test.mjs for schema and asset checks. Rendering checks use @napi-rs/canvas 0.1.100 in the development environment. Run node --expose-gc --test model.test.mjs artwork.test.cjs for all checks with the full-resolution image buffers released between presets. Run node gallery.cjs after changing the sheets or drawing code to rebuild the small static WebP control previews. This dependency is unnecessary on the published site.

This studio is standalone. Existing game saves and portraits are untouched. For future integration, map approved game equipment IDs and active appearance keys into validated visual parts outside the renderer. Keep the existing per-form portrait rules for records without a recipe.

## Portrait analysis

The Body panel links to the original six-portrait report in dist/inspection/review.html. The command-line tool is in tools/portrait-cutter. Its README covers runs against new source folders and ZIPs. The downloadable kit additionally contains sample inputs and both guided and blind reports. Set FORMWRIGHT_SAMPLES to a directory of original portraits when running the cutter tests from this repository.

The original Drive profiles remain available for independent comparisons. Frontal replacements carry separate checksums and use the exact same outlines for analysis and editing. The upper cheek sample can cross the fringe, so the audit checks the three lower widths, ear anchors, spacing, center offsets and neck contrast. These checks complement visual review at portrait and full-body sizes. Only reviewed artwork enters the editor. Automatic detection alone never replaces a preset.

## Reusable artwork

All nine studio hairstyles have two original paintings in masters. The back is
painted as a continuous mass. Only the fringe goes over the face. The 13 named styles include two versions of Luffy's fringe.
Randolph's plumed hat is a separate accessory in Outfit → Head.
Prodi's silver beard can be changed in Hair → Facial hair.
Hair shares an eye-line pivot and fits the temple span. Each slot is cropped
for loading, with its registration retained in dist/planes.mjs.

Build the studio with Node, sharp and @napi-rs/canvas. The raw studio sheets
stay outside dist. Run these commands from the site root after changing them.

    node --expose-gc pack-studio.cjs
    node pack-tailoring.cjs
    node pack-wardrobe.cjs
    node pack-faces.cjs
    node pack-whiskers.cjs
    node --expose-gc gallery.cjs
    node --expose-gc --test artwork.test.cjs model.test.mjs

The wardrobe build stores the two sleeve contours for each suit, and prepares
separate rear and front scarf and mantle panels. The Compass lining goes
behind the shoulders, and the clasp goes above the neck. Its color is fixed.

Export → PNG layers writes a ZIP for the active form entirely on the device.
Only visible drawing planes are included. Reassemble the 1080 × 1280 PNGs
in numerical order, back to front. The rendered outfit shares a layer with
the figure. The base, eye pair with brows, nose and mouth have separate layers. Markings, glasses, facial hair and goggles can be hidden separately.

For the portable master library, run the following with a new output directory
outside this checkout. It includes the fitted layers plus higher resolution
parts, outfit pieces, body templates and alignment data.

    node --expose-gc export-assets.cjs /path/to/new-folder

Changes to these assets retain version 1 and version 2 appearance keys. Existing
characters using a remade style pick up its current artwork on the next load.

## Fitted wardrobe

All fourteen named sets use their own registered illustrations. The original
neutral portraits stopped above the ankles. The full-length masters extend
those crops, and straightened arms allow the outfits to be worn in the same
pose. The lower hems, shoes and areas behind accessories are interpretations.
Twelve designs have two cuts. The loose Koby shirt and Randolph cloak use one
painting each, with both fitted to the active build. The frame, waist, wrist,
knee and leg guides are independent of set selection. Cape panels and wings can
extend outside them. Cloth, exposed skin, and a few details such as Nami's arm
mark are illustrated together. Mixed sets have less coverage behind long
coats and overlapping cuffs than their matched versions.

Edit dist/suits.mjs for the garment landmarks and dist/paint.mjs for the
sleeve, train and fabric region rules. The portable exporter and site use
the same masks. The wardrobe revision upgrades intact prior preset outfits
while keeping customized clothing and alternate forms.

## Collection presets

Use Browse in the Body panel. The original 14 presets keep their appearance schema, artwork and renderer. The separate optional look field identifies a catalog entry and contains only validated appearance choices. Formwright loads images on demand from the same origin. Autosave, JSON import, roster copies and exports work in the existing editor.

- Layered includes the 12 Trial 08 builds. Regular Wanda uses the supplied portrait. Carrot and Wanda can change to Sulong. Randolph has a separate animal build as well as his original preset.
- New trials includes the 25 Trial 09 neutral heads and fitted standing outfits. The six expressions per character are the supplied illustrations, shown in Portrait view. Outfits are single clothed bodies here. Their unseen portions were reconstructed. Check fit marks a weak detector result or a shared seam in the generated clothing sheet.
- Fitted includes the 35 earlier candidates marked promising. The best available saved fit is used for each frame and build.
- Portraits preserves 33 earlier sources that need more work. Their incomplete body fits are excluded.

The gallery has 119 presets for 118 different names. The roster stores no image data. Run node --test collection.test.mjs to check the catalog, outfit mapping, recipes and forms. The optional artwork tests require @napi-rs/canvas.
