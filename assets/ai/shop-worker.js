/* shop-worker.js: runs shop-stage.js off the page's main thread. Started by shop-open.js. */
import { createShop } from './shop-stage.js?v=1';

let stage; const early = [];
const run = ([call, ...args]) => { try { stage[call](...args); } catch (e) { console.error('3D shop:', e); } };
onmessage = async ({ data }) => {
  if (data[0] !== 'open') { if (stage) run(data); else early.push(data); return; }
  const [, canvas, opt] = data;
  try {
    canvas.addEventListener('webglcontextlost', () => postMessage(['lost']));
    stage = await createShop(canvas, opt); early.forEach(run); postMessage(['ready']);
  } catch (e) { postMessage(['failed', String(e)]); }
};
