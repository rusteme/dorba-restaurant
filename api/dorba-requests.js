'use strict';

const requests = require('../dorba-requests');
const editor = require('../telegram-menu-editor');
const catalog = require('../telegram-catalog.json');
require('../admin-overrides');

module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  const enabled = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  if (req.method === 'GET') return res.status(200).json({ enabled });
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers.origin !== 'https://' + req.headers.host || !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return res.status(403).end();
  if (!enabled) return res.status(503).json({ error: 'Сайттан жіберу қазір қолжетімсіз.' });
  if (Buffer.byteLength(JSON.stringify(req.body ?? null)) > 18000) return res.status(413).end();
  try {
    const overrides = globalThis.siteAdminOverrides || {};
    const entries = editor.entriesWithCustom(catalog.dorba,overrides);
    const record = requests.validate(req.body,overrides.$site || {},entries,overrides);
    await requests.save(record);
    return res.status(201).json({ id: record.id });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ error: error.message });
    console.error('Dorba request save failed', { type: error.name });
    return res.status(503).json({ error: 'Өтінімді сақтау мүмкін болмады. Қайта көріңіз немесе WhatsApp қолданыңыз.' });
  }
};
