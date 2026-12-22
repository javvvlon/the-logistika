// Vercel Serverless Function: POST /api/lead
// Sends website requests to Telegram and / or email. Each channel works on its own: set the variables of the ones you need
// (Vercel → Project → Settings → Environment Variables, then Redeploy).
//   Telegram: TELEGRAM_BOT_TOKEN  — token from @BotFather
//             TELEGRAM_CHAT_ID    — your user id, a group id (-100…), or a channel (@channel_name or -100…)
//             The bot must be able to write there: press "Start" in the bot chat, or add it to the group/channel as admin.
//   Email:    RESEND_API_KEY      — API key from resend.com
//             LEAD_EMAIL_TO       — where requests go; several addresses separated by commas
//             LEAD_EMAIL_FROM     — optional sender, e.g. "The Logistika <site@thelogistika.uz>" (the domain must be verified in Resend).
//                                   Without it Resend's test sender is used, which only delivers to the Resend account's own email.

const MAX = { name: 100, phone: 40, email: 120, cargo: 1500, page: 300 };
const TIMEOUT_MS = 8000;

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
}
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function post(url, headers, payload) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 300));
}

function sendTelegram(html) {
  return post('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN + '/sendMessage', {}, {
    chat_id: process.env.TELEGRAM_CHAT_ID, text: html, parse_mode: 'HTML', disable_web_page_preview: true
  });
}

function sendEmail(lead, html) {
  const payload = {
    from: process.env.LEAD_EMAIL_FROM || 'The Logistika <onboarding@resend.dev>',
    to: process.env.LEAD_EMAIL_TO.split(',').map((s) => s.trim()).filter(Boolean),
    subject: 'Новая заявка с сайта: ' + lead.name,
    html: html.replace(/\n/g, '<br>')
  };
  if (lead.email) payload.reply_to = lead.email;
  return post('https://api.resend.com/emails', { Authorization: 'Bearer ' + process.env.RESEND_API_KEY }, payload);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const useTelegram = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
  const useEmail = Boolean(process.env.RESEND_API_KEY && process.env.LEAD_EMAIL_TO);
  if (!useTelegram && !useEmail) {
    return res.status(500).json({ ok: false, error: 'No delivery channel is configured' });
  }

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }

  // Honeypot: bots fill the hidden "website" field — pretend success.
  if (body.website) return res.status(200).json({ ok: true });

  const lead = {
    name: clean(body.name, MAX.name),
    phone: clean(body.phone, MAX.phone),
    email: clean(body.email, MAX.email),
    cargo: clean(body.cargo, MAX.cargo),
    page: clean(body.page, MAX.page),
    lang: clean(body.lang, 5).toUpperCase()
  };

  const phoneOk = lead.phone.replace(/\D/g, '').length >= 7;
  const emailOk = !lead.email || /^[^\s@,<>]+@[^\s@,<>]+$/.test(lead.email);
  if (!lead.name || !phoneOk || !emailOk || !lead.cargo) {
    return res.status(400).json({ ok: false, error: 'Invalid form data' });
  }
  if (body.consent !== 'yes') {
    return res.status(400).json({ ok: false, error: 'Consent is required' });
  }

  const time = new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent' });
  const html =
    '🚚 <b>Новая заявка с сайта</b>\n\n' +
    '<b>Имя:</b> ' + esc(lead.name) + '\n' +
    '<b>Телефон:</b> ' + esc(lead.phone) + '\n' +
    (lead.email ? '<b>Email:</b> ' + esc(lead.email) + '\n' : '') +
    (lead.lang ? '<b>Язык сайта:</b> ' + esc(lead.lang) + '\n' : '') +
    '<b>Груз и маршрут:</b>\n' + esc(lead.cargo) + '\n\n' +
    '✅ Согласие на обработку данных получено\n' + // proof of consent: keep it with the request
    '<i>' + esc(time) + ' (Ташкент)</i>' + (lead.page ? '\n' + esc(lead.page) : '');

  const jobs = [];
  if (useTelegram) jobs.push(['Telegram', sendTelegram(html)]);
  if (useEmail) jobs.push(['Email', sendEmail(lead, html)]);
  const results = await Promise.allSettled(jobs.map((j) => j[1]));
  results.forEach((r, k) => { if (r.status === 'rejected') console.error(jobs[k][0] + ' failed:', r.reason && r.reason.message); });

  // One delivered channel is enough: the request is not lost.
  if (results.some((r) => r.status === 'fulfilled')) return res.status(200).json({ ok: true });
  return res.status(502).json({ ok: false, error: 'Delivery failed' });
};
