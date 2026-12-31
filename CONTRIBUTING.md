# Maintaining the framework

1. Create a branch for the fix or feature.
2. Edit the files in `src/`. Existing bundled HTML contains the framework's application code; MTScript entry points are under `library/mtscript/`. The core page (`src/STA2e/library/public/app.html`) is the source for the shared `rules.js`, `data.js`, `ops.js`, `core.js` and `mock.js` sections: edit them there, not in the remote page. `ops.js` holds what both the window and the remote add-on's runners do with a roll, an award or a hit (Difficulty, dice price, awards, re-rolls, Recover Stress, hits, the outcome card): put a rules change there and it reaches remote players too.
3. Update the relevant `library.json` version when preparing a release and record the changes in `CHANGELOG.md`.
4. Run `python tools/sync_shared.py` (copies the shared sections into the remote page and refreshes `STA2e-preview.html`), then `python tools/build.py`, then `python tools/build.py --check`.
5. Run the tests: `npm install` and `npx playwright install chromium` once, then `npm test`. It runs `tools/check_syntax.js` first: the pages run in MapTool's built-in browser, so their scripts must stay within ES2017 (no `?.`, `??` or newer syntax). `tests/rules.test.js` checks the rules engine and the shared operations in both pages; `tests/e2e.test.js` drives both pages in Chromium against the built-in mock MapTool, and the Remote window and player page against a local copy of the relay when PHP is installed. Add a test with each fix.
6. Import the rebuilt files into a backup/test campaign. Check the changed behavior in MapTool, including relevant player and GM permissions. The mock MapTool emulates the API macros' permission checks but doesn't run the MTScript itself. With a MapTool build that includes the headless server, [`tests/maptool/`](tests/maptool/README.md) does this in real GM and player clients against a scratch server.
7. Commit source, packages, and documentation together. Open a pull request when review is useful.
8. To release, put the notes in `release-notes/vX.Y.Z.md` (optional: without it, the CHANGELOG section for that version is used), merge, then push the tag `vX.Y.Z` on `main`. The Release workflow checks that the packages match the source at that tag, attaches the three files from `dist/` and `STA2e-Relay.zip`, and drafts the release with the notes. Review the draft and publish it. A release made on GitHub's Releases page instead gets the same files attached when it's published, replacing any uploaded by hand.
9. After changing the player page or `api.php`, update the relay on the server, keeping a dated backup of the files it replaces.
10. `node tools/screenshots.js` retakes the README's screenshots (the player page needs PHP).

Bug reports should include the MapTool version, add-on version, steps to reproduce, expected result, actual result, and any error message. Remove private campaign information before sharing examples.

Do not commit campaign saves, player connection links, relay configuration secrets, or local GM connector pairing files.
