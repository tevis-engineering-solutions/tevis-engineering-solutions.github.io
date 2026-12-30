# The little business on the AI integration page

An illustration of an example business at night. It is not a customer, and none of its numbers are results.

- `shop-stage.js`: draws it with three.js (`assets/print/three-lite.min.js`, shared with the other two scenes; keep its `?v=` the same in all three). Four rooms, each its own small scene with its own lamp, plus the street and the Cleveland skyline. One number runs the story: 0 is the whole building, 1 to 4 are the rooms, 5 is morning.
- `shop-worker.js` runs the drawing off the page's main thread. `shop-open.js` starts it, and draws on the page itself where a worker cannot.
- `shop.webp`: the still picture for visitors without WebGL or with data saver on. `share-ai.jpg`: the link preview. Both come from the same scene, posed with `pose({ q: 0, s: 4.46, trail: 1 })`.
- `assets/js/ai-page.js` ties scrolling to the scene and runs the idea tabs, the invoice scanner and the YES button.

After changing any script here, raise the `?v=` number where it is loaded.
