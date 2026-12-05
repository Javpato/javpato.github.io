import { products } from './products.js';
import { currentProfile, setupAccount } from './accounts.js';

const route = document.body.dataset.route;
const root = new URL('./', import.meta.url);
const url = path => new URL(path, root).href;
const go = path => location.assign(url(path));
const money = amount => 'Q' + amount.toFixed(2);
const cartKey = 'tiramisu-bakery-demo.cart.v1';
const historyKey = 'tiramisu-bakery-demo.orders.v2';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const cart = new Map(JSON.parse(sessionStorage.getItem(cartKey) || '[]')
  .filter(([id, n]) => Object.hasOwn(products, id) && Number.isInteger(n) && n > 0 && n <= 20));
const profile = currentProfile();

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function orderHistory() {
  const saved = JSON.parse(sessionStorage.getItem(historyKey) || '[]');
  return saved.filter(order => order.owner === (profile?.email || ''));
}

function updateHeader() {
  const link = $('.enlace-carrito');
  const count = [...cart.values()].reduce((sum, n) => sum + n, 0);
  link.querySelector('.contador-carrito')?.remove();
  if (count) link.append(element('span', count, 'contador-carrito'));
  if (profile) {
    const account = $('.enlace-cuenta');
    account.lastChild.textContent = ' ' + profile.nombre.split(' ')[0];
    account.href = url('cuenta/perfil/');
  }
  if (profile || orderHistory().length) {
    const history = element('a', 'Mis pedidos');
    history.href = url('pedido/mis-pedidos/');
    $('.nav a[href="#contacto"]').before(history);
  }
}

function persistCart() {
  sessionStorage.setItem(cartKey, JSON.stringify([...cart]));
}
function total() {
  return [...cart].reduce((sum, [id, n]) => sum + products[id].price * n, 0);
}
function leadDays() {
  return Math.max(0, ...[...cart.keys()].map(id => products[id].lead));
}
function quantityLabel(n) { return n + (n === 1 ? ' día' : ' días'); }

function renderCart() {
  $('.sin-resultados').hidden = cart.size > 0;
  $('.carrito-layout').hidden = cart.size === 0;
  for (const row of all('[data-item]')) {
    const id = row.dataset.item;
    const n = cart.get(id);
    row.hidden = !n;
    if (!n) continue;
    row.querySelector('input').value = n;
    row.querySelector('.subtotal-linea .precio').textContent = money(n * products[id].price);
  }
  const [count, subtotal, amount] = all('.resumen-pedido .fila-resumen strong');
  count.textContent = [...cart.values()].reduce((sum, n) => sum + n, 0);
  subtotal.textContent = amount.textContent = money(total());
  $('.aviso-anticipacion strong').textContent = 'al menos ' + quantityLabel(leadDays());
  const link = $('.enlace-carrito');
  link.querySelector('.contador-carrito')?.remove();
  if (cart.size) link.append(element('span', count.textContent, 'contador-carrito'));
}

function wireCart() {
  renderCart();
  function change(row, n) {
    if (n) cart.set(row.dataset.item, n);
    else cart.delete(row.dataset.item);
    persistCart();
    renderCart();
  }
  for (const row of all('[data-item]')) {
    const input = row.querySelector('input');
    const apply = () => { if (input.reportValidity()) change(row, input.valueAsNumber); };
    input.addEventListener('change', apply);
    row.querySelector('.form-cantidad button').hidden = true;
    row.querySelector('.form-cantidad').addEventListener('submit', event => { event.preventDefault(); apply(); });
    row.querySelector('[data-remove]').addEventListener('submit', event => {
      event.preventDefault();
      change(row, 0);
    });
  }
}

function search() {
  const query = (new URLSearchParams(location.search).get('q') || '').trim().slice(0, 60);
  $('#q').value = query;
  if (!query) return;
  document.title = '“' + query + '” — Búsqueda — Tiramisú Bakery';
  const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const words = normalize(query).split(/\s+/);
  const optional = new Set('de del la el los las y con en un una para al a sin'.split(' '));
  const terms = words.filter(word => !optional.has(word));
  const cards = all('#search-matches .tarjeta');
  let matches = 0;
  for (const card of cards) {
    const fields = normalize([card.querySelector('h3').textContent, card.querySelector('.descripcion')?.textContent,
      card.querySelector('.categoria').textContent, card.dataset.etiquetas].join(' '));
    card.hidden = !(terms.length ? terms : words).every(word => fields.includes(word));
    if (!card.hidden) matches++;
  }
  $('#search-empty').hidden = true;
  $('#search-none').hidden = matches > 0;
  $('#search-matches').hidden = matches === 0;
  $('#search-none h3').textContent = 'No encontramos nada con «' + query + '»';
  $('#search-matches .resumen-busqueda').replaceChildren(matches + (matches === 1 ? ' resultado' : ' resultados') + ' para ', element('strong', query));
}

