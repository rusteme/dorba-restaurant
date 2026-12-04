'use strict';

module.exports = (req,res) => {
  res.setHeader('Cache-Control','no-store');
  if (req.method === 'GET') return res.status(200).json({ enabled:false });
  if (req.method === 'POST') return res.status(410).json({ error:'Тапсырыс пен бронь WhatsApp арқылы қабылданады.' });
  return res.status(405).end();
};
