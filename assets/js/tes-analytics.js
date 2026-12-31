/*
 * tes-analytics.js: Google Analytics 4 and Google Ads tags, consent, and conversion events.
 *
 * ===== PASTE YOUR IDS HERE =====
 * Nothing loads and no banner shows until at least one ID is filled in.
 *
 *   ga4  Google Analytics 4 Measurement ID. GA4 > Admin > Data streams > your web stream.
 *        Looks like 'G-ABC123XYZ9'.
 *   ads  Google Ads tag ID. Google Ads > Goals > Conversions > (any web conversion) > Tag setup.
 *        Looks like 'AW-123456789'.
 *   adsLabels  Optional. A Google Ads conversion label per event, from the same Tag setup
 *        screen (the part after the slash in 'AW-123456789/AbCdEfGh'). Leave an event blank
 *        to skip sending it to Ads directly; you can instead import GA4 key events into Ads.
 *
 * These IDs are public by design; they appear in every visitor's browser. No passwords or
 * API keys belong in this file.
 */
var TES_TAGS = {
  ga4: 'G-NQ5EFM8YLR',
  ads: 'AW-18500915348',
  adsLabels: {
    generate_lead: 'TQ5eCOf7mpUdEJSh9vVE',      // contact, project and product requests, assessment, office setup
    book_appointment: 'iuLCCOr7mpUdEJSh9vVE',   // a consultation booked on book.html
    phone_click: 'TCVgCO37mpUdEJSh9vVE',        // a tap or click on the phone number
    purchase: '',           // left empty on purpose: invoice payments are existing clients, not ad conversions
    begin_checkout: 'OWlwCKS_o5UdEJSh9vVE',     // Website Watch or Ohio Crash checkout started
    start_trial: '9Y2-CPD7mpUdEJSh9vVE',        // Ohio Crash free trial requested
    early_access_deposit: 'Vxk5COfV25UdEJSh9vVE',  // refundable early-access deposit (bid software), value $49
  },
};

/*
 * Where this visit started, so a form can say which page and which site brought the lead.
 *
 * The first page, the referring site's name, utm_* and gclid are kept in sessionStorage, so
 * they end with the tab. No cookie, nothing kept between visits, and nothing for somebody
 * who declined on the cookie bar, or in Europe has not accepted. The rest of the address is dropped.
 *
 * A moved page (website_creation.html and the like) redirects before this file loads, so it
 * leaves the referring site's name in tesFrom for the page it sends people to.
 *
 * window.tesVisit() returns it with the current page. The fetch() below adds it as `visit`
 * to the lead forms' own requests, because each page builds its own. The Worker checks it
 * (src/lead_origin.js) and takes a form without it just the same.
 */
(function () {
  var KEY = 'tesVisit';
  var KEEP = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid'];
  var FORMS = /^\/portal-api\/public\/(contact|request|book|assessment|waitlist|trial|store\/request|store-match\/order|print-quote\/submit)$/;
  var first = null;

  function declined() {
    var c = null, zone = '';
    try { c = localStorage.getItem('tesConsent'); } catch (e) { /* storage is off */ }
    if (c) return c === 'denied';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* old browser */ }
    return /^(Europe\/|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)|Asia\/(Nicosia|Famagusta))/.test(zone);
  }
  function start() {
    var v = {}, from = '';
    try { from = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { /* not an address */ }
    if (from === location.hostname) {
      var moved = null;
      try { moved = sessionStorage.getItem('tesFrom'); } catch (e) { /* storage is off */ }
      // A link on our own site opened in a new tab: the visit started in the other one.
      if (moved === null && !/[?&](utm_source|gclid)=/.test(location.search)) return v;
      from = moved || '';
    }
    v.landing = location.pathname;
    v.referrer = from;
    try {
      var q = new URLSearchParams(location.search);
      KEEP.forEach(function (k) { if (q.get(k)) v[k] = q.get(k).slice(0, 200); });
    } catch (e) { /* old browser */ }
    return v;
  }

  try {
    if (declined()) { sessionStorage.removeItem(KEY); sessionStorage.removeItem('tesFrom'); }
    else first = JSON.parse(sessionStorage.getItem(KEY));
  } catch (e) { /* storage is off, or not ours */ }
  if (!first && !declined()) {
    first = start();
    try { sessionStorage.setItem(KEY, JSON.stringify(first)); } catch (e) { /* this page still knows */ }
  }

  window.tesVisit = function () {
    var out = { page: location.pathname };
    if (first && !declined()) Object.keys(first).forEach(function (k) { out[k] = first[k]; });
    return out;
  };

  if (typeof window.fetch !== 'function') return;
  var send = window.fetch;
  window.fetch = function (url, options) {
    try {
      if (typeof url === 'string' && FORMS.test(url) && options && typeof options.body === 'string') {
        var data = JSON.parse(options.body);
        data.visit = window.tesVisit();
        options = Object.assign({}, options, { body: JSON.stringify(data) });
      }
    } catch (e) { /* the form goes as it was */ }
    return send.call(window, url, options);
  };
})();