function summaryLine(label, amount, isTotal = false) {
  const row = element('div', '', 'fila-resumen' + (isTotal ? ' total' : ''));
  row.append(element('span', label), element('strong', money(amount), isTotal ? 'precio' : ''));
  return row;
}
function simulatedDates() {
  const dates = [];
  const today = new Date();
  for (let offset = leadDays(); offset <= 120; offset++) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, 12);
    if (day.getDay() === 0) continue;
    const iso = [day.getFullYear(), String(day.getMonth()+1).padStart(2,'0'), String(day.getDate()).padStart(2,'0')].join('-');
    dates.push({day, iso});
  }
  return dates;
}

function checkout() {
  if (!cart.size) { location.replace(url('pedido/carrito/')); return; }
  const form = $('.checkout-form form');
  if (profile) {
    $('.dos-rutas').hidden = true;
    for (const name of ['nombre','email','telefono','direccion']) {
      if (profile[name]) form.elements[name].value = profile[name];
    }
  }
  const totalRow = $('.resumen-pedido .total');
  for (const [id, n] of cart) totalRow.before(summaryLine(n + ' × ' + products[id].name, n * products[id].price));
  totalRow.querySelector('strong').textContent = money(total());
  const field = $('#id_fecha_entrega');
  const dates = simulatedDates();
  const available = new Set(dates.map(date => date.iso));
  field.min = dates[0].iso;
  field.max = dates.at(-1).iso;
  function selectDate() {
    field.setCustomValidity(!field.value || available.has(field.value) ? '' : 'Elige una fecha disponible para la simulación.');
    for (const chip of all('.chip-fecha')) chip.classList.toggle('elegido', chip.dataset.fecha === field.value);
  }
  field.addEventListener('input', selectDate);
  for (const {day, iso} of dates.slice(0, 6)) {
    const chip = element('button', '', 'chip-fecha');
    chip.type = 'button'; chip.dataset.fecha = iso;
    chip.setAttribute('aria-label', day.toLocaleDateString('es-GT', {dateStyle:'full'}));
    chip.append(element('span', day.toLocaleDateString('es-GT',{weekday:'short'}), 'dia-chip'),
      element('span', day.getDate(), 'num-chip'), element('span', day.toLocaleDateString('es-GT',{month:'short'}), 'mes-chip'));
    chip.addEventListener('click', () => { field.value = iso; selectDate(); });
    $('#fechas-rapidas').append(chip);
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    selectDate();
    if (!form.reportValidity() || !cart.size) return;
    const order = {number: 'DEMO-' + crypto.randomUUID().slice(0,8).toUpperCase(), date: field.value, owner: profile?.email || '',
      items: [...cart].map(([id,n]) => ({name:products[id].name, n, subtotal:n*products[id].price})), total:total()};
    const history = JSON.parse(sessionStorage.getItem(historyKey) || '[]');
    sessionStorage.setItem(historyKey, JSON.stringify([order, ...history]));
    cart.clear(); persistCart();
    location.replace(url('pedido/confirmacion/?pedido=' + order.number));
  });
}

function receipts() {
  let orders = orderHistory();
  if (route === 'pedido/confirmacion/') {
    orders = orders.filter(order => order.number === new URLSearchParams(location.search).get('pedido'));
    $('.exito-pedido').hidden = !orders.length;
  }
  const list = $('#order-list');
  if (!orders.length) list.append(element('p','Todavía no hay pedidos de prueba en esta sesión.', 'sin-resultados'));
  for (const order of orders) {
    const card = $('#order-card').content.cloneNode(true);
    card.querySelector('.numero-pedido').textContent = order.number;
    card.querySelector('.delivery-date').textContent = order.date.split('-').reverse().join('/');
    const lines = card.querySelector('.lineas-ficha');
    for (const item of order.items) lines.append(summaryLine(item.n+' × '+item.name,item.subtotal));
    lines.append(summaryLine('Total', order.total, true));
    list.append(card);
  }
}

updateHeader();
const add = $('form[data-add]');
add?.addEventListener('submit', event => {
  event.preventDefault();
  const id = add.dataset.add;
  cart.set(id, Math.min(20, (cart.get(id) || 0) + add.elements.cantidad.valueAsNumber));
  persistCart();
  go('pedido/carrito/');
});
if (route === 'buscar/') search();
if (route === 'pedido/carrito/') wireCart();
if (route === 'pedido/checkout/') checkout();
if (['pedido/confirmacion/', 'pedido/mis-pedidos/'].includes(route)) receipts();
if (route.startsWith('cuenta/')) setupAccount(route, root);
// History navigation may restore a pre-checkout cart or an older login state.
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
