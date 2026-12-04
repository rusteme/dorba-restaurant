'use strict';

const catalog = require('../telegram-catalog.json');
const crypto = require('node:crypto');
const editor = require('../telegram-menu-editor');
const siteEditor = require('../telegram-site-editor');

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
  const keyboard = { keyboard: [['/items','/categories','/settings'], ['/history','/status','/help'], ['/bookings','/orders']], resize_keyboard: true, is_persistent: true };
  const input = /^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec((message.text ?? message.caption ?? '').trim());
  if (!input) return res.status(200).end();
  let [, command, args = ''] = input;
  const confirmation = key === 'dorba' && command === 'confirm' ? /^([a-f0-9]{16})\s+\/(config|category|item|rollback|unsitephoto|add|remove|restore|move|describe|undescribe|unphoto)\s+([\s\S]+)$/.exec(args) : null;
  if (confirmation) [, , command, args] = confirmation;
  const editorPreview = key === 'dorba' && command === 'preview' ? /^\/(add|remove|restore|move|describe|undescribe|unphoto)\s+([\s\S]+)$/.exec(args) : null;
  if (editorPreview) [, command, args] = editorPreview;
  const telegramApi = 'https://api.telegram.org/bot' + token;
  const send = (text, reply_markup) => requestJson(telegramApi + '/sendMessage', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: message.chat.id, text, reply_markup })
  });
  try {
    if (command === 'id') {
      await send('Telegram User ID: ' + message.from.id);
      return res.status(200).end();
    }
    const owners = (process.env[namespace + '_OWNER_IDS'] || '').split(',').map(id => id.trim());
    const owner = owners.includes(String(message.from.id));
    const staff = key === 'dorba' && (process.env.DORBA_STAFF_IDS || '').split(',').map(id => id.trim()).includes(String(message.from.id));
    if (!owner && !staff) {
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
        '/restore Атауы — мәзірге қайтару',
        '/preview /move Атауы | Санат — мәзір өзгерісін алдын ала көру'
      );
      if (key === 'dorba') help.push('/settings — сайт баптаулары', '/bookings ЖЖЖЖ-АА-КК · /orders ЖЖЖЖ-АА-КК — өтінімдер');
      await send(help.join('\n'), key === 'dorba' ? keyboard : undefined);
      return res.status(200).end();
    }
    if (key === 'dorba' && ['bookings','orders','request','requeststatus','invoice','paid'].includes(command)) {
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        await send('Өтінімдердің жабық қоймасы әлі қосылмаған.');
        return res.status(200).end();
      }
      const records = require('../dorba-requests');
      const rules = require('../dorba-rules');
      const params = args.split(/\s+/).filter(Boolean);
      try {
        if (command === 'invoice' || command === 'paid') {
          const payments = require('../dorba-payments');
          const [date,id,amount,operation,...extra] = params;
          if (command === 'invoice' && params.length !== 2) {
            await send('/invoice ЖЖЖЖ-АА-КК ТАПСЫРЫС_ID');
          } else if (command === 'paid' && (!operation || extra.length)) {
            await send('/paid ЖЖЖЖ-АА-КК ТАПСЫРЫС_ID СОМА KASPI_OPERATION_ID');
          } else if (command === 'invoice') await send(await payments.invoice(date,id));
          else {
            const result = await payments.markPaid(date,id,amount,operation,message.from.id);
            await send((result.already ? 'Төлем бұрын тіркелген.' : 'Kaspi Pay тарихынан қолмен тексерілген төлем тіркелді.') + '\n' + result.amount + ' ₸ · ' + result.reference);
          }
        } else if (command === 'requeststatus' || command === 'request') {
          const [kind,date,id,state] = params;
          const record = command === 'requeststatus' ? await records.setStatus(kind,date,id,state,message.from.id) : await records.getRecord(kind,date,id);
          const details = record.kind === 'bookings' ? [record.room, record.guests + ' қонақ', record.event, record.name] :
            [record.mode + ' · ' + record.detail, ...record.lines.map(line => line.quantity + ' × ' + line.name + ' · ' + line.price + ' ₸'), 'Барлығы: ' + record.total + ' ₸', record.note];
          const payment = record.kind === 'orders' ? await require('../dorba-payments').paymentFor(record.id) : null;
          const paymentDetails = record.kind === 'orders' ? (payment ? ['Төлем тіркелді: ' + payment.amount + ' ₸ · ' + payment.reference] : ['Төлем әлі тіркелмеген.', '/invoice ' + date + ' ' + id]) : [];
          await send([records.states[record.status], record.date + ' · ' + record.time, ...details.filter(Boolean), 'Телефон: ' + record.phone, ...paymentDetails].join('\n').slice(0,3900));
        } else {
          const [date = rules.clock(new Date())[0], cursor] = params;
          const { records: found, next } = await records.listDay(command,date,cursor);
          const list = found.sort((a,b) => a.time.localeCompare(b.time)).map(record =>
            record.time + ' · ' + records.states[record.status] + ' · ' + (record.room || record.mode) + '\n/request ' + command + ' ' + date + ' ' + record.id
          );
          await send([date, ...(list.length ? list : ['Өтінім жоқ.']), ...(next ? ['Келесі бет: /' + command + ' ' + date + ' ' + next] : []),
            '/requeststatus ' + command + ' ' + date + ' ID confirmed (немесе canceled, pending)'].join('\n'));
        }
      } catch (error) {
        if (![400,409].includes(error.status)) throw error;
        await send(error.message);
      }
      return res.status(200).end();
    }
    const dorbaEdit = key === 'dorba' && editor.commands.has(command);
    const siteEdit = key === 'dorba' && siteEditor.commands.has(command);
    if (key === 'dorba' && command === 'settings') {
      await send(siteEditor.help.join('\n'));
      return res.status(200).end();
    }
    if (!dorbaEdit && !siteEdit && !['items', 'set', 'preview'].includes(command)) {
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
    const head = key === 'dorba' && ['photo','sitephoto'].includes(command) ? (await git('/git/ref/heads/main')).object.sha : 'main';
    const blob = await requestJson(url + '?ref=' + head, { headers });
    const source = Buffer.from(blob.content, 'base64').toString('utf8').trim();
    if (!source.startsWith(prefix) || !source.endsWith(';')) throw new Error('Invalid settings');
    const current = JSON.parse(source.slice(prefix.length, -1));
    const entries = key === 'dorba' ? editor.entriesWithCustom(catalog[key], current) : catalog[key];
    if (command === 'categories') {
      const categories = [...siteEditor.categoryKeys(catalog.dorba, current)].map(name => {
        const config = current.$site?.categories?.[name];
        return name + (config?.name ? ' → ' + config.name : '') + (config?.available === false ? ' · жасырылған' : '');
      });
      await send(categories.join('\n').slice(0,3800));
      return res.status(200).end();
    }
    if (command === 'history' || command === 'status') {
      const changes = await git('/commits?sha=main&path=' + file + '&per_page=8');
      if (command === 'history') await send(changes.map(change => change.sha.slice(0,12) + ' · ' + change.commit.committer.date.slice(0,16) + ' UTC · ' + change.commit.message.split('\n')[0]).join('\n') || 'Өзгеріс жоқ.');
      else if (changes[0]) {
        const latest = changes[0];
        const live = await fetch('https://dorba-restaurant.vercel.app/' + file + '?check=' + Date.now(), { cache: 'no-store' });
        const latestContent = Buffer.from(blob.content,'base64').toString('utf8').trim();
        const published = live.ok && (await live.text()).trim() === latestContent;
        await send((published ? 'Соңғы өзгеріс жария сайтта көрініп тұр.' : 'Соңғы өзгеріс GitHub-та бар. Жария сайтта әзірге расталмады.') + '\n' + latest.html_url);
      } else await send('Өзгеріс жоқ.');
      return res.status(200).end();
    }
    if (command === 'items') {
      const query = args.trim().toLocaleLowerCase('kk');
      const matches = entries.filter(x => x.name.toLocaleLowerCase('kk').includes(query) || x.id.toLowerCase().includes(query));
      const list = matches.slice(0, 20).map(x => x.id + (x.id === x.name ? '' : ' — ' + x.name) + (current[x.id]?.available === false ? ' · жасырылған' : '')).join('\n');
      await send(list ? list + (matches.length > 20 ? '\nІздеу сөзін нақтылаңыз.' : '') : 'Ештеңе табылмады.');
      return res.status(200).end();
    }
    const confirm = async summary => {
      const digest = crypto.createHmac('sha256', secret).update(JSON.stringify([message.from.id, blob.sha, command, args])).digest('hex').slice(0,16);
      if (confirmation && equalSecret(confirmation[1], digest)) return true;
      await send(summary + '\nЖариялауды растау үшін төмендегі жолды бір хабарлама ретінде жіберіңіз:\n/confirm ' + digest + ' /' + command + ' ' + args);
      return false;
    };
    let result, summary;
    if (siteEdit) {
      try {
        if (command === 'rollback') {
          if (!owner || !/^[a-f0-9]{7,40}$/.test(args)) throw new Error('Бизнес иесі /history ішіндегі SHA мәнін көрсетуі керек.');
          const changes = await git('/commits?sha=main&path=' + file + '&per_page=30');
          const target = changes.filter(change => change.sha.startsWith(args));
          if (target.length !== 1) throw new Error('Нұсқа табылмады. /history бөлімін қараңыз.');
          const old = await git('/contents/' + file + '?ref=' + target[0].sha);
          const snapshot = Buffer.from(old.content, 'base64').toString('utf8').trim();
          if (!snapshot.startsWith(prefix) || !snapshot.endsWith(';')) throw new Error('Бұрынғы нұсқа пішімі жарамсыз.');
          result = { settings: JSON.parse(snapshot.slice(prefix.length,-1)), summary: 'Каталог пен сайт баптауларын ' + target[0].sha.slice(0,12) + ' нұсқасына қайтару' };
        } else if (['sitephoto','unsitephoto'].includes(command)) {
          const photo = command === 'sitephoto' ? await editor.telegramPhoto(message, telegramApi, requestJson) : undefined;
          result = siteEditor.photoEdit(command, args, current, photo);
        } else result = siteEditor.edit(command, args, entries, current, owner);
      } catch (error) {
        if (error.status) throw error;
        await send(error.message);
        return res.status(200).end();
      }
      summary = result.summary;
      if (command !== 'sitephoto' && !await confirm(summary)) return res.status(200).end();
    } else if (dorbaEdit) {
      try {
        result = await editor.editDorba(command, args, catalog.dorba, current, () => editor.telegramPhoto(message, telegramApi, requestJson));
      } catch (error) {
        if (error.status) throw error;
        await send(error.message);
        return res.status(200).end();
      }
      summary = result.summary;
      if ((editorPreview || confirmation) && !await confirm('/' + command + ' ' + args)) return res.status(200).end();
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
    const commitMessage = key === 'dorba' ? 'Dorba admin: /' + command + ' (' + (owner ? 'owner' : 'staff') + ')' : 'Update catalog from ' + site.label + ' admin bot';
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