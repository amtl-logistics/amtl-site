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

  // analytics helper
  window.dataLayer = window.dataLayer || [];
  var track = function (ev, data) { var o = { event: ev }; for (var k in data) o[k] = data[k]; window.dataLayer.push(o); };
  d.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href');
    if (/^tel:/.test(h)) track('click_phone', { link_url: h });
    else if (/^viber:|t\.me|whatsapp|wa\.me/.test(h)) track('click_messenger', { link_url: h });
    else if (/^mailto:/.test(h)) track('click_email', { link_url: h });
  });

  // forms: destination not connected yet (FORM_ENDPOINT empty) -> show messenger alternatives
  var FORM_ENDPOINT = '';
  d.querySelectorAll('form.js-lead').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      track('form_attempt', { form_id: f.id || 'lead' });
      var notice = f.querySelector('.form__notice');
      if (!FORM_ENDPOINT) { notice.classList.add('is-shown'); notice.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      var btn = f.querySelector('[type=submit]'); btn.disabled = true;
      fetch(FORM_ENDPOINT, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw 0; f.innerHTML = '<h3>Дякуємо! Заявку отримано.</h3><p class="form__sub">Менеджер зв’яжеться з вами протягом робочого дня.</p>'; track('generate_lead', { form_id: f.id || 'lead' }); })
        .catch(function () { btn.disabled = false; notice.classList.add('is-shown'); });
    });
  });
})();
