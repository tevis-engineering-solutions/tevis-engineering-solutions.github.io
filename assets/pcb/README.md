# The circuit board on the engineering services page

The board is an illustration, not a TES product. Nothing here is a manufacturing file.

- `make-board.mjs`: places the parts and routes the copper on two layers. Run `node assets/pcb/make-board.mjs` after changing a part; it writes `board-data.js` and prints how many routes it finished and whether any touch.
- `board-data.js`: the result (outline, parts, routes, vias). Do not edit by hand.
- `board-stage.js`: draws it with three.js. `hero` is the board at the top of the page, `story` is the sketch-to-device film.
- `board-worker.js` runs the drawing off the page's main thread. `board-open.js` starts it, and draws on the page itself where a worker cannot.
- `board.webp`, `device.webp`: still pictures for visitors without WebGL or with data saver on. `share.jpg` is the link preview.
- `assets/print/three-lite.min.js` is shared with the 3D printing page. Keep the `?v=` number on it the same in `board-stage.js` and `print-stage.js`, so a visitor downloads it once.

After changing any script here, raise the `?v=` number where it is loaded.
