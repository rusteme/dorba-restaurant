'use strict';

const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const hours = /^((?:[01]\d|2[0-3]):[0-5]\d)-((?:[01]\d|2[0-3]):[0-5]\d)$/;
const timestamp = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
const modes = ['dine', 'pickup', 'delivery'];
const rooms = ['Мейрамхана', 'VIP-зал / кабинка', 'Банкет залы', 'Жазғы веранда'];
const commands = new Set(['config','settings','category','item','sitephoto','unsitephoto', 'history','rollback','status']);
const help = [
  '/config hours | 11:00-02:00 — жұмыс уақыты',
  '/config day.mon | 11:00-02:00 — апта күнінің кестесі (mon, tue, wed, thu, fri, sat, sun)',
  '/config date.2026-12-31 | 12:00-20:00 — күнге бөлек кесте (closed — жабық)',
  '/config closedUntil | 2026-12-31T20:00 — уақытша жабу',
  '/config lunchHours | 12:00-17:00 — жұмыс күндеріндегі ланч уақыты',
  '/config dine / pickup / delivery / booking | on немесе off',
  '/config deliveryZone / deliveryFee / deliveryMin / deliveryEta | мән — аймақ, тариф, минимум, минут',
  '/config notice | Мәтін; /config noticeUntil | 2026-12-31T20:00',
  '/config phone / whatsapp / address / map / instagram | мән',
  '/config room.1.name / capacity / description / terms / available | мән — 1–4 зал',
  '/category Санат | add; /category Санат | name / order / available | мән',
  '/item ID | name / portion / ingredients / allergens / heat / order / featured / soldUntil | мән',
  'Мерзімдер Түркістан уақытымен. Баптауды тазарту үшін мән ретінде reset жазыңыз.',
  'Фото астына /sitephoto room.1 немесе /sitephoto gallery.1 деп жазыңыз. Галереяда 1–12.',
  '/unsitephoto gallery.1 — фотоны жасыру. /config gallery.1 | reset — бастапқы фотоға қайтару.',
  '/history — өзгерістер тарихы; /rollback SHA — бұрынғы нұсқаны қарау және қалпына келтіру.',
  '/status — соңғы өзгерістің жариялану күйі.'
];

function dateValid(raw) {
  const date = new Date(raw + 'T00:00:00Z');
  return !Number.isNaN(+date) && date.toISOString().slice(0,10) === raw;
}

function validHours(raw) {
  const match = hours.exec(raw);
  return match && match[1] !== match[2];
}

function valueFor(field, raw) {
  if (raw === 'reset') return undefined;
  if (['available', 'featured', 'booking', ...modes].includes(field)) {
    if (/^(on|off)$/.test(raw)) return raw === 'on';
    throw new Error('on немесе off жазыңыз.');
  }
  if (['order','capacity','deliveryFee','deliveryMin','deliveryEta'].includes(field)) {
    if (/^\d{1,7}$/.test(raw) && (!['capacity', 'deliveryEta'].includes(field) || Number(raw) > 0)) return Number(raw);
    throw new Error('Бүтін сан жазыңыз.');
  }
  if (['hours','lunchHours','date'].includes(field)) {
    if (validHours(raw) || (field === 'date' && raw === 'closed')) return raw;
    throw new Error('Уақыт пішімі: 11:00-02:00.');
  }
  if (['closedUntil','noticeUntil','soldUntil'].includes(field)) {
    if (timestamp.test(raw) && dateValid(raw.slice(0,10))) return raw + ':00+05:00';
    throw new Error('Күн мен уақыт пішімі: ЖЖЖЖ-АА-ККTСС:ММ.');
  }
  if (['phone','whatsapp'].includes(field)) {
    const number = raw.replace(/[+\s()-]/g, '');
    if (/^[1-9]\d{7,14}$/.test(number)) return number;
    throw new Error('Ел кодымен нөмір енгізіңіз.');
  }
  if (['map','instagram'].includes(field)) {
    const url = URL.parse(raw);
    const hosts = field === 'instagram' ? ['instagram.com','www.instagram.com'] : ['2gis.kz','www.2gis.kz','go.2gis.com'];
    if (url?.protocol === 'https:' && !url.username && !url.password && !url.port && hosts.includes(url.hostname)) return url.href;
    throw new Error('Ресми HTTPS сілтемесін енгізіңіз.');
  }
  if (raw && raw.length <= (field === 'name' ? 90 : 500) && !/[\r\n]/.test(raw)) return raw;
  throw new Error('Жарамды қысқа мәтін енгізіңіз.');
}

function categoryKeys(entries, settings) {
  return new Set([...entries.map(item => item.category).filter(Boolean), ...Object.keys(settings.$site?.categories || {})]);
}

