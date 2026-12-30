/*
 * shop-open.js: starts the little business scene, in a worker when the browser can and on the page
 * when it cannot (Safari before 17, or a worker without WebGL).
 *
 *   const s = await openShop(canvas, { still, small, layout, onLost })
 *   layout(w, h) says how the page is arranged: { tall, shift }, tall when the words are above and below the scene.
 *   s.call('setProgress', 0.5) follows the story, 0 to 5; at 0 the scene runs its own show. s.setPaused(true) stops either.
 *
 * After changing shop-stage.js or shop-worker.js, raise the ?v= numbers here, in shop-worker.js
 * and on the page, so nobody gets a mix of old and new files.
 */
export async function openShop(canvas, { layout, onLost, ...opt }) {
  const view = () => { const w = canvas.clientWidth, h = canvas.clientHeight; return { w, h, ...layout(w, h) }; };
  const setup = () => ({ ...opt, dpr: devicePixelRatio || 1, view: view() });
  let send = null, paused = !!opt.still;

  if (window.Worker && window.OffscreenCanvas && canvas.transferControlToOffscreen) {
    try {
      const worker = new Worker(new URL('./shop-worker.js?v=1', import.meta.url), { type: 'module' });
      const off = canvas.transferControlToOffscreen();
      await new Promise((ok, no) => {
        worker.onerror = no; setTimeout(no, 20000, new Error('slow'));   // after 'ready' this does nothing
        worker.onmessage = ({ data: [what, x] }) => { if (what === 'ready') ok(); else if (what === 'lost') onLost(); else no(new Error(x)); };
        worker.postMessage(['open', off, setup()], [off]);
      }).catch((e) => { worker.terminate(); throw e; });
      worker.onerror = (e) => console.error('3D shop:', e.message);
      send = (...m) => worker.postMessage(m);
    } catch (e) {
      const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); canvas = fresh;   // a handed-over canvas cannot be taken back
    }
  }
  if (!send) {
    const { createShop } = await import('./shop-stage.js?v=1');
    canvas.addEventListener('webglcontextlost', onLost);
    const stage = await createShop(canvas, setup());
    send = (call, ...args) => stage[call](...args);
  }

  let on = true;
  const seen = () => send('setSeen', on && !document.hidden);
  new IntersectionObserver((e) => { on = e[e.length - 1].isIntersecting; seen(); }).observe(canvas);
  document.addEventListener('visibilitychange', seen);
  new ResizeObserver(() => send('setView', view())).observe(canvas);
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { if (on && !paused) send('point', e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); }, { passive: true });

  return { canvas, call: send, setPaused(v) { paused = v; send('setPaused', v); }, get paused() { return paused; } };
}
