// amtl.com.ua — static site + lead endpoint (/api/lead -> Telegram group + Google Sheet)
const FORMS = {
  'lead-home': 'Головна сторінка',
  'contact-form': 'Консультація',
  'pricing-form': 'Розрахунок вартості',
  'lead-contacts': 'Контакти',
};
const TYPES = { standard: 'Стандартна', urgent: 'Термінова', 'звичайний': 'Стандартна', 'терміновий': 'Термінова' };
const clip = (v, n = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function kyivTime(d = new Date()) {
  return new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(d).replace(',', '');
}

async function handleLead(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const origin = request.headers.get('origin') || '';
  if (origin && !/^https:\/\/(www\.)?amtl\.com\.ua$/.test(origin)) return json({ ok: false, error: 'origin' }, 403);
  let f;
  try { f = await request.formData(); } catch { return json({ ok: false, error: 'body' }, 400); }
  // anti-spam: hidden honeypot field must stay empty, form must not be submitted instantly
  if (clip(f.get('company_site'))) return json({ ok: true });
  const started = Number(f.get('_ts') || 0);
  if (started && Date.now() - started < 2500) return json({ ok: true });

  const phone = clip(f.get('phone'), 40);
  if (!/^[+0-9 ()\-]{9,20}$/.test(phone) || phone.replace(/\D/g, '').length < 9) return json({ ok: false, error: 'phone' }, 400);

  const formId = clip(f.get('_form'), 40);
  const lead = {
    id: crypto.randomUUID().slice(0, 8),
    time: kyivTime(),
    form: FORMS[formId] || formId || 'Форма',
    page: clip(f.get('_page'), 300),
    lang: clip(f.get('_lang'), 5) || 'uk',
    name: clip(f.get('name'), 120),
    phone,
    from: clip(f.get('from'), 120),
    to: clip(f.get('to'), 120),
    weight: clip(f.get('weight'), 40),
    type: TYPES[clip(f.get('type'), 20)] || clip(f.get('type'), 20),
    message: clip(f.get('message'), 2000),
    source: clip(f.get('_src'), 300),
    gclid: clip(f.get('_gclid'), 200),
    ip_country: request.cf?.country || '',
  };

  const results = await Promise.allSettled([sendTelegram(lead, env), sendSheet(lead, env)]);
  const tgOk = results[0].status === 'fulfilled', shOk = results[1].status === 'fulfilled';
  if (!tgOk) console.error('telegram', results[0].reason?.message);
  if (!shOk) console.error('sheet', results[1].reason?.message);
  if (!tgOk && !shOk) return json({ ok: false, error: 'delivery' }, 502);
  return json({ ok: true, id: lead.id });
}

async function sendTelegram(l, env) {
  if (!env.TG_BOT_TOKEN || !env.TG_CHAT_ID) throw new Error('telegram not configured');
  const row = (k, v) => (v ? `<b>${k}:</b> ${esc(v)}\n` : '');
  const tel = l.phone.replace(/[^\d+]/g, '');
  const text =
    `🆕 <b>Заявка з сайту</b> · ${esc(l.form)}\n\n` +
    row("Ім'я", l.name) +
    `<b>Телефон:</b> <a href="tel:${esc(tel)}">${esc(l.phone)}</a>\n` +
    row('Звідки', l.from) + row('Куди', l.to) + row('Вага, кг', l.weight) + row('Тип доставки', l.type) +
    row('Повідомлення', l.message) +
    '\n' + row('Сторінка', l.page) + row('Джерело', l.source) + row('Мова', l.lang === 'en' ? 'англійська' : '') +
    `<i>${esc(l.time)} · №${l.id}</i>`;
  const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TG_CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error('telegram ' + r.status + ' ' + (await r.text()).slice(0, 200));
}

async function sendSheet(l, env) {
  if (!env.SHEET_WEBHOOK_URL || !env.SHEET_SECRET) throw new Error('sheet not configured');
  const r = await fetch(env.SHEET_WEBHOOK_URL, {
    method: 'POST', headers: { 'content-type': 'application/json' }, redirect: 'follow',
    body: JSON.stringify({ secret: env.SHEET_SECRET, lead: l }),
  });
  const t = await r.text();
  if (!r.ok || !/"ok"\s*:\s*true/.test(t)) throw new Error('sheet ' + r.status + ' ' + t.slice(0, 200));
}

// one-off helper for setup: lists chats the bot was added to (protected by SETUP_KEY)
async function telegramChats(request, env) {
  const key = new URL(request.url).searchParams.get('key');
  if (!env.SETUP_KEY || key !== env.SETUP_KEY || !env.TG_BOT_TOKEN) return new Response('Not found', { status: 404 });
  const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/getUpdates`);
  const d = await r.json();
  const chats = {};
  for (const u of d.result || []) {
    const c = (u.message || u.my_chat_member || u.channel_post || {}).chat;
    if (c) chats[c.id] = { id: c.id, type: c.type, title: c.title || c.username || '' };
  }
  return json({ ok: d.ok, chats: Object.values(chats) });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/lead') {
      try { return await handleLead(request, env); }
      catch (e) { console.error(e); return json({ ok: false, error: 'server' }, 500); }
    }
    if (pathname === '/api/setup/telegram-chats') return telegramChats(request, env);
    return env.ASSETS.fetch(request);
  },
};
