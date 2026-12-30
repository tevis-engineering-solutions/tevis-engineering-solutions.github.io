/*
 * ai-page.js: everything that moves on ai-integration.html. The 3D scene is in assets/ai/.
 * Without WebGL, or with data saver on, the page shows a still picture; the words, links and form
 * are plain HTML and never wait for this. Nothing a visitor clicks or types here is sent anywhere
 * until they send the form.
 */
const $ = (id) => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = matchMedia('(max-width: 760px)').matches, stacked = matchMedia('(max-width: 899px) and (min-height: 501px), (max-aspect-ratio: 5/4)');
const saver = !!(navigator.connection && navigator.connection.saveData), main = document.querySelector('main');

// ---- the form: the sent message, and buttons that fill it in
const form = $('reqForm'), wish = $('aiWish'), area = $('aiArea'), path = $('aiPath');
if (location.search.includes('requested=1')) { form.reset(); form.hidden = true; $('reqSuccess').hidden = false; $('reqSuccess').focus({ preventScroll: true }); }
const reopen = () => { form.hidden = false; form.style.display = ''; $('reqSuccess').hidden = true; $('reqSuccess').style.display = ''; };   // someone with a second idea
all('[data-path]').forEach((a) => a.addEventListener('click', () => { reopen(); path.value = a.dataset.path; }));
let filled = '';
all('[data-wish]').forEach((b) => b.addEventListener('click', () => {
  reopen();
  if (!wish.value.trim() || wish.value === filled) { wish.value = filled = b.dataset.wish; area.value = b.dataset.area; }   // never write over their own words
  $('get-started').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); wish.focus({ preventScroll: true });
}));

/** The spam check for the emailed copy is a big download, so it waits until someone is near the form or uses it. */
let checking = false;
function loadCheck() {
  if (checking) return; checking = true;
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true;
  s.onerror = () => { s.remove(); checking = false; };   // the next focus in the form tries again
  document.head.appendChild(s);
}
new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); loadCheck(); } }, { rootMargin: '1200px 0px' }).observe(form);
form.addEventListener('focusin', loadCheck);

// ---- the pause button: the scene, and the scanner's first pass
const pause = $('epPause'); let halted = false, scene = null;
pause.addEventListener('click', () => {
  halted = !halted; if (scene) scene.setPaused(halted); main.classList.toggle('is-paused', halted);
  pause.setAttribute('aria-label', halted ? 'Play the animations' : 'Pause the animations'); pause.firstElementChild.className = 'fa-solid ' + (halted ? 'fa-play' : 'fa-pause');
});

// ---- the night. Which caption is on screen decides where the camera is: 0 at the top, 5 in the morning.
async function night() {
  const stage = $('aiStage'), beats = all('#aiBeats > li');
  const giveUp = () => { stage.classList.remove('is-live'); stage.classList.add('is-still'); all('canvas', stage).forEach((c) => { c.hidden = true; }); pause.hidden = true; if (scrollY < innerHeight / 2) stage.parentElement.classList.add('is-flat'); };
  if (saver) return giveUp();
  try {
    if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
    const { openShop } = await import('../ai/shop-open.js?v=1');
    scene = await openShop($('aiCanvas'), { still, small, onLost: giveUp, layout: (w, h) => (stacked.matches ? { tall: true, shift: [0, h * (innerHeight < 700 ? 0.21 : 0.13)] } : { tall: false, shift: [-w * 0.205, 0] }) });
    stage.classList.add('is-live'); if (!still) pause.hidden = false; if (halted) scene.setPaused(true);
    let queued = false, last = -1;
    const move = () => {
      queued = false; const eye = innerHeight * (stacked.matches ? 0.72 : 0.53), mid = beats.map((b) => { const r = b.getBoundingClientRect(); return r.top + r.height * (stacked.matches ? 0.78 : 0.5); }); let p = 5;
      if (scrollY < 4 || eye <= mid[0]) p = 0; else for (let i = 1; i < mid.length; i++) if (eye < mid[i]) { p = i - 1 + (eye - mid[i - 1]) / (mid[i] - mid[i - 1]); break; }
      if (still) p = Math.round(p);
      if (Math.abs(p - last) > 0.0008) { last = p; scene.call('setProgress', p); }
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(move); } };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); move();
  } catch (e) { giveUp(); }
}
night();

