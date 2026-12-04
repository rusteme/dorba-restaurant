const site = globalThis.siteAdminOverrides?.$site || {};
const categoryInfo = site.categories || {};
const rules = globalThis.dorbaRules;
const whatsapp = site.whatsapp || "77020204040";
const displayName = name => servings[name]?.name || name;
const groupName = name => categoryInfo[name]?.name || name;
for (const [category, info] of Object.entries(categoryInfo)) {
  if (info.custom && !Object.hasOwn(menu, category)) menu[category] = [];
}
const servings = { ...publishedSettings.dishes };
const lunchOverrides = [...(publishedSettings.lunch || [])];
const originalCategories = Object.keys(menu);
const lunchNames = (menu['Бизнес-ланч'] || []).map(([name]) => name);
for (const [name, update] of Object.entries(globalThis.siteAdminOverrides || {})) {
  if (name === "$site") continue;
  const price = update.prices?.[0];
  const source = originalCategories.find(category => menu[category].some(([dish]) => dish === name));
  const destination = update.category;
  if (destination !== 'Бизнес-ланч' && originalCategories.includes(destination) && source !== 'Бизнес-ланч') {
    if (source && source !== destination) {
      const row = menu[source].find(([dish]) => dish === name);
      menu[source] = menu[source].filter(([dish]) => dish !== name);
      menu[destination].push(row);
    } else if (!source && update.custom === true && Number.isInteger(price)) {
      menu[destination].push([name, price]);
    }
  }
  servings[name] = { ...servings[name], ...update,
    ...(Number.isInteger(price) ? { price } : {}) };
  const day = lunchNames.indexOf(name);
  if (day !== -1) lunchOverrides[day] = { ...lunchOverrides[day],
    ...(Number.isInteger(price) ? { price } : {}),
    ...(typeof update.description === 'string' ? { description: update.description } : {}) };
}

