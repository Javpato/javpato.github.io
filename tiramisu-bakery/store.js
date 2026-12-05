const cards = [...document.querySelectorAll('.product')];
const products = new Map(cards.map(card => [card.id, {
  name: card.querySelector('h3').textContent,
  price: Number(card.dataset.price),
  lead: Number(card.dataset.lead),
}]));
const storageKey = 'tiramisu-bakery-demo.cart.v1';
const cart = new Map();
try {
  for (const [id, quantity] of JSON.parse(sessionStorage.getItem(storageKey) || '[]')) {
    if (products.has(id) && Number.isInteger(quantity) && quantity > 0 && quantity <= 20) {
      cart.set(id, quantity);
    }
  }
} catch { /* The cart also works in memory when storage is unavailable. */ }

const items = document.querySelector('#items');
const checkout = document.querySelector('#checkout');
const delivery = document.querySelector('#delivery');
const receipt = document.querySelector('#receipt');
const notice = document.querySelector('#notice');
let noticeTimer;

function inform(message) {
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 2500);
}

function renderCart() {
  let total = 0;
  let count = 0;
  let lead = 0;
  items.replaceChildren();
  for (const [id, quantity] of cart) {
    const product = products.get(id);
    count += quantity;
    total += quantity * product.price;
    lead = Math.max(lead, product.lead);
    const row = document.createElement('li');
    row.className = 'cart-row';
    const label = document.createElement('span');
    label.textContent = quantity + ' × ' + product.name + ' · Q' + quantity * product.price;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Quitar uno';
    remove.setAttribute('aria-label', 'Quitar una unidad de ' + product.name);
    remove.addEventListener('click', () => changeQuantity(id, -1));
    row.append(label, remove);
    items.append(row);
  }
  document.querySelector('#count').textContent = count;
  document.querySelector('#total').textContent = 'Total Q' + total;
  document.querySelector('#empty').hidden = count > 0;
  checkout.hidden = count === 0;
  const earliest = new Date();
  earliest.setDate(earliest.getDate() + lead);
  const localDate = [earliest.getFullYear(), String(earliest.getMonth() + 1).padStart(2, '0'), String(earliest.getDate()).padStart(2, '0')].join('-');
  delivery.min = localDate;
  if (delivery.value < localDate) delivery.value = localDate;
}

function saveCart() {
  try { sessionStorage.setItem(storageKey, JSON.stringify([...cart])); } catch { /* Storage is optional. */ }
  renderCart();
}

function changeQuantity(id, difference) {
  const quantity = (cart.get(id) || 0) + difference;
  if (quantity > 20) {
    inform('Puedes agregar hasta 20 unidades de cada producto.');
    return;
  }
  if (quantity > 0) cart.set(id, quantity);
  else cart.delete(id);
  receipt.textContent = '';
  saveCart();
  inform(products.get(id).name + ' · ' + quantity + ' en el carrito');
}

for (const card of cards) {
  card.querySelector('.add').addEventListener('click', () => changeQuantity(card.id, 1));
}
document.querySelector('#category').addEventListener('change', event => {
  for (const card of cards) {
    card.hidden = Boolean(event.target.value && event.target.value !== card.dataset.category);
  }
});
checkout.addEventListener('submit', event => {
  event.preventDefault();
  if (!cart.size) return;
  receipt.textContent = 'Pedido de prueba completado. ' + document.querySelector('#total').textContent
    + ' · Entrega simulada el ' + delivery.value.split('-').reverse().join('/') + '.';
  cart.clear();
  notice.textContent = '';
  saveCart();
});
renderCart();
