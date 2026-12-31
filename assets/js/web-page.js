/* web-design-cleveland.html: the hero that builds itself, the feature list and the line
 * down through the ground. The page reads in full without this file. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---- hero: plays once, then rests. Pause, play and replay on one button.
  var stage = $('stage'), btn = $('replay');
  if (stage && btn) {
    var names = { playing: 'Pause the animation', paused: 'Play the animation', done: 'Replay the animation' };
    var waiting = false;
    var set = function (s) { btn.dataset.s = s; btn.setAttribute('aria-label', names[s]); stage.classList.toggle('hold', s === 'paused'); };
    stage.addEventListener('animationend', function (e) {
      if (e.target.classList.contains('tag') && e.target.closest('.pl-dat')) set('done');   // the last label is the end
    });
    // On a phone the drawing sits below the words: it holds its first frame until it is in view.
    if (!calm.matches && 'IntersectionObserver' in window && stage.getBoundingClientRect().bottom > window.innerHeight + 40) {
      waiting = true; stage.classList.add('hold');
      new IntersectionObserver(function (e, o) {
        if (!waiting) return o.disconnect();
        var seen = e[e.length - 1];     // most of the drawing, or half the window when it is held sideways
        if (seen.intersectionRatio >= .7 || seen.intersectionRect.height >= window.innerHeight * .5) { waiting = false; stage.classList.remove('hold'); o.disconnect(); }
      }, { threshold: [.1, .2, .3, .4, .5, .6, .7, .8] }).observe(stage);
    }
    btn.addEventListener('click', function () {
      waiting = false;
      if (btn.dataset.s === 'playing') return set('paused');
      if (btn.dataset.s === 'done') { stage.classList.remove('build'); void stage.offsetWidth; stage.classList.add('build'); }
      set('playing');
    });
  }

  // ---- features: they play through once on their own; a click takes over
  var feats = $('feats'), tb = $('tourBtn'), items = [].slice.call(document.querySelectorAll('#feats .fi'));
  function open(it) {
    items.forEach(function (o) { o.classList.toggle('on', o === it); o.classList.toggle('fresh', o === it && !calm.matches); o.querySelector('button').setAttribute('aria-expanded', o === it); });
  }
  var told = { playing: 'Pause the features', paused: 'Play the features', done: 'Play through the features' };
  function tour(s) {
    tb.dataset.s = s; tb.setAttribute('aria-label', told[s]);
    feats.classList.toggle('touring', s !== 'done'); feats.classList.toggle('still', s === 'paused' || away);
  }
  var away = true;
  items.forEach(function (it) {
    it.querySelector('button').addEventListener('click', function () {
      open(it); tour('done');
      if (window.innerWidth > 900) return;                                // narrow: bring the picture into view
      var pic = it.querySelector('figure').getBoundingClientRect();
      if (pic.top > window.innerHeight * .6) feats.scrollIntoView({ block: 'start', behavior: calm.matches ? 'instant' : 'smooth' });
    });
  });
  if (feats && tb && !calm.matches && 'IntersectionObserver' in window) {
    tb.hidden = false;
    items.forEach(function (it) { it.querySelector('img').loading = 'lazy'; });
    feats.addEventListener('animationend', function (e) {
      if (e.animationName !== 'run') return;
      var n = items.indexOf(e.target.closest('.fi')) + 1;
      if (n < items.length) open(items[n]); else { open(items[0]); tour('done'); }
    });
    tb.addEventListener('click', function () {
      if (tb.dataset.s === 'playing') return tour('paused');
      if (tb.dataset.s === 'done') open(items[0]);
      tour('playing');
    });
    var begun = false;
    new IntersectionObserver(function (e) {                                // it only runs while someone can see it
      var seen = e[e.length - 1];
      away = !(seen.intersectionRatio >= .5 || seen.intersectionRect.height >= window.innerHeight * .5);
      if (!away) items.forEach(function (it) { it.querySelector('img').loading = 'eager'; });
      if (!away && !begun) { begun = true; if (tb.dataset.s === 'done' && !touched) tour('playing'); }
      feats.classList.toggle('still', away || tb.dataset.s === 'paused');
    }, { threshold: [.1, .2, .3, .4, .5, .6, .8] }).observe(feats);
    var touched = false; feats.addEventListener('click', function () { touched = true; });
  }

  // ---- scroll: the line digs down
  var cut = $('cut'), due = false;
  function move() {
    due = false;
    var h = window.innerHeight, r = cut.getBoundingClientRect();
    if (r.top < h && r.bottom > 0) cut.style.setProperty('--dig', Math.max(0, Math.min(1, (h * .72 - r.top) / r.height)).toFixed(4));
  }
  if (cut && !calm.matches) {
    window.addEventListener('scroll', function () { if (!due) { due = true; requestAnimationFrame(move); } }, { passive: true });
    requestAnimationFrame(move);
  }

  // ---- the form's spam check loads when the form is near, or as soon as someone uses it
  var form = $('reqForm'), asked = false;
  function check() {
    if (asked) return; asked = true;
    var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true;
    s.onerror = function () { s.remove(); asked = false; };   // the next focus in the form tries again
    document.head.appendChild(s);
  }
  if (form) {
    form.addEventListener('focusin', check);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { io.disconnect(); check(); } }, { rootMargin: '900px' });
      io.observe(form);
    } else check();
  }

  // ---- opened at a section (#price): the late typefaces move it, so land again unless they have moved on
  // (window.tesMoved, set in the head, hears a scroll that comes before this file does). Only on a
  // fresh visit: after Reload or Back the browser puts them back where they were reading.
  var goal = location.hash.length > 1 && $(location.hash.slice(1)), nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (goal && document.fonts && nav && nav.type === 'navigate') {
    var over = false, land = function () { if (!over && !window.tesMoved) goal.scrollIntoView({ behavior: 'instant' }); };
    document.fonts.addEventListener('loadingdone', land);
    window.addEventListener('load', function () { document.fonts.ready.then(land); setTimeout(function () { land(); over = true; }, 1500); });
  }

  // ---- how fast this page appeared on this visitor's own screen, said only when it is worth saying
  window.addEventListener('load', function () {
    var p = performance.getEntriesByName && performance.getEntriesByName('first-contentful-paint')[0];
    if (!p || p.startTime > 2000 || p.startTime < 50) return;
    $('mine').textContent = 'This page showed up on your screen in ' + Math.max(.1, p.startTime / 1000).toFixed(1) + ' seconds.';
    $('mine').hidden = false;
  });
})();
