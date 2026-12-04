'use strict';

const { categoryKeys } = require('./telegram-site-editor');
const { createHash } = require('node:crypto');

const commands = new Set(['categories', 'add', 'remove', 'restore', 'move', 'describe', 'undescribe', 'photo', 'unphoto']);

function entriesWithCustom(entries, settings) {
  return entries.concat(Object.entries(settings)
    .filter(([, item]) => item.custom === true)
    .map(([name, item]) => ({ id: name, name, prices: item.prices, category: item.category })))
    .map(item => ({ ...item, name: settings[item.id]?.name || item.name }));
}

function imageExtension(bytes) {
  if (bytes.length >= 12 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpg';
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  throw new Error('Формат: JPG, PNG немесе WebP.');
}

async function telegramPhoto(message, telegramApi, requestJson) {
  const image = message.photo?.at(-1) ?? message.document;
  if (!image) throw new Error('Фото жіберіңіз. Фотоның астына /photo Тағам атауы деп жазыңыз.');
  const limit = 2 * 1024 * 1024;
  if (image.file_size > limit) throw new Error('Фото көлемі 2 МБ-тан аспауы керек.');
  const metadata = await requestJson(telegramApi + '/getFile', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: image.file_id })
  });
  const path = metadata.result?.file_path;
  if (!path || metadata.result.file_size > limit || !/^[a-zA-Z0-9_/-]+\.[a-zA-Z0-9]+$/.test(path)) {
    throw new Error('Фотоны жүктеу мүмкін болмады немесе көлемі 2 МБ-тан асты.');
  }
  const res = await fetch(telegramApi.replace('/bot', '/file/bot') + '/' + path);
  if (!res.ok) throw new Error('Telegram фотосын жүктеу мүмкін болмады.');
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > limit) throw new Error('Фото көлемі 2 МБ-тан аспауы керек.');
  const ext = imageExtension(bytes);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 32);
  return { path: 'assets/menu-' + hash + '.' + ext, bytes };
}

async function editDorba(command, args, entries, settings, readPhoto) {
  const [name, value, price, ...rest] = args.split('|').map(x => x.trim());
  const categories = categoryKeys(entries, settings);
  categories.delete('Бизнес-ланч');
  const items = entriesWithCustom(entries, settings);
  const item = items.find(x => x.id === name) || items.find(x => x.name === name);
  let update, photo;
  if (command === 'add') {
    if (!name || /^$/.test(name) || Object.hasOwn(Object.prototype, name) || name.length > 90 || /[\r\n]/.test(name) || !categories.has(value) || !/^\d{1,7}$/.test(price || '') || rest.length) {
      throw new Error('Пішімі: /add Атауы | Санат | Бағасы. Санаттарды /categories арқылы қараңыз.');
    }
    if (items.some(x => x.name.toLocaleLowerCase('kk') === name.toLocaleLowerCase('kk'))) {
      throw new Error('Осындай тағам бар. Жасырылған болса, /restore арқылы қайтарыңыз.');
    }
    update = { custom: true, category: value, prices: [Number(price)] };
  } else {
    if (!item) throw new Error('Тағам табылмады. /items арқылы атауын тексеріңіз.');
    if (command === 'move') {
      if (price !== undefined || item.lunch !== undefined || !categories.has(value)) throw new Error('Пішімі: /move Атауы | Санат. Бизнес-ланч осы командамен жылжымайды.');
      update = { category: value };
    } else if (command === 'describe') {
      if (!value || value.length > 500 || price !== undefined) throw new Error('Пішімі: /describe Атауы | Сипаттамасы. Ең көбі 500 таңба.');
      update = { description: value };
    } else {
      if (value !== undefined) throw new Error('Командадан кейін тек тағам атауын жазыңыз.');
      if (command === 'photo') {
        photo = await readPhoto();
        update = { photo: photo.path };
      } else if (command === 'unphoto') update = { photo: null };
      else if (command === 'undescribe') update = { description: '' };
      else update = { available: command === 'restore' };
    }
  }
  const id = item?.id || name;
  const current = Object.hasOwn(settings, id) ? settings[id] : {};
  return { photo, settings: { ...settings, [id]: { ...current, ...update } }, summary: name };
}

module.exports = { commands, entriesWithCustom, telegramPhoto, editDorba };