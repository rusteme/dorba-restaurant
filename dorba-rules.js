'use strict';

(() => {
  const zone = 'Asia/Qyzylorda';
  const baseHours = '11:00-02:00';
  const modes = { 'Залда': 'dine', 'Алып кету': 'pickup', 'Жеткізу': 'delivery' };
  const roomNames = ['Мейрамхана', 'VIP-зал / кабинка', 'Банкет залы', 'Жазғы веранда'];
  const local = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' });
  const clock = now => local.format(now).split(' ');
  const before = (until, now = Date.now()) => Boolean(until) && now < Date.parse(until);
  const previous = date => new Date(Date.parse(date + 'T00:00:00Z') - 86400000).toISOString().slice(0,10);
  const weekdays = ['sun','mon','tue','wed','thu','fri','sat'];
  const hoursFor = (site, date) => site.dates?.[date] || site.days?.[weekdays[new Date(date + 'T00:00:00Z').getUTCDay()]] || site.hours || baseHours;
  function open(site, date, time) {
    if (before(site.closedUntil, Date.parse(date + 'T' + time + ':00+05:00'))) return false;
    const today = hoursFor(site,date);
    if (today === 'closed') return false;
    const [start,end] = today.split('-');
    if (time >= start && (end < start || time < end)) return true;
    const yesterday = hoursFor(site,previous(date));
    if (yesterday !== 'closed') {
      const [prevStart,prevEnd] = yesterday.split('-');
      if (prevEnd < prevStart && time < prevEnd) return true;
    }
    return false;
  }
  const book = (site, date, time, room, guests, now = Date.now()) => {
    const index = roomNames.indexOf(room);
    const details = site.rooms?.[index + 1];
    return index !== -1 && site.booking !== false && details?.available !== false &&
      guests <= (details?.capacity ?? (index === 2 ? 150 : Infinity)) &&
      Date.parse(date + 'T' + time + ':00+05:00') > now && open(site,date,time);
  };
  const sold = (item, now) => item?.available === false || before(item?.soldUntil, now);
  const api = { modes, roomNames, clock, hoursFor, open, book, sold, before };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.dorbaRules = api;
})();