for (const [category, rows] of Object.entries(menu)) {
  if (categoryInfo[category]?.available === false) { delete menu[category]; continue; }
  menu[category] = rows.filter(([name]) => !rules.sold(servings[name])).sort(([a],[b]) => Number(Boolean(servings[b]?.featured)) - Number(Boolean(servings[a]?.featured)) || (servings[a]?.order ?? Infinity) - (servings[b]?.order ?? Infinity)).map(([name, price]) => {
    const lunchPrice = category === 'Бизнес-ланч' ? lunchOverrides[lunchNames.indexOf(name)]?.price : undefined;
    return [name, lunchPrice ?? servings[name]?.price ?? price];
  });
  if (!menu[category].length) delete menu[category];
}
const get = id => document.getElementById(id);
const categoryEntries = Object.entries(menu).sort(([a],[b]) => (categoryInfo[a]?.order ?? Infinity) - (categoryInfo[b]?.order ?? Infinity));
const categories = categoryEntries.map(([name]) => name);
const formatPrice = new Intl.NumberFormat('kk-KZ');
let activeCategory = 'Барлығы';
let expanded = false;
const allDishes = Object.values(menu).flat();
const photos = new Map(Object.entries({
  "Дорба салаты": "archive/item-0.webp",
  "Цезарь салаты": "archive/item-1.webp",
  "Грек салаты": "archive/item-2.webp",
  "Көкөніс салаты": "archive/item-3.webp",
  "Жеміс салаты": "archive/item-4.webp",
  "Кемпір қосақ салаты": "archive/item-5.webp",
  "Ерлер назы салаты": "archive/item-6.webp",
  "Өткір ащы салаты": "archive/item-7.webp",
  "Руколла салаты": "archive/item-8.webp",
  "Ачи чук салаты": "archive/item-9.webp",
  "Балғын салаты (с майонезом)": "archive/item-10.webp",
  "Балғын салаты": "archive/item-11.webp",
  "Оливье салаты": "archive/item-12.webp",
  "Тері астындағы майшабақ салаты": "archive/item-13.webp",
  "Бали салаты": "archive/item-14.webp",
  "Тәтті және қышқыл тұздығы бар жылы баклажан салаты": "archive/item-15.webp",
  "Троя салаты": "archive/item-16.webp",
  "Министрлік салаты": "archive/item-17.webp",
  "Қызым салаты": "archive/item-18.webp",
  "Малибу салаты": "archive/item-19.webp",
  "Руккола апельсин салаты": "archive/item-20.webp",
  "Ет салаты": "archive/item-21.webp",
  "Ұя салаты": "archive/item-22.webp",
  "Бас аспаздың арнайы салаты": "archive/item-23.webp",
  "Қой еті сорпасы": "archive/item-24.webp",
  "Сиыр еті сорпасы": "archive/item-25.webp",
  "Әсіп сорпасы": "archive/item-26.webp",
  "Бөдене сорпасы": "archive/item-27.webp",
  "Түшпара сорпасы": "archive/item-28.webp",
  "Мастава": "archive/item-29.webp",
  "Украйн боршы": "archive/item-30.webp",
  "Тартылған ет қосылған сорпа": "archive/item-31.webp",
  "Құмыра сорпа": "archive/item-32.webp",
  "Жасымық крем сорпасы": "archive/item-33.webp",
  "Ет солянка": "archive/item-34.webp",
  "Тауық кеспе сорпасы": "archive/item-35.webp",
  "Голубцы": "archive/item-36.webp",
  "Мампар": "archive/item-37.webp",
  "Окрошка": "archive/item-38.webp",
  "Бесбармақ": "archive/item-39.webp",
  "Шаңырақ сорпасы": "archive/item-40.webp",
  "Мерекелік палау": "archive/item-41.webp",
  "Нарын сорпамен": "archive/item-42.webp",
  "Қойдың басы": "archive/item-43.webp",
  "Бифшстекс": "archive/item-44.webp",
  "Сиыр етінен қуырдақ": "archive/item-45.webp",
  "Бұқтырылған сиыр еті": "archive/item-46.webp",
  "Қазан кебаб": "archive/item-47.webp",
  "Жаркоп": "archive/item-48.webp",
  "Долма": "archive/item-49.webp",
  "Әсіп": "archive/item-55.webp",
  "Достарға арналған палау": "archive/item-50.webp",
  "Табада қуырылған тауық": "archive/item-51.webp",
  "Думғаза": "archive/item-52.webp",
  "Қойдың мойыны": "archive/item-53.webp",
  "Бризоль": "archive/item-54.webp",
  "Дымләмә": "archive/item-56.webp",
  "Шайхана палау": "archive/item-57.webp",
  "Самса ассорти": "archive/item-58.webp",
  "Нан ассорти": "archive/item-59.webp",
  "Бауырсақ": "archive/item-60.webp",
  "Нан": "archive/item-61.webp"
}));
for (const [name, file] of Object.entries({"Oreo-құлпынай милкшейкі": "archive/order-14-0.webp", "Сникерс милкшейкі": "archive/order-14-1.webp", "Рафаэлло милкшейкі": "archive/order-14-2.webp", "Шоколадты коктейль": "archive/order-14-3.webp", "Құлпынайлы коктейль": "archive/order-14-4.webp", "Бананды коктейль": "archive/order-14-5.webp", "Ламбада коктейлі": "archive/order-14-6.webp", "Попкорн коктейлі": "archive/order-14-7.webp", "Түрік шайы": "archive/order-16-0.webp", "Тартылған еттен кәуап": "archive/order-23-0.webp", "Туралған еттен кәуап": "archive/order-23-1.webp", "Люля кәуап": "archive/order-23-2.webp", "Тауық етінен кәуап": "archive/order-23-3.webp", "Тауық қанатынан кәуап": "archive/order-23-4.webp", "Тауық филесі": "archive/order-22-0.webp", "Шоқтағы көкөністер": "archive/order-22-1.webp", "Наполеон кәуап": "archive/order-22-2.webp", "Кәуап ассорти": "archive/order-22-3.webp", "Филадельфия": "archive/order-24-0.webp", "Аляска темпура": "archive/order-24-1.webp", "Канада дракон": "archive/order-24-2.webp", "Креветка темпура": "archive/order-24-3.webp", "Яссай темпура": "archive/order-24-4.webp", "Америка темпура": "archive/order-24-5.webp", "Цезарь темпура": "archive/order-24-6.webp", "Запечённый Цезарь": "archive/order-24-7.webp", "Маргарита": "archive/order-26-0.webp", "Пепперони": "archive/order-26-1.webp", "Ірімшікті балапан": "archive/order-26-2.webp", "Болоньезе пиццасы": "archive/order-26-3.webp", "Тауық пен саңырауқұлақ": "archive/order-26-4.webp", "Мясной удар": "archive/order-26-5.webp", "Ірімшікті пицца": "archive/order-25-0.webp", "Төрт мезгіл": "archive/order-25-1.webp", "Дорба пиццасы": "archive/order-25-2.webp", "Аджар хачапуриі": "archive/order-25-3.webp", "Охотничий чили": "archive/order-25-4.webp", "Ранч": "archive/order-25-5.webp", "Арқан балығы қосылған паста": "archive/order-28-0.webp", "Болоньезе пастасы": "archive/order-28-1.webp", "Альфредо": "archive/order-28-2.webp", "Асшаян қосылған лингвини": "archive/order-28-3.webp", "Сүйектегі рибай": "archive/order-27-0.webp", "Бұзау етінен тибон": "archive/order-27-1.webp", "Бұзау етінен медальон": "archive/order-27-2.webp", "Жілік май": "archive/order-27-3.webp", "Грильдегі сёмга": "archive/order-27-4.webp", "Урфа": "archive/order-31-0.webp", "Лахмаджун": "archive/order-31-1.webp", "Изгара кёфте": "archive/order-31-2.webp", "Адана кебаб": "archive/order-31-3.webp", "Сарма бейти": "archive/order-31-4.webp", "Эзогелин сорпасы": "archive/order-32-0.webp", "Мержимек сорпасы": "archive/order-32-1.webp", "Ірімшік қосылған пиде": "archive/order-32-2.webp", "Сумборо": "archive/order-34-0.webp", "Сокоро": "archive/order-34-1.webp", "Ет сай": "archive/order-34-2.webp", "Тауық сай": "archive/order-34-3.webp", "Ащы ет сай": "archive/order-34-4.webp", "Дүйсенбілік ланч": "lunch-full-0.webp", "Сейсенбілік ланч": "lunch-full-1.webp", "Сәрсенбілік ланч": "lunch-full-2.webp", "Бейсенбілік ланч": "lunch-full-3.webp", "Жұмалық ланч": "lunch-full-4.webp"})) photos.set(name, file);

