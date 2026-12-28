# Formwright · Character Creator

This private workspace keeps the version 18 editor separate from the experimental character fitting pipeline. The editor uses the saved release artwork. Running a trial leaves the editor unchanged.

## Run the creator

Use Node.js 22.12 or later. Run **npm start** in the repository root. Open http://localhost:3000 or use the private forwarded port 3000 in Codespaces. The start command needs no installed packages. Keep the port private.

The editor saves drafts in your browser. A different browser or preview address has separate storage. Use the editor’s JSON export to move a recipe. The repository excludes personal saves and hosting credentials.

## Source and assets

- **creator/dist** contains the browser application. Its scripts, styles and data are directly editable. See [the editor guide](creator/README.md).
- **creator/masters** holds the source art after restoration. **creator/tools** contains the portrait cutter.
- **artwork** stores the complete original binary assets in numbered packs. The index records each file’s path, byte offset, length and SHA-256. Run **npm run restore** to extract missing files without overwriting local edits. Run **npm run verify** to compare the files against the index.
- **scripts/art.cjs** can repack intentional artwork edits with **node scripts/art.cjs pack**. Review the index and changed packs before committing. The script refuses to pack an incomplete extraction.

## Test

Install development dependencies with **npm install** and run **npm test** from the root. The creator tests cover the renderer, stored recipes, available options, and body proportions. Linux and Node 24 were used for the snapshot.

## Provenance

The creator source matches the saved Formwright Studio release 18, revision 4a4687d6745211433defa0b1b31ccb3540f12559. The hosting project binding and original Git history are excluded. The code and private artwork are for development in this repository. Font license files are in the fonts directory.
