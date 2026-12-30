/*
 * engineering-page.js: everything that moves on engineering-services-cleveland.html and
 * pcb-design-cleveland.html. The 3D scenes are in assets/pcb/. Without WebGL, or with data saver on, the page shows still
 * pictures; the words, links and form are plain HTML and never wait for this.
 */
const $ = (id) => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, wide = matchMedia('(min-width: 1024px)'), small = matchMedia('(max-width: 760px)').matches;
const beside = matchMedia('(min-width: 1200px) and (min-aspect-ratio: 5/4)');   // the story's words sit beside the device, not under it
const saver = !!(navigator.connection && navigator.connection.saveData), BOARD = '../pcb/board-open.js?v=1';
const giveUp = (stage) => { stage.classList.remove('is-live'); stage.classList.add('is-still'); all('canvas', stage).forEach((c) => { c.hidden = true; }); };
const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));

// ---- the form: sent message, panel and board choices, and the spam check
const form = $('reqForm'), kind = $('reqKind');
if (location.search.includes('requested=1')) { form.reset(); form.hidden = true; $('reqSuccess').hidden = false; }
all('[data-kind]').forEach((a) => a.addEventListener('click', () => { kind.value = a.dataset.kind; }));
/** The spam check is a big download, so it waits until someone is near the form or uses it. */
let checking = false;
function loadCheck() {
  if (checking) return; checking = true;
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true;
  s.onerror = () => { s.remove(); checking = false; };   // the next focus in the form tries again
  document.head.appendChild(s);
}
new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); loadCheck(); } }, { rootMargin: '1200px 0px' }).observe(form);
form.addEventListener('focusin', loadCheck);

// ---- one pause button for everything that keeps moving; with reduced motion on, nothing does
const scenes = [], pause = $('epPause'); let halted = false;
function moves(scene) {
  if (still || !scene) return; scenes.push(scene); pause.hidden = false; if (halted) scene.setPaused(true);
}
pause.addEventListener('click', () => {
  halted = !halted; scenes.forEach((x) => x.setPaused(halted)); document.querySelector('main').classList.toggle('is-paused', halted);
  pause.setAttribute('aria-label', halted ? 'Play the animations' : 'Pause the animations'); pause.firstElementChild.className = 'fa-solid ' + (halted ? 'fa-play' : 'fa-pause');
});

// ---- the panels: each one plays once whenever it scrolls into view
if (!still) {
  const see = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-go', e.isIntersecting)), { threshold: 0.35 });
  all('[data-play]').forEach((e) => see.observe(e));
}
/** A circuit board's routing, drawn trace by trace the way layout software shows it. On the engineering page it
 *  plays once in the PCB panel; on the PCB page (data-loop) it fills the hero, runs and starts over. */
