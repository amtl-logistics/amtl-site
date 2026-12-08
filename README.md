# АМТ Логістика — сайт

Статичний сайт без конструктора: чистий HTML + один CSS (~30 КБ) + один JS (~4 КБ), без бібліотек.
Адреси сторінок ті самі, що були на Weblium.

- `assets/site.css`, `assets/site.js` — дизайн і поведінка (меню, форми, події для GTM)
- `assets/img/` — зображення, `assets/blog/` — обкладинки кейсів, `assets/fonts/` — Roboto
- `sitemap.xml`, `404.html`; `/services/` перенаправляє на блок послуг на головній
- Google Tag Manager: GTM-MVLG7JLK. Події: `click_phone`, `click_messenger`, `click_email`, `form_attempt`, `generate_lead`

## Форми
Зараз форми **нікуди не відправляють** (за рішенням власника): після натискання показуються кнопки месенджерів і телефон.
Щоб підключити — вказати адресу сервісу у змінній `FORM_ENDPOINT` в `assets/site.js` (напр. Web3Forms або Formspree).
