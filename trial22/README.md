# Breakwater · Trial 22

Ten new editable designs exercise the private Formwright 18 renderer independently of the portrait extraction trials. Five players and five NPCs cover all four builds, five body templates, two looks each, clothing, accessories and expressions. These are authored character recipes. None of the blind extraction results is promoted.

## Open the studio

Open Breakwater.html in a current browser with JavaScript enabled, including when offline. Choose a character, select Base or Alternate, then change a part. Select Inherit to remove an alternate override. Each character has its own undo history. Save recipe writes both looks in one Formwright 18 JSON file. Save PNG exports the visible view on transparency. Save edits before closing the page. Import the recipe in the full v18 editor to resume elsewhere.

The export folder includes the roster sheet, ten recipes, 60 transparent PNGs and a checks.json receipt. Each character has base and alternate body, portrait and token views. Body and token exports should have transparent margins. The portrait deliberately crops the body. Map tokens reserve two pixels around the drawing to keep toes and boots inside the frame.

Hair can hide earrings. Skeletal faces have a fixed skull. Overlapping garments and wrist pieces can show tone changes. Keep appearance separate from roles and world state. No equipment, rights or gameplay effects come from importing a recipe.

## Reproduce

On Node 24, use the reviewed private v18 checkout with artwork restored. The offline builder verifies each sheet against artwork/index.json and embeds only the reviewed renderer modules and the required artwork. Keep generated files outside Git and private.

~~~sh
npm install --ignore-scripts
npm run restore
node --test --test-isolation=none trial22/cast.test.mjs
node --expose-gc trial22/build.mjs /private/new-breakwater
~~~

The studio uses native browser import maps and the existing model parser. No server, network call, remote code or model access is required. No stable editor files or released bundles change.