(function () {
  var ids = [TES_TAGS.ga4, TES_TAGS.ads].filter(Boolean);
  var queue = [];
  // Pages call tesTrack() whether or not tags are configured; without IDs it does nothing.
  window.tesTrack = function (name, params) { queue.push([name, params || {}]); };
  // Local copies of the site (dev servers, previews, test runners) must not report to GA4 or Ads:
  // 712 of 847 GA4 sessions from Oct 1 to 18, 2026 came from localhost.
  var local = location.protocol === 'file:' ||
    /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\])$|\.(localhost|local|test)$/.test(location.hostname);
  if (!ids.length || local) { window.tesTrack = function () {}; return; }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  // Consent: granted by default in the US, denied in the EEA, UK and Switzerland until the
  // visitor accepts. A visitor's own choice from the bar overrides both.
  var EEA = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'];
  var DENIED = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' };
  var GRANTED = { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' };
  var choice = null;
  try { choice = localStorage.getItem('tesConsent'); } catch (e) {}
  gtag('consent', 'default', Object.assign({}, DENIED, { region: EEA, wait_for_update: 500 }));
  gtag('consent', 'default', GRANTED);
  if (choice === 'denied') gtag('consent', 'update', DENIED);
  if (choice === 'granted') gtag('consent', 'update', GRANTED);

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ids[0]);
  document.head.appendChild(s);
  gtag('js', new Date());
  // ---- What this page is ----
  // One row per page: address, what a link to it is for, the service it sells, its content group.
  var PLACES = [
    [/^(contact|book)$/, 'request', '', 'company'],
    [/^make_ticket$/, 'request', '', 'it'],
    [/^login$/, 'account', '', 'company'],
    [/^(pricing_sheet|service_catalog)$/, 'pricing', '', 'company'],
    [/^(portfolio|about|case-studies(\/.*)?)$/, 'proof', '', 'company'],
    [/^(ai-receptionist.*|missed-call-calculator)$/, 'service', 'ai_receptionist', 'ai'],
    [/^ai-integration$/, 'service', 'ai_integration', 'ai'],
    [/^(free-website-analysis|website-report)$/, 'service', 'website_check', 'web'],
    [/^(web-design-cleveland|website-redesign-cleveland|website-maintenance-plans|website_creation)$/, 'service', 'websites', 'web'],
    [/^(software|customer-portals|workflow-automation-cleveland|quote-calculators-for-contractors)$/, 'service', 'custom_software', 'software'],
    [/^website-watch$/, 'service', 'website_watch', 'niche product'],
    [/^ohio-crash-report-analysis-tool$/, 'service', 'ohio_crash', 'niche product'],
    [/^shingleai-roof-estimate-tool$/, 'service', 'shingleai', 'niche product'],
    [/^3d-shed-builder-tool$/, 'service', 'shed_builder', 'niche product'],
    [/^bid-management-software$/, 'service', 'bid_software', 'niche product'],
    [/^cleveland-(geo-visualizer|crime-map)$/, 'service', 'geo_visualizer', 'niche product'],
    [/^software-thanks$/, '', '', 'niche product'],
    [/^assessment$/, 'service', 'it_assessment', 'it'],
    [/^office-setup$/, 'service', 'office_setup', 'it'],
    [/^data_destruction$/, 'service', 'data_destruction', 'it'],
    [/^(how_support_works|service-areas|knowledge_transfer|it-support-.*)$/, 'service', 'it_support', 'it'],
    [/^engineering-services-cleveland$/, 'service', 'engineering', 'engineering'],
    [/^pcb-design-cleveland$/, 'service', 'pcb_design', 'engineering'],
    [/^(3d-printing-cleveland|3d-print-ai-designs)$/, 'service', '3d_printing', 'engineering'],
    [/^replacement-parts-cleveland$/, 'service', 'replacement_parts', 'engineering'],
    [/^blog(\/.*)?$/, '', '', 'blog'],
  ];
  function slugOf(path) { return path.replace(/^\/+/, '').replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, ''); }
  function place(slug) {
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0].test(slug)) return PLACES[i];
    return null;
  }
  var SLUG = slugOf(location.pathname), here = place(SLUG);
  var canon = document.querySelector('link[rel="canonical"]');
  var missing = !!canon && /\/404\.html$/.test(canon.getAttribute('href') || '') && SLUG !== '404';
  var GROUP = !missing && here ? here[3] : 'company';
  // These show a client's or a visitor's own details, so no page text is ever sent from them.
  var OWN_DATA = /^(login|quote|pay_invoice|website-report|software-thanks|connect)$/.test(SLUG);

  // Pay links and quote links carry a signed token, and a few pages take an email, a search or
  // somebody's answers in the URL. Only campaign tags and our own page states reach Google.
  var KEEP = /^(utm_[a-z_]+|gad_[a-z]+|gclid|gbraid|wbraid|dclid|srsltid|msclkid|fbclid|_gl|from|requested|submitted|suggested)$/;
  function safeAddress(text) {
    var u = new URL(text), out = [];
    u.searchParams.forEach(function (v, k) { if (KEEP.test(k)) out.push(encodeURIComponent(k) + '=' + encodeURIComponent(v)); });
    return u.origin + safePath(u.pathname) + (out.length ? '?' + out.join('&') : '');
  }
  // A mistyped or old link can hold an address or a key in the path itself.
  function safePath(path) {
    if (!missing && path === location.pathname) return path;
    return path.split('/').map(function (p) {
      return /@|%40/i.test(p) || (p.length > 23 && /\d/.test(p) && !/[-_.]/.test(p)) ? 'removed' : p;
    }).join('/');
  }
  var PATH = safePath(location.pathname);
  var base = { page_location: safeAddress(location.href), content_group: GROUP };
  try {
    if (document.referrer && new URL(document.referrer).hostname === location.hostname) base.page_referrer = safeAddress(document.referrer);
  } catch (e) { /* not an address */ }
  // These two put a client's quote number or the visitor's own website in the page title.
  if (SLUG === 'quote') base.page_title = 'Quote';
  if (SLUG === 'website-report') base.page_title = 'Website Report';
  if (TES_TAGS.ga4) gtag('config', TES_TAGS.ga4, base);
  if (TES_TAGS.ads) gtag('config', TES_TAGS.ads, base);

  // ---- Sending ----
  // The last check on every value: GA4 cuts text at 100 characters, and an email address or a
  // phone number that is not ours never goes out, whichever page or button it came from.
  function clean(v) {
    if (typeof v !== 'string') return v;
    return v.replace(/\s+/g, ' ').trim()
      .replace(/[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/g, '[email]')
      .replace(/(\+?1[\s().-]*)?\(?\d{3}\)?[\s.\u2011-]*\d{3}[\s.\u2011-]*\d{4}(?!\d)/g, function (m) { return /(2163028486|2162380505)$/.test(m.replace(/\D/g, '')) ? m : '[phone]'; })
      .slice(0, 100);
  }
  function track(name, params) {
    var out = { page_path: PATH };
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (v === undefined || v === null || v === '') return;
      out[k] = k === 'transaction_id' ? v : clean(v);
    });
    gtag('event', name, out);
    var label = TES_TAGS.ads && TES_TAGS.adsLabels[name];
    if (label) {
      var conv = { send_to: TES_TAGS.ads + '/' + label };
      if (out.value != null) { conv.value = out.value; conv.currency = out.currency || 'USD'; }
      if (out.transaction_id) conv.transaction_id = out.transaction_id;
      gtag('event', 'conversion', conv);
    }
  }
  window.tesTrack = function (name, params) { try { track(name, params); } catch (e) { /* counting never breaks a page */ } };
  queue.forEach(function (q) { window.tesTrack(q[0], q[1]); });

  // Everything below listens and never gets in the way: no handler here can throw into the page
  // or stop a click. The full list of events is in _ops/seo/GA4-EVENTS.md.
  function quiet(fn) { return function () { try { return fn.apply(this, arguments); } catch (e) { /* counting never breaks a page */ } }; }
  function on(target, type, fn) { target.addEventListener(type, quiet(fn), { capture: true, passive: true }); }
  function near(el, sel) { return el && el.closest ? el.closest(sel) : null; }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  var seen = {};
  function once(key) { if (seen[key]) return false; seen[key] = true; return true; }

  // Link and button words as the page was written, read before anybody types. Some tools put what
  // a person typed into a link or a button later, so anything new or changed is sent without words.
  var words = typeof WeakMap === 'function' ? new WeakMap() : null;
  function plain(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim() || el.getAttribute('aria-label') || ''; }
  if (words && !OWN_DATA) each(document.querySelectorAll('a[href], button, summary, [role="tab"]'), quiet(function (el) { words.set(el, plain(el)); }));
  function textOf(el) {
    var t = words && words.get(el);
    return t && t === plain(el) ? t.slice(0, 60) : '';
  }

  // Where on the page something is. A button's own data-track-loc wins, then data-demo-loc.
  // Page builders write "footer" for the last section, so that is "closing" unless it is the footer.
  function where(el) {
    var tag = near(el, '[data-track-loc], [data-demo-loc]'), foot = near(el, 'footer');
    var said = tag && (tag.getAttribute('data-track-loc') || tag.getAttribute('data-demo-loc'));
    if (said) return said === 'footer' && !foot ? 'closing' : said;
    if (near(el, '.nm-help')) return 'help_bar';
    if (near(el, '#nm')) return 'menu';
    if (foot) return 'footer';
    if (near(el, '.breadcrumbs')) return 'breadcrumb';
    if (near(el, '.related-reading, .related')) return 'related';
    if (near(el, '.hero, .ww-hero, .ar-hero, .ai-night, .post-head, main > header')) return 'hero';
    if (near(el, '#get-started, #ask, .go, .end, .cta-band, .article-cta')) return 'closing';
    if (near(el, 'details, #faq')) return 'faq';
    return near(el, '.article-body') ? 'article' : 'body';
  }

  // ---- Tools ----
  // tool_use: start, step, result, error, copy or print, each counted once per page view.
  function tool(name, action, more) {
    var p = Object.assign({ tool: name, action: action }, more || {});
    if (once('tool:' + name + action + (p.step || '') + (p.error_type || ''))) track('tool_use', p);
  }

  // ---- Forms ----
  // id: [event when it has gone through, form_name, service]
  var FORMS = {
    contactForm:  ['generate_lead', 'contact'],
    reqForm:      ['generate_lead', 'project_request'],
    mailForm:     ['generate_lead', 'it_assessment', 'it_assessment'],
    osForm:       ['generate_lead', 'office_setup', 'office_setup'],
    bmForm:       ['generate_lead', 'bid_software_waitlist', 'bid_software'],
    bkForm:       ['book_appointment', 'consultation'],
    wwForm:       ['begin_checkout', 'website_watch', 'website_watch'],
    buyForm:      ['begin_checkout', 'ohio_crash', 'ohio_crash'],
    trialForm:    ['start_trial', 'ohio_crash', 'ohio_crash'],
    nlForm:       ['sign_up', 'newsletter'],
    sugForm:      ['suggestion', 'geo_visualizer', 'geo_visualizer'],
    ticketForm:   ['support_ticket', 'support', 'it_support'],
    billingForm:  ['billing_request', 'billing'],
    // These two send their own events when they go through.
    printForm:    ['', '3d_print', '3d_printing'],
    smForm:       ['', 'store_match', 'website_watch'],
  };
  // The request forms share an id, so data-request says which service the lead is for.
  var REQUESTS = {
    ai: 'ai_integration', receptionist: 'ai_receptionist', web: 'websites', software: 'custom_software',
    shed: 'shed_builder', shingleai: 'shingleai', crash: 'ohio_crash', geo: 'geo_visualizer',
    engineering: 'engineering', pcb: 'pcb_design', parts: 'replacement_parts',
  };
  // Dropdowns worth reporting. The value is one of the page's own options, never typed text.
  var CHOICES = ['project_type', 'start', 'model', 'topic', 'business_type', 'interest', 'part_kind', 'setup', 'kind', 'issue_type', 'billing_issue_type'];

  function formInfo(f) { return f && FORMS[f.id] || (f && f.classList.contains('newsletter-form') ? ['sign_up', 'newsletter'] : null); }
  function formParams(f) {
    var m = formInfo(f), p = { form_name: m[1], form_id: f.id };
    p.service = m[2] || REQUESTS[f.getAttribute('data-request')];
    return p;
  }
  var state = {};     // form id: what has happened to it on this page view
  function st(f) { return state[f.id] || (state[f.id] = { used: {}, n: 0, last: '', sent: false, asked: false, errors: 0 }); }

  function formSent(f, early) {
    var m = formInfo(f);
    if (!m) return;
    st(f).sent = true;
    if (!m[0]) return;
    track(m[0], early || withChoice(f));
  }
  function withChoice(f) {
    var p = formParams(f);
    CHOICES.some(function (n) {
      var c = f.querySelector('select[name="' + n + '"]');
      if (c && c.value) p.form_choice = c.value;
      return !!p.form_choice;
    });
    return p;
  }
  // Request forms stay on the page and can take more than one press, so form-send.js calls
  // this itself, once, when the request has gone through.
  window.tesFormSent = quiet(function (f) { formSent(f); });

  // These post in the background and can be turned down, so they count when the answer says yes.
  // The rest leave the page, and the browser has already checked their required fields.
  var ANSWERS = {
    'contact': ['contactForm'], 'assessment': ['mailForm'], 'store/request': ['osForm'], 'waitlist': ['bmForm'],
    'book': ['bkForm'], 'subscribe': ['wwForm', 'buyForm'], 'trial': ['trialForm'], 'tickets': ['ticketForm'],
    'store-match/order': ['smForm'], 'backup': ['contactForm', 'ticketForm', 'sugForm'],
  };
  var ANSWERED = {};
  Object.keys(ANSWERS).forEach(function (k) { ANSWERS[k].forEach(function (id) { ANSWERED[id] = true; }); });
  var waiting = {};   // form id: its details as they were when Send was pressed

  function fieldName(el) { return (el.getAttribute('name') || el.id || 'unnamed').replace(/[^\w[\]-]/g, '_').slice(0, 40); }
  function isField(el) { return !!el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'hidden' && el.type !== 'submit' && el.tabIndex !== -1 && !/^cf-|honeypot/.test(el.name); }
  // The field's name and what kind of problem it was. Never what was in it, or the page's own message.
  function formError(f, field, kind) {
    st(f).errors++;
    if (!once('err:' + f.id + field + kind)) return;
    track('form_error', Object.assign(formParams(f), { field_name: field, error_type: kind }));
  }
  function kindOf(el) { return el.validity && el.validity.valueMissing || !el.value ? 'missing' : 'invalid'; }

  on(document, 'invalid', function (e) {
    var f = e.target.form;
    if (formInfo(f) && isField(e.target)) formError(f, fieldName(e.target), kindOf(e.target));
  });
  function used(e) {
    var f = e.target.form;
    if (!e.isTrusted || !formInfo(f) || !isField(e.target)) return;
    var s = st(f), n = fieldName(e.target);
    s.last = n; s.sent = false;
    if (!s.used[n]) { s.used[n] = true; s.n++; }
  }
  on(document, 'input', used);
  on(document, 'change', used);

  on(document, 'submit', function (e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM' || !formInfo(f)) return;
    var id = f.id, s = st(f), focused = document.activeElement;
    // The homepage newsletter form (data-counts-itself) calls tesFormSent when Buttondown has said yes.
    if (!f.hasAttribute('data-request') && !f.hasAttribute('data-counts-itself')) {
      if (ANSWERED[id] && typeof window.fetch === 'function') { waiting[id] = withChoice(f); s.asked = false; }
      else if (formInfo(f)[0] && !f.dataset.tesTracked) {
        f.dataset.tesTracked = '1';
        setTimeout(function () { delete f.dataset.tesTracked; }, 4000);
        formSent(f);
      }
    }
    // A form that checks itself says no by marking a field, or by not sending anything.
    setTimeout(quiet(function () {
      var bad = [];
      each(f.elements, function (el) { if (isField(el) && el.getAttribute('aria-invalid') === 'true') bad.push(el); });
      var stopped = ANSWERED[id] && !s.asked && waiting[id];
      if (stopped) {
        if (!bad.length) each(f.elements, function (el) { if (isField(el) && el.validity && !el.validity.valid) bad.push(el); });
        // The page moved the cursor to the field it did not like.
        var now = document.activeElement, check = f.querySelector('[name="cf-turnstile-response"]');
        if (!bad.length && now !== focused && f.contains(now) && isField(now)) bad.push(now);
        // Store Match opens PayPal first and asks us later, so quiet is not a no.
        if (!bad.length && id === 'smForm') { step('store_match', 'payment_shown'); return; }
        delete waiting[id];
        if (!bad.length) formError(f, f.querySelector('.cf-turnstile') && !(check && check.value) ? 'spam_check' : 'form', 'blocked');
      }
      bad.forEach(function (el) { formError(f, fieldName(el), kindOf(el)); });
    }), 150);
  });
  // form-send.js forms put their own message in the form when a request did not go through.
  if ('MutationObserver' in window) each(document.querySelectorAll('form[data-request] > p[role="alert"], form[data-request] p.full[role="alert"]'), quiet(function (p) {
    var f = p.closest('form');
    if (!formInfo(f)) return;
    new MutationObserver(quiet(function () {
      if (p.hidden || !p.textContent) return;
      if (/quick check/.test(p.textContent)) formError(f, 'spam_check', 'blocked');
      else if (/email address/.test(p.textContent)) formError(f, 'email', 'invalid');
      else formError(f, 'form', 'not_sent');
    })).observe(p, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  }));

  // Left with something filled in and not sent: which field they got to, and how many they used.
  // Registered before Google's own script loads, so it is in the last batch the page sends.
  on(window, 'pagehide', function () {
    each(document.forms, function (f) {
      var s = f.id && state[f.id], m = formInfo(f);
      if (!s || !s.n || s.sent || waiting[f.id] || m[1] === 'newsletter' || f.getAttribute('aria-busy') === 'true') return;
      if (!once('left:' + f.id)) return;
      track('form_abandon', Object.assign(formParams(f), { last_field: s.last, fields_used: s.n, had_error: s.errors ? 'yes' : 'no' }));
    });
  });

  // ---- Answers from the Worker ----
  var TOOL_CALLS = {
    'roof/measure': { tool: 'shingleai_estimate', start: true, ok: 'step', step: 'roof_found' },
    'roof/price': { tool: 'shingleai_estimate', ok: 'result' },
    'watch/preview': { tool: 'website_watch_preview', start: true, ok: 'result' },
  };
  function code(d) { return d && /^[a-z0-9_]{1,40}$/.test(d.error || '') ? d.error : 'no_answer'; }
  function answered(url, reply) {
    var m = /^\/portal-api\/public\/([a-z/-]+)(?:\?|$)/.exec(url), key = m ? m[1] : /^https:\/\/formspree\.io\/f\//.test(url) ? 'backup' : '';
    var t = TOOL_CALLS[key];
    var id = (ANSWERS[key] || []).filter(function (x) { return waiting[x]; })[0], f = id && document.getElementById(id), early = id && waiting[id];
    if (!t && !f) return;
    if (t && t.start) tool(t.tool, 'start');
    if (f) st(f).asked = true;
    var done = quiet(function (d) {
      var ok = key === 'backup' ? d.httpOk : d.ok && d.booked !== false;
      if (t) { if (ok) tool(t.tool, t.ok, t.step ? { step: t.step } : null); else tool(t.tool, 'error', { error_type: code(d) }); return; }
      if (waiting[id] !== early) return;                          // already counted, or sent again since
      if (ok) {
        delete waiting[id];
        if (id === 'smForm') track('form_step', Object.assign(early, { step: 'checkout' }));
        formSent(f, early);
        return;
      }
      // These two try a second way by themselves unless the visitor has something to fix.
      if ((id === 'contactForm' || id === 'ticketForm') && key !== 'backup' && !/^(rate_limited|invalid_email|empty_message)$/.test(d.error || '')) return;
      delete waiting[id];
      formError(f, d.error === 'invalid_email' ? 'email' : /zip/.test(d.error || '') ? 'zip' : 'form', code(d));
    });
    reply.then(function (r) {
      return r.clone().json().then(function (d) { d = d || {}; d.httpOk = r.ok; return d; }, function () { return { httpOk: r.ok }; });
    }).then(done, function () { done({}); });
  }
  if (typeof window.fetch === 'function') {
    var send = window.fetch;
    window.fetch = function (url) {
      var reply = send.apply(window, arguments);
      try { if (typeof url === 'string') answered(url, reply); } catch (e) { /* the page gets its answer either way */ }
      return reply;
    };
  }

  // ---- Clicks ----
  // cta_click: a link to a request page, a service, prices or proof, wherever it is on the page,
  // and any element with data-track="cta_click". data-track can also name another event.
  //   data-track-label  what the button is, when its words are not enough
  //   data-track-loc    where it is: hero, body or footer
  var JUMP = /^#(get-started|trial|subscribe|ask|quote|start|contact|contactForm|reqForm)$/;
  function goal(a) {
    var href = a.getAttribute('href');
    var same = a.hostname === location.hostname;
    if (/^#/.test(href) || (same && a.pathname === location.pathname && a.hash)) return JUMP.test(a.hash) ? { link_type: 'request' } : null;
    if (!/^https?:$/.test(a.protocol)) return null;
    if (!same) return { link_type: 'outbound' };
    var p = place(slugOf(a.pathname));
    return p && p[1] ? { link_type: p[1], service: p[2] } : { link_type: 'other' };
  }
  on(document, 'click', function (e) {
    var a = near(e.target, 'a[href]'), t = near(e.target, '[data-track]'), el = a || t;
    if (!el) return;
    var href = a ? a.getAttribute('href') : '', p = { link_text: textOf(el), link_location: where(e.target) };
    var name = t ? t.getAttribute('data-track') : '';
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(name)) name = '';
    if (t) p.cta_label = t.getAttribute('data-track-label');
    // The AI receptionist's demo line is a product demo, not a call to TES: its own event, not the Ads conversion.
    if (/^tel:/i.test(href)) track(/2162380505/.test(href) ? 'demo_line_call' : 'phone_click', p);
    else if (/^mailto:/i.test(href)) { p.mailbox = /@tevisengineering\.com/i.test(href) ? href.slice(7).split('@')[0] : 'other'; track('email_click', p); }
    // PDF and other downloads, and links to other sites, are GA4's own file_download and click events.
    else if (name && name !== 'cta_click') track(name, p);
    else {
      var g = a && goal(a);
      if (!name && (!g || !/^(request|service|pricing|proof|account)$/.test(g.link_type))) return;
      if (a && !g) g = { link_type: 'same_page' };
      if (g) { Object.assign(p, g); p.link_url = g.link_type === 'outbound' ? a.hostname : href.replace(/\?[^#]*/, ''); }
      track('cta_click', p);
    }
  });

  // ---- Choices: tabs, filters, plan switches, accordions ----
  // option_select says which one, by the page's own words. Each counts once per page view.
  function option(group, choice) { if (choice && once('opt:' + group + choice)) track('option_select', { choice_group: group, choice: choice }); }
  function attr(name) { return function (b) { return b.getAttribute(name); }; }
  var OPTIONS = [
    ['#nmBtn[aria-expanded="false"]', 'menu', function () { return 'opened'; }],
    ['[role="tab"]', 'industry', textOf],
    ['[data-wish]', 'ai_idea', attr('data-wish')],
    ['.homes > div[data-m] button', 'where_it_lives', function (b) { return b.closest('[data-m]').getAttribute('data-m'); }],
    ['#feats .fi button', 'website_feature', textOf],
    ['.ww-toggle button', 'billing_period', attr('data-cadence')],
    ['.ww-fchip', 'watch_feature', function (b) { return b.querySelector('.ww-fchip-t').textContent; }],
    ['.m-b[data-m]', 'crash_metro', attr('data-m')],
    ['[data-filter]', 'blog_topic', attr('data-filter')],
    ['.pre button[data-p]', 'calculator_example', textOf],
  ];
  // Tools without calls of their own: the first use, and the moment they give an answer.
  var TOOLS = [
    ['#rwGo', 'shingleai_estimate', 'start'],
    ['.answer-card', 'it_assessment', 'start'],
    ['#turn, #cal .d, .key', 'support_calendar', 'start'],
    ['#boQ', 'support_plan_sizer', 'result'],
    ['#osWrap button', 'office_setup_builder', 'start'],
    ['#pxConsole [data-print], .px-spool', 'nameplate_demo', 'start'],
    ['#copy', 'missed_call_calculator', 'copy'],
    ['#aiCopy', 'ai_print_prompt', 'copy'],
    ['#tesPrint', 'website_report', 'print'],
  ];
  on(document, 'click', function (e) {
    OPTIONS.forEach(function (o) { var b = near(e.target, o[0]); if (b) option(o[1], o[2](b)); });
    TOOLS.forEach(function (o) { if (near(e.target, o[0])) tool(o[1], o[2]); });
    var next = near(e.target, '.step .btn-next');                 // the IT assessment's seven questions
    if (next) {
      var steps = document.querySelectorAll('.step'), n = Array.prototype.indexOf.call(steps, next.closest('.step')) + 1;
      if (n === steps.length) tool('it_assessment', 'result'); else tool('it_assessment', 'step', { step: 'question_' + n });
    }
    // Booking: the day, then the time, then the form itself.
    if (near(e.target, '#bkDays button')) step('consultation', 'day_picked');
    if (near(e.target, '#bkTimes button')) step('consultation', 'time_picked');
  });
  function step(form, name) { if (once('step:' + form + name)) track('form_step', { form_name: form, step: name }); }
  on(document, 'input', function (e) { if (e.isTrusted && near(e.target, '#bo')) tool('support_plan_sizer', 'start'); });
  on(document, 'submit', function (e) { if (e.target.id === 'pxWord') { tool('nameplate_demo', 'start'); tool('nameplate_demo', 'result'); } });

  on(document, 'toggle', function (e) {
    var d = e.target, s = d.tagName === 'DETAILS' && d.open && d.querySelector('summary');
    if (!s) return;
    if (near(d, '.cat-group')) option('catalog_category', textOf(s).replace(/\s*\d+ services?$/, ''));
    else if (near(d, '.ex')) option('portfolio_job', textOf(s).replace(/^How we did it\s*,\s*/, ''));
    else { var q = textOfLong(s); if (q && once('faq:' + q)) track('faq_open', { question: q }); }
  });
  function textOfLong(el) { var t = words && words.get(el); return t && t === plain(el) ? t : ''; }

  // The two live demos run in a frame, where a click cannot be heard. Focus moving into the frame can.
  var FRAMES = [['iframe[src^="shed-demo"]', 'shed_builder_demo'], ['iframe[src*="map.tevisengineering.com"]', 'geo_visualizer_map']];
  on(window, 'blur', function (e) {
    if (e.target !== window) return;
    setTimeout(quiet(function () {
      var f = document.activeElement;
      if (!f || f.tagName !== 'IFRAME' || (navigator.userActivation && !navigator.userActivation.isActive)) return;
      FRAMES.forEach(function (x) { if (f.matches(x[0])) tool(x[1], 'start'); });
    }), 0);
  });

  // ---- Recordings and films ----
  // The pages send the start (sample_call_play, reel_play, voice_sample_play, spotlight_play).
  // This adds how far: half way, and to the end. The name is the sound file's own.
  var heard = typeof WeakSet === 'function' ? new WeakSet() : null;
  function recording(a) { return (a.currentSrc || a.src || '').split('?')[0].split('/').pop().replace(/\.\w+$/, ''); }
  function listen(a) {
    if (!heard || heard.has(a) || !(a instanceof HTMLAudioElement)) return;
    heard.add(a);
    function mark(pct) { var r = recording(a); if (r && once('aud:' + r + pct)) track('audio_progress', { recording: r, percent: pct }); }
    a.addEventListener('timeupdate', quiet(function () { if (a.duration && a.currentTime / a.duration >= .5) mark(50); }));
    a.addEventListener('ended', quiet(function () { mark(50); mark(100); }));
  }
  if (window.HTMLMediaElement && heard) {
    // The players make their sound with new Audio(), which is not in the page to be listened to.
    var play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { try { listen(this); } catch (e) { /* it plays either way */ } return play.apply(this, arguments); };
    on(document, 'play', function (e) {
      var m = e.target;
      listen(m);
      if (m instanceof HTMLAudioElement && m.controls && once('call:' + recording(m))) track('sample_call_play', { call: recording(m).replace(/^call-/, '') });
      if (m.tagName === 'VIDEO' && m.controls && !m.muted && !m.closest('#arFilmBox, #crashFilmBox')) film(m);   // those two count themselves
    });
  }
  function film(v) {
    var name = (v.currentSrc || '').split('/').pop().replace(/(-film.*)?\.\w+$/, '');
    if (!name || !once('film:' + name)) return;
    track('film_play', { film: name });
    v.addEventListener('timeupdate', quiet(function () {
      [25, 50, 75].forEach(function (m) { if (v.duration && v.currentTime / v.duration * 100 >= m && once('film:' + name + m)) track('film_progress', { film: name, percent: m }); });
    }));
    v.addEventListener('ended', quiet(function () { if (once('film:' + name + 'end')) track('film_complete', { film: name }); }));
  }

  // ---- Sections that matter ----
  // The prices, the proof, the tool, the questions and the request form on the pages that sell,
  // each once, when one has held the middle of the screen for a second.
  var SECTIONS = [
    ['price', '#price, #pricing, #costs'],
    ['services', '#services'],
    ['sample_calls', '#calls, #reel, #player, main audio'],
    ['proof', '#products, #built, #examples, #reviews, #work'],
    ['tool', '#sketch, #mk, #worksheet, #analyze, #check, #sizer, #try, main > .calc'],
    ['faq', '#faq, #answers, .svc-faq, main > .an'],
    ['request', '#get-started, #ask, #contact, #waitlist, .ww-buy, main > .go:not(#faq), main > .end'],
  ];
  if ('IntersectionObserver' in window && (SLUG === '' || SLUG === 'how_support_works' || /^(ai|web|software|niche product)$/.test(GROUP)) && !missing && !OWN_DATA) quiet(function () {
    var names = new Map(), timers = {};
    SECTIONS.forEach(function (s) { each(document.querySelectorAll(s[1]), function (el) { if (!names.has(el)) names.set(el, s[0]); }); });
    var io = new IntersectionObserver(quiet(function (es) {
      es.forEach(function (x) {
        var n = names.get(x.target);
        clearTimeout(timers[n]);
        if (x.isIntersecting) timers[n] = setTimeout(quiet(function () { io.unobserve(x.target); if (once('sec:' + n)) track('section_view', { section: n }); }), 1000);
      });
    }), { rootMargin: '-45% 0px -45% 0px' });
    names.forEach(function (n, el) { io.observe(el); });
  })();

  // ---- Blog posts: how far, and for how long ----
  // Half way and to the end of the words, with the seconds the post was on screen and in use.
  // "skim" is under 40% of the time those words take at 230 a minute.
  var post = GROUP === 'blog' && SLUG !== 'blog' && document.querySelector('.article-body');
  if (post) quiet(function () {
    var count = (post.textContent.match(/\S+/g) || []).length, secs = 0, busy = Date.now(), due = false;
    function active() { busy = Date.now(); }
    ['scroll', 'pointermove', 'keydown', 'touchstart'].forEach(function (t) { on(window, t, active); });
    setInterval(function () { if (!document.hidden && Date.now() - busy < 45000) secs++; }, 1000);
    on(window, 'scroll', function () {
      if (due) return;
      due = true;
      setTimeout(quiet(function () {
        due = false;
        var r = post.getBoundingClientRect(), p = (window.innerHeight - r.top) / r.height * 100;
        [50, 100].forEach(function (m) {
          if (p >= m && once('read:' + m)) track('article_read', { percent: m, read_seconds: secs, read_type: secs >= count / 230 * 60 * m / 100 * .4 ? 'read' : 'skim' });
        });
      }), 250);
    });
  })();

  // ---- A page that is not there ----
  if (missing) quiet(function () {
    var from = 'none';
    try {
      var r = document.referrer && new URL(document.referrer);
      if (r) from = r.hostname === location.hostname ? r.pathname : r.hostname;
    } catch (e) { /* not an address */ }
    track('page_not_found', { missing_path: PATH, linked_from: from });
  })();

  // ---- Live chat ----
  // Opened, started, or a message left while we are away. Never the words.
  window.Tawk_API = window.Tawk_API || {};
  function chat(hook, name) {
    var prev = window.Tawk_API[hook];
    window.Tawk_API[hook] = function () {
      try { if (name !== 'chat_open' || once(name)) track(name, {}); } catch (e) { /* the chat goes on */ }
      if (typeof prev === 'function') return prev.apply(this, arguments);
    };
  }
  chat('onChatMaximized', 'chat_open');
  chat('onChatStarted', 'chat_start');
  chat('onOfflineSubmit', 'chat_message_left');

  // ---- Consent bar ----
  if (choice) return;
  function bar() {
    var css = document.createElement('style');
    css.textContent =
      '#tesConsent{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:640px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;' +
      'padding:14px 16px;border-radius:12px;background:rgba(10,20,14,0.97);border:1px solid rgba(74,172,101,0.35);box-shadow:0 12px 30px rgba(0,0,0,0.45);' +
      'color:#cfe0d2;font:14px/1.5 Inter,"Segoe UI",system-ui,sans-serif}' +
      '#tesConsent p{margin:0;flex:1 1 280px}#tesConsent a{color:#6dd28a}' +
      '#tesConsent .tc-btns{display:flex;gap:8px}' +
      '#tesConsent button{font:700 13px Montserrat,"Segoe UI",sans-serif;min-height:40px;padding:0 16px;border-radius:999px;cursor:pointer}' +
      '#tesConsent .tc-yes{background:linear-gradient(135deg,#c89830,#e0b840);color:#0d1710;border:0}' +
      '#tesConsent .tc-no{background:transparent;color:#cfe0d2;border:1px solid rgba(207,224,210,0.35)}';
    document.head.appendChild(css);
    var el = document.createElement('div');
    el.id = 'tesConsent';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Cookie choices');
    var pre = location.pathname.split('/').length > 2 ? '../' : '';
    el.innerHTML = '<p>We use Google Analytics and Google Ads cookies to see which pages and ads bring in customers. ' +
      '<a href="' + pre + 'privacy_policy.html#cookies">Cookie choices</a></p>' +
      '<div class="tc-btns"><button type="button" class="tc-no">Decline</button><button type="button" class="tc-yes">Accept</button></div>';
    document.body.appendChild(el);
    function set(v) {
      try { localStorage.setItem('tesConsent', v); } catch (e) {}
      gtag('consent', 'update', v === 'granted' ? GRANTED : DENIED);
      window.tesTrack('consent_choice', { choice: v });
      el.remove();
    }
    el.querySelector('.tc-yes').addEventListener('click', function () { set('granted'); });
    el.querySelector('.tc-no').addEventListener('click', function () { set('denied'); });
  }
  if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
})();