for (const [name, item] of Object.entries(servings)) {
  if (item.photo === null) photos.delete(name);
  else if (typeof item.photo === 'string' && /^assets\/menu-[a-f0-9]{32}\.(jpg|png|webp)$/.test(item.photo)) {
    photos.set(name, item.photo);
  }
}

const prices = new Map(allDishes);
const cart = new Map();
try {
  for (const [name, qty] of JSON.parse(localStorage.getItem('dorba-order') || '[]')) {
    if (prices.has(name) && Number.isInteger(qty) && qty > 0 && qty <= 99) cart.set(name, qty);
  }
} catch {}
const money = n => formatPrice.format(n) + ' ₸';
function controls(name) {
  const wrap = document.createElement('span');
  wrap.className = 'qty';
  const qty = cart.get(name) || 0;
  for (const delta of qty ? [-1,1] : [1]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = delta === 1 ? '+' : '−';
    button.setAttribute('aria-label', displayName(name) + (delta === 1 ? ' қосу' : ' азайту'));
    button.disabled = delta === 1 && qty >= 99;
    button.onclick = () => {
      const next = qty + delta;
      if (next) cart.set(name,next); else cart.delete(name);
      try { localStorage.setItem('dorba-order', JSON.stringify([...cart])); } catch {}
      renderMenu(); updateCart();
    };
    wrap.append(button);
    if (delta === -1) wrap.append(String(qty));
  }
  return wrap;
}
let activeGroup = "";
const categoryPicker = get('mobileCategory');
categoryPicker.onchange = () => {
  activeGroup = categoryPicker.value;
  get('search').value = '';
  renderMenu();
  get('dishes').querySelector('h3')?.scrollIntoView?.({block:'start'});
};
for (const [category, rows] of categoryEntries) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'category-tile';
  button.dataset.group = category;
  button.setAttribute('aria-controls','dishes');
  categoryPicker.add(new Option(groupName(category), category));
  const cover = photos.get(rows[0][0]);
  if (cover) {
    const img = document.createElement('img');
    img.src = cover;
    img.alt = '';
    img.loading = 'lazy';
    button.append(img);
  }
  const label = document.createElement('span');
  label.textContent = groupName(category);
  button.append(label);
  button.onclick = () => {
    activeGroup = activeGroup === category ? '' : category;
    renderMenu();
    if (activeGroup) get('dishes').querySelector('h3')?.scrollIntoView?.({block:'start'});
  };
  get('categoryTiles').append(button);
}
function renderMenu() {
  const host = get('dishes');

  const query = get('search').value.trim().toLocaleLowerCase('kk');
  host.replaceChildren();
  const tiles = get('categoryTiles');
  tiles.hidden = Boolean(query);
  categoryPicker.value = activeGroup;
  for (const button of tiles.children) {
    button.setAttribute('aria-expanded', button.dataset.group === activeGroup && !query);
  }
  let found = 0;
  const groups = categoryEntries;
  for (const [category, rows] of groups) {
    if (!query && category !== activeGroup) continue;
    const items = rows.filter(([name]) => (displayName(name)+' '+groupName(category)).toLocaleLowerCase('kk').includes(query));
    if (!items.length) continue;
    found += items.length;
    const section = document.createElement('section');
    section.className = 'menuGroup'; section.dataset.group = category;
    if (category === 'Сусындар') section.classList.add('drink-group');

    const title = document.createElement('h3');
    title.textContent = groupName(category);
    const grid = document.createElement('div'); grid.className = 'dishes';
    for (const [name,price] of items) {
      const card = document.createElement('article'); card.className = 'dish';
      if (photos.has(name)) {
        const img = document.createElement('img');img.src=photos.get(name);img.alt=displayName(name);img.loading='lazy';card.append(img);
      }
      const copy = document.createElement('div');copy.className='dish-copy';
      const heading = document.createElement('h3');heading.textContent=displayName(name);
      const line = document.createElement('div');line.className='order-row';
      const cost = document.createElement('strong');cost.textContent=money(price);
      line.append(cost,controls(name));
      copy.append(heading);
      const info = servings[name];
      const details = [info?.featured && 'Ұсынамыз', info?.description, info?.portion, info?.ingredients, info?.allergens && 'Аллергендер: ' + info.allergens, info?.heat].filter(Boolean).join(' · ');
      if (details) {
        const meta = document.createElement('small');
        meta.className = 'food-meta';
        meta.textContent = details;
        copy.append(meta);
      }
      copy.append(line);card.append(copy);grid.append(card);
    }
    section.append(title,grid);
    if (!query) {
      const collapse = document.createElement('button');
      collapse.type = 'button';
      collapse.className = 'btn outline collapse-group';
      collapse.textContent = 'Бөлімді жинау';
      collapse.onclick = () => {
        activeGroup = '';
        renderMenu();
        const tile = [...tiles.children].find(button => button.dataset.group === category);
        tile?.focus({preventScroll:true});
        tile?.scrollIntoView?.({block:'center'});
      };
      section.append(collapse);
    }
    host.append(section);
  }
  host.dataset.ready='1';
  get('count').textContent = query && !found ? 'Тағам табылмады.' : '';
}
function updateCart() {
  const rows = [...cart];
  const sum = rows.reduce((v,[name,n])=>v+prices.get(name)*n,0);
  get('basket').hidden = !rows.length;
  get('basket').textContent = 'Тапсырысым · '+money(sum);
  get('cartLines').replaceChildren();
  const lines = [];
  for (const [name,n] of rows) {
    const row = document.createElement('div');row.className='cartline';
    const text = displayName(name)+' × '+n+' — '+money(prices.get(name)*n);
    lines.push(text);row.append(text,controls(name));get('cartLines').append(row);
  }
  get('sum').textContent='Тағамдар сомасы — '+money(sum);
  if (get('fulfillment').value === 'Жеткізу' && site.deliveryFee !== undefined) get('sum').textContent += ' · Жеткізу — ' + money(site.deliveryFee) + ' · Барлығы — ' + money(sum + site.deliveryFee);
  const note = get('orderNote').value.trim();
  const mode = get('fulfillment').value;
  const detail = get('fulfillmentDetail').value.trim();
  const message = [
    'Сәлеметсіз бе, Dorba!',
    'Тапсырыс берейін деп едім:',
    '',
    ...lines,
    mode + ' · ' + detail,
    '',
    get('sum').textContent,
    ...(note ? [note] : []),
    '',
    'Тапсырысты қабылдайсыз ба?'
  ].join('\n');
  get('orderText').value = message;
  if (!rows.length && get('cartDialog').open) get('cartDialog').close();
}
get('basket').onclick = () => {
  get('cartDialog').showModal();
  get('cartTitle').focus();
};
get('clearCart').onclick = () => {
  if (!cart.size || !window.confirm('Себеттегі барлық тағамды алып тастайсыз ба?')) return;
  cart.clear();
  try { localStorage.removeItem('dorba-order'); } catch {}
  get('orderNote').value = '';
  updateFulfillment();
  renderMenu();
  updateCart();
  get('menuTitle').focus({preventScroll:true});
};

