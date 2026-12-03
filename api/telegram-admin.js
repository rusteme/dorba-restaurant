'use strict';

const catalog = require('../telegram-catalog.json');
const crypto = require('node:crypto');

const sites = {
  dorba: { repo: 'rusteme/dorba-restaurant', label: 'Dorba' },
  daify: { repo: 'rusteme/daify-flowers', label: 'DAIFY Flowers' },
  khan: { repo: 'rusteme/Khan-Foods', label: 'Khan Foods' }
};
const file = 'admin-overrides.js';
const prefix = 'globalThis.siteAdminOverrides = ';

function equalSecret(received, expected) {
  if (typeof received !== 'string' || !expected) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseEdit(args, entries) {
  const [id, field, raw, ...extra] = args.split('|').map(value => value.trim());
  if (extra.length || !raw) throw new Error('Пішімі: тауар ID | өріс | жаңа мән');
  const item = entries.find(entry => entry.id === id);
  if (!item) throw new Error('Тауар табылмады. /items арқылы ID қараңыз.');
  if (field === 'available' && /^(on|off)$/.test(raw)) return { item, field, value: raw === 'on' };
  if (field === 'description' && item.lunch !== undefined && raw.length <= 500) return { item, field, value: raw };
  const match = /^price(?:\.([1-9]\d*))?$/.exec(field);
  if (match && /^\d{1,7}$/.test(raw)) {
    const index = Number(match[1] || 1) - 1;
    if (index < item.prices.length) return { item, field: 'price', index, value: Number(raw) };
  }
  throw new Error('Өрістер: price, price.2, available (on/off), ланчқа description.');
}

function applyEdit(settings, { item, field, index, value }) {
  const current = Object.hasOwn(settings, item.id) ? settings[item.id] : {};
  const next = { ...current };
  let before;
  if (field === 'price') {
    next.prices = [...(current.prices || item.prices)];
    before = next.prices[index] ?? item.prices[index];
    next.prices[index] = value;
  } else {
    before = current[field] ?? (field === 'available' ? true : 'Бастапқы мәзір');
    next[field] = value;
  }
  return { before, settings: { ...settings, [item.id]: next } };
}

async function requestJson(url, options) {
  const res = await fetch(url, options);
  const body = await res.json();
  if (!res.ok || body.ok === false) {
    const error = new Error('Upstream request failed');
    error.status = res.status;
    throw error;
  }
  return body;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (equalSecret(req.headers['x-dorba-setup-secret'], process.env.DORBA_WEBHOOK_SETUP_SECRET)) {
    const token = process.env.DORBA_BOT_TOKEN;
    const webhookSecret = process.env.DORBA_WEBHOOK_SECRET;
    if (!token || !webhookSecret) return res.status(503).end();
    const api = 'https://api.telegram.org/bot' + token;
    try {
      const identity = await requestJson(api + '/getMe');
      if (identity.result?.username?.toLowerCase() !== 'dorbaadminbot') {
        return res.status(422).json({ ok: false, reason: 'unexpected_bot' });
      }
      const url = 'https://dorba-restaurant.vercel.app/api/telegram-admin';
      await requestJson(api + '/setWebhook', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, secret_token: webhookSecret, allowed_updates: ['message'] })
      });
      const status = await requestJson(api + '/getWebhookInfo');
      return res.status(200).json({ ok: status.result?.url === url, bot: identity.result.username });
    } catch (error) {
      return res.status(502).json({ ok: false, upstreamStatus: error.status || 0 });
    }
  }
  const secret = req.headers['x-telegram-bot-api-secret-token'];
  const key = Object.keys(sites).find(name => equalSecret(secret, process.env[name.toUpperCase() + '_WEBHOOK_SECRET']));
  if (!key) return res.status(401).end();
  const site = sites[key];
  const namespace = key.toUpperCase();
  const token = process.env[namespace + '_BOT_TOKEN'];
  if (!token) return res.status(503).end();
  const message = req.body?.message;
  if (!message || message.chat?.type !== 'private' || !message.from || typeof message.text !== 'string') {
    return res.status(200).end();
  }
  const input = /^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(message.text.trim());
  if (!input) return res.status(200).end();
  const [, command, args = ''] = input;
  const send = text => requestJson('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: message.chat.id, text })
  });
  try {
    if (command === 'id') {
      await send('Telegram User ID: ' + message.from.id);
      return res.status(200).end();
    }
    const owners = (process.env[namespace + '_OWNER_IDS'] || '').split(',').map(id => id.trim());
    if (!owners.includes(String(message.from.id))) {
      await send('Әкімші рұқсаты берілмеген. Өз ID-іңізді /id арқылы көре аласыз.');
      return res.status(200).end();
    }
    if (command === 'start' || command === 'help') {
      await send(site.label + ' басқару\n/items [іздеу сөзі] — тауар ID-ін табу\n/preview ID | price | 3900 — өзгерісті қарау\n/set ID | price | 3900 — жариялауға жіберу\n/set ID | available | off — жасыру\nӨлшемдер: price.2, price.3. Dorba ланчы: description.');
      return res.status(200).end();
    }
    if (command === 'items') {
      const query = args.trim().toLocaleLowerCase('kk');
      const found = catalog[key].filter(x => (x.id + ' ' + x.name).toLocaleLowerCase('kk').includes(query));
      const matches = found.slice(0, 20).map(x => x.id + ' — ' + x.name).join('\n');
      await send(matches ? matches + (found.length > 20 ? '\nІздеу сөзін нақтылаңыз.' : '') : 'Ештеңе табылмады.');
      return res.status(200).end();
    }
    if (command !== 'set' && command !== 'preview') {
      await send('Командаларды көру үшін /help басыңыз.');
      return res.status(200).end();
    }
    let edit;
    try { edit = parseEdit(args, catalog[key]); }
    catch (error) { await send(error.message); return res.status(200).end(); }
    const gitToken = process.env[namespace + '_GITHUB_TOKEN'];
    if (!gitToken) { await send('Жариялау қосылымы әлі бапталмаған.'); return res.status(200).end(); }
    const headers = { Authorization: 'Bearer ' + gitToken, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
    const url = 'https://api.github.com/repos/' + site.repo + '/contents/' + file;
    const blob = await requestJson(url + '?ref=main', { headers });
    const source = Buffer.from(blob.content, 'base64').toString('utf8').trim();
    if (!source.startsWith(prefix) || !source.endsWith(';')) throw new Error('Invalid settings');
    const current = JSON.parse(source.slice(prefix.length, -1));
    const editResult = applyEdit(current, edit);
    const summary = edit.item.name + '\n' + String(editResult.before) + ' → ' + String(edit.value);
    if (command === 'preview' || editResult.before === edit.value) {
      await send(summary + (editResult.before === edit.value ? '\nМән бұрыннан жарияланған.' : '\nЖариялау үшін сол дерекпен /set командасын жіберіңіз.'));
      return res.status(200).end();
    }
    const result = await requestJson(url, { method: 'PUT', headers, body: JSON.stringify({
      branch: 'main', sha: blob.sha, message: 'Update catalog from ' + site.label + ' admin bot',
      content: Buffer.from(prefix + JSON.stringify(editResult.settings, null, 2) + ';\n').toString('base64')
    }) });
    await send(summary + '\nGitHub-қа сақталды. Жария сайт Vercel жаңартуын аяқтағанда өзгереді.\n' + result.commit.html_url);
    return res.status(200).end();
  } catch (error) {
    console.error('Telegram catalog update failed', { site: key, status: error.status || 0 });
    try { await send(error.status === 409 ? 'Каталог қатар өзгертілді. /preview арқылы қайта қараңыз.' : 'Өзгерісті аяқтау мүмкін болмады. Баптауды тексеріңіз.'); } catch {}
    return res.status(200).end();
  }
};