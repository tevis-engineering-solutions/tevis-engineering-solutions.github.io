/* TES site menu: pictures and behavior. Links live in the page; styles in /assets/css/menu.css. */
(function () {
  var nm = document.getElementById('nm'); if (!nm) return;
  var me = document.currentScript.src, ROOT = me.replace(/js\/menu\.js.*$/, ''), ART = ROOT + 'menu/', CSS = ROOT + 'css/menu.css' + (me.split('?')[1] ? '?' + me.split('?')[1] : '');
  var btn = document.getElementById('nmBtn'), panel = document.getElementById('nmPanel'), label = btn.querySelector('span'), root = document.documentElement;
  var items = [].slice.call(nm.querySelectorAll('.nm-item')), KEYS = ['it', 'sw', 'ai', 'web', 'eng'], HOME = 1; /* HOME: AI Receptionist's section opens first */
  var wide = matchMedia('(min-width:1000px)'), open = false, byHover = false, openedAt = 0, fromY = 0, held = false, last = -2, tOpen, tClose, sheet, want = null;

  /* the shelf objects (desktop) and the list pictures (phones and tablets) */
  var SHELF = {
    it: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:0;width:calc(var(--nm-u)*15)\"></i><span class=\"nm-obj nm-cal\"><u></u><span class=\"nm-pgs\"><span>Nothing happened.<em>That is the idea.</em></span><span class=\"nm-top\"><b>30</b><em>Quiet month</em></span></span><span class=\"nm-rings\"></span></span></a>",
    sw: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:calc(var(--nm-u)*-1);width:calc(var(--nm-u)*13)\"></i><span class=\"nm-call\"><small>Sample call, dental office</small><span class=\"nm-q\">“When is the earliest available appointment?”</span><svg class=\"nm-wv\" viewBox=\"0 0 200 44\" preserveAspectRatio=\"none\"><path stroke=\"#4aac65\" d=\"M2 21.0V23.0M10 16.7V27.3M18 17.4V26.6M26 13.8V30.2M34 12.0V32.0M42 15.7V28.3M50 5.6V38.4M58 20.7V23.3M66 6.5V37.5M74 15.2V28.8M82 13.1V30.9M90 16.2V27.8M98 20.8V23.2\"/><path stroke=\"#4aac65\" d=\"M6 19.7V24.3M14 18.9V25.1M22 12.0V32.0M30 20.8V23.2M38 7.0V37.0M46 14.9V29.1M54 7.2V36.8M62 10.1V33.9M70 14.7V29.3M78 11.1V32.9M86 20.8V23.2M94 18.3V25.7\"/><path stroke=\"#e0b840\" d=\"M106 19.7V24.3M114 17.0V27.0M122 13.7V30.3M130 14.6V29.4M138 19.2V24.8M146 17.2V26.8M154 13.3V30.7M162 11.2V32.8M170 12.0V32.0M178 17.4V26.6M186 20.5V23.5M194 20.3V23.7\"/><path stroke=\"#e0b840\" d=\"M102 20.6V23.4M110 18.9V25.1M118 20.9V23.1M126 17.0V27.0M134 13.8V30.2M142 11.4V32.6M150 12.1V31.9M158 16.4V27.6M166 20.1V23.9M174 15.9V28.1M182 15.8V28.2M190 17.7V26.3M198 21.1V22.9\"/></svg><span class=\"nm-a\">“Here are the earliest available times: tomorrow, Wednesday, at 10:00&nbsp;AM…”</span></span><span class=\"nm-obj nm-phone\"><span><img src=\"" + ROOT + "logo-mark-88.webp\" width=\"88\" height=\"88\" alt=\"\"><b>AI<br>Receptionist</b><small>On a call</small><svg viewBox=\"0 0 512 512\"><path d=\"M164.9 24.6c-7.700-18.600-28-28.500-47.400-23.200l-88 24C12.100 30.200 0 46 0 64c0 247.400 200.600 448 448 448 18 0 33.800-12.100 38.600-29.500l24-88c5.300-19.400-4.600-39.700-23.200-47.400l-96-40c-16.300-6.800-35.200-2.100-46.300 11.600L304.700 368C234.300 334.700 177.300 277.700 144 207.300L193.300 167c13.700-11.200 18.400-30 11.600-46.300l-40-96z\"/></svg></span></span></a>",
    ai: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:-6%;width:112%\"></i><span class=\"nm-obj nm-store\"><span class=\"nm-cut\"><img src=\"" + ART + "shop.webp\" width=\"1400\" height=\"900\" alt=\"\"></span><span class=\"nm-base\"></span></span></a>",
    web: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:-5%;width:110%\"></i><span class=\"nm-obj nm-lap\"><span class=\"nm-lid\"><img src=\"" + ART + "client-site.webp\" width=\"640\" height=\"378\" alt=\"\"></span><span class=\"nm-deck\"></span><span class=\"nm-lip\"></span></span></a>",
    eng: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><span class=\"nm-obj nm-sky\"><img src=\"" + ROOT + "home/skyline.webp\" width=\"560\" height=\"568\" alt=\"\"></span><span class=\"nm-obj nm-pcb\"><img src=\"" + ROOT + "home/board-440.webp\" width=\"440\" height=\"298\" alt=\"\"></span></a>"
  }, LIST = {
    it: "<div class=\"nm-art\" aria-hidden=\"true\"><div class=\"nm-ob nm-cal\" data-nm-cal></div></div>",
    sw: "<div class=\"nm-art nm-call\" aria-hidden=\"true\"><span class=\"nm-ob nm-phone\"><span class=\"nm-scr\"><b>Your Business</b><small>On a call</small><svg viewBox=\"0 0 48 48\"><circle cx=\"24\" cy=\"24\" r=\"24\" fill=\"#d8453a\"/><path d=\"M12 27.5c0-7 24-7 24 0v2.2c0 .8-.6 1.3-1.4 1.2l-4.6-.8c-.7-.1-1.1-.6-1.1-1.3v-2.4c-3-1-6.800-1-9.800 0v2.400c0 .7-.4 1.200-1.100 1.300l-4.600.8c-.8.1-1.400-.4-1.400-1.200z\" fill=\"#fff\"/></svg></span></span><span class=\"nm-ob nm-q nm-q1\"><b>Caller</b><q>When is the earliest available appointment?</q></span><svg class=\"nm-ob nm-wave\" data-nm-wave viewBox=\"0 0 846 120\" preserveAspectRatio=\"none\"></svg><span class=\"nm-ob nm-q nm-q2\"><b>AI Receptionist</b><q>Here are the earliest available times: tomorrow, Wednesday, at 10:00 AM&hellip;</q></span></div>",
    ai: "<div class=\"nm-art\" aria-hidden=\"true\"><img class=\"nm-ob nm-shopimg\" src=\"" + ART + "shop.webp\" width=\"1400\" height=\"900\" alt=\"\"></div>",
    web: "<div class=\"nm-art nm-web\" aria-hidden=\"true\"><img class=\"nm-ob nm-site\" src=\"" + ART + "client-site-wide.webp\" width=\"960\" height=\"690\" alt=\"\"></div>",
    eng: "<div class=\"nm-art nm-eng\" aria-hidden=\"true\"><img class=\"nm-ob nm-sky\" src=\"" + ROOT + "home/skyline.webp\" width=\"560\" height=\"568\" alt=\"\"><img class=\"nm-ob nm-pcb\" src=\"" + ROOT + "home/board-440.webp\" width=\"440\" height=\"298\" alt=\"\"></div>"
  };

  /* phones: each name folds its section open and shut */
  items.forEach(function (el, i) {
    var a = el.querySelector('.nm-name'), t = document.createElement('button');
    t.type = 'button'; t.className = 'nm-name nm-tog'; t.setAttribute('aria-controls', 'nm-s-' + KEYS[i]); t.setAttribute('aria-expanded', 'false');
    t.innerHTML = '<span>' + a.innerHTML + '</span><i class="nm-pm" aria-hidden="true"></i>'; a.after(t);
    t.addEventListener('click', function () {
      if (i === last) { show(-1); return; } show(i);
      var box = panel.querySelector('.nm-scroll'), r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top < b.top ? r.top - b.top : Math.min(r.top - b.top, r.bottom - b.bottom);
    });
  });
  function show(i) { last = i; items.forEach(function (el, n) { el.classList.toggle('is-on', n === i); el.querySelector('.nm-tog').setAttribute('aria-expanded', n === i); }); }

  /* pictures are built the first time the menu opens at that size, so a page that never opens it never loads them */
  function draw() {
    if (wide.matches) { if (!nm.querySelector('.nm-set')) items.forEach(function (el, i) { el.style.setProperty('--i', i); el.insertAdjacentHTML('afterbegin', SHELF[KEYS[i]]); el.querySelector('.nm-set').href = el.querySelector(i === HOME ? '.nm-flag a' : 'a.nm-name').href; }); return; }
    if (nm.querySelector('.nm-art')) return;
    items.forEach(function (el, i) { el.querySelector(i === 1 ? '.nm-flag' : '.nm-scene').insertAdjacentHTML('beforeend', LIST[KEYS[i]]); });
    var h = ''; for (var d = 1; d <= 30; d++) h += '<span class="nm-day' + (d % 7 === 6 || d % 7 === 0 ? ' w' : '') + '"><b>' + d + '</b></span>';
    nm.querySelector('[data-nm-cal]').innerHTML = h + '<span class="nm-none">Nothing happened this month.</span>';
    /* bar heights read from the real sample call on software.html; the first 27 are the caller */
    var v = '3 41 97 88 48 19 59 13 92 97 101 75 55 55 100 74 73 74 11 60 22 22 11 3 3 3 3 3 3 3 13 39 43 41 43 31 26 8 41 39 28 28 53 26 58 46 46 37 40 27 12 7 3 3 3 3 3 53 77 56 47 44 30 31 56 53 54 8 46 63 50 40 15 38 26 13 4 4 3 3 3 36 81 84 75 57 69 73 30 71 52 8 41 67 68 36 34 27 36 55 50 39 72 57 48 35 29 29 6 49 58 46 44 39 41 30 32 31 28 20 13 4 3 3 3 6 67 20 64 64 60 8 52 31 8 32 26 13 3 3 3'.split(' ').map(Number), out = '', run = '', from = 0;
    function flush(to) { if (run) out += '<g style="--t:' + (from / v.length).toFixed(2) + '"><path' + (from < 27 ? ' class="c"' : '') + ' d="' + run + '"/></g>'; run = ''; from = to; }
    v.forEach(function (x, i) { if (i && (x < 9) !== (v[i - 1] < 9)) flush(i); run += 'M' + (i * 6 + 3) + ' ' + (60 - x / 2) + 'v' + x; }); flush(0);
    nm.querySelector('[data-nm-wave]').innerHTML = out;
  }

  /* mark the page you are on; the phone list opens on its section */
  function page(p) { return p.replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '').replace(/(.)\/$/, '$1'); }
  var at = HOME, now = page(location.pathname);
  panel.querySelectorAll('a:not([href^="tel:"]):not(.nm-all)').forEach(function (a) { if (page(a.pathname) === now) { a.setAttribute('aria-current', 'page'); var el = a.closest('.nm-item'); if (el) at = items.indexOf(el); } });

  /* the panel's styles wait until the page itself has loaded, or until somebody reaches for the menu */
  function styles() { if (sheet) return; sheet = document.createElement('link'); sheet.rel = 'stylesheet'; sheet.href = CSS; sheet.onload = function () { sheet.ready = true; if (want) { var w = want; want = null; setOpen(true, w.hover); } }; document.head.appendChild(sheet); }
  if (document.readyState === 'complete') styles(); else addEventListener('load', styles);
  btn.addEventListener('pointerdown', styles); btn.addEventListener('focus', styles);

  function setOpen(on, hover) {
    clearTimeout(tOpen); clearTimeout(tClose);
    if (on && !(sheet && sheet.ready)) { want = { hover: hover }; styles(); return; }
    want = null; if (on === open) return; open = on; byHover = !!hover; openedAt = Date.now();
    if (on) { draw(); show(at); fromY = scrollY; }
    nm.classList.toggle('is-open', on); btn.setAttribute('aria-expanded', on); label.textContent = on ? 'Close' : 'Menu'; lock();
    if (!wide.matches && window.Tawk_API) { var f = on ? Tawk_API.hideWidget : Tawk_API.showWidget; if (typeof f === 'function') f.call(Tawk_API); }
  }
  /* the page holds still behind a menu opened on purpose; one opened by hover closes when the page moves */
  function lock() { var hold = open && !(wide.matches && byHover); if (hold === held) return; held = hold; root.style.scrollbarGutter = hold && innerWidth > root.clientWidth ? 'stable' : ''; (getComputedStyle(root).overflowX === 'visible' || document.body.style.overflow ? document.body : root).style.overflow = hold ? 'hidden' : ''; }
  addEventListener('scroll', function () { if (open && byHover && wide.matches && Math.abs(scrollY - fromY) > 24) setOpen(false); }, { passive: true });
  wide.addEventListener('change', function () { setOpen(false); });

  btn.addEventListener('click', function () { if (open && byHover && Date.now() - openedAt < 700) { byHover = false; lock(); return; } setOpen(!open); });
  btn.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && wide.matches && !open) { clearTimeout(tOpen); tOpen = setTimeout(setOpen, 150, true, true); } });
  btn.addEventListener('pointerleave', function () { clearTimeout(tOpen); });
  /* the bar and the panel both count as inside, so any path to the panel is safe */
  function away(e) { if (open && byHover && e.pointerType === 'mouse') { clearTimeout(tClose); tClose = setTimeout(setOpen, 400, false); } }
  var dim = nm.querySelector('.nm-dim'); dim.addEventListener('click', function () { setOpen(false); }); dim.addEventListener('pointerenter', away); dim.addEventListener('pointerleave', function () { clearTimeout(tClose); }); root.addEventListener('pointerleave', away);

  document.addEventListener('keydown', function (e) {
    if (!open) return;
    if (e.key === 'Escape') { setOpen(false); btn.focus(); return; }
    if (e.key === 'Tab' && !wide.matches) { var go = panel.querySelector('.nm-go'), f = document.activeElement; if (!e.shiftKey && f === go) { e.preventDefault(); btn.focus(); } else if (e.shiftKey && f === btn) { e.preventDefault(); go.focus(); } }
  });
  nm.addEventListener('focusout', function (e) { if (open && wide.matches && e.relatedTarget && !nm.contains(e.relatedTarget)) setOpen(false); });
  addEventListener('pageshow', function (e) { if (e.persisted) setOpen(false); });
})();
