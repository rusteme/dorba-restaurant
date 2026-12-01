const servings = publishedSettings.dishes || {};
const lunchOverrides = publishedSettings.lunch || [];
for (const [category, rows] of Object.entries(menu)) {
  menu[category] = rows.filter(([name]) => servings[name]?.available !== false).map(([name, price]) => {
    const lunchPrice = category === 'Бизнес-ланч' ? lunchOverrides[rows.findIndex(row => row[0] === name)]?.price : undefined;
    return [name, lunchPrice ?? servings[name]?.price ?? price];
  });
  if (!menu[category].length) delete menu[category];
}
const get = id => document.getElementById(id);
const categories = Object.keys(menu);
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
    button.setAttribute('aria-label', name + (delta === 1 ? ' қосу' : ' азайту'));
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
  get('dishes').querySelector('h3')?.scrollIntoView({block:'start'});
};
for (const [category, rows] of Object.entries(menu)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'category-tile';
  button.dataset.group = category;
  button.setAttribute('aria-controls','dishes');
  categoryPicker.add(new Option(category, category));
  const cover = photos.get(rows[0][0]);
  if (cover) {
    const img = document.createElement('img');
    img.src = cover;
    img.alt = '';
    img.loading = 'lazy';
    button.append(img);
  }
  const label = document.createElement('span');
  label.textContent = category;
  button.append(label);
  button.onclick = () => {
    activeGroup = activeGroup === category ? '' : category;
    renderMenu();
    if (activeGroup) get('dishes').querySelector('h3')?.scrollIntoView({block:'start'});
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
  const groups = Object.entries(menu);
  for (const [category, rows] of groups) {
    if (!query && category !== activeGroup) continue;
    const items = rows.filter(([name]) => (name+' '+category).toLocaleLowerCase('kk').includes(query));
    if (!items.length) continue;
    found += items.length;
    const section = document.createElement('section');
    section.className = 'menuGroup'; section.dataset.group = category;
    if (category === 'Сусындар') section.classList.add('drink-group');

    const title = document.createElement('h3');
    title.textContent = category;
    const grid = document.createElement('div'); grid.className = 'dishes';
    for (const [name,price] of items) {
      const card = document.createElement('article'); card.className = 'dish';
      if (photos.has(name)) {
        const img = document.createElement('img');img.src=photos.get(name);img.alt=name;img.loading='lazy';card.append(img);
      }
      const copy = document.createElement('div');copy.className='dish-copy';
      const heading = document.createElement('h3');heading.textContent=name;
      const line = document.createElement('div');line.className='order-row';
      const cost = document.createElement('strong');cost.textContent=money(price);
      line.append(cost,controls(name));
      copy.append(heading);
      const info = servings[name];
      const details = [info?.portion, info?.ingredients, info?.heat].filter(Boolean).join(' · ');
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
        tile?.scrollIntoView({block:'center'});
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
    const text = name+' × '+n+' — '+money(prices.get(name)*n);
    lines.push(text);row.append(text,controls(name));get('cartLines').append(row);
  }
  get('sum').textContent='Тағамдар сомасы — '+money(sum);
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
  const url = 'https://wa.me/77020204040?text=' + encodeURIComponent(message);
  get('checkout').dataset.url = url;
  get('whatsOrder').href = url;
  if (!rows.length && get('cartDialog').open) get('cartDialog').close();
}
get('basket').onclick=()=>{
  get('cartError').hidden = true;
  updateCart();
  get('cartDialog').showModal();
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
  'Залда': ['Үстел нөмірі', 'text', 'Мысалы: 5-үстел'],
  'Алып кету': ['Қалаған уақыт', 'time', ''],
  'Жеткізу': ['Жеткізу мекенжайы', 'text', 'Көше, үй және пәтер нөмірі']
};
function updateFulfillment() {
  const mode = get('fulfillment').value;
  const [label, type, placeholder] = fulfillmentFields[mode];
  const detail = get('fulfillmentDetail');
  get('fulfillmentLabel').textContent = label;
  detail.type = type;
  detail.placeholder = placeholder;
  detail.value = '';
  get('deliveryNotice').hidden = mode !== 'Жеткізу';
  get('cartError').hidden = true;
  updateCart();
}
function validateCartCheckout() {
  const detail = get('fulfillmentDetail');
  const value = detail.value.trim();
  if (!cart.size) return false;
  if (!value) {
    const mode = get('fulfillment').value;
    const err = get('cartError');
    err.textContent = mode === 'Залда'
      ? 'Алдымен үстел нөмірін жазыңыз.'
      : mode === 'Алып кету'
        ? 'Алдымен алып кету уақытын таңдаңыз.'
        : 'Алдымен жеткізу мекенжайын жазыңыз.';
    err.hidden = false;
    detail.scrollIntoView({ block: 'center', behavior: 'smooth' });
    detail.focus({ preventScroll: true });
    return false;
  }
  get('cartError').hidden = true;
  updateCart();
  return true;
}
get('fulfillment').onchange = updateFulfillment;
get('fulfillmentDetail').addEventListener('input', () => {
  if (get('fulfillmentDetail').value.trim()) get('cartError').hidden = true;
  updateCart();
});
get('orderNote').addEventListener('input', updateCart);
updateFulfillment();
get('whatsOrder').onclick = event => {
  if (!validateCartCheckout()) event.preventDefault();
};
get('checkout').onsubmit = event => {
  event.preventDefault();
  if (!validateCartCheckout()) return;
  const url = get('checkout').dataset.url;
  const win = window.open(url, '_blank', 'noopener');
  if (!win) window.location.href = url;
};
updateCart();
function selectBooking(trigger) {
  get('room').value = trigger.dataset.booking || trigger.dataset.room;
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
const kkMonths = ['қаңтар','ақпан','наурыз','сәуір','мамыр','маусым','шілде','тамыз','қыркүйек','қазан','қараша','желтоқсан'];
function formatBookingDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return (y && m >= 1 && m <= 12 && d) ? `${d} ${kkMonths[m - 1]} ${y} ж.` : iso;
}
get('booking').addEventListener('submit', event => {
  event.preventDefault();
  const name = get('bookingName').value.trim();
  const phone = get('bookingPhone').value.trim();
  if (!name) { get('bookingName').focus(); return; }
  if (!phone) { get('bookingPhone').focus(); return; }
  const date = formatBookingDate(get('date').value);
  const message = [
    'Сәлеметсіз бе! Dorba-дан орын сұрағым келеді.',
    'Орын: ' + get('room').value,
    'Аты: ' + name,
    'Байланыс: ' + phone,
    'Іс-шара: ' + get('eventType').value,
    'Күні: ' + date + ', ' + get('time').value,
    'Қонақ саны: ' + get('guests').value,
    get('room').value === 'Банкет залы'
      ? 'Осы уақытқа зал бос па? Банкет мәзірі мен бағасын жібересіз бе?'
      : 'Осы уақытқа орын бар ма?'
  ].join('\n');
  get('request').textContent = message;
  get('send').href = 'https://wa.me/77020204040?text=' + encodeURIComponent(message);
  get('preview').showModal();
});
for (const dlg of [get('cartDialog'), get('preview')]) {
  dlg.addEventListener('click', event => {
    if (event.target === dlg) dlg.close();
  });
}

const lunchDays = [...document.querySelectorAll('.lunch-week button')];
lunchDays.forEach((button,index) => {
  if (lunchOverrides[index]?.description) button.querySelector('span').textContent = lunchOverrides[index].description;
  button.addEventListener('click', () => {
    for (const day of lunchDays) day.setAttribute('aria-pressed', day === button);
    const name = button.querySelector('strong').textContent;
    const dishes = button.querySelector('span').textContent;
    get('dayPhoto').src = 'lunch-full-' + index + '.webp';
    get('dayPhoto').alt = name + ' күнгі бизнес-ланч';
    get('dayPhoto').width = 1080;
    get('dayPhoto').height = 810;
    get('lunchCoverCaption').textContent = 'Dorba фотосы негізінде жасалған көркем нұсқа';
    get('lunchSelected').textContent = name + ' · ' + dishes;
    document.querySelector('.lunch-price').textContent = money(lunchOverrides[index]?.price ?? 2090);
  });
});
