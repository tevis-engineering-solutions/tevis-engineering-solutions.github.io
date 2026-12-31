/* software.html: the questions and screens in the hero, the app sketch, the "where should it
 * live" picture, the sample call and the form. The page reads in full without this file. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var thrifty = navigator.connection && navigator.connection.saveData;

  // ---- hero: type the question, bring its answer to the front, let it run, move on
  var ring = $('ring'), scr = all('.scr', ring), qText = $('qText'), qRest = $('qRest'), ans = $('qAns'), pp = $('pp');
  var at = 0, on = !calm, seen = true, hover = false, typing = 0, left = 0, last = 0;
  var HOLD = 6400;

  function play(s) {
    s.classList.add('run');
    if (!s.dataset.clip || calm || thrifty) return;
    var v = s.querySelector('video');
    if (!v) {
      v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
      v.style.opacity = 0;                                   // the still shows until the clip can
      v.addEventListener('playing', function () { v.style.opacity = 1; });
      v.src = 'assets/software/' + s.dataset.clip + '.mp4';
      s.appendChild(v);
    }
    try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
    if (seen) { var p = v.play(); if (p) p.catch(function () {}); }
  }
  function rest(s) { s.classList.remove('run'); var v = s.querySelector('video'); if (v) v.pause(); }

  function type(text) {                                      // the untyped part is there but hidden, so nothing moves
    clearInterval(typing);
    var n = calm ? text.length : 0;
    function put() { qText.textContent = text.slice(0, n); qRest.textContent = text.slice(n); }
    put();
    if (!calm) typing = setInterval(function () { n++; put(); if (n >= text.length) clearInterval(typing); }, 32);
  }
  function show(i) {
    var n = scr.length, had = scr.indexOf(document.activeElement) >= 0;
    ring.classList.remove('fan');
    rest(scr[at]); at = (i + n) % n; left = HOLD;
    scr.forEach(function (s, k) {
      var d = (k - at + n) % n; if (d > n / 2) d -= n;
      s.dataset.d = d; s.tabIndex = d ? -1 : 0;
      if (Math.abs(d) < 3) all('img', s).forEach(function (m) { m.loading = 'eager'; });
    });
    var s = scr[at];
    type(s.dataset.q);
    ans.href = s.getAttribute('href');
    ans.querySelector('b').textContent = s.dataset.yes; ans.querySelector('span span').textContent = s.dataset.name;
    void s.offsetWidth; play(s);
    if (had) s.focus({ preventScroll: true });
  }
  function auto(v) { on = v; pp.dataset.s = v ? 'on' : 'off'; pp.setAttribute('aria-label', v ? 'Pause' : 'Play'); var c = scr[at].querySelector('video'); if (c) { if (v && seen) c.play().catch(function () {}); else c.pause(); } }
  scr.forEach(function (s, i) {
    s.addEventListener('click', function (e) { if (i !== at) { e.preventDefault(); show(i); } });
  });
  $('prev').addEventListener('click', function () { show(at - 1); });
  $('next').addEventListener('click', function () { show(at + 1); });
  pp.addEventListener('click', function () { auto(!on); });
  ring.addEventListener('pointerenter', function (e) { hover = e.pointerType === 'mouse'; });
  ring.addEventListener('pointerleave', function () { hover = false; });
  var x0 = null;                                             // a sideways swipe turns it
  ring.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  ring.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 45) show(at + (dx < 0 ? 1 : -1)); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) {
    seen = e[e.length - 1].isIntersecting;
    var v = scr[at].querySelector('video'); if (v) { if (seen && on) v.play().catch(function () {}); else v.pause(); }
  }, { threshold: .3 }).observe(ring);
  left = HOLD; last = performance.now();
  if (!calm) play(scr[0]);                                   // the first question is already on the page
  setInterval(function () {
    var now = performance.now(), d = Math.min(400, now - last); last = now;
    if (!on || !seen || hover || document.hidden || ring.contains(document.activeElement)) return;
    left -= d; if (left <= 0) show(at + 1);
  }, 200);

  // ---- sketch: each part is a small drawing; the window re-tiles as parts come and go
  var K = '#122117', G = '#e0b840', L = '#8fd6a3', C = '#f4efdf', D = '#17573a';
  var ART = {
    login: [C, '<circle cx="80" cy="30" r="17" fill="' + D + '"/><path d="M50 66a30 24 0 0 1 60 0z" fill="' + D + '"/><rect x="38" y="76" width="84" height="22" rx="11" fill="' + G + '"/><path d="M62 87h36" stroke="' + K + '" stroke-width="5" stroke-linecap="round"/>'],
    cal: ['#1f6b43', '<rect x="28" y="16" width="104" height="82" rx="8" fill="' + C + '"/><path d="M28 24a8 8 0 0 1 8-8h88a8 8 0 0 1 8 8v12H28z" fill="' + G + '"/><g fill="#c3cdb9"><rect x="38" y="46" width="16" height="12"/><rect x="60" y="46" width="16" height="12"/><rect x="104" y="46" width="16" height="12"/><rect x="38" y="64" width="16" height="12"/><rect x="82" y="64" width="16" height="12"/><rect x="104" y="64" width="16" height="12"/><rect x="38" y="82" width="16" height="10"/><rect x="60" y="82" width="16" height="10"/></g><rect x="82" y="46" width="16" height="12" fill="' + D + '"/><rect x="60" y="64" width="16" height="12" fill="' + D + '"/>'],
    pay: [G, '<rect x="26" y="22" width="92" height="60" rx="8" fill="' + D + '"/><rect x="26" y="34" width="92" height="13" fill="' + K + '"/><path d="M38 66h30" stroke="' + L + '" stroke-width="6" stroke-linecap="round"/><circle cx="118" cy="78" r="21" fill="' + C + '"/><path d="M108 78l8 8 14-16" fill="none" stroke="' + D + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'],
    quote: [C, '<path d="M48 10h48l20 20v72H48z" fill="#fff" stroke="' + K + '" stroke-width="3" stroke-linejoin="round"/><path d="M60 40h42M60 52h42M60 64h26" stroke="#9db09f" stroke-width="5" stroke-linecap="round"/><rect x="58" y="76" width="48" height="16" rx="8" fill="' + G + '"/><path d="M82 79v10M86 81q-8-3-8 1t8 3-8 1" stroke="' + K + '" stroke-width="2" fill="none"/>'],
    alert: ['#0f3a24', '<path d="M24 20h84a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H48L34 74V60H24a8 8 0 0 1-8-8V28a8 8 0 0 1 8-8z" fill="' + L + '"/><path d="M30 34h64M30 46h42" stroke="' + K + '" stroke-width="5" stroke-linecap="round"/><path d="M66 70h70a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H66a8 8 0 0 1-8-8V78a8 8 0 0 1 8-8z" fill="' + G + '"/><path d="M72 85h44" stroke="' + K + '" stroke-width="5" stroke-linecap="round"/>'],
    chart: ['#1b4a2e', '<g fill="' + L + '"><rect x="24" y="66" width="16" height="32"/><rect x="48" y="50" width="16" height="48"/><rect x="72" y="58" width="16" height="40"/><rect x="96" y="36" width="16" height="62"/></g><rect x="120" y="20" width="16" height="78" fill="' + G + '"/><path d="M18 100h124" stroke="' + C + '" stroke-width="4" stroke-linecap="round"/>'],
    map: ['#2b7047', '<path d="M10 30L58 14l46 16 46-16v66l-46 16-46-16-48 16z" fill="' + C + '"/><path d="M58 14v66M104 30v66" stroke="#b9c4a9" stroke-width="3"/><path d="M22 80C50 40 84 88 136 38" fill="none" stroke="' + D + '" stroke-width="5" stroke-dasharray="9 7"/><path d="M116 12a16 16 0 0 1 16 16c0 12-16 26-16 26s-16-14-16-26a16 16 0 0 1 16-16z" fill="' + G + '" stroke="' + K + '" stroke-width="3"/><circle cx="116" cy="28" r="5" fill="' + K + '"/>'],
    read: [G, '<path d="M34 10h52l18 18v70H34z" fill="#fff"/><path d="M46 32h34M46 46h46M46 60h46M46 74h28" stroke="#9db09f" stroke-width="5" stroke-linecap="round"/><rect x="18" y="50" width="106" height="6" rx="3" fill="' + D + '"/><path d="M130 14l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" fill="' + K + '"/>'],
    voice: ['#0f3a24', '<g stroke-width="8" stroke-linecap="round"><path d="M20 48v14M36 34v42M52 44v22" stroke="' + L + '"/><path d="M68 20v70M84 32v46M100 14v82M116 38v34" stroke="' + G + '"/><path d="M132 28v54M146 46v18" stroke="' + L + '"/></g>'],
    scan: [C, '<g fill="' + K + '"><rect x="28" y="26" width="7" height="58"/><rect x="40" y="26" width="4" height="58"/><rect x="50" y="26" width="10" height="58"/><rect x="66" y="26" width="4" height="58"/><rect x="76" y="26" width="7" height="58"/><rect x="89" y="26" width="12" height="58"/><rect x="107" y="26" width="4" height="58"/><rect x="117" y="26" width="7" height="58"/><rect x="129" y="26" width="4" height="58"/></g><path d="M12 55h136" stroke="#c9451f" stroke-width="5"/>'],
    link: ['#1f6b43', '<path d="M46 34h68M46 34l34 46M114 34L80 80" stroke="' + C + '" stroke-width="5"/><rect x="24" y="14" width="40" height="40" rx="9" fill="' + C + '"/><rect x="96" y="14" width="40" height="40" rx="9" fill="' + L + '"/><rect x="60" y="60" width="40" height="40" rx="9" fill="' + G + '"/>'],
    hw: ['#1b4a2e', '<path d="M58 14v14M72 14v14M88 14v14M102 14v14M58 82v14M72 82v14M88 82v14M102 82v14M34 40h12M34 55h12M34 70h12M114 40h12M114 55h12M114 70h12" stroke="' + G + '" stroke-width="5"/><rect x="46" y="28" width="68" height="54" rx="6" fill="' + K + '" stroke="' + G + '" stroke-width="3"/><circle cx="80" cy="55" r="13" fill="none" stroke="' + L + '" stroke-width="5"/><path d="M80 55l7-7" stroke="' + L + '" stroke-width="4" stroke-linecap="round"/>']
  };
  var tiles = $('tiles'), none = tiles.querySelector('.none'), btns = all('#parts button'), name = $('skName'), live = {};
  function picked() { return btns.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; }); }
  function words(list) {
    var w = list.map(function (b, i) { var t = b.textContent; return i && !/^(AI)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; });
    return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + (w.some(function (t) { return / and /.test(t); }) ? ', and ' : ' and ') + w[w.length - 1];
  }
  function draw(still) {
    var p = picked(), n = p.length, was = {};
    Object.keys(live).forEach(function (k) { was[k] = live[k].getBoundingClientRect(); });
    btns.forEach(function (b) {
      var k = b.dataset.p, keep = p.indexOf(b) >= 0;
      if (!keep && live[k]) { live[k].remove(); delete live[k]; }
      if (keep && !live[k]) {
        var t = document.createElement('div'); t.className = 'tile'; t.style.setProperty('--c', ART[k][0]);
        t.innerHTML = '<svg viewBox="0 0 160 110">' + ART[k][1] + '</svg>'; tiles.appendChild(t); live[k] = t;
      }
    });
    none.hidden = n > 0;
    var cols = n < 2 ? 1 : n < 5 ? 2 : n < 10 ? 3 : 4, over = n % cols, kids = all('.tile', tiles);
    tiles.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
    kids.forEach(function (t, i) { t.style.gridColumn = over && i === n - 1 ? 'span ' + (cols - over + 1) : ''; });
    if (!calm && !still) Object.keys(live).forEach(function (k) {
      var r = live[k].getBoundingClientRect(), o = was[k], e = { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' };
      if (!live[k].animate) return;
      if (o) live[k].animate([{ transformOrigin: '0 0', transform: 'translate(' + (o.left - r.left) + 'px,' + (o.top - r.top) + 'px) scale(' + o.width / r.width + ',' + o.height / r.height + ')' }, { transformOrigin: '0 0', transform: 'none' }], e);
      else live[k].animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], e);
    });
    $('skSum').textContent = n ? words(p) + ', in one app.' : 'Nothing picked yet.';
    $('skSend').textContent = n ? 'Send this sketch' : 'Send an idea';
    if (sent) carry();
  }
  var sent = false, field = $('skField'), mine = $('skMine'), told = {};
  function tell(action) { if (told[action]) return; told[action] = true; if (window.tesTrack) window.tesTrack('tool_use', { tool: 'software_sketch', action: action }); }   // that it was used, never the name typed
  function carry() {
    var p = picked(), nm = name.value.trim(); sent = p.length > 0;
    field.value = sent ? (nm ? nm + ': ' : '') + p.map(function (b) { return b.textContent; }).join('; ') : '';
    $('skMineT').textContent = 'Your sketch' + (nm ? ', ' + nm : '') + ': ' + words(p); mine.hidden = !sent;
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); draw(); tell('start'); }); });
  name.addEventListener('input', function () { if (sent) carry(); });
  $('skSend').addEventListener('click', function () { carry(); tell('result'); });
  $('skDrop').addEventListener('click', function () { sent = false; field.value = ''; mine.hidden = true; $('sWant').focus(); });
  draw(true);

  // ---- where it lives: one open at a time, and the block moves there. Opening one also sets the form.
  var homes = $('homes'), rows = all('.homes > div[data-m]', homes);
  var pick = { desk: 'On our own computers', cloud: 'In the cloud', saas: 'A product we sell (SaaS)', site: 'Inside our website', phone: 'Phone app', back: 'Automation behind the scenes' };
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { homes.classList.toggle('vis', e[e.length - 1].isIntersecting); }).observe(homes);
  else homes.classList.add('vis');
  var chosen = false; $('sHome').addEventListener('change', function () { chosen = true; });
  rows.forEach(function (r) {
    r.querySelector('button').addEventListener('click', function () {
      rows.forEach(function (o) { o.classList.toggle('on', o === r); o.querySelector('button').setAttribute('aria-expanded', o === r); });
      homes.dataset.m = r.dataset.m;
      if (!chosen) $('sHome').value = pick[r.dataset.m];
    });
  });

  // ---- the sample call
  var hear = $('hear'), au = null;
  hear.addEventListener('click', function () {
    var t = hear.querySelector('span'), i = hear.querySelector('path');
    if (!au) {
      au = new Audio(hear.dataset.src);
      var upd = function () { t.textContent = au.paused ? 'Hear a sample call' : 'Pause the call'; i.setAttribute('d', au.paused ? 'M8 5l11 7-11 7z' : 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'); };
      ['play', 'pause', 'ended'].forEach(function (n) { au.addEventListener(n, upd); });
      if (window.tesTrack) window.tesTrack('spotlight_play', { page: 'software' });
    }
    if (au.paused) au.play().catch(function () {}); else au.pause();
  });

  // ---- the form's spam check loads when the form is near, or as soon as someone uses it
  var form = $('reqForm'), asked = false;
  function check() {
    if (asked) return; asked = true;
    var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true;
    s.onerror = function () { s.remove(); asked = false; };
    document.head.appendChild(s);
  }
  form.addEventListener('focusin', check);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { io.disconnect(); check(); } }, { rootMargin: '900px' });
    io.observe(form);
  } else check();
})();
