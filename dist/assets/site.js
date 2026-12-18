/* АМТ Логістика — site.js (no dependencies) */
(function () {
  var d = document, body = d.body;

  // sticky header shadow
  var header = d.querySelector('.header');
  var onScroll = function () { header && header.classList.toggle('is-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // mobile menu
  var burger = d.querySelector('.burger'), nav = d.getElementById('nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      body.classList.toggle('nav-open', open);
      burger.setAttribute('aria-expanded', open);
      burger.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    });
  }
  // dropdowns: click toggles (touch + keyboard), hover handled in CSS
  d.querySelectorAll('.nav__item--drop > .nav__link').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      var li = btn.parentElement, open = !li.classList.contains('is-open');
      d.querySelectorAll('.nav__item--drop.is-open').forEach(function (x) { if (x !== li) { x.classList.remove('is-open'); x.firstElementChild.setAttribute('aria-expanded', 'false'); } });
      li.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open);
      e.stopPropagation();
    });
  });
  d.addEventListener('click', function (e) {
    if (!e.target.closest('.nav__item--drop')) d.querySelectorAll('.nav__item--drop.is-open').forEach(function (x) { x.classList.remove('is-open'); });
  });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      d.querySelectorAll('.nav__item--drop.is-open').forEach(function (x) { x.classList.remove('is-open'); });
      if (nav && nav.classList.contains('is-open')) burger.click();
    }
  });

  // long SEO texts: collapse with "read more" (content stays in the HTML)
  d.querySelectorAll('.js-more').forEach(function (body) {
    var btn = body.parentElement.querySelector('.seo__more');
    if (!btn || body.scrollHeight < 860) return;
    body.classList.add('is-collapsed'); btn.hidden = false;
    btn.addEventListener('click', function () {
      var open = body.classList.toggle('is-collapsed') === false;
      btn.setAttribute('aria-expanded', open); var en = document.documentElement.lang === 'en'; btn.textContent = open ? (en ? 'Show less' : 'Згорнути') : (en ? 'Read more' : 'Читати повністю');
      if (!open) body.parentElement.parentElement.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    // TOC links open the text first
    var sec = body.closest('.seo');
    sec && sec.querySelectorAll('.seo__toc a').forEach(function (a) {
      a.addEventListener('click', function () { if (body.classList.contains('is-collapsed')) btn.click(); });
    });
  });

  // analytics helper
  window.dataLayer = window.dataLayer || [];
  var track = function (ev, data) { var o = { event: ev }; for (var k in data) o[k] = data[k]; window.dataLayer.push(o); };
  // where on the page the click happened
  var zone = function (el) {
    var map = [['.mbar', 'mobile_bar'], ['.topbar', 'topbar'], ['.header', 'header'], ['.hero', 'hero'], ['.trk', 'tracking'], ['.callout', 'callout'],
      ['.ways', 'contact_block'], ['form', 'form'], ['.cta', 'cta_block'], ['.footer', 'footer'], ['.svc-grid', 'services'], ['.dirs', 'directions']];
    for (var i = 0; i < map.length; i++) if (el.closest(map[i][0])) return map[i][1];
    return 'content';
  };
  d.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]'); if (!a || a.closest('.trk__acts')) return;
    var h = a.getAttribute('href'), loc = zone(a);
    if (/^tel:/.test(h)) track('click_phone', { link_url: h, phone_number: h.replace(/\D/g, ''), click_location: loc });
    else if (/^viber:|t\.me|whatsapp|wa\.me/.test(h)) track('click_messenger', { messenger: /^viber:/.test(h) ? 'viber' : /t\.me/.test(h) ? 'telegram' : 'whatsapp', link_url: h, click_location: loc });
    else if (/^mailto:/.test(h)) track('click_email', { link_url: h, email: h.replace(/^mailto:/, '').split('?')[0], click_location: loc });
    else if (a.closest('.lang')) track('lang_switch', { language: (a.textContent || '').trim().toLowerCase(), click_location: loc });
    else if (a.classList.contains('btn')) track('cta_click', { cta_text: (a.textContent || '').trim().slice(0, 60), link_url: a.href, click_location: loc });
  });
  // FAQ answers opened
  d.querySelectorAll('details').forEach(function (x) {
    x.addEventListener('toggle', function () { if (x.open) { var s = x.querySelector('summary'); track('faq_open', { faq_question: s ? s.textContent.trim().slice(0, 100) : '' }); } });
  });
  // first interaction with a lead form
  d.querySelectorAll('form.js-lead').forEach(function (f) {
    var started = false;
    f.addEventListener('focusin', function () { if (started) return; started = true; track('form_start', { form_id: f.id || 'lead' }); });
  });

  // traffic source of the session (utm / gclid / referrer) — stored once per session
  var SRC = {};
  try {
    SRC = JSON.parse(sessionStorage.getItem('amtl_src') || 'null');
    if (!SRC) {
      var q = new URLSearchParams(location.search), utm = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term'].map(function (k) { return q.get(k); }).filter(Boolean);
      var ref = document.referrer && document.referrer.indexOf(location.host) === -1 ? new URL(document.referrer).hostname : '';
      SRC = { src: utm.length ? utm.join(' / ') : (ref || 'direct'), gclid: q.get('gclid') || '' };
      sessionStorage.setItem('amtl_src', JSON.stringify(SRC));
    }
  } catch (e) { SRC = SRC || {}; }

  // lead forms -> /api/lead (Telegram + Google Sheet). Elsewhere (staging) show messenger alternatives
  var FORM_ENDPOINT = /(^|\.)amtl\.com\.ua$/.test(location.hostname) ? '/api/lead' : '';
  var T0 = Date.now();
  d.querySelectorAll('form.js-lead').forEach(function (f) {
    var hp = d.createElement('input'); hp.type = 'text'; hp.name = 'company_site'; hp.tabIndex = -1; hp.autocomplete = 'off';
    hp.setAttribute('aria-hidden', 'true'); hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    f.appendChild(hp);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      var fid = f.id || 'lead';
      track('form_attempt', { form_id: fid });
      var notice = f.querySelector('.form__notice');
      if (!FORM_ENDPOINT) { notice.classList.add('is-shown'); notice.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      var btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      var fd = new FormData(f);
      fd.append('_form', fid); fd.append('_page', location.pathname); fd.append('_lang', document.documentElement.lang || 'uk');
      fd.append('_ts', String(T0)); fd.append('_src', SRC.src || ''); fd.append('_gclid', SRC.gclid || '');
      fetch(FORM_ENDPOINT, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.ok) throw 0; return j; }); })
        .then(function () {
          f.innerHTML = document.documentElement.lang === 'en' ? '<h3>Thank you! Request received.</h3><p class="form__sub">A manager will contact you within one business day.</p>' : '<h3>Дякуємо! Заявку отримано.</h3><p class="form__sub">Менеджер зв’яжеться з вами протягом робочого дня.</p>';
          track('generate_lead', { form_id: fid });
        })
        .catch(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); notice.classList.add('is-shown'); notice.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); track('form_error', { form_id: fid }); });
    });
  });
})();

