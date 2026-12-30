// how_support_works.html: the calendar that turns over, the office builder, the two Tuesdays, the cable knot.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- the calendar ----
  var hero = $('hero'), cal = $('cal'), turn = $('turn');
  var days = [].slice.call(cal.querySelectorAll('.d')), keys = [].slice.call(document.querySelectorAll('.key'));
  var on = false, touched = false;
  function read(d) {
    days.forEach(function (x) { x.classList.toggle('sel', x === d); });
    $('rdW').textContent = d.getAttribute('aria-label').split('.')[0] + (d.dataset.w ? ', ' + d.dataset.w : '');
    $('rdT').textContent = d.dataset.t;
    $('rdS').textContent = d.dataset.s;
    $('rdN').textContent = '';
    if (d.dataset.n) {
      var b = document.createElement('b'); b.textContent = 'Without it: ';
      $('rdN').appendChild(b); $('rdN').appendChild(document.createTextNode(d.dataset.n));
    }
  }
  function flip(to) {
    on = to; touched = true;
    cal.classList.add('wave'); cal.classList.toggle('on', on); hero.classList.toggle('is-on', on);
    days.forEach(function (d) { d.classList.remove('peek'); });
    turn.querySelector('span').textContent = on ? 'Turn it back' : 'Turn the month over';
    filter('');
    setTimeout(function () { cal.classList.remove('wave'); }, 1600);
  }
  function filter(k) {
    cal.classList.toggle('dim', !!k);
    days.forEach(function (d) { d.classList.toggle('hit', d.dataset.k === k); });
    keys.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.f === k ? 'true' : 'false'); });
  }
  function loud(v) { $('rd').setAttribute('aria-live', v ? 'polite' : 'off'); }
  // one-column screens: bring the words into view. The tapped day stays below the menu, unless the screen is too short for both
  function show(d) {
    if (innerWidth > 1000) return;
    var by = Math.min($('rdS').getBoundingClientRect().bottom + 16 - innerHeight, innerHeight < 600 ? 1e4 : d.getBoundingClientRect().top - 84);
    if (by > 0) scrollBy(0, by);
  }
  turn.addEventListener('click', function () { loud(true); flip(!on); if (on) { read(days[8]); show(days[8]); } });
  days.forEach(function (d) {
    d.addEventListener('click', function () { loud(true); if (!on) flip(true); read(d); show(d); });
    d.addEventListener('mouseenter', function () { if (on) { loud(false); read(d); } });
    d.addEventListener('focus', function () { if (on) { loud(false); read(d); } });
  });
  keys.forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.f;
      filter(k); loud(true);
      if (k) read(days.filter(function (d) { return d.dataset.k === k; })[0]);
    });
  });
  // a few pages lift by themselves, so the calendar reads as something with a back
  if (!still) [2, 8, 16, 24].forEach(function (i, n) {
    setTimeout(function () { if (!touched) days[i].classList.add('peek'); }, 1500 + n * 420);
    setTimeout(function () { days[i].classList.remove('peek'); }, 2350 + n * 420);
  });

  // ---- hours: the same sums as tes-portal src/sizer.js. Change both together. ----
  var f = $('bo'), U = $('boUsers'), S = $('boSites'), R = $('boServers'), last;
  var RATE = 80;
  function sum() {
    var users = +U.value, sites = +S.value, servers = +R.value;
    var posture = +f.querySelector('[name=boPosture]:checked').value, svc = 0, names = [], said = [];
    f.querySelectorAll('.bo-svc').forEach(function (c) { if (c.checked) { svc += +c.value; names.push(c.dataset.name); said.push(c.nextElementSibling.textContent); } });
    var total = (2 + users * 0.3 + (sites - 1) * 2 + servers * 1.5 + svc) * posture;
    var h = Math.max(1, Math.round(total)), lo = Math.max(1, Math.round(total * 0.78)), hi = Math.round(total * 1.25), why, small;
    if (total < 6) { small = 'no plan needed yet'; why = ['Pay as you go', 'At this size a plan is not worth it. Use us at $80 an hour when something needs doing.']; }
    else if (total < 12) { why = ['A small monthly plan', 'Enough steady work to hold time for you every month.']; }
    else if (total <= 24) { why = ['A full monthly plan', 'You get regular time every week, for upkeep and for whatever comes up.']; }
    else { small = 'quoted for you directly'; why = ['Bigger than a standard plan', 'Past about 24 hours in a typical month, you need a set day every week. We price that with you.']; }
    $('boU').textContent = users >= 75 ? '75+' : users; $('boS').textContent = sites >= 6 ? '6+' : sites; $('boR').textContent = servers >= 10 ? '10+' : servers;
    [U, S, R].forEach(function (r) { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); });
    var n = $('boN'), t = $('boT'), s = document.createElement('small'), b = document.createElement('b');
    var span = small ? h + (h === 1 ? ' hour' : ' hours') : lo + ' to ' + hi + ' hours'; n.textContent = span; var cost = 'about $' + (lo * RATE).toLocaleString('en-US') + ' to $' + (hi * RATE).toLocaleString('en-US') + ' a month'; s.textContent = small || cost; n.appendChild(s);
    b.textContent = why[0]; t.textContent = ''; t.appendChild(b); t.appendChild(document.createTextNode(why[1]));
    $('boP').hidden = !!small;
    last = { users: users, sites: sites, servers: servers, services: names, posture: posture === 1 ? 'reactive' : 'proactive', hours: span, said: said, cost: small ? '' : cost, plan: why[0].toLowerCase() };
    draw.want(last);
  }
  f.addEventListener('input', sum); f.addEventListener('submit', function (e) { e.preventDefault(); });
  // Tyler gets a copy, because most people who size a plan never finish the form. keepalive: the click leaves the page.
  $('boQ').addEventListener('click', function () {
    var d = last;
    try {
      fetch('/portal-api/public/sizer', { method: 'POST', headers: { 'content-type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ users: d.users, sites: d.sites, servers: d.servers, services: d.services, posture: d.posture }) }).catch(function () {});
    } catch (e) { /* never block the click */ }
    function many(n, one, more, top) { return n + (n === top ? '+ ' : ' ') + (n === 1 ? one : more); }
    this.href = 'contact.html?sizer=' + encodeURIComponent('My office: ' + many(d.users, 'person', 'people', 75) + ', ' + many(d.sites, 'location', 'locations', 6) + ', ' + many(d.servers, 'server or network closet', 'servers and network closets', 10) + '.\n' +
      'Estimate: ' + d.hours + (d.cost ? ', ' + d.cost : ' a month') + ' (' + d.plan + ').\n' +
      (d.said.length ? 'To look after: ' + d.said.join(', ') + '.\n' : '') + 'Style: ' + (d.posture === 'reactive' ? 'Steady' : 'Hands-on') + '.') + '#contactForm';
  });

  // ---- the office drawing ----
  var draw = (function () {
    var c = $('boC'), x = c.getContext('2d'), W = 0, H = 0, raf = 0, seen = false, until = 0, want = null, cur = {}, t0 = 0;
    var TAG = { 'Microsoft 365 or Google Workspace': 'Email', 'Backup and recovery': 'Backups', 'Network and Wi-Fi': 'Wi-Fi', 'Endpoint security': 'Security', 'Website and email deliverability': 'Website', 'Line-of-business applications': 'Software', 'Compliance documentation': 'Compliance', 'Onboarding and offboarding staff': 'New hires' };
    function ease(k, to, dt) { var v = cur[k] === undefined ? to : cur[k]; v += (to - v) * (still ? 1 : Math.min(1, dt * 7)); if (Math.abs(to - v) < 0.004) v = to; cur[k] = v; return v; }
    function size() { var d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); }
    function poly(p, col) { x.fillStyle = col; x.beginPath(); p.forEach(function (q, i) { i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); x.fill(); }
    function frame(now) {
      raf = 0;
      var dt = Math.min(0.05, (now - t0) / 1000 || 0.016); t0 = now;
      x.clearRect(0, 0, W, H);
      var n = want.sites, cols = n < 2 ? 1 : n < 5 ? 2 : 3, rws = Math.ceil(n / cols);
      var F = 10, gap = 2.2, sx = cols * F + (cols - 1) * gap, sy = rws * F + (rws - 1) * gap;
      var u = ease('u', Math.min(W / ((sx + sy) * 0.9), (H - 74) / ((sx + sy) * 0.5 + 2.2)), dt);   // pixels for one floor unit
      var ox = ease('ox', W / 2 - (sx - sy) / 2 * u * 0.866, dt), oy = ease('oy', 66 + 2 * u, dt);
      function P(a, b, z) { return [ox + (a - b) * u * 0.866, oy + (a + b) * u * 0.5 - (z || 0) * u]; }
      function box(a, b, z, w, d, h, top, l, r) {
        poly([P(a, b + d, z), P(a + w, b + d, z), P(a + w, b + d, z + h), P(a, b + d, z + h)], l);
        poly([P(a + w, b, z), P(a + w, b + d, z), P(a + w, b + d, z + h), P(a + w, b, z + h)], r);
        poly([P(a, b, z + h), P(a + w, b, z + h), P(a + w, b + d, z + h), P(a, b + d, z + h)], top);
      }
      var pro = want.posture === 'proactive', racks = [];
      for (var s = 0; s < 6; s++) {
        var show = ease('s' + s, s < n ? 1 : 0, dt); if (show < 0.02) continue;
        var ax = (s % cols) * (F + gap), ay = Math.floor(s / cols) * (F + gap), lift = (1 - show) * -3;
        x.globalAlpha = show;
        var np = Math.floor(want.users / n) + (s < want.users % n ? 1 : 0), nr = Math.floor(want.servers / n) + (s < want.servers % n ? 1 : 0);
        box(ax, ay, lift - 0.5, F, F, 0.5, '#1f5a3a', '#0f3220', '#144229');
        // back walls
        poly([P(ax, ay, lift), P(ax + F, ay, lift), P(ax + F, ay, lift + 2.3), P(ax, ay, lift + 2.3)], '#2c7a50');
        poly([P(ax, ay, lift), P(ax, ay + F, lift), P(ax, ay + F, lift + 2.3), P(ax, ay, lift + 2.3)], '#246643');
        for (var w = 0; w < 3; w++) { poly([P(ax + 1.3 + w * 2.8, ay, lift + 0.9), P(ax + 3.1 + w * 2.8, ay, lift + 0.9), P(ax + 3.1 + w * 2.8, ay, lift + 1.8), P(ax + 1.3 + w * 2.8, ay, lift + 1.8)], '#f6d873'); }
        // equipment along the left wall
        for (var r = 0; r < 10; r++) {
          var ra = ease('r' + s + '_' + r, r < nr ? 1 : 0, dt); if (ra < 0.03) continue;
          var ry = ay + 0.4 + r * Math.min(1.25, 9 / Math.max(nr, 1));
          box(ax + 0.35, ry, lift, 0.95, 0.85, 2.0 * ra, '#33413a', '#0b120e', '#18221c');
          for (var q = 0; q < 4; q++) { var a = P(ax + 1.3, ry + 0.25 + (q % 2) * 0.3, lift + (0.5 + q * 0.33) * ra); x.fillStyle = Math.sin(now / 260 + q * 2 + r * 1.7) > -0.3 ? '#8ff0ad' : '#2e5a40'; x.fillRect(a[0] - u * 0.07, a[1] - u * 0.07, u * 0.15, u * 0.15); }
          if (r === 0) racks.push(P(ax + 0.8, ry + 0.4, lift + 2));
        }
        // people at desks
        var g = Math.max(2, Math.ceil(Math.sqrt(np))), left = 1.9, cw = (F - left - 0.3) / g, ch = (F - 1.1) / g, k = Math.min(cw, ch, 2.7);
        g = ease('g' + s, g, 9);
        for (var i = 0; i < 75; i++) {
          var pa = ease('p' + s + '_' + i, i < np ? 1 : 0, dt * (0.6 + (i % 7) * 0.12)); if (pa < 0.03) continue;
          var dx = ax + left + (i % g) * cw + (cw - k * 0.72) / 2, dy = ay + 0.8 + Math.floor(i / g) * ch, dz = lift + (1 - pa) * 2.4, m = k * 0.72;
          x.globalAlpha = show * Math.min(1, pa * 1.4);
          box(dx, dy, dz, m, m * 0.5, m * 0.34, '#f1dfb0', '#b28b3c', '#cda653');
          box(dx + m * 0.22, dy + m * 0.08, dz + m * 0.34, m * 0.56, m * 0.06, m * 0.36, '#0b120e', pro ? '#9ff5ba' : '#6fcf8b', '#0b120e');
          var bob = still ? 0 : Math.sin(now / 700 + i * 1.9) * m * 0.015, b0 = P(dx + m * 0.5, dy + m * 0.85, dz + bob), b1 = P(dx + m * 0.5, dy + m * 0.85, dz + m * 0.62 + bob);
          var col = ['#ffffff', '#e0b840', '#9fdcb2'][(i * 7 + s) % 3];
          x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = m * u * 0.3; x.beginPath(); x.moveTo(b0[0], b0[1]); x.lineTo(b1[0], b1[1]); x.stroke();
          x.fillStyle = ['#f0c9a0', '#8a5a3b', '#d9a066', '#5f3d28'][(i * 5 + s * 3) % 4]; x.beginPath(); x.arc(b1[0], b1[1] - m * u * 0.26, m * u * 0.15, 0, 7); x.fill();
        }
        x.globalAlpha = 1;
      }
      // the services above, each with its line down to the office
      var names = want.services, aim = P(sx / 2, 0.2, 2.4), y = 22;
      x.font = '700 ' + (W < 480 ? 11 : 13) + 'px Montserrat, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      var two = W < 560 && names.length > 4, pad = W < 340 ? 12 : 18, wide = names.map(function (nm) { return x.measureText(TAG[nm]).width + pad; }), sumw = [0, 0], cnt = [0, 0], at = [0, 0];
      names.forEach(function (nm, j) { var q = two ? j % 2 : 0; sumw[q] += wide[j]; cnt[q]++; });
      names.forEach(function (nm, j) {
        var row = two ? j % 2 : 0, tw = wide[j], sp = (W - 4 - sumw[row]) / cnt[row];
        var tx = ease('t' + nm, 2 + at[row] + sp / 2 + tw / 2, dt), ty = y + row * 26; at[row] += tw + sp;
        x.strokeStyle = 'rgba(224,184,64,.38)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(tx, ty + 12); x.quadraticCurveTo(tx, aim[1] - 8, aim[0], aim[1]); x.stroke();
        if (!still) { var v = (now / (pro ? 1100 : 2400) + j * 0.37) % 1, i1 = 1 - v, bx = i1 * i1 * tx + 2 * i1 * v * tx + v * v * aim[0], by = i1 * i1 * (ty + 12) + 2 * i1 * v * (aim[1] - 8) + v * v * aim[1]; x.fillStyle = '#f6d873'; x.beginPath(); x.arc(bx, by, 3.4, 0, 7); x.fill(); }
        x.fillStyle = '#e0b840'; x.beginPath(); x.rect(tx - tw / 2, ty - 12, tw, 24); x.fill(); x.fillStyle = '#1b1604'; x.fillText(TAG[nm], tx, ty + 1);
      });
      if (seen && !still && now < until) raf = requestAnimationFrame(frame);   // rests 5 seconds after the last change
    }
    function kick() { until = performance.now() + 5000; if (!raf && want && W) raf = requestAnimationFrame(frame); }
    size();
    addEventListener('resize', function () { size(); cur = {}; kick(); });
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) kick(); }).observe(c);
    return { want: function (d) { want = d; if (seen || still) kick(); } };
  })();
  sum();

  // ---- the four promises play twice when they come into view, then rest finished ----
  var pio = new IntersectionObserver(function (e) { e.forEach(function (v) { if (v.isIntersecting) { v.target.classList.add('run'); pio.unobserve(v.target); } }); }, { threshold: 0.4 });
  document.querySelectorAll('.pm svg').forEach(function (v) { pio.observe(v); });

  // ---- the two Tuesdays run once, when they come into view ----
  var tu = $('plan-or-not');
  if (!still && tu.getBoundingClientRect().top > innerHeight) {
    tu.classList.add('wait');
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { tu.classList.remove('wait'); tu.classList.add('go'); io.disconnect(); } }, { threshold: innerWidth < 700 ? 0.25 : 0.45 });
    io.observe(tu);
  }

  // ---- the knot ----
  var svg = $('knot'), NS = 'http://www.w3.org/2000/svg', steps = [].slice.call($('steps').children), cab = [];
  var L = ['Front desk', 'Back office', 'Phones', 'Wi-Fi', 'Printer', 'Cameras', 'Server', 'Backup'], mix = [5, 2, 7, 0, 6, 3, 1, 4];
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function add(tag, at, txt) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (txt) e.textContent = txt; svg.appendChild(e); return e; }
  L.forEach(function (n, i) {
    var y = 40 + i * 51.5, pts = [];
    for (var j = 0; j < 5; j++) pts.push([150 + rnd() * 300, 25 + rnd() * 390]);
    cab.push({ y: y, to: 40 + mix[i] * 51.5, pts: pts, el: add('path', {}), gold: i % 2 });
    add('text', { x: 96, y: y + 5, 'text-anchor': 'end' }, n);
  });
  add('rect', { x: 498, y: 14, width: 48, height: 412, rx: 6, fill: '#f4efdf' });
  L.forEach(function (n, i) { add('rect', { x: 504, y: 29 + i * 51.5, width: 22, height: 22, rx: 3, fill: '#122117' }); });
  function mixc(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join() + ')'; }
  function knot(p) {
    cab.forEach(function (k, i) {
      var t = Math.max(0, Math.min(1, p * 1.5 - i * 0.065)); t = t * t * (3 - 2 * t);
      var P = [[108, k.y]].concat(k.pts.map(function (q, j) { return [q[0] + (108 + (j + 1) * 66 - q[0]) * t, q[1] + (k.y - q[1]) * t]; }), [[504, k.to + (k.y - k.to) * t]]);
      var d = 'M' + P[0];   // Catmull-Rom through the points
      for (var j = 0; j < P.length - 1; j++) { var a = P[j - 1] || P[j], b = P[j], c = P[j + 1], e = P[j + 2] || c; d += 'C' + [(b[0] + (c[0] - a[0]) / 5).toFixed(1), (b[1] + (c[1] - a[1]) / 5).toFixed(1), (c[0] - (e[0] - b[0]) / 5).toFixed(1), (c[1] - (e[1] - b[1]) / 5).toFixed(1), c[0].toFixed(1), c[1].toFixed(1)]; }
      k.el.setAttribute('d', d);
      k.el.setAttribute('stroke', mixc([[126, 132, 128], [96, 104, 99]][i % 2], k.gold ? [224, 184, 64] : [79, 190, 115], t));
    });
  }
  var tick = 0;
  function scroll() {
    tick = 0;
    var mid = innerHeight * (innerWidth < 1001 ? 0.68 : 0.55), a = steps[0].getBoundingClientRect(), z = steps[steps.length - 1].getBoundingClientRect();
    var from = a.top + a.height / 2, to = z.top + z.height / 2;
    knot(Math.max(0, Math.min(1, (mid - from) / (to - from))));
    steps.forEach(function (s) { var r = s.getBoundingClientRect(); s.classList.toggle('on', r.top < mid && r.bottom > mid); });
  }
  addEventListener('scroll', function () { if (!tick) tick = requestAnimationFrame(scroll); }, { passive: true });
  addEventListener('resize', scroll); scroll();
})();