async function cad(c) {
  const g = c.getContext('2d'), { default: D } = await import('../pcb/board-data.js'), big = 'loop' in c.dataset;
  const order = D.routes.map((r) => ({ r, d: Math.hypot(r[2][0][0], r[2][0][1]) })).sort((a, b) => a.d - b.d).map((x) => x.r);
  const vias = D.vias.map((v) => ({ v, d: Math.hypot(v[0], v[1]) })).sort((a, b) => a.d - b.d).map((x) => x.v);
  const GAP = big ? 0.018 : 0.011, RUN = 0.7, END = order.length * GAP + RUN + 0.4, HOLD = END + 7, INK = ['#ff5a47', '#2f8dff'];
  const runs = order.filter((r) => r[2].length > 5), len = (p) => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), lens = runs.map((r) => len(r[2]));
  // What is finished is kept as two pictures, one per side of the board, so a frame only draws what moves.
  const base = [0, 1, 2].map(() => document.createElement('canvas')), pen = base.map((b) => b.getContext('2d'));
  let done = 0, holes = 0, last = 9e9, s = 1, box = '', raf = 0, clock = 0, prev = 0, on = false, paused = false;
  const place = (q, w, h, dpr) => {
    const wideBoard = big && wide.matches; s = (big ? (wideBoard ? Math.max((w * 0.62) / 104, (h * 1.02) / 70) : w / 98) : Math.max(w / 84, h / 66)) * dpr;
    q.setTransform(s, 0, 0, -s, w * dpr * (wideBoard ? 0.745 : 0.5) + (big ? 0 : 3 * s), h * dpr * 0.5 - (big ? 0 : 1.5 * s)); q.lineCap = q.lineJoin = 'round';
  };
  const trace = (q, [, wd, p], f) => {
    let left = f * (p.length - 1), tip = p[0]; q.lineWidth = 0.26 + wd * 0.45;
    for (let i = 1; i < p.length && left > 0; i++, left--) {
      const a = p[i - 1], b = p[i], k = Math.min(1, left); tip = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; if (b[2] !== a[2]) continue;
      const side = q.length ? q[b[2]] : q; side.strokeStyle = INK[b[2]]; side.lineWidth = q.lineWidth; side.beginPath(); side.moveTo(a[0], a[1]); side.lineTo(tip[0], tip[1]); side.stroke();
    }
    return tip;
  };
  const draw = (t) => {
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2); if (!w) return;
    const now = [w, h, dpr].join();
    if (now !== box || t < last) {
      if (now !== box) { box = now; for (const b of [c, ...base]) { b.width = Math.round(w * dpr); b.height = Math.round(h * dpr); } }
      done = holes = 0; for (const q of pen) { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); place(q, w, h, dpr); }
      const q = pen[2]; q.strokeStyle = '#ffd400'; q.lineWidth = 0.3; q.beginPath(); D.outline.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.stroke();
      q.fillStyle = 'rgba(240,184,74,.9)'; for (const p of D.parts) for (const [x, y, a, b, thru] of p[6]) { if (thru) { q.beginPath(); q.arc(x, y, a / 2, 0, 7); q.fill(); } else q.fillRect(x - a / 2, y - b / 2, a, b); }
    }
    last = t;
    while (done < order.length && t >= done * GAP + RUN) trace(pen, order[done++], 1);
    pen[2].fillStyle = '#e9f3e6'; while (holes < vias.length && t >= 1 + holes * GAP * 1.2) { const [x, y] = vias[holes++]; pen[2].beginPath(); pen[2].arc(x, y, 0.33, 0, 7); pen[2].fill(); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.globalAlpha = big && t > HOLD ? Math.max(0, 1 - (t - HOLD) / 0.8) : 1;
    g.drawImage(base[1], 0, 0); g.drawImage(base[0], 0, 0); place(g, w, h, dpr);
    let tip = null; for (let n = done; n < order.length && t > n * GAP; n++) tip = trace(g, order[n], (t - n * GAP) / RUN);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base[2], 0, 0); place(g, w, h, dpr);
    if (big && tip) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 0.12; g.beginPath(); g.moveTo(-200, tip[1]); g.lineTo(200, tip[1]); g.moveTo(tip[0], -100); g.lineTo(tip[0], 100); g.stroke(); }
    if (big && t > END) {   // signals running along the finished copper
      g.strokeStyle = '#fff'; g.lineWidth = 0.42; const lit = Math.min(1, t - END); g.globalAlpha *= lit;
      runs.forEach((r, n) => {
        if (n % 3) return; const L = lens[n], from = ((t * 14 + n * 7) % (L + 18)) - 4, to = from + 4; let at = 0; g.beginPath();
        for (let i = 1; i < r[2].length; i++) { const a = r[2][i - 1], b = r[2][i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = Math.max(0, from - at), v = Math.min(d, to - at); if (d && v > u) { g.moveTo(a[0] + (b[0] - a[0]) * u / d, a[1] + (b[1] - a[1]) * u / d); g.lineTo(a[0] + (b[0] - a[0]) * v / d, a[1] + (b[1] - a[1]) * v / d); } at += d; }
        g.stroke();
      });
    }
    g.globalAlpha = 1;
  };
  const step = (now) => { clock += Math.min(0.1, (now - prev) / 1000); prev = now; if (big && clock > HOLD + 0.9) clock = 0; draw(clock); raf = big || clock < END ? requestAnimationFrame(step) : 0; };
  const run = () => { const go = on && !paused; if (go && !raf && (big || clock < END)) { prev = performance.now(); raf = requestAnimationFrame(step); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } };
  new ResizeObserver(() => { if (!raf) draw(still ? END : big ? clock : clock || END); }).observe(c);
  if (still) return null;
  new IntersectionObserver((e) => { const v = e[e.length - 1].isIntersecting; if (v && !on && !big) clock = 0; on = v; run(); }, { threshold: big ? 0 : 0.3 }).observe(c);
  return { setPaused(v) { paused = v; run(); } };
}
// ---- the scroll story: a caption's place on screen decides how finished the device is
const STOPS = [[-0.75, 0], [0, 0.18], [1, 0.42], [2, 0.7], [2.8, 1]];
async function film() {
  const stage = $('epFilm'), beats = $('epBeats');
  try {
    const { openBoard } = await import(BOARD);
    const s = await openBoard($('epFilmCanvas'), { mode: 'story', still, small, onLost: () => giveUp(stage), shift: (w, h) => (beside.matches ? [-w * 0.17, 0] : [0, h * 0.16]) });
    stage.classList.add('is-live'); moves(s);
    let queued = false, last = -1;
    const move = () => {
      queued = false; const at = -beats.getBoundingClientRect().top / (beats.firstElementChild.offsetHeight || innerHeight); let p = 1;
      for (let i = 1; i < STOPS.length; i++) if (at < STOPS[i][0]) { const [a, x] = STOPS[i - 1], [b, y] = STOPS[i]; p = Math.max(0, x + (y - x) * (at - a) / (b - a)); break; }
      if (still) p = [0.2, 0.44, 0.7, 1][Math.min(3, Math.max(0, Math.round(at)))];
      if (Math.abs(p - last) > 0.0005) { last = p; s.call('setProgress', p); }
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(move); } };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); move();
  } catch (e) { giveUp(stage); }
}
if ($('epFilm') && saver) giveUp($('epFilm'));
else if ($('epFilm')) {   // nothing 3D loads until the visitor starts down the page
  const watch = () => new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); loaded.then(film); } }, { rootMargin: '1400px 0px' }).observe($('epFilm'));
  if (scrollY > 0) watch(); else addEventListener('scroll', watch, { once: true, passive: true });
}