const fulfillmentFields = {
  'Залда': ['Үстел нөмірі','text'],
  'Алып кету': ['Қалаған уақыт','time'],
  'Жеткізу': ['Жеткізу мекенжайы','text']
};
function updateFulfillment() {
  const mode = get('fulfillment').value;
  const [label,type] = fulfillmentFields[mode] || ["Тапсырыс уақытша қолжетімсіз","text"];
  get('fulfillmentLabel').textContent = label;
  get('fulfillmentDetail').type = type;
  get('fulfillmentDetail').value = '';
  get('deliveryNotice').hidden = mode !== 'Жеткізу';
}
get('fulfillment').onchange = () => { updateFulfillment(); updateCart(); };
for (const option of [...get('fulfillment').options]) if (site[rules.modes[option.value]] === false) option.remove();
updateFulfillment();
function validateOrder() {
  const detail = get('fulfillmentDetail');
  const [date,time] = rules.clock(new Date());
  const mode = get('fulfillment').value;
  const sum = [...cart].reduce((amount,[name,n]) => amount + prices.get(name)*n,0);
  const lunchItems = lunchNames.filter(name => cart.has(name));
  const [lunchStart,lunchEnd] = (site.lunchHours || '12:00-17:00').split('-');
  const day = new Date(date + 'T00:00:00Z').getUTCDay();
  const invalidLunch = lunchItems.some(name => lunchNames.indexOf(name) + 1 !== day || time < lunchStart || time >= lunchEnd);
  const problem = !cart.size ? 'Себетке тағам қосыңыз.' : !mode || !rules.open(site,date,time) ? 'Тапсырыс қазір қабылданбайды.' : invalidLunch ? 'Себеттегі бизнес-ланч қазір берілмейді.' : !detail.value.trim() ? get('fulfillmentLabel').textContent + ' өрісін толтырыңыз.' : mode === 'Жеткізу' && sum < (site.deliveryMin || 0) ? 'Жеткізуге ең аз сома — ' + money(site.deliveryMin) : '';
  if (problem) {
    const error = get('cartError');
    error.textContent = problem;
    error.hidden = false;
    if (cart.size) detail.focus();
    return false;
  }
  get('cartError').hidden = true;
  updateCart();
  return true;
}
get('checkout').onsubmit = event => { if (!validateOrder()) event.preventDefault(); };
get('checkout').addEventListener('input', () => { get('cartError').hidden = true; });
updateCart();
function selectBooking(trigger) {
  const room = trigger.dataset.booking || trigger.dataset.room;
  if ([...get('room').options].some(option => option.value === room)) get('room').value = room;
  get('eventType').value = trigger.dataset.event;
}
for (const link of document.querySelectorAll('[data-booking]')) {
  link.addEventListener('click', () => selectBooking(link));
}
get('search').addEventListener('input', renderMenu);
renderMenu();

get('date').min = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Qyzylorda' }).format();
for (const button of document.querySelectorAll('[data-room]')) {
  button.addEventListener('click', () => {
    selectBooking(button);
    get('reserve').scrollIntoView();
    get('guests').focus({ preventScroll: true });
  });
}
get('booking').addEventListener('submit', event => {
  event.preventDefault();
  const error = get('bookingError');
  error.hidden = true;
  if (!rules.book(site,get('date').value,get('time').value,get('room').value,Number(get('guests').value))) {
    error.textContent = 'Бұл күнге, уақытқа немесе қонақ санына орын сұрау қолжетімсіз.';
    error.hidden = false;
    return;
  }
  get('bookingResult').hidden = true;
  const date = new Intl.DateTimeFormat('kk-KZ', { dateStyle: 'long' })
    .format(new Date(get('date').value + 'T12:00'));
  const message = [
    'Сәлеметсіз бе! Dorba-дан орын сұрағым келеді.',
    'Орын: ' + get('room').selectedOptions[0].textContent,
    'Аты: ' + get('bookingName').value.trim(),
    'Байланыс: ' + get('bookingPhone').value.trim(),
    'Іс-шара: ' + get('eventType').value,
    'Күні: ' + date + ', ' + get('time').value,
    'Қонақ саны: ' + get('guests').value,
    get('room').value === 'Банкет залы'
      ? 'Осы уақытқа зал бос па? Банкет мәзірі мен бағасын жібересіз бе?'
      : 'Осы уақытқа орын бар ма?'
  ].join('\n');
  get('request').textContent = message;
  get('send').href = 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(message);
  get('preview').showModal();
});

const lunchDays = [...document.querySelectorAll('.lunch-week button')];
lunchDays.forEach((button,index) => {
  const dishName = lunchNames[index];
  const description = lunchOverrides[index]?.description;
  if (typeof description === 'string') button.querySelector('span').textContent = description;
  const heading = button.querySelector('strong');
  if (servings[dishName]?.name) heading.textContent = displayName(dishName);
  if (rules.sold(servings[dishName])) {
    button.closest('li').hidden = true;
    button.disabled = true;
  }
  button.addEventListener('click', () => {
    for (const day of lunchDays) day.setAttribute('aria-pressed', day === button);
    const name = button.querySelector('strong').textContent;
    const dishes = button.querySelector('span').textContent;
    const dayPhoto = get('dayPhoto');
    dayPhoto.hidden = servings[dishName]?.photo === null;
    if (!dayPhoto.hidden) dayPhoto.src = servings[dishName]?.photo ? photos.get(dishName) : 'lunch-full-' + index + '.webp';
    get('dayPhoto').alt = name + ' күнгі бизнес-ланч';
    get('dayPhoto').width = 1080;
    get('dayPhoto').height = 810;
    get('lunchCoverCaption').hidden = dayPhoto.hidden || Boolean(servings[dishName]?.photo);
    get('lunchCoverCaption').textContent = 'Dorba фотосы негізінде жасалған көркем нұсқа';
    get('lunchSelected').textContent = [name, dishes].filter(Boolean).join(' · ');
    document.querySelector('.lunch-price').textContent = money(lunchOverrides[index]?.price ?? 2090);
  });
});

