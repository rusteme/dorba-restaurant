'use strict';

const catalog = require('../telegram-catalog.json');
const crypto = require('node:crypto');
const editor = require('../telegram-menu-editor');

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

function parseEdit(args, entries, site) {
  const [id, field, raw, ...extra] = args.split('|').map(value => value.trim());
  if (extra.length || !raw) throw new Error('Пішімі: тауар ID | өріс | жаңа мән');
  const item = entries.find(entry => entry.id === id);
  if (!item) throw new Error('Тауар табылмады. /items арқылы ID қараңыз.');
  if (field === 'available' && /^(on|off)$/.test(raw)) return { item, field, value: raw === 'on' };
  if (site === 'dorba' && field === 'description' && raw.length <= 500) return { item, field, value: raw };
  const match = /^price(?:\.([1-9]\d*))?$/.exec(field);
  if (match && /^\d{1,7}$/.test(raw)) {
    const index = Number(match[1] || 1) - 1;
    if (index < item.prices.length) return { item, field: 'price', index, value: Number(raw) };
  }
  throw new Error('Өрістер: price, price.2, available (on/off), description.');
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
  const secret = req.headers['x-telegram-bot-api-secret-token'];
  const key = Object.keys(sites).find(name => equalSecret(secret, process.env[name.toUpperCase() + '_WEBHOOK_SECRET']));
  if (!key) return res.status(401).end();
  const site = sites[key];
  const namespace = key.toUpperCase();
  const token = process.env[namespace + '_BOT_TOKEN'];
  if (!token) return res.status(503).end();
  const message = req.body?.message;
  if (!message || message.chat?.type !== 'private' || !message.from) {
    return res.status(200).end();
  }
  const input = /^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec((message.text ?? message.caption ?? '').trim());
  if (!input) return res.status(200).end();
  const [, command, args = ''] = input;
  const telegramApi = 'https://api.telegram.org/bot' + token;
  const send = text => requestJson(telegramApi + '/sendMessage', {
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
      const help = [
        site.label + ' басқару',
        '/items [іздеу] — тағам атауын табу',
        '/preview Бесбармақ | price | 3100 — алдын ала көру',
        '/set Бесбармақ | price | 3100 — бағаны өзгерту'
      ];
      if (key === 'dorba') help.push(
        '/categories — мәзір санаттары',
        '/add Атауы | Санат | Бағасы — жаңа тағам',
        '/move Атауы | Санат — басқа бөлімге жылжыту',
        '/describe Атауы | Мәтін — сипаттама қосу немесе ауыстыру',
        '/undescribe Атауы — сипаттаманы өшіру',
        'Фото жіберіп, астына /photo Атауы деп жазыңыз',
        '/unphoto Атауы — фотосын алып тастау',
        '/remove Атауы — мәзірден алып тастау',
        '/restore Атауы — мәзірге қайтару'
      );
      await send(help.join('\n'));
      return res.status(200).end();
    }
    const dorbaEdit = key === 'dorba' && editor.commands.has(command);
    if (dorbaEdit && command === 'categories') {
      const categories = [...new Set(catalog.dorba.map(item => item.category))].filter(name => name !== 'Бизнес-ланч');
      await send(categories.join('\n'));
      return res.status(200).end();
    }
    if (!dorbaEdit && !['items', 'set', 'preview'].includes(command)) {
      await send('Командаларды көру үшін /help басыңыз.');
      return res.status(200).end();
    }
    const gitToken = process.env[namespace + '_GITHUB_TOKEN'];
    if (!gitToken) { await send('Жариялау қосылымы әлі бапталмаған.'); return res.status(200).end(); }
    const headers = { Authorization: 'Bearer ' + gitToken, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
    const api = 'https://api.github.com/repos/' + site.repo;
    const url = api + '/contents/' + file;
    const git = (path, method = 'GET', body) => requestJson(api + path, {
      method, headers, ...(body ? { body: JSON.stringify(body) } : {})
    });
    const head = command === 'photo' && dorbaEdit ? (await git('/git/ref/heads/main')).object.sha : 'main';
    const blob = await requestJson(url + '?ref=' + head, { headers });
    const source = Buffer.from(blob.content, 'base64').toString('utf8').trim();
    if (!source.startsWith(prefix) || !source.endsWith(';')) throw new Error('Invalid settings');
    const current = JSON.parse(source.slice(prefix.length, -1));
    const entries = key === 'dorba' ? editor.entriesWithCustom(catalog[key], current) : catalog[key];
    if (command === 'items') {
      const query = args.trim().toLocaleLowerCase('kk');
      const matches = entries.filter(x => x.name.toLocaleLowerCase('kk').includes(query) || x.id.toLowerCase().includes(query));
      const list = matches.slice(0, 20).map(x => x.id + (x.id === x.name ? '' : ' — ' + x.name) + (current[x.id]?.available === false ? ' · жасырылған' : '')).join('\n');
      await send(list ? list + (matches.length > 20 ? '\nІздеу сөзін нақтылаңыз.' : '') : 'Ештеңе табылмады.');
      return res.status(200).end();
    }
    let result, summary;
    if (dorbaEdit) {
      try {
        result = await editor.editDorba(command, args, catalog.dorba, current, () => editor.telegramPhoto(message, telegramApi, requestJson));
      } catch (error) {
        if (error.status) throw error;
        await send(error.message);
        return res.status(200).end();
      }
      summary = result.summary;
    } else {
      let edit;
      try { edit = parseEdit(args, entries, key); }
      catch (error) { await send(error.message); return res.status(200).end(); }
      result = applyEdit(current, edit);
      summary = edit.item.name + '\n' + String(result.before) + ' → ' + String(edit.value);
      if (command === 'preview' || result.before === edit.value) {
        await send(summary + (result.before === edit.value ? '\nМән бұрыннан жарияланған.' : '\nЖариялау үшін сол дерекпен /set командасын жіберіңіз.'));
        return res.status(200).end();
      }
    }
    const content = prefix + JSON.stringify(result.settings, null, 2) + ';\n';
    const commitMessage = 'Update catalog from ' + site.label + ' admin bot';
    let commitUrl;
    if (result.photo) {
      const parent = await git('/git/commits/' + head);
      const image = await git('/git/blobs', 'POST', { content: result.photo.bytes.toString('base64'), encoding: 'base64' });
      const tree = await git('/git/trees', 'POST', { base_tree: parent.tree.sha, tree: [
        { path: result.photo.path, mode: '100644', type: 'blob', sha: image.sha },
        { path: file, mode: '100644', type: 'blob', content }
      ] });
      const commit = await git('/git/commits', 'POST', { message: commitMessage, tree: tree.sha, parents: [head] });
      await git('/git/refs/heads/main', 'PATCH', { sha: commit.sha, force: false });
      commitUrl = commit.html_url;
    } else {
      const response = await git('/contents/' + file, 'PUT', {
        branch: 'main', sha: blob.sha, message: commitMessage,
        content: Buffer.from(content).toString('base64')
      });
      commitUrl = response.commit.html_url;
    }
    await send(summary + '\nGitHub-қа сақталды. Жария сайт Vercel жаңартуын аяқтағанда өзгереді.\n' + commitUrl);
    return res.status(200).end();
  } catch (error) {
    console.error('Telegram catalog update failed', { site: key, status: error.status || 0 });
    try { await send([409, 422].includes(error.status) ? 'Каталог қатар өзгертілді. /preview арқылы қайта қараңыз.' : 'Өзгерісті аяқтау мүмкін болмады. Баптауды тексеріңіз.'); } catch {}
    return res.status(200).end();
  }
};