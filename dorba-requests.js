'use strict';

const { put, get, list, BlobPreconditionFailedError } = require('@vercel/blob');
const rules = require('./dorba-rules');

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const states = { pending: 'Күтуде', confirmed: 'Расталды', canceled: 'Бас тартылды' };
const options = { access: 'private', addRandomSuffix: false, cacheControlMaxAge: 0, contentType: 'application/json' };

function dateValid(value) {
  if (typeof value !== 'string' || !datePattern.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(+parsed) && parsed.toISOString().slice(0,10) === value;
}
function requestError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}
function inputText(value, max, required = true) {
  const result = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if ((required && !result) || result.length > max) throw requestError('Өрістерді тексеріңіз.');
  return result;
}

function validate(body, site, entries, overrides, now = Date.now()) {
  if (!body || !['bookings','orders'].includes(body.kind) || !idPattern.test(body.id || '')) throw requestError('Сұрау пішімін тексеріңіз.');
  const [today,time] = rules.clock(new Date(now));
  const phone = inputText(body.phone,26);
  if (!/^\+?[\d ()-]+$/.test(phone) || phone.replace(/\D/g,'').length < 8 || phone.replace(/\D/g,'').length > 15) throw requestError('Байланыс нөмірін тексеріңіз.');
  const common = { id: body.id, kind: body.kind, status: 'pending', created: new Date(now).toISOString(), phone };
  if (body.kind === 'bookings') {
    const { date, time, room, guests } = body;
    if (!dateValid(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time || '') || !Number.isInteger(guests) || guests < 1 || guests > 999 ||
      !rules.book(site,date,time,room,guests,now)) throw requestError('Орын, күн, уақыт пен қонақ санын тексеріңіз.');
    const end = new Date(now + 366 * 86400000);
    if (date > rules.clock(end)[0]) throw requestError('Броньды бір жылға дейін жіберуге болады.');
    return { ...common, date, time, room: site.rooms?.[rules.roomNames.indexOf(room) + 1]?.name || room,
      guests, name: inputText(body.name,100), event: inputText(body.event,100) };
  }
  const kind = rules.modes[body.mode];
  if (!Object.hasOwn(rules.modes,body.mode) || site[kind] === false || !rules.open(site,today,time,now)) throw requestError('Тапсырыс тәсілі қазір қолжетімсіз.');
  if (!Array.isArray(body.lines) || !body.lines.length || body.lines.length > 40) throw requestError('Себетті тексеріңіз.');
  const items = new Map(entries.map(item => [item.id,item]));
  const seen = new Set();
  const lines = body.lines.map(line => {
    const id = line?.[0], quantity = line?.[1];
    const item = items.get(id);
    const edit = Object.hasOwn(overrides,id) ? overrides[id] : {};
    if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 || seen.has(id) ||
      rules.sold(edit,now) || site.categories?.[edit.category || item.category]?.available === false) throw requestError('Мәзір өзгерген. Бетті қайта жүктеп, себетті тексеріңіз.');
    if (item.lunch !== undefined) {
      const [start,end] = (site.lunchHours || '12:00-17:00').split('-');
      if (new Date(today + 'T00:00:00Z').getUTCDay() !== item.lunch + 1 || time < start || time >= end) throw requestError('Бұл ланч қазір қолжетімсіз.');
    }
    seen.add(id);
    return { name: item.name, quantity, price: edit.prices?.[0] ?? item.prices[0] };
  });
  const subtotal = lines.reduce((sum,line) => sum + line.quantity*line.price,0);
  if (kind === 'delivery' && subtotal < (site.deliveryMin || 0)) throw requestError('Жеткізуге жететін соманы тексеріңіз.');
  return { ...common, date: today, time, mode: body.mode, detail: inputText(body.detail,160),
    note: inputText(body.note,300,false), lines, subtotal, total: subtotal + (kind === 'delivery' ? site.deliveryFee || 0 : 0) };
}

const pathFor = (kind, date, id) => 'dorba-requests/' + kind + '/' + date + '/' + id + '.json';
async function read(path) {
  const response = await get(path, { access: 'private', useCache: false });
  if (!response?.stream) return null;
  return { record: await new Response(response.stream).json(), etag: response.blob.etag };
}

async function save(record) {
  const path = pathFor(record.kind,record.date,record.id);
  try {
    await put(path,JSON.stringify(record),options);
  } catch (error) {
    const entry = await read(path);
    if (!entry || entry.record.phone !== record.phone) throw error;
  }
}
async function listDay(kind, date, cursor) {
  if (!dateValid(date)) throw requestError('Күн пішімі: ЖЖЖЖ-АА-КК.');
  const { blobs, cursor: next, hasMore } = await list({ prefix: 'dorba-requests/' + kind + '/' + date + '/', limit: 8, cursor });
  const entries = await Promise.all(blobs.map(blob => read(blob.pathname)));
  return { records: entries.filter(Boolean).map(entry => entry.record), next: hasMore ? next : undefined };
}
async function setStatus(kind, date, id, state, actor) {
  if (!['bookings','orders'].includes(kind) || !dateValid(date) || !idPattern.test(id || '') || !Object.hasOwn(states,state)) throw requestError('/requeststatus bookings|orders ЖЖЖЖ-АА-КК ID pending|confirmed|canceled');
  const path = pathFor(kind,date,id);
  const entry = await read(path);
  if (!entry) throw requestError('Өтінім табылмады.');
  if (entry.record.status === state) return entry.record;
  const updated = { ...entry.record, status: state, statusChanged: new Date().toISOString(), statusActor: actor };
  try {
    await put(path,JSON.stringify(updated),{ ...options, allowOverwrite: true, ifMatch: entry.etag });
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) throw requestError('Күйі қатар өзгертілді. Тізімді жаңартыңыз.',409);
    throw error;
  }
  return updated;
}

module.exports = { validate, save, listDay, setStatus, states };

module.exports.getRecord = async (kind,date,id) => {
  if (!['bookings','orders'].includes(kind) || !dateValid(date) || !idPattern.test(id || '')) throw requestError('/request bookings|orders ЖЖЖЖ-АА-КК ID');
  const entry = await read(pathFor(kind,date,id));
  if (!entry) throw requestError('Өтінім табылмады.');
  return entry.record;
};