/* cargo tracking: detect number type, validate check digits, hand off to a manager */
(function () {
  var f = document.querySelector('.trk__form'); if (!f) return;
  var en = document.documentElement.lang === 'en';
  var T = en ? {
    cont: 'container', awb: 'air waybill', ref: 'order / CMR',
    empty: 'Enter a container, air waybill, order or CMR number.',
    badC: 'The container number looks wrong: the check digit does not match. Please check it against your documents — or send it to the manager as is.',
    badA: 'The air waybill number looks wrong: the check digit does not match. Please check it against your documents — or send it to the manager as is.',
    lead: 'Send the number to a manager in a convenient way — we will reply with the cargo status during business hours (Mon–Sat 9:00–18:00).',
    msg: 'Hello! Please tell me the status of my cargo. Number: ',
    copy: 'Copy', copied: 'Number copied — paste it into the chat.', call: 'Call'
  } : {
    cont: 'контейнер', awb: 'авіанакладна', ref: 'заявка / CMR',
    empty: 'Введіть номер контейнера, авіанакладної, заявки або CMR.',
    badC: 'Схоже, у номері контейнера помилка: не збігається контрольна цифра. Перевірте номер на документах — або надішліть менеджеру як є.',
    badA: 'Схоже, у номері авіанакладної помилка: не збігається контрольна цифра. Перевірте номер на документах — або надішліть менеджеру як є.',
    lead: 'Надішліть номер менеджеру зручним способом — відповімо статусом вантажу в робочий час (Пн–Сб 9:00–18:00).',
    msg: 'Вітаю! Підкажіть, будь ласка, статус мого вантажу. Номер: ',
    copy: 'Копіювати', copied: 'Номер скопійовано — вставте його в чат.', call: 'Подзвонити'
  };
  var L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', V = {}, v = 10;
  for (var i = 0; i < 26; i++) { if (v % 11 === 0) v++; V[L[i]] = v++; }
  function isoOk(n) { var s = 0; for (var i = 0; i < 10; i++) s += (i < 4 ? V[n[i]] : +n[i]) * Math.pow(2, i); return (s % 11) % 10 === +n[10]; }
  function awbOk(d) { var ser = d.slice(3); return (+ser.slice(0, 7)) % 7 === +ser[7]; }
  function esc(x) { return x.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ico(n) { return '<svg class="ico" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  var out = f.querySelector('.trk__out'), inp = f.querySelector('input');
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var raw = inp.value.trim().toUpperCase().replace(/\s+/g, ' '), c = raw.replace(/[\s\-.\/]/g, '');
    out.hidden = false; out.classList.remove('is-warn');
    if (c.length < 3) { out.classList.add('is-warn'); out.innerHTML = '<p>' + T.empty + '</p>'; inp.focus(); return; }
    var type = 'ref', num = raw, warn = '';
    if (/^[A-Z]{3}[UJZ]\d{7}$/.test(c)) { type = 'cont'; num = c; if (!isoOk(c)) warn = T.badC; }
    else if (/^\d{11}$/.test(c)) { type = 'awb'; num = c.slice(0, 3) + '-' + c.slice(3); if (!awbOk(c)) warn = T.badA; }
    var text = T.msg + num + ' (' + T[type] + ')';
    var wa = f.dataset.wa + '?text=' + encodeURIComponent(text);
    if (warn) out.classList.add('is-warn');
    out.innerHTML = (warn ? '<p>' + warn + '</p>' : '') +
      '<p><span class="trk__num">' + esc(num) + '</span><span class="trk__type">' + T[type] + '</span><br>' + T.lead + '</p>' +
      '<div class="trk__acts">' +
      '<a class="t-wa" href="' + wa + '" target="_blank" rel="noopener" data-ch="whatsapp">' + ico('whatsapp') + 'WhatsApp</a>' +
      '<a class="t-vb" href="' + f.dataset.viber + '" data-ch="viber" data-copy>' + ico('viber') + 'Viber</a>' +
      '<a class="t-tg" href="' + f.dataset.tg + '" target="_blank" rel="noopener" data-ch="telegram" data-copy>' + ico('telegram') + 'Telegram</a>' +
      '<a class="t-ph" href="tel:' + f.dataset.tel + '" data-ch="phone">' + ico('phone') + T.call + '</a>' +
      '<button class="t-cp" type="button" data-copy>' + ico('copy') + T.copy + '</button></div>';
    window.dataLayer = window.dataLayer || [];
    dataLayer.push({ event: 'tracking_submit', tracking_type: type, tracking_valid: !warn });
    out.querySelectorAll('[data-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(num).catch(function () {});
        if (!out.querySelector('.trk__copied')) out.insertAdjacentHTML('beforeend', '<p class="trk__copied">' + T.copied + '</p>');
      });
    });
    out.querySelectorAll('[data-ch]').forEach(function (b) {
      b.addEventListener('click', function () { dataLayer.push({ event: 'tracking_contact', channel: b.dataset.ch, tracking_type: type }); });
    });
  });
})();
