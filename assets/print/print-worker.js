/* print-worker.js: runs print-stage.js off the page's main thread. Started by print-open.js. */
import { createStage } from './print-stage.js?v=2';

let stage;
onmessage = ({ data: [call, ...args] }) => {
  if (call !== 'open') { try { if (stage) stage[call](...args); } catch (e) { console.error('3D scene:', e); } return; }
  const [canvas, opt] = args;
  try {
    canvas.addEventListener('webglcontextlost', () => postMessage(['lost']));
    stage = createStage(canvas, { ...opt, onStatus: (list) => postMessage(['status', list]) });
    postMessage(['ready']);
  } catch (e) { postMessage(['failed', String(e)]); }
};
