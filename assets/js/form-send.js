/*
 * form-send.js: send a request form without leaving the page.
 *
 * Opt a form in with data-request="<form key>", a key in ACK_FORMS in the portal Worker
 * (src/form_ack.js). The Worker saves the request as a lead, alerts TES on Telegram and
 * emails the sender a copy. The form is then cleared and the page's own thank-you takes its
 * place: form-once.js's showSent() and its data-sent-* attributes say which element that is.
 *
 * The form's action is a Formspree address, and it is only the backup: if the Worker cannot
 * be reached or could not alert anyone, the same fields go there in the background. If that
 * fails too, the page says so and keeps everything typed. The visitor is never sent to
 * Formspree's own page, unless their browser has no fetch or no JavaScript.
 *
 * Other forms with their own Worker route can use the backup: TESFormSend.backup(form)
 * resolves true when Formspree took it.
 *
 * Load before form-once.js, so a submit handled here is not also marked as sent there.
 */
(function () {
  var ENDPOINT = '/portal-api/public/request';
  var CHECK_MS = 6000;     // how long to wait for the spam check to finish
  var SEND_MS = 12000;
  var FAILED = 'Something went wrong and your request did not go through. Everything you typed is still here. Please try again, or call or text (216) 302-8486.';
  var FINISH = 'Please finish the quick check above the button, then press send again.';
  var ADDRESS = 'That email address does not look right. Please check it and send again.';

  /** POST with a time limit. Resolves with the response, or null when there was none. */
  function post(url, options, ms) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer;
    var late = new Promise(function (resolve) {
      timer = setTimeout(function () { if (ctl) ctl.abort(); resolve(null); }, ms);
    });
    options.method = 'POST';
    if (ctl) options.signal = ctl.signal;
    var sent = fetch(url, options).catch(function () { return null; });
    return Promise.race([sent, late]).then(function (r) { clearTimeout(timer); return r; });
  }

  function backup(form) {
    var data = new FormData(form);
    data.delete('cf-turnstile-response');
    return post(form.getAttribute('action'), { body: data, headers: { Accept: 'application/json' } }, SEND_MS)
      .then(function (r) { return !!(r && r.ok); });
  }

  window.TESFormSend = { backup: backup };
  if (typeof window.fetch !== 'function' || typeof window.Promise !== 'function') return;   // old browser: plain submit

  function collect(form) {
    var out = {};
    new FormData(form).forEach(function (value, key) {
      if (typeof value !== 'string' || key === 'cf-turnstile-response') return;
      if (key in out) out[key] = [].concat(out[key], value);
      else out[key] = value;
    });
    return out;
  }

  function setup(form) {
    var btn = form.querySelector('button[type="submit"]');
    var label = btn.innerHTML;
    var check = form.querySelector('.cf-turnstile');
    var busy = false, asked = false;

    var problem = document.createElement('p');
    problem.className = 'full';
    problem.setAttribute('role', 'alert');
    problem.style.cssText = 'margin:0;color:#ffb4a8;font-weight:600;line-height:1.5';
    problem.hidden = true;
    btn.parentNode.insertBefore(problem, btn);

    function say(text) {
      problem.textContent = text;
      problem.hidden = !text;
      if (text) problem.scrollIntoView({ block: 'center', behavior: 'instant' });   // clear of the menu bar
    }

    function token() {
      var field = form.querySelector('[name="cf-turnstile-response"]');
      return field ? field.value : '';
    }

    function waitForToken() {
      var until = Date.now() + CHECK_MS;
      return new Promise(function (resolve) {
        (function look() {
          var t = token();
          if (t || Date.now() > until) resolve(t);
          else setTimeout(look, 200);
        })();
      });
    }

    // A token is good for one try, and a page can hold more than one check.
    function resetCheck() {
      try { if (window.turnstile && check) window.turnstile.reset(check); } catch (e) { /* it never loaded */ }
    }

    function idle() {
      busy = false;
      btn.disabled = false;
      btn.innerHTML = label;
      form.removeAttribute('aria-busy');
    }

    function sent() {
      idle();
      asked = false;
      say('');
      try { if (window.tesFormSent) window.tesFormSent(form); } catch (e) { /* counting must not undo a sent request */ }
      var done = document.querySelector(form.getAttribute('data-sent-show'));
      // Clears the form and puts the thank-you in its place.
      if (window.TESFormOnce) window.TESFormOnce.showSent(form);
      else {
        form.reset();
        form.style.display = 'none';
        done.hidden = false;
        done.style.display = 'block';
      }
      resetCheck();
      done.setAttribute('tabindex', '-1');
      done.setAttribute('role', 'status');
      done.style.outline = 'none';                // focused for screen readers; it is not a control
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'center', behavior: 'instant' });
    }

    function failed(text) {
      idle();
      resetCheck();
      say(text);
    }

    function viaWorker(t) {
      if (!t) return Promise.resolve({ ok: false });
      return post(ENDPOINT, {
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ form: form.getAttribute('data-request'), turnstileToken: t, fields: collect(form) })
      }, SEND_MS).then(function (r) {
        return r ? r.json().catch(function () { return { ok: false }; }) : { ok: false };
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      busy = true;
      say('');
      btn.disabled = true;
      btn.textContent = 'Sending\u2026';
      form.setAttribute('aria-busy', 'true');

      waitForToken().then(function (t) {
        // The check is on screen and wants a click. Asked for once; after that, or when it
        // never loaded, the request goes by the backup rather than being held up.
        if (!t && !asked && window.turnstile && check && check.childElementCount) {
          asked = true;
          idle();
          say(FINISH);
          return;
        }
        return viaWorker(t).then(function (r) {
          if (r.ok) { sent(); return; }
          if (r.error === 'invalid_email') {
            failed(ADDRESS);
            form.querySelector('[name="email"]').focus();
            return;
          }
          return backup(form).then(function (took) {
            // saved: the lead is on file, only the alert failed.
            if (took || r.saved) sent();
            else failed(FAILED);
          });
        });
      }).catch(function () { failed(FAILED); });
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('form[data-request]'), setup);
})();