const lunchWeekday = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  timeZone: 'Asia/Qyzylorda'
}).format();
const todayLunch = lunchDays[['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(lunchWeekday)];
if (todayLunch && !todayLunch.disabled) {
  todayLunch.click();
  get('lunchSelected').prepend('Бүгінгі ланч · ');
}

function showOperations() {
  const [today, time] = rules.clock(new Date());
  const hours = rules.hoursFor(site,today);
  const label = rules.before(site.closedUntil) ? 'Уақытша жабық' : hours === 'closed' ? 'Бүгін жабық' :
    (site.dates?.[today] || Object.keys(site.days || {}).length ? 'Бүгін ' : 'Күн сайын ') + hours.replace('-','–');
  for (const node of document.querySelectorAll('.booking-hours,.night-hours,#headerHours')) node.textContent = label;
  get('headerHours').hidden = false;
  if (site.lunchHours) document.querySelector('.lunch-meta').textContent = 'Дүйсенбі–жұма · ' + site.lunchHours.replace('-','–');
  const lunchOpen = /^[1-5]$/.test(String(new Date(today + 'T00:00:00Z').getUTCDay())) && rules.open(site,today,time) &&
    time >= (site.lunchHours || '12:00-17:00').split('-')[0] && time < (site.lunchHours || '12:00-17:00').split('-')[1];
  const lunchHint = document.createElement('small');
  lunchHint.textContent = lunchOpen ? 'Ланч уақыты басталды' : 'Ланч қазір берілмейді';
  document.querySelector('.lunch-meta').after(lunchHint);
  if (site.notice && (!site.noticeUntil || rules.before(site.noticeUntil))) {
    const notice = document.createElement('p');
    notice.className = 'admin-notice';
    notice.textContent = site.notice;
    document.querySelector('main').prepend(notice);
  }
  for (const link of document.querySelectorAll('a[href^="https://wa.me/77020204040"]')) {
    link.href = link.href.replace('77020204040',whatsapp);
  }
  get('checkout').action = 'https://wa.me/' + whatsapp;
  if (site.phone) for (const link of document.querySelectorAll('a[href^="tel:"]')) {
    link.href = 'tel:+' + site.phone;
    if (/\d{2}/.test(link.textContent)) link.textContent = '+' + site.phone;
  }
  if (site.instagram) for (const link of document.querySelectorAll('a[href*="instagram.com/"]')) link.href = site.instagram;
  if (site.map) for (const link of document.querySelectorAll('a[href*="2gis.kz/"]')) {
    if (link.classList.contains('night-review') && /^https:\/\/(www\.)?2gis\.kz\/.+\/firm\/\d+\/?$/.test(site.map)) link.href = site.map.replace(/\/$/,'') + '/tab/reviews';
    else link.href = site.map;
  }
  if (site.address) for (const node of document.querySelectorAll('.night-meta,.map-stub > strong + span')) node.textContent = site.address;
  const orderHint = get('deliveryNotice');
  const delivery = [site.deliveryZone, site.deliveryMin !== undefined && 'Ең аз сома — ' + money(site.deliveryMin),
    site.deliveryFee !== undefined && 'Жеткізу — ' + money(site.deliveryFee), site.deliveryEta && 'Шамамен ' + site.deliveryEta + ' мин'].filter(Boolean);
  if (delivery.length) orderHint.textContent = delivery.join(' · ');
  const booking = get('booking');
  const picker = get('room');
  const cards = [...document.querySelectorAll('#rooms .room')];
  function updateRoom(index, card) {
    const config = site.rooms?.[index + 1] || {};
    const name = rules.roomNames[index];
    const option = [...picker.options].find(item => item.value === name);
    const photo = site.photos?.['room.' + (index + 1)];
    if (config.available === false) {
      option?.remove();
      if (card) card.hidden = true;
      for (const link of document.querySelectorAll('[data-booking]')) if (link.dataset.booking === name) link.hidden = true;
    } else if (config.name && option) {
      option.value = name;
      option.textContent = config.name;
    }
    if (!card) return;
    if (config.name) card.querySelector('h3').textContent = config.name;
    if (config.capacity) card.querySelector('.room-cap').textContent = config.capacity + ' адамға дейін';
    if (config.description) card.querySelector('.room-desc').textContent = config.description;
    if (config.terms) {
      const terms = document.createElement('p');
      terms.className = 'room-terms';
      terms.textContent = config.terms;
      card.querySelector('.room-desc').after(terms);
    }
    const img = card.querySelector('img');
    if (photo) { img.src = photo; img.alt = config.name || name; }
    if (photo === null) img.hidden = true;
    card.querySelector('button').disabled = site.booking === false;
  }
  const veranda = site.rooms?.[4];
  if (veranda?.name || veranda?.description || veranda?.terms || veranda?.capacity || site.photos?.['room.4']) {
    const card = cards[0].cloneNode(true);
    card.querySelector('h3').textContent = 'Жазғы веранда';
    card.querySelector('.room-cap').textContent = 'Ашық ауада';
    card.querySelector('.room-desc').textContent = '';
    card.querySelector('img').hidden = true;
    const button = card.querySelector('button');
    button.dataset.room = rules.roomNames[3];
    button.onclick = () => { selectBooking(button); get('reserve').scrollIntoView(); };
    if (site.photos?.['room.4']) card.querySelector('img').hidden = false;
    cards[0].parentElement.append(card);
    cards.push(card);
  }
  rules.roomNames.forEach((name,index) => updateRoom(index,cards[index]));
  if (site.booking === false || !picker.options.length) {
    booking.querySelector('button').disabled = true;
    get('bookingError').textContent = 'Бронь уақытша қабылданбайды.';
    get('bookingError').hidden = false;
  }
  const gallery = document.querySelector('.interior-gallery');
  const defaults = [...gallery.children];
  for (let index = 0; index < 12; index++) {
    const photo = site.photos?.['gallery.' + (index + 1)];
    if (photo === undefined) continue;
    if (photo === null) { if (defaults[index]) defaults[index].hidden = true; continue; }
    const anchor = defaults[index] || document.createElement('a');
    const img = anchor.querySelector('img') || document.createElement('img');
    anchor.href = photo;
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    anchor.classList.remove('gallery-concept');
    img.src = photo;
    img.alt = 'Dorba фотогалереясы · ' + (index + 1);
    img.loading = 'lazy';
    anchor.replaceChildren(img);
    if (!defaults[index]) gallery.append(anchor);
  }
}

showOperations();

function connectRequestForms() {
  const checkout = get('saveOrder');
  const book = get('saveBooking');
  const orderError = get('cartError');
  const bookingResult = get('bookingResult');
  const fingerprint = new Map();

  async function submit(button, result, details) {
    const key = JSON.stringify(details);
    const id = fingerprint.get(key) || crypto.randomUUID();
    fingerprint.set(key,id);
    button.disabled = true;
    result.hidden = true;
    try {
      const response = await fetch('/api/dorba-requests', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...details, id })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Өтінім сақталмады.');
      result.textContent = 'Сұрауыңыз қабылданды. Әкімшінің растауын күтіңіз.';
      button.hidden = true;
      if (details.kind === 'orders') {
        cart.clear();
        try { localStorage.removeItem('dorba-order'); } catch {}
        get('cartLines').replaceChildren();
        get('sum').textContent = '';
        get('basket').hidden = true;
        get('checkout').hidden = true;
        get('whatsOrder').hidden = true;
        renderMenu();
      }
    } catch (error) {
      result.textContent = error instanceof TypeError ? 'Байланыс үзілді. Қайта көріңіз немесе WhatsApp қолданыңыз.' : error.message;
    } finally {
      result.hidden = false;
      button.disabled = false;
    }
  }
  checkout.onclick = () => {
    if (!validateOrder()) return;
    submit(checkout,orderError,{
      kind: 'orders', phone: get('orderPhone').value, lines: [...cart],
      mode: get('fulfillment').value, detail: get('fulfillmentDetail').value, note: get('orderNote').value
    });
  };
  book.onclick = () => submit(book,bookingResult,{
    kind: 'bookings', phone: get('bookingPhone').value, name: get('bookingName').value, event: get('eventType').value,
    room: get('room').value, guests: Number(get('guests').value), date: get('date').value, time: get('time').value
  });
  get('checkout').addEventListener('input', () => {
    if (cart.size && !get('orderPhoneLabel').hidden) checkout.hidden = false;
  });
  fetch('/api/dorba-requests',{ cache: 'no-store' }).then(response => response.ok ? response.json() : null).then(result => {
    if (!result?.enabled) return;
    get('orderPhoneLabel').hidden = false;
    book.hidden = false;
    checkout.hidden = false;
    get('booking').addEventListener('input', () => { book.hidden = false; });
    get('basket').addEventListener('click', () => {
      if (!cart.size) return;
      get('checkout').hidden = false;
      get('whatsOrder').hidden = false;
      checkout.hidden = false;
      orderError.hidden = true;
    });
  }).catch(() => {});
}

connectRequestForms();