// ---- the board at the top
async function hero() {
  const stage = $('epStage');
  try {
    if (saver) throw new Error('data saver');
    await loaded;
    const { openBoard } = await import(BOARD);
    const board = await openBoard($('epCanvas'), {
      mode: 'hero', still, small, onLost: () => giveUp(stage),
      // Room for the headline on the left.
      shift: (w, h) => (wide.matches ? [-w * 0.215, h * 0.01] : [0, 0]),
    });
    stage.classList.add('is-live');
    moves(board);

    // Drag with a mouse to look around the board. Touch is left alone, so the page still scrolls.
    let x = null; const c = board.canvas; c.style.cursor = 'grab';
    c.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !board.paused) { x = e.clientX; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; } });
    c.addEventListener('pointermove', (e) => { if (x !== null) { board.call('spin', (x - e.clientX) * 0.0022); x = e.clientX; } });
    ['pointerup', 'pointercancel'].forEach((n) => c.addEventListener(n, () => { x = null; c.style.cursor = 'grab'; }));
  } catch (e) { giveUp(stage); }
}
if ($('epStage')) hero();

{ const c = $('epCad'); if (c) new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); cad(c).then((x) => { if (x && 'loop' in c.dataset) moves(x); }).catch(() => {}); } }, { rootMargin: '600px 0px' }).observe(c); }
