/*
 * print-open.js: starts the 3D scene, in a worker when the browser can and on the page when it
 * cannot (Safari before 17, or a worker without WebGL).
 *
 *   const s = await openStage(canvas, { colors, still, small, shift, onStatus, onLost })
 *   s.setColors(['#..' x4]); s.print('rocket'); s.printWord('CLE'); s.setPaused(true)
 *
 * After changing print-stage.js or print-worker.js, raise the ?v= numbers here, in
 * print-worker.js and on the page, so nobody gets a mix of old and new files.
 */
import { badge, wordRaster } from './print-text.js';

export async function openStage(canvas, { shift, onStatus, onLost, ...opt }) {
  const view = () => { const w = canvas.clientWidth, h = canvas.clientHeight; return { w, h, shift: shift(w, h) }; };
  const setup = () => ({ ...opt, dpr: devicePixelRatio || 1, view: view() });
  const art = { X1E: badge('X1E', '#e9eef0'), P1S: badge('P1S', '#f3f6f7') };
  let send = null, paused = !!opt.still;

  if (window.Worker && window.OffscreenCanvas && canvas.transferControlToOffscreen) {
    try {
      const badges = { X1E: await createImageBitmap(art.X1E), P1S: await createImageBitmap(art.P1S) };
      const worker = new Worker(new URL('./print-worker.js?v=2', import.meta.url), { type: 'module' });
      const off = canvas.transferControlToOffscreen();
      await new Promise((ok, no) => {
        worker.onerror = no; setTimeout(no, 20000, new Error('slow'));   // after 'ready' this does nothing
        worker.onmessage = ({ data: [what, x] }) => { if (what === 'status') onStatus(x); else if (what === 'ready') ok(); else if (what === 'lost') onLost(); else no(new Error(x)); };
        worker.postMessage(['open', off, { ...setup(), badges }], [off, badges.X1E, badges.P1S]);
      }).catch((e) => { worker.terminate(); throw e; });
      worker.onerror = (e) => console.error('3D scene:', e.message);
      send = (...m) => worker.postMessage(m);
    } catch (e) {
      const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); canvas = fresh;   // a handed-over canvas cannot be taken back
    }
  }
  if (!send) {
    const { createStage } = await import('./print-stage.js?v=2');
    canvas.addEventListener('webglcontextlost', onLost);
    const stage = createStage(canvas, { ...setup(), badges: art, onStatus });
    send = (call, ...args) => stage[call](...args);
  }

  let on = true;
  const seen = () => send('setSeen', on && !document.hidden);
  new IntersectionObserver((e) => { on = e[e.length - 1].isIntersecting; seen(); }).observe(canvas);
  document.addEventListener('visibilitychange', seen);
  new ResizeObserver(() => send('setView', view())).observe(canvas);
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { if (on && !paused) send('point', e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); }, { passive: true });

  return {
    setColors: (list) => send('setColors', list),
    print: (key) => send('print', key),
    printWord: (word) => send('printWord', wordRaster(word)),
    setPaused(v) { paused = v; send('setPaused', v); },
    get paused() { return paused; },
  };
}
