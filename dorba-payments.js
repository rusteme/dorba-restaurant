'use strict';

const { get, put, BlobPreconditionFailedError } = require('@vercel/blob');
const { createHash } = require('node:crypto');
const { getRecord } = require('./dorba-requests');

const path = 'dorba-requests/payment-ledger.json';
const options = { access: 'private', addRandomSuffix: false, cacheControlMaxAge: 0, contentType: 'application/json' };
const error = (message, status = 400) => Object.assign(new Error(message), { status });

async function ledger() {
  const blob = await get(path, { access:'private', useCache:false });
  if (!blob?.stream) return { payments:{}, transactions:{} };
  return { ...await new Response(blob.stream).json(), etag:blob.blob.etag };
}

async function paymentFor(id) {
  return (await ledger()).payments[id];
}

function merchantLink() {
  const url = URL.parse(process.env.DORBA_KASPI_PAY_URL || '');
  return url?.protocol === 'https:' && url.hostname === 'pay.kaspi.kz' && !url.username &&
    !url.password && !url.port && url.pathname !== '/' ? url.href : '';
}

async function invoice(date,id) {
  const record = await getRecord('orders',date,id);
  if (record.status !== 'confirmed') throw error('Алдымен тапсырысты және соңғы соманы растаңыз.');
  const paid = await paymentFor(id);
  if (paid) throw error('Бұл тапсырыстың төлемі тіркелген.');
  if (!Number.isInteger(record.total) || record.total < 1) throw error('Тапсырыс сомасы жарамсыз.');
  const link = merchantLink();
  const draft = ['Сәлеметсіз бе! Dorba тапсырысыңыздың сомасы: ' + record.total + ' ₸.',
    'Тапсырыс нөмірі: ' + id,
    ...(link ? ['Kaspi Pay төлем сілтемесі: ' + link,
      'Төлем кезінде соманы тексеріп, түсініктемеге тапсырыс нөмірін жазыңыз.'] :
      ['Телефон нөміріңізге Kaspi.kz қолданбасында төлеуге арналған шот жіберілді.'])].join('\n');
  const phone = record.phone.replace(/\D/g,'').replace(/^8(\d{10})$/,'7$1');
  const whatsapp = /^7\d{10}$/.test(phone) ? 'https://wa.me/' + phone + '?text=' + encodeURIComponent(draft) : '';
  return [
    'Күні: ' + record.date + ' · ' + record.total + ' ₸',
    'Телефон: ' + record.phone,
    link ? 'Сілтеме арқылы клиент соманы өзі енгізеді. Нақты сомасы бар шот қажет болса, Kaspi Pay → Қашықтан төлем → Шот ұсыну бөлімін қолданыңыз.' :
      'Алдымен Kaspi Pay → Қашықтан төлем → Шот ұсыну арқылы осы нөмір мен соманы енгізіп, шот жіберіңіз. Содан кейін төмендегі мәтінді клиентке жіберіңіз.',
    '',
    draft,
    ...(whatsapp ? ['', 'WhatsApp-та дайын мәтінді ашу:', whatsapp] : []),
    '',
    'Kaspi Pay тарихынан төлемді көргеннен кейін:',
    '/paid ' + date + ' ' + id + ' ' + record.total + ' KASPI_OPERATION_ID'
  ].join('\n');
}

async function markPaid(date,id,amount,operation,actor) {
  const record = await getRecord('orders',date,id);
  if (record.status !== 'confirmed') throw error('Төлемді тіркеу үшін тапсырыс расталған болуы керек.');
  if (!/^[1-9]\d{0,9}$/.test(amount || '') || Number(amount) !== record.total) throw error('Kaspi Pay тарихындағы сома ' + record.total + ' ₸ болуы керек.');
  const reference = (operation || '').replace(/[-\s]/g,'').toUpperCase();
  if (!/^[A-Z0-9]{6,80}$/.test(reference)) throw error('Kaspi Pay тарихындағы нақты операция нөмірін енгізіңіз.');
  const key = createHash('sha256').update(reference).digest('hex');
  for (let attempt=0;attempt<4;attempt++) {
    const { payments,transactions,etag } = await ledger();
    if (transactions[key] === id && payments[id]) return { ...payments[id], already:true };
    if (transactions[key]) throw error('Бұл Kaspi операциясы басқа тапсырысқа тіркелген.');
    if (payments[id]) throw error('Бұл тапсырысқа төлем бұрын тіркелген.');
    const payment = { amount:Number(amount), reference, actor, recordedAt:new Date().toISOString() };
    try {
      await put(path,JSON.stringify({payments:{...payments,[id]:payment},transactions:{...transactions,[key]:id}}),
        etag ? {...options, allowOverwrite:true,ifMatch:etag} : options);
      return payment;
    } catch (failure) {
      if (!(failure instanceof BlobPreconditionFailedError) && (etag || !(await ledger()).etag)) throw failure;
    }
  }
  throw error('Төлем журналы қатар жаңарып жатыр. Қайта көріңіз.',409);
}
module.exports = { invoice, markPaid, paymentFor };