function assign(object, key, value) {
  const next = { ...object };
  if (value === undefined) delete next[key];
  else Object.defineProperty(next, key, { value, enumerable: true, configurable: true, writable: true });
  return next;
}

const show = value => value === undefined ? 'әдепкі' : value === true ? 'on' : value === false ? 'off' : value === null ? 'жасырылған' : String(value);
function summary(label, old, value) {
  return label + '\n' + show(old) + ' → ' + show(value);
}

function edit(command, args, entries, settings, owner) {
  const parts = args.split('|').map(value => value.trim());
  const [key, field, raw] = parts;
  const site = settings.$site || {};
  if (command === 'item') {
    if (parts.length !== 3 || !['name','portion','ingredients','allergens','heat','order','featured','soldUntil'].includes(field)) throw new Error('Пішімі: /item ID | өріс | мән.');
    if (!entries.some(item => item.id === key)) throw new Error('/items арқылы тағам ID-ін қараңыз.');
    const old = Object.hasOwn(settings, key) ? settings[key] : {};
    const value = valueFor(field, raw);
    return { settings: { ...settings, [key]: assign(old, field, value) }, summary: summary(key + ' · ' + field, old[field], value) };
  }
  if (command === 'category') {
    if (!owner) throw new Error('Бұл бөлімді бизнес иесі басқарады.');
    const keys = categoryKeys(entries, settings);
    if (!key || key.length > 90 || /^[$]|[\r\n]/.test(key) || Object.hasOwn(Object.prototype, key) || key === 'Бизнес-ланч') throw new Error('Санат атауын тексеріңіз.');
    const old = site.categories?.[key] || {};
    const adding = field === 'add' && parts.length === 2 && !keys.has(key);
    if (!adding && (parts.length !== 3 || !keys.has(key) || !['name','order','available'].includes(field))) throw new Error('Пішімі: /category Санат | add немесе /category Санат | өріс | мән.');
    const value = adding ? true : valueFor(field, raw);
    const updated = assign(old, adding ? 'custom' : field, value);
    return { settings: { ...settings, $site: { ...site, categories: assign(site.categories, key, updated) } }, summary: summary(key + ' · ' + field, old[field], value) };
  }
  if (parts.length !== 2) throw new Error('Пішімі: /config өріс | мән. /settings бөлімін қараңыз.');
  const room = /^room\.([1-4])\.(name|capacity|description|terms|available)$/.exec(key);
  const date = /^date\.(\d{4}-\d{2}-\d{2})$/.exec(key);
  const day = /^day\.(mon|tue|wed|thu|fri|sat|sun)$/.exec(key);
  const photo = /^(room\.[1-4]|gallery\.(?:[1-9]|1[0-2]))$/.exec(key);
  if (['phone','whatsapp','address','map','instagram'].includes(key) && !owner) throw new Error('Байланыс деректерін бизнес иесі басқарады.');
  let next, previous, value;
  if (room || date || day || photo) {
    if ((date && !dateValid(date[1])) || (photo && field !== 'reset')) throw new Error('Күнді немесе фото ұяшығын тексеріңіз.');
    const group = room ? 'rooms' : date ? 'dates' : day ? 'days' : 'photos';
    const id = room?.[1] || date?.[1] || day?.[1] || key;
    const old = site[group]?.[id];
    previous = room ? old?.[room[2]] : old;
    value = valueFor(room?.[2] || (date || day ? 'date' : 'photo'), field);
    next = { ...site, [group]: assign(site[group], id, room ? assign(old, room[2], value) : value) };
  } else {
    if (![...modes,'booking','hours','lunchHours','closedUntil','notice','noticeUntil','phone','whatsapp','address','map','instagram','deliveryZone','deliveryFee','deliveryMin','deliveryEta'].includes(key)) throw new Error('Белгісіз өріс. /settings бөлімін қараңыз.');
    previous = site[key];
    value = valueFor(key, field);
    next = assign(site, key, value);
  }
  return { settings: { ...settings, $site: next }, summary: summary(key, previous, value) };
}

function photoEdit(command, args, settings, photo) {
  if (!/^(room\.[1-4]|gallery\.(?:[1-9]|1[0-2]))$/.test(args)) throw new Error('Фото ұяшығы: room.1–4 немесе gallery.1–12.');
  const site = settings.$site || {};
  const path = command === 'sitephoto' ? photo.path : null;
  return { photo, settings: { ...settings, $site: { ...site, photos: assign(site.photos, args, path) } }, summary: summary(args, site.photos?.[args], path) };
}

module.exports = { commands, help, edit, photoEdit, categoryKeys };
