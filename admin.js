const get = id => document.getElementById(id);
let settings = structuredClone(publishedSettings);
try { settings = JSON.parse(localStorage.getItem('dorba-admin-draft')) || settings; } catch {}
const prices = new Map(Object.entries(menu).filter(([category]) => category !== 'Бизнес-ланч').flatMap(([,rows]) => rows));
const choice = get('choice');
for (const name of prices.keys()) choice.add(new Option(name, name));
function loadDish() {
  const dish = settings.dishes[choice.value] || {};
  get('price').value = dish.price ?? prices.get(choice.value);
  for (const key of ['portion','ingredients','heat']) get(key).value = dish[key] || '';
  get('available').checked = dish.available !== false;
}
function loadLunch() {
  const lunch = settings.lunch[get('day').selectedIndex] || {};
  get('lunchPrice').value = lunch.price ?? 2090;
  get('description').value = lunch.description || '';
}
function saveDraft() {
  try {
    localStorage.setItem('dorba-admin-draft', JSON.stringify(settings));
    get('status').textContent = 'Жоба сақталды.';
  } catch {
    get('status').textContent = 'Браузерге сақтау мүмкін болмады. Өзгерістер файлын жүктеп алыңыз.';
  }
}
choice.onchange = loadDish;
get('day').onchange = loadLunch;
loadDish();
loadLunch();
get('dishEditor').onsubmit = event => {
  event.preventDefault();
  settings.dishes[choice.value] = {
    price: get('price').valueAsNumber, available: get('available').checked,
    portion: get('portion').value.trim(), ingredients: get('ingredients').value.trim(),
    heat: get('heat').value
  };
  saveDraft();
};
get('lunchEditor').onsubmit = event => {
  event.preventDefault();
  settings.lunch[get('day').selectedIndex] = {
    price: get('lunchPrice').valueAsNumber, description: get('description').value.trim()
  };
  saveDraft();
};
get('export').onclick = () => {
  const url = URL.createObjectURL(new Blob(['const publishedSettings = ', JSON.stringify(settings,null,2), ';'], {type:'text/javascript'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'menu-settings.js';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
