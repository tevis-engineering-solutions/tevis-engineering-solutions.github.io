# The 3D printer scene

`print-stage.js` draws the scene on `3d-printing-cleveland.html`. `assets/js/print-page.js` runs the buttons under it. The scene runs in a worker (`print-worker.js`), started by `print-open.js`, because building it takes about 2 seconds and would freeze the page. `print-text.js` draws the lettering on the page and hands it over.

- `three-lite.min.js` is three.js r185 (MIT) with only the parts the scene uses. To rebuild it, bundle an entry file that re-exports the `T.` names in `print-stage.js`, plus `RoomEnvironment` from `three/examples/jsm/environments/`, with esbuild: `--bundle --minify --format=esm`.
- The `.webp` pictures are drawings from the same scene code, made with `snapshot()` in `print-stage.js`. They are not photos of real prints, and their alt text says so. Real photos go in the hidden `#photos` slots on the page.
- The printers are drawn from scratch. Do not add Bambu Lab's logo or its own pictures.

- `three-lite.min.js` is shared with the circuit board scene in `assets/pcb/`. Rebuild it only with both scenes' imports, and raise `?v=` in both.
- `cleveland.webp` (engineering page) is `snapshot('skyline', ...)` with colors #f7f1e4, #12a5ff, #ffd400, #1a2a22; yaw -.34, pitch .2, dist 7.9, aim 1.1, grid 100. `share-print.jpg` is the same picture with the headline.