// ---- what do you run: tabs, with arrow keys between them
const tabs = all('.ai-tabs [role=tab]'), panels = tabs.map((t) => $(t.getAttribute('aria-controls')));
const play = (p) => { if (still) return; p.classList.remove('is-go'); void p.offsetWidth; p.classList.add('is-go'); };
function pick(i, focus) {
  tabs.forEach((t, n) => { t.setAttribute('aria-selected', String(n === i)); t.tabIndex = n === i ? 0 : -1; panels[n].hidden = n !== i; });
  play(panels[i]); if (focus) tabs[i].focus();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => pick(i));
  t.addEventListener('keydown', (e) => { const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); pick((to + tabs.length) % tabs.length, true); } });
});
if (!still) new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); play(panels.find((p) => !p.hidden)); } }, { threshold: 0.2 }).observe(panels[0].parentElement.querySelector('.ai-panel:not([hidden])'));

// ---- the scanner: the slider moves the light, and what it has passed is read
{
  const desk = $('aiDesk'), bar = $('aiScan'), rows = all('[data-at]', desk); let raf = 0;
  const set = (v) => { desk.style.setProperty('--p', v); rows.forEach((r) => r.classList.toggle('off', v < +r.dataset.at)); bar.setAttribute('aria-valuetext', rows.filter((r) => v >= +r.dataset.at).length + ' of ' + rows.length + ' fields read'); };
  bar.addEventListener('input', () => set(+bar.value));
  if (!still) {
    bar.value = 0; set(0);
    // The first pass runs by itself once the list is in view, and stops for good the moment someone takes the slider.
    const watch = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return; watch.disconnect(); let at = 0, was = performance.now();
      const step = (now) => { at = halted ? 1 : at + Math.min(0.1, Math.max(0, now - was) / 1000) / 4.6; was = now; const v = Math.min(100, at * 100); bar.value = v; set(v); if (v < 100) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, { rootMargin: '0px 0px -25% 0px' }); watch.observe(desk.querySelector('.ai-read'));
    ['pointerdown', 'keydown', 'input'].forEach((k) => bar.addEventListener(k, () => { watch.disconnect(); cancelAnimationFrame(raf); }));
  } else set(100);
}

// ---- the yes button
{
  const ASKS = [
    ['Send Dana the $8,240 deck quote?', 'Sent. A copy is in your files.', 'OK. It stays a draft.'],
    ['Refund $85 to a customer?', 'Refunded. The books are updated.', 'OK. Nothing leaves your account.'],
    ['Order 12 filters for $96?', 'Ordered. The delivery date is on your calendar.', 'OK. Still on the list.'],
    ['Post this reply to a two-star review?', 'Posted. Nicely handled.', 'OK. You can reword it first.'],
  ];
  const card = $('aiAsk'), q = $('aiAskQ'), a = $('aiAskA'), yes = $('aiYes'); let n = 0, timer = 0;
  const answer = (which) => {
    if (timer) return; a.textContent = ASKS[n][which]; if (which === 1) yes.classList.add('is-down'); setTimeout(() => yes.classList.remove('is-down'), 180);
    timer = setTimeout(() => { timer = 0; n = (n + 1) % ASKS.length; q.textContent = ASKS[n][0]; a.textContent = ''; card.classList.remove('is-new'); void card.offsetWidth; card.classList.add('is-new'); }, 1900);
  };
  yes.addEventListener('click', () => answer(1)); $('aiNo').addEventListener('click', () => answer(2));
}
