// portfolio.html: each job is two layers. The "after" layer is cut at the gold line, so scrolling a job past the line finishes it.
(function () {
  var ln = document.getElementById('ln'), jobs = [].slice.call(document.querySelectorAll('.ex')).map(function (e) { return { el: e, af: e.querySelector('.af'), last: -1 }; }), raf = 0;
  function cut() {
    raf = 0;
    var y = ln.getBoundingClientRect().top;
    jobs.map(function (j) { return j.el.getBoundingClientRect(); }).forEach(function (r, i) {
      var c = Math.round(Math.max(0, Math.min(r.height, r.bottom - y)));
      if (c !== jobs[i].last) { jobs[i].last = c; jobs[i].af.style.setProperty('--cut', c + 'px'); }
    });
  }
  function ask() { if (!raf) raf = requestAnimationFrame(cut); }
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); addEventListener('load', ask);
  // opening the details brings all of them above the line, as long as the button stays below the menu
  document.querySelectorAll('.ex details').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) {
        var y = ln.getBoundingClientRect().top, by = Math.min(d.querySelector('.how').getBoundingClientRect().bottom - y + 24, d.getBoundingClientRect().top - 84);
        if (by > 0) scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
      ask();
    });
  });
  // a keyboard user who tabs to a job that is still below the line gets it brought above
  document.querySelectorAll('.af').forEach(function (a) {
    a.addEventListener('focusin', function (e) { if (!e.target.matches(':focus-visible')) return; var r = e.target.getBoundingClientRect(), y = ln.getBoundingClientRect().top; if (r.bottom > y - 8) scrollBy(0, r.bottom - y + 40); });
  });
  cut();
})();
