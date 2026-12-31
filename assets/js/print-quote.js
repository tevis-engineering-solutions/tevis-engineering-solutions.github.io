/*
 * print-quote.js: the quote form on 3d-printing-cleveland.html and 3d-print-ai-designs.html.
 * Both pages carry the same form with the same ids, so change the markup in both.
 *
 * Sends in three steps to the portal Worker (src/print_quotes.js in tes-portal): start,
 * one upload per file, then submit. Everything typed stays on the page until the last step
 * answers, so any failure leaves the form as it was and Send picks up where it stopped:
 * files that already arrived are not sent again.
 */
(function () {
  var form = document.getElementById('printForm');
  if (!form || !window.FormData || !window.fetch) return;
  var API = '/portal-api/public/print-quote/', MB = 1048576;
  var MAX_FILE = 50 * MB, MAX_ALL = 100 * MB, MAX_N = 5, EXT = /\.(stl|3mf|step|stp)$/i;
  var $ = function (id) { return document.getElementById(id); };
  var input = $('pqFiles'), drop = $('pqDrop'), list = $('pqList'), send = $('pqSend'), status = $('pqStatus'), problem = $('pqProblem');
  var items = [];        // {file, up: arrived, bad: why}
  var draft = null;      // {id, token, uploads}: belongs to exactly the files in items
  var busy = false, started = false, LABEL = send.textContent;
  var ELSE = ' You can also email your file to <a href="mailto:sales@tevisengineering.com">sales@tevisengineering.com</a> or call <a href="tel:+12163028486">(216)&nbsp;302&#8209;8486</a>.';

  // Which step, how many files and what kind of problem. Never a file's name or anything typed.
  function track(name, more) { if (typeof window.tesTrack === 'function') window.tesTrack(name, Object.assign({ form_name: '3d_print', service: '3d_printing' }, more)); }
  var stepped = {};
  function step(name, more) { var k = name + (more && more.error_type || ''); if (stepped[k]) return; stepped[k] = true; track('form_step', Object.assign({ step: name }, more)); }
  function size(n) { return n >= MB ? (n / MB).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

  // Phones that do not know these file types gray them out when "accept" is set.
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) input.removeAttribute('accept');
  var now = new Date();
  $('pqDue').min = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');

  // ---- messages ----
  function fieldError(name, text) {
    var box = form.querySelector('[data-field="' + name + '"]');
    if (!box) return null;
    var p = box.querySelector('.tp-err'), c = box.querySelectorAll('input, select, textarea');
    if (p) { p.textContent = text || ''; p.hidden = !text; }
    c.forEach(function (x) { if (text) x.setAttribute('aria-invalid', 'true'); else x.removeAttribute('aria-invalid'); });
    if (name === 'files') drop.classList.toggle('is-bad', !!text);
    return c[0];
  }
  // Heard, not seen: the list changing is silent to a screen reader.
  function tell(text) { $('pqSay').textContent = text; }
  // Locked while sending, so nothing typed during a long upload is silently left out.
  function lock(on) { Array.prototype.forEach.call(form.elements, function (x) { if (x !== send && !/^cf-/.test(x.name)) x.disabled = on; }); }
  function say(text, withElse) {
    problem.textContent = text || '';
    if (text && withElse) problem.insertAdjacentHTML('beforeend', ELSE);
    problem.hidden = !text;
    if (text) problem.focus();
  }

  // ---- files ----
  function draw() {
    list.textContent = '';
    items.forEach(function (it) {
      var li = document.createElement('li'), n = document.createElement('span'), s = document.createElement('span');
      n.className = 'tp-fn'; n.textContent = it.file.name;
      s.className = 'tp-fs'; s.textContent = it.bad ? 'Not accepted' : it.up ? 'Uploaded' : size(it.file.size);
      li.className = it.bad ? 'is-bad' : '';
      li.append(n, s);
      it.state = s;
      if (!busy) {
        var x = document.createElement('button');
        x.type = 'button'; x.className = 'tp-x'; x.textContent = '\u00d7'; x.setAttribute('aria-label', 'Remove ' + it.file.name);
        x.addEventListener('click', function () {
          var i = items.indexOf(it);
          items.splice(i, 1); changed(); fieldError('files', ''); draw(); tell(it.file.name + ' removed. ' + count());
          var next = list.querySelectorAll('.tp-x')[Math.min(i, items.length - 1)];
          (next || input).focus();
        });
        li.append(x);
      } else if (!it.up) {
        it.bar = document.createElement('progress'); it.bar.max = 1; it.bar.value = 0; it.bar.setAttribute('aria-label', 'Uploading ' + it.file.name);
        li.append(it.bar);
      }
      list.append(li);
    });
  }
  // A different set of files is a different draft, and the server checks that they match.
  function changed() { draft = null; items.forEach(function (it) { it.up = false; }); }
  function count() { return items.length + (items.length === 1 ? ' file' : ' files') + ' to send.'; }
  function add(files) {
    if (busy || !files.length) return;
    var why = '', kind = '', was = items.length;
    Array.prototype.forEach.call(files, function (f) {
      var total = items.reduce(function (a, it) { return a + it.file.size; }, 0);
      if (items.some(function (it) { return it.file.name === f.name && it.file.size === f.size && it.file.lastModified === f.lastModified; })) return;
      if (!EXT.test(f.name)) why = f.name + ' is not a file we can take. Send an STL, 3MF, STEP or STP file.', kind = 'file_type';
      else if (!f.size) why = f.name + ' is empty.', kind = 'file_empty';
      else if (f.size > MAX_FILE) why = f.name + ' is ' + size(f.size) + '. Each file can be up to 50 MB.', kind = 'file_too_big';
      else if (items.length >= MAX_N) why = 'You can send up to 5 files at a time.', kind = 'too_many_files';
      else if (total + f.size > MAX_ALL) why = 'Together the files can be up to 100 MB.', kind = 'files_too_big';
      else { items.push({ file: f }); changed(); }
    });
    fieldError('files', why);
    draw(); start();
    if (items.length > was) step('file_added', { file_count: items.length });
    if (kind) step('file_refused', { error_type: kind });
    tell((items.length > was ? 'Added. ' : '') + (why ? why + ' ' : '') + count());
  }
  input.addEventListener('change', function () { add(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach(function (e) { drop.addEventListener(e, function (ev) { ev.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (e) { drop.addEventListener(e, function () { drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (ev) { ev.preventDefault(); if (ev.dataTransfer) add(ev.dataTransfer.files); });

  function start() { if (!started) { started = true; track('quote_start'); } }
  form.addEventListener('input', function (e) {
    start();
    var box = e.target.closest('[data-field]');
    if (box && e.target !== input) fieldError(box.dataset.field, '');
  });

  // ---- what was typed ----
  function values() {
    var d = new FormData(form), v = {};
    ['name', 'email', 'phone', 'quantity', 'material', 'zip', 'delivery', 'deadline', 'details', 'website'].forEach(function (k) { v[k] = String(d.get(k) || '').trim(); });
    return v;
  }
  function check(v) {
    var e = {};
    if (!items.length) e.files = 'Add at least one part file.';
    else if (items.some(function (it) { return it.bad; })) e.files = 'Remove the file marked "Not accepted", or replace it.';
    var q = Number(v.quantity);
    if (!Number.isInteger(q) || q < 1 || q > 10000) e.quantity = 'Enter how many you need as a whole number.';
    if (!v.details) e.details = 'Tell us what the part does.';
    if (!v.delivery) e.delivery = 'Choose pick up or ship.';
    if (!/^\d{5}(-\d{4})?$/.test(v.zip)) e.zip = 'Enter a 5-digit ZIP code.';
    if ($('pqDue').validity.badInput || $('pqDue').validity.rangeUnderflow) e.deadline = 'Enter a date from today on, or leave it blank.';
    if (!v.name) e.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = 'Enter an email address we can reply to.';
    var first = null;
    ['files', 'quantity', 'material', 'details', 'delivery', 'zip', 'deadline', 'name', 'email'].forEach(function (k) { var c = fieldError(k, e[k]); if (e[k] && !first) first = c; });
    return first;
  }

  // ---- sending ----
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function post(path, body) {
    var c = window.AbortController ? new AbortController() : null, t = c && setTimeout(function () { c.abort(); }, 45000);
    return fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: c ? c.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { b.status = r.status; return b; }); })
      .catch(function () { return { ok: false, error: 'network' }; })
      .then(function (b) { clearTimeout(t); return b; });
  }
  function put(it, slot) {
    return new Promise(function (done) {
      var x = new XMLHttpRequest();
      x.open('PUT', API + 'file');
      x.setRequestHeader('content-type', 'application/octet-stream');
      x.setRequestHeader('x-print-quote', draft.id);
      x.setRequestHeader('x-print-token', draft.token);
      x.setRequestHeader('x-print-file', String(slot));
      x.timeout = 900000;
      x.upload.onprogress = function (e) {
        if (!e.lengthComputable) return;
        if (it.bar) it.bar.value = e.loaded / e.total;
        it.state.textContent = e.loaded < e.total ? Math.floor(e.loaded / e.total * 100) + '%' : 'Checking';
      };
      x.onload = function () { var b = {}; try { b = JSON.parse(x.responseText); } catch (e) {} b.status = x.status; done(b); };
      x.onerror = x.ontimeout = x.onabort = function () { done({ ok: false, error: 'network' }); };
      // A plain Blob: a File would send its own type and some browsers append a charset.
      x.send(it.file.slice(0, it.file.size, 'application/octet-stream'));
    });
  }
  var TEXT = {
    network: 'The connection dropped before your request got through. Everything you entered is still here. Press Send to pick up where it stopped.',
    challenge_failed: 'The "are you human" check did not pass. Wait for it to finish, then press Send again.',
    rate_limited: 'There have been too many tries from this connection. Please wait an hour.',
    unsure: 'We could not confirm that your request arrived. Everything you entered is still here. Press Send and we will check.',
    expired: 'We need to start that upload over. Everything you entered is still here. Wait for the check above to finish, then press Send again.',
  };
  function serverSaid(r) {
    if (r.field) {
      var c = fieldError(r.field, r.message);
      if (r.field === 'files' && items[r.file]) items[r.file].bad = true;
      if (c) return c;
    }
    say(TEXT[r.error] || r.message || 'Something went wrong on our side. Everything you entered is still here. Please try again.', true);
    return null;
  }
  // The spam check is a big download, so it waits until someone is near the form or uses it.
  function loadCheck() {
    if (loadCheck.done) return; loadCheck.done = true;
    var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true;
    s.onerror = function () { s.remove(); loadCheck.done = false; };   // the next focus in the form tries again
    document.head.appendChild(s);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e, o) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); loadCheck(); } }, { rootMargin: '1200px 0px' }).observe(form);
  else loadCheck();
  form.addEventListener('focusin', loadCheck);
  function resetCheck() { try { if (window.turnstile) window.turnstile.reset(); } catch (e) {} }

  async function run(v) {
    if (!draft) {
      var tk = form.querySelector('[name="cf-turnstile-response"]');
      if (!tk || !tk.value) return { ok: false, error: 'challenge_failed' };
      status.textContent = 'Starting\u2026';
      var s = await post('start', Object.assign({}, v, { turnstileToken: tk.value, files: items.map(function (it) { return { name: it.file.name, size: it.file.size }; }) }));
      resetCheck();                                   // each answer is good for one try
      if (!s.ok) return s;
      draft = { id: s.id, token: s.token, uploads: s.uploads };
      step('upload_started', { file_count: items.length });
    }
    for (var i = 0; i < items.length; i++) {
      if (items[i].up) continue;
      status.textContent = 'Uploading file ' + (i + 1) + ' of ' + items.length + '\u2026';
      var u;
      for (var n = 0; n < 3; n++) { u = await put(items[i], draft.uploads[i]); if (u.error !== 'network' && !(u.status >= 500)) break; await wait(1500 * (n + 1)); }
      if (u.error === 'network') {
        // A file saved again since it was picked cannot be read, and never will be.
        try { await items[i].file.slice(0, 1).arrayBuffer(); } catch (e) {
          return { ok: false, field: 'files', file: i, message: items[i].file.name + ' has changed or moved since you added it. Remove it and add it again.' };
        }
      }
      if (!u.ok) {
        if (u.error === 'not_a_model') u.file = i;
        return u;
      }
      items[i].up = true; items[i].state.textContent = 'Uploaded';
    }
    status.textContent = 'Sending your request\u2026';
    step('upload_finished', { file_count: items.length });
    var body = Object.assign({}, v, { id: draft.id, token: draft.token });
    var r = await post('submit', body);
    if (r.error === 'network') { await wait(2000); r = await post('submit', body); }
    if (r.error === 'network') r.error = 'unsure';
    return r;
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (busy) return;
    say('');
    var v = values(), first = check(v);
    if (first) { first.focus(); return; }
    busy = true; send.disabled = true; send.textContent = 'Sending\u2026'; lock(true); draw();
    form.setAttribute('aria-busy', 'true');
    var r;
    try { r = await run(v); } catch (err) { r = { ok: false }; }
    busy = false; lock(false); send.disabled = false; send.textContent = LABEL; status.textContent = '';
    form.removeAttribute('aria-busy');
    if (r.ok) {
      track('generate_lead', { form_id: form.id });
      if (window.tesFormSent) window.tesFormSent(form);   // so leaving now is not counted as giving up
      form.reset(); items = []; draft = null; draw();
      form.hidden = true; $('pqIntro').hidden = true; $('pqOld').hidden = !r.changed;   // an earlier version is what arrived
      var box = form.closest('#quote');   // nothing around the thank-you still asks for a file
      box.querySelector('h2').textContent = 'Your request is in'; box.querySelector('.ex-start-alt').hidden = true;
      $('pqDone').hidden = false; $('pqDone').focus();
      return;
    }
    if (r.error === 'expired' || r.error === 'files_missing' || r.error === 'already_sent' || r.error === 'too_many_tries') { changed(); r.error = 'expired'; }
    step('send_failed', { error_type: /^[a-z_]{1,40}$/.test(r.error || '') ? r.error : r.field ? 'field_' + r.field : 'unknown' });
    var c = serverSaid(r);
    draw();
    if (c) c.focus();
  });

  window.addEventListener('beforeunload', function (e) { if (busy) { e.preventDefault(); e.returnValue = ''; } });
  send.disabled = false;
})();
