// Sipariş paneli (orijinal sitedeki kod; Firebase sürümünde başlatma fonksiyonuna sarıldı)
function initOrderForm() {
const form = document.querySelector('#order-form');
const orderDetails = document.querySelector('#order-details');
const orderLines = document.querySelector('#order-lines');
const review = document.querySelector('#order-review');
const reviewButton = document.querySelector('#review-order');
const sendButton = document.querySelector('#send-order');
const liveStatus = document.querySelector('#cart-status');
const orderKey = document.querySelector('#order-key');
const sourceInput = document.querySelector('#order-source');
const cartCount = document.querySelector('#cart-count');
const formCount = document.querySelector('#form-count');
const cards = [...document.querySelectorAll('[data-product]')];
const filters = [...document.querySelectorAll('[data-filter]')];
const products = new Map(cards.map(card => [card.dataset.product, {
  name: card.querySelector('[data-name]').textContent,
  unit: card.querySelector('[data-unit] span').textContent,
  price: Number(card.dataset.price) || 0,  // talep anındaki paket fiyatı (siparişe kaydedilir)
}]));
const maxTypes = 10;  // firestore.rules ile aynı
const maxQuantity = 500;
const cart = new Map();

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

const source = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
const referrer = document.referrer ? new URL(document.referrer).hostname : '';
if (source === 'instagram' || /(^|\.)instagram\.com$/.test(referrer)) sourceInput.value = 'Instagram';
else if (source === 'tiktok' || /(^|\.)tiktok\.com$/.test(referrer)) sourceInput.value = 'TikTok';
else if (source === 'brosur') sourceInput.value = 'Broşür';  // basılı broşürdeki QR: /b → /?utm_source=brosur

try {
  const state = JSON.parse(sessionStorage.getItem('yeşil-hat-sepet') || '[]');
  for (const [id, count] of state) {
    if (products.has(id) && Number.isInteger(count) && count > 0 && count <= maxQuantity && cart.size < maxTypes) {
      cart.set(id, count);
    }
  }
} catch {
  // The current page still works when browser storage is unavailable.
}

function closeReview() {
  review.hidden = true;
  reviewButton.hidden = false;
  orderKey.value = '';
}

function updateCounts() {
  cartCount.hidden = cart.size === 0;
  cartCount.textContent = cart.size;
  const total = [...cart.values()].reduce((sum, count) => sum + count, 0);
  formCount.textContent = cart.size ? cart.size + ' ürün çeşidi · ' + total + ' paket' : '';
  for (const card of cards) {
    const count = cart.get(card.dataset.product) || 0;
    const button = card.querySelector('[data-add]');
    const shortcut = card.querySelector('[data-added]');
    shortcut.hidden = !count;
    shortcut.textContent = count + ' paket sepette · Siparişe geç';
    button.setAttribute('aria-label', products.get(card.dataset.product).name + ' ekle' + (count ? ', sepette ' + count + ' paket' : ''));
  }
  try {
    sessionStorage.setItem('yeşil-hat-sepet', JSON.stringify([...cart]));
  } catch {}
}

function renderCart() {
  const rows = [...cart].map(([id, count]) => {
    const product = products.get(id);
    const row = make('div', '', 'cart-line');
    const description = make('div');
    description.append(make('strong', product.name), make('small', product.unit, 'muted'));
    const quantity = make('input');
    quantity.type = 'number';
    quantity.inputMode = 'numeric';
    quantity.name = 'qty:' + id;
    quantity.min = '1';
    quantity.max = maxQuantity;
    quantity.step = '1';
    quantity.required = true;
    quantity.value = count;
    quantity.setAttribute('aria-label', product.name + ' paket miktarı');
    quantity.addEventListener('input', () => {
      if (quantity.validity.valid) {
        cart.set(id, quantity.valueAsNumber);
        updateCounts();
      }
      closeReview();
    });
    const remove = make('button', 'Kaldır', 'subtle');
    remove.type = 'button';
    remove.setAttribute('aria-label', product.name + ' ürününü kaldır');
    remove.addEventListener('click', () => {
      cart.delete(id);
      closeReview();
      renderCart();
      liveStatus.textContent = product.name + ' sepetten kaldırıldı.';
      orderLines.querySelector('input, a')?.focus();
    });
    row.append(description, quantity, remove);
    return row;
  });

  if (!rows.length) {
    const browse = make('a', 'Ürün seçin');
    browse.href = '#urunler';
    rows.push(make('p', 'Sepetiniz boş.', 'muted'), browse);
  }
  orderLines.replaceChildren(...rows);
  updateCounts();
  orderDetails.hidden = cart.size === 0;
  orderDetails.disabled = cart.size === 0;
}

for (const card of cards) {
  const input = card.querySelector('[data-amount]');
  function changeAmount(delta) {
    input.setCustomValidity('');
    input.value = Math.min(maxQuantity, Math.max(1, (input.valueAsNumber || 0) + delta));
  }
  card.querySelector('[data-less]').addEventListener('click', () => changeAmount(-1));
  card.querySelector('[data-more]').addEventListener('click', () => changeAmount(1));
  input.addEventListener('input', () => input.setCustomValidity(''));
  card.querySelector('[data-add]').addEventListener('click', () => {
    const id = card.dataset.product;
    const count = cart.get(id) || 0;
    input.setCustomValidity('');
    const amount = input.valueAsNumber;
    if (!Number.isInteger(amount) || amount < 1 || count + amount > maxQuantity) {
      input.setCustomValidity('Bir ürün için toplam 1 ile 500 paket arasında seçim yapabilirsiniz.');
      input.reportValidity();
      return;
    }
    if (!count && cart.size >= maxTypes) {
      input.setCustomValidity('Bir talepte en fazla 10 ürün çeşidi seçebilirsiniz.');
      input.reportValidity();
      return;
    }
    cart.set(id, count + amount);
    closeReview();
    renderCart();
    liveStatus.textContent = products.get(id).name + ' sepete eklendi. Toplam ' + (count + amount) + ' paket.';
  });
}

const catalogSearch = document.querySelector('#catalog-search');
let category = 'all';
function filterProducts() {
  const term = (catalogSearch?.value || '').trim().toLocaleLowerCase('tr');
  for (const card of cards) {
    const matches = category === 'all' || category === card.dataset.category || (category === 'new' && card.dataset.new === 'yes');
    card.hidden = !(matches && products.get(card.dataset.product).name.toLocaleLowerCase('tr').includes(term));
  }
  document.querySelector('#no-products').hidden = cards.some(card => !card.hidden);
}
catalogSearch?.addEventListener('input', filterProducts);
for (const filter of filters) {
  filter.addEventListener('click', () => {
    category = filter.dataset.filter;
    for (const button of filters) button.setAttribute('aria-pressed', String(button === filter));
    filterProducts();
  });
}

const districtInput = form.elements.namedItem('district');
const otherDistrict = form.elements.namedItem('otherDistrict');
const phone = form.elements.namedItem('phone');
function syncDistrict() {
  const other = districtInput.value === 'Diğer ilçe';
  document.querySelector('#other-label').hidden = !other;
  const hint = document.querySelector('#delivery-hint');
  hint.hidden = !districtInput.value;
  hint.textContent = other ? 'Bu ilçe için teslimat uygunluğunu WhatsApp’ta görüşelim.'
    : ['Korkuteli', 'Döşemealtı'].includes(districtInput.value) ? 'Bu ilçeye haftada iki gün teslimat yapıyoruz.'
    : 'Bu ilçe teslimat bölgemizde. Teslimat gününü WhatsApp’ta görüşelim.';
  otherDistrict.required = other;
  otherDistrict.disabled = !other;
}
districtInput.addEventListener('change', syncDistrict);
form.addEventListener('input', event => {
  if (event.target === phone) phone.setCustomValidity('');
  if (!review.hidden) closeReview();
});

document.querySelector('#edit-order').addEventListener('click', () => {
  closeReview();
  form.elements.namedItem('business').focus();
});

form.addEventListener('submit', event => {
  if (event.submitter === sendButton && !review.hidden && orderKey.value) {
    // Firebase sürümü: talep doğrudan Hesap Defterim'e yazılır, ardından WhatsApp mesajı gösterilir
    event.preventDefault();
    if (form.getAttribute('aria-busy') === 'true') return;
    form.setAttribute('aria-busy', 'true');
    sendButton.textContent = 'Talep kaydediliyor…';
    const values = new FormData(form), read = key => (values.get(key) || '').trim();
    const digits = read('phone').replace(/\D/g, '');
    window.yhSubmitOrder({
      id: orderKey.value,
      business: read('business'), btype: read('businessType'), contact: read('contact'),
      phone: '+' + (digits.length === 10 ? '90' + digits : /^0\d{10}$/.test(digits) ? '9' + digits : digits),
      district: read('district') === 'Diğer ilçe' ? read('otherDistrict') : read('district'),
      note: read('note'), source: sourceInput.value,
      lines: [...cart].map(([id, count]) => ({ prod: products.get(id).name, qty: count, unit: products.get(id).unit, price: products.get(id).price })),
    }, document.querySelector('#message-preview').textContent);
    return;
  }
  event.preventDefault();
  if (!cart.size) return;
  const values = new FormData(form);
  const read = key => values.get(key).trim();
  const phoneValue = read('phone');
  const digits = phoneValue.replace(/\D/g, '');
  const validPhone = /^(?:90|0)?\d{10}$/.test(digits) || (/^\+[\d\s().-]+$/.test(phoneValue) && /^\d{8,15}$/.test(digits));
  if (!validPhone || !/^\+?[\d\s().-]+$/.test(phoneValue)) {
    phone.setCustomValidity('Geçerli bir iletişim telefonu girin.');
    phone.reportValidity();
    return;
  }
  orderKey.value = crypto.randomUUID();
  const district = read('district') === 'Diğer ilçe' ? read('otherDistrict') : read('district');
  const lines = [...cart].map(([id, count]) => {
    const product = products.get(id);
    return count + ' × ' + product.name + ' (' + product.unit + ')';
  });
  const message = [
    'Merhaba, Yeşil Hat Antalya için sipariş talebim var.',
    'Talep kodu: ' + orderKey.value,
    '',
    ...lines,
    '',
    'İşletme: ' + read('business') + ' (' + read('businessType') + ')',
    'Yetkili: ' + read('contact'),
    'İletişim telefonu: +' + (digits.length === 10 ? '90' + digits : /^0\d{10}$/.test(digits) ? '9' + digits : digits),
    'İlçe: ' + district,
  ];
  const estimate = [...cart].every(([id]) => products.get(id).price > 0) ? [...cart].reduce((t, [id, count]) => t + count * products.get(id).price, 0) : 0;
  if (estimate) message.push('Tahmini tutar: ' + estimate.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺ (bugünün fiyatıyla)');
  if (sourceInput.value) message.push('Kaynak: ' + sourceInput.value);
  if (read('note')) message.push('Not: ' + read('note'));
  document.querySelector('#message-preview').textContent = message.join('\n');
  reviewButton.hidden = true;
  review.hidden = false;
  sendButton.focus();
});

renderCart();
syncDistrict();

window.addEventListener('pageshow', () => {
  form.removeAttribute('aria-busy');
  sendButton.textContent = 'Sipariş talebini kaydet';
  try {
    if (orderKey.value && sessionStorage.getItem('yeşil-hat-son-talep') === orderKey.value) {
      cart.clear();
      form.reset();
      closeReview();
      renderCart();
      syncDistrict();
    }
  } catch {}
});
}
