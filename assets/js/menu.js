/* TES site menu: pictures and behavior. Links live in the page; styles in /assets/css/menu.css. */
(function () {
  var nm = document.getElementById('nm'); if (!nm) return;
  var me = document.currentScript.src, ROOT = me.replace(/js\/menu\.js.*$/, ''), ART = ROOT + 'menu/', CSS = ROOT + 'css/menu.css' + (me.split('?')[1] ? '?' + me.split('?')[1] : '');
  var btn = document.getElementById('nmBtn'), panel = document.getElementById('nmPanel'), label = btn.querySelector('span'), root = document.documentElement;
  var items = [].slice.call(nm.querySelectorAll('.nm-item')), KEYS = ['it', 'sw', 'ai', 'web', 'eng'];
  var wide = matchMedia('(min-width:1000px)'), open = false, byHover = false, openedAt = 0, fromY = 0, held = false, last = -2, tOpen, tClose, sheet, want = null;

  /* the shelf objects (desktop) and the list pictures (phones and tablets) */
  var SHELF = {
    it: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:0;width:calc(var(--nm-u)*14)\"></i><span class=\"nm-obj nm-rack\"><img src=\"" + ART + "rack.webp\" width=\"600\" height=\"632\" alt=\"\"></span></a>",
    sw: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:-5%;width:112%\"></i><span class=\"nm-obj nm-tab\"><span class=\"nm-tabf\"><img src=\"" + ART + "shed-screen.webp\" width=\"650\" height=\"462\" alt=\"\"></span><img class=\"nm-barn\" src=\"" + ART + "shed-barn.webp\" width=\"650\" height=\"542\" alt=\"\"><span class=\"nm-sws\"><i></i><i></i><i></i><i></i></span></span></a>",
    ai: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:-6%;width:112%\"></i><span class=\"nm-obj nm-store\"><span class=\"nm-cut\"><img src=\"" + ART + "shop.webp\" width=\"1400\" height=\"900\" alt=\"\"></span><span class=\"nm-base\"></span></span></a>",
    web: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><i class=\"nm-sh\" style=\"left:-5%;width:110%\"></i><span class=\"nm-obj nm-lap\"><span class=\"nm-lid\"><img src=\"" + ART + "client-site.webp\" width=\"640\" height=\"378\" alt=\"\"></span><span class=\"nm-deck\"></span><span class=\"nm-lip\"></span></span></a>",
    eng: "<a class=\"nm-set\" tabindex=\"-1\" aria-hidden=\"true\"><span class=\"nm-obj nm-sky\"><img src=\"" + ROOT + "home/skyline.webp\" width=\"560\" height=\"568\" alt=\"\"></span><span class=\"nm-obj nm-pcb\"><img src=\"" + ROOT + "home/board-440.webp\" width=\"440\" height=\"298\" alt=\"\"></span></a>"
  }, LIST = {
    it: "<div class=\"nm-art\" aria-hidden=\"true\"><img class=\"nm-ob nm-rackimg\" src=\"" + ART + "rack.webp\" width=\"600\" height=\"632\" alt=\"\"></div>",
    sw: "<div class=\"nm-art\" aria-hidden=\"true\"><span class=\"nm-ob nm-tab\"><span class=\"nm-tabf\"><img src=\"" + ART + "shed-screen.webp\" width=\"650\" height=\"462\" alt=\"\"></span><img class=\"nm-barn\" src=\"" + ART + "shed-barn.webp\" width=\"650\" height=\"542\" alt=\"\"><span class=\"nm-sws\"><i></i><i></i><i></i><i></i></span></span></div>",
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
    if (wide.matches) { if (!nm.querySelector('.nm-set')) items.forEach(function (el, i) { el.style.setProperty('--i', i); el.insertAdjacentHTML('afterbegin', SHELF[KEYS[i]]); el.querySelector('.nm-set').href = el.querySelector('a.nm-name').href; }); return; }
    if (nm.querySelector('.nm-art')) return;
    items.forEach(function (el, i) { el.querySelector('.nm-scene').insertAdjacentHTML('beforeend', LIST[KEYS[i]]); });
  }

  /* mark the page you are on; the phone list always opens with every section folded */
  function page(p) { return p.replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '').replace(/(.)\/$/, '$1'); }
  var now = page(location.pathname);
  panel.querySelectorAll('a:not([href^="tel:"]):not(.nm-all)').forEach(function (a) { if (page(a.pathname) === now) a.setAttribute('aria-current', 'page'); });

  /* the panel's styles wait until the page itself has loaded, or until somebody reaches for the menu */
  function styles() { if (sheet) return; sheet = document.createElement('link'); sheet.rel = 'stylesheet'; sheet.href = CSS; sheet.onload = function () { sheet.ready = true; if (want) { var w = want; want = null; setOpen(true, w.hover); } }; document.head.appendChild(sheet); }
  if (document.readyState === 'complete') styles(); else addEventListener('load', styles);
  btn.addEventListener('pointerdown', styles); btn.addEventListener('focus', styles);

  function setOpen(on, hover) {
    clearTimeout(tOpen); clearTimeout(tClose);
    if (on && !(sheet && sheet.ready)) { want = { hover: hover }; styles(); return; }
    want = null; if (on === open) return; open = on; byHover = !!hover; openedAt = Date.now();
    if (on) { draw(); show(-1); fromY = scrollY; }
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
