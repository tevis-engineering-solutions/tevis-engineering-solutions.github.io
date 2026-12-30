/* board-worker.js: runs board-stage.js off the page's main thread. Started by board-open.js. */
import { createBoard } from './board-stage.js?v=1';

let stage; const early = [];
const run = ([call, ...args]) => { try { stage[call](...args); } catch (e) { console.error('3D board:', e); } };
onmessage = async ({ data }) => {
  if (data[0] !== 'open') { if (stage) run(data); else early.push(data); return; }
  const [, canvas, opt] = data;
  try {
    canvas.addEventListener('webglcontextlost', () => postMessage(['lost']));
    stage = await createBoard(canvas, opt); early.forEach(run); postMessage(['ready']);
  } catch (e) { postMessage(['failed', String(e)]); }
};
