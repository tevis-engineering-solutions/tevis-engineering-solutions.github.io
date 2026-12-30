/*
 * print-page.js: the controls under the 3D scene on 3d-printing-cleveland.html.
 * The scene itself is in assets/print/, opened by print-open.js. Without WebGL, or with data saver on, the page shows two still
 * pictures instead and hides the controls; everything else on the page is plain HTML.
 */
const $ = (id) => document.getElementById(id);
const stage = $('pxStage'), page = document.querySelector('.px'), bar = $('pxConsole');
const FILAMENT = [['White', '#fbf7ee'], ['Red', '#ff3b2a'], ['Blue', '#12a5ff'], ['Yellow', '#ffd400'], ['Green', '#2fd15a'], ['Orange', '#ff8412'], ['Purple', '#8a4dff'], ['Pink', '#ff6fb5'], ['Teal', '#00c9b7'], ['Black', '#2a2e31']];
const slots = [0, 1, 2, 3], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 1024px)');

const rows = {};
/** One quiet line per printer: the layer count, and a dot in the color it is printing. The time
    lapse can change color several times a second, so the dot holds each one for a moment. */
function status(list) {
  list.forEach((p) => {
    let row = rows[p.printer];
    if (!row) {
      const line = document.createElement('div'), name = document.createElement('b');
      row = rows[p.printer] = { text: document.createElement('span'), dot: document.createElement('i') };
      name.textContent = p.printer; line.append(name, row.text, row.dot); $('pxNow').append(line);
    }
    row.text.textContent = p.part + (p.done ? ', done' : ', layer ' + p.layer + ' of ' + p.layers);
    if (p.slot !== row.slot && (row.slot === undefined || performance.now() - row.at > 1200)) { row.slot = p.slot; row.at = performance.now(); }
    row.dot.style.background = FILAMENT[slots[row.slot]][1];
  });
  const x = list[0];
  bar.querySelectorAll('.px-spool').forEach((b, i) => b.classList.toggle('is-on', i === rows[x.printer].slot && !x.done));
}

// The small motions further down play once each time they scroll into view, and end by themselves.
if (!still && 'IntersectionObserver' in window) {
  const see = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-go', e.isIntersecting)), { threshold: 0.6 });
  document.querySelectorAll('.px-morph, .px-sample').forEach((e) => see.observe(e));
}

function giveUp() { stage.classList.remove('is-live'); stage.classList.add('is-still'); $('pxCanvas').hidden = true; bar.hidden = true; $('pxNow').hidden = true; }

try {
  if (navigator.connection && navigator.connection.saveData) throw new Error('data saver');
  if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
  const { openStage } = await import('../print/print-open.js');
  if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('800 90px Montserrat'), new Promise((r) => setTimeout(r, 800))]);
  const scene = await openStage($('pxCanvas'), {
    colors: slots.map((s) => FILAMENT[s][1]), still, small: matchMedia('(max-width: 760px)').matches, onStatus: status, onLost: giveUp,
    // Room for the headline on the left and the controls below.
    shift: (w, h) => (wide.matches ? [-w * (w / h > 1.55 ? 0.225 : 0.265), h * 0.03] : [0, 0]),
  });
  stage.classList.add('is-live'); bar.hidden = false;

  const paint = () => {
    const css = slots.map((s) => FILAMENT[s][1]);
    css.forEach((c, i) => { page.style.setProperty('--f' + (i + 1), c); });
    bar.querySelectorAll('.px-spool').forEach((b, i) => { b.style.setProperty('--c', css[i]); b.setAttribute('aria-label', 'Spool ' + (i + 1) + ': ' + FILAMENT[slots[i]][0] + '. Change color'); });
    return css;
  };
  paint();
  bar.querySelectorAll('.px-spool').forEach((b, i) => b.addEventListener('click', () => {
    do slots[i] = (slots[i] + 1) % FILAMENT.length; while (slots.some((s, j) => j !== i && s === slots[i]));
    scene.setColors(paint());
  }));

  const pause = $('pxPause');
  const setPause = (v) => { scene.setPaused(v); pause.setAttribute('aria-pressed', String(v)); pause.firstElementChild.className = 'fa-solid ' + (v ? 'fa-play' : 'fa-pause'); };
  if (still) setPause(true);
  pause.addEventListener('click', () => setPause(!scene.paused));

  const want = $('pxWant');
  bar.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => { want.textContent = ''; scene.print(b.dataset.print); want.textContent = 'Printing a ' + b.textContent.toLowerCase() + ' on the X1E.'; }));
  $('pxWord').addEventListener('submit', (e) => {
    e.preventDefault();
    const word = $('pxText').value.trim().toUpperCase();
    if (!word) { $('pxText').focus(); return; }
    scene.printWord(word);
    const a = document.createElement('a'); a.href = '#quote'; a.textContent = 'Ask us to print a real one';
    a.addEventListener('click', () => { const d = $('pqDetails'); if (d && !d.value.trim()) d.value = 'A nameplate that says "' + word + '". Colors: ' + slots.map((s) => FILAMENT[s][0].toLowerCase()).join(', ') + '.'; });
    want.textContent = 'Printing ' + word + ' on the X1E. '; want.append(a);
    if (!wide.matches) stage.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  });
} catch (e) {
  giveUp();
}
