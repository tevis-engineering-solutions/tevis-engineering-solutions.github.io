/*
 * print-page.js: the controls under the 3D scene on 3d-printing-cleveland.html.
 * The scene itself is assets/print/print-stage.js. Without WebGL, or with data saver on, the page shows two still
 * pictures instead and hides the controls; everything else on the page is plain HTML.
 */
const $ = (id) => document.getElementById(id);
const stage = $('pxStage'), page = document.querySelector('.px'), bar = $('pxConsole');
const FILAMENT = [['White', '#fbf7ee'], ['Red', '#ff3b2a'], ['Blue', '#12a5ff'], ['Yellow', '#ffd400'], ['Green', '#2fd15a'], ['Orange', '#ff8412'], ['Purple', '#8a4dff'], ['Pink', '#ff6fb5'], ['Teal', '#00c9b7'], ['Black', '#2a2e31']];
const slots = [0, 1, 2, 3], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 1024px)');

function status(list) {
  const now = $('pxNow'); now.textContent = '';
  list.forEach((p) => {
    const line = document.createElement('div'), name = document.createElement('b'), dot = document.createElement('i');
    name.textContent = p.printer; dot.style.background = FILAMENT[slots[p.slot]][1];
    line.append(name, '  ' + p.part + (p.done ? ', done' : p.swap ? ', switching color' : ', layer ' + p.layer + ' of ' + p.layers), dot); now.append(line);
  });
}

try {
  if (navigator.connection && navigator.connection.saveData) throw new Error('data saver');
  if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
  const { createStage } = await import('../print/print-stage.js');
  if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('800 90px Montserrat'), new Promise((r) => setTimeout(r, 800))]);
  const scene = createStage($('pxCanvas'), {
    colors: slots.map((s) => FILAMENT[s][1]), still, onStatus: status,
    // Room for the headline on the left and the controls below.
    shift: (w, h) => (wide.matches ? [-w * (w / h > 1.55 ? 0.225 : 0.265), h * 0.03] : [0, 0]),
  });
  stage.classList.add('is-live'); bar.hidden = false;

  const paint = () => {
    const css = slots.map((s) => FILAMENT[s][1]);
    css.forEach((c, i) => { if (FILAMENT[slots[i]][0] !== 'Black' || i !== 3) page.style.setProperty('--f' + (i + 1), c); });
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
  bar.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => { want.textContent = ''; scene.print(b.dataset.print); }));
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
  stage.classList.add('is-still');
}
