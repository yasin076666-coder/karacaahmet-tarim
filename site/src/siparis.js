// Sipariş paneli (orijinal sitedeki kod; Firebase sürümünde başlatma fonksiyonuna sarıldı)
function initOrderForm() {
const form = document.querySelector('#order-form');
const orderDetails = document.querySelector('#order-details');
const orderLines = document.querySelector('#order-lines');
const sendButton = document.querySelector('#send-order');
const priceNote = document.querySelector('#price-note');
const liveStatus = document.querySelector('#cart-status');
const orderKey = document.querySelector('#order-key');
const sourceInput = document.querySelector('#order-source');
const cartCount = document.querySelector('#cart-count');
const formCount = document.querySelector('#form-count');
const filters = [...document.querySelectorAll('[data-filter]')];
let cards, products;
function readCards() {   // ürünler sayfadaki kartlardan okunur; canlı katalog gelince yeniden (cloud.js swapCatalog)
  cards = [...document.querySelectorAll('[data-product]')];
  products = new Map(cards.map(card => [card.dataset.product, {
    name: card.querySelector('[data-name]').textContent,
    unit: card.querySelector('[data-unit] span').textContent,
    price: Number(card.dataset.price) || 0,  // talep anındaki paket fiyatı (siparişe kaydedilir)
    out: card.dataset.out === '1',           // bugün tükendi: sepete girmez
  }]));
}
readCards();
const maxTypes = 10;  // firestore.rules ile aynı
const maxQuantity = 500;
const cart = new Map();
const orderPage = !!document.querySelector('[data-page="siparis"]');   // /siparis ekranı
const INFO_KEY = 'yeşil-hat-isletme', LAST_KEY = 'yeşil-hat-son-sepet';   // yalnız bu telefonda (localStorage)
const INFO_FIELDS = ['business', 'contact', 'phone', 'businessType', 'district', 'otherDistrict'];
const load = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const unitName = id => (products.get(id).unit.match(/^\s*1\s+([^\s·]+)/) || [, 'paket'])[1];   // "1 poşet · 10 adet" → poşet
// Bugünün fiyatıyla tahmini tutar (fiyatı olmayan ürün varsa gösterilmez)
function estimate() {
  const items = [...cart];
  return items.length && items.every(([id]) => products.get(id).price > 0) ? items.reduce((t, [id, n]) => t + n * products.get(id).price, 0) : 0;
}

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

let landed = ''; try { landed = sessionStorage.getItem(SRC_KEY) || ''; } catch (e) {}   // rememberSource (cloud.js) girişte yazar
sourceInput.value = landed || (isStandalone() ? 'Uygulama (' + APP_NAME[appPlatform()] + ')' : '');  // ana ekrana eklenen siteden açıldı: hangi cihazda (en çok 20 harf)

try {
  const state = JSON.parse(sessionStorage.getItem('yeşil-hat-sepet') || '[]');
  for (const [id, count] of state) {
    if (products.has(id) && !products.get(id).out && Number.isInteger(count) && count > 0 && count <= maxQuantity && cart.size < maxTypes) {
      cart.set(id, count);
    }
  }
} catch {
  // The current page still works when browser storage is unavailable.
}

function closeReview() { orderKey.value = ''; }
function setCount(id, count) {   // sepet miktarını doğrudan ayarla (0 = çıkar)
  if (count <= 0 || products.get(id).out) cart.delete(id);
  else if (cart.has(id) || cart.size < maxTypes) cart.set(id, Math.min(maxQuantity, count));
  else { liveStatus.textContent = 'Bir talepte en fazla ' + maxTypes + ' ürün çeşidi seçebilirsiniz.'; return; }
  closeReview(); renderCart();
}

function updateCounts() {
  cartCount.hidden = cart.size === 0;
  cartCount.textContent = cart.size;
  const total = [...cart.values()].reduce((sum, count) => sum + count, 0);
  const sum = estimate();
  formCount.textContent = cart.size ? cart.size + ' ürün çeşidi · ' + total + ' paket' + (sum ? ' · ' + tl(sum) : '') : '';
  const cbar = document.querySelector('[data-cart-link]');
  if (cbar) cbar.hidden = cart.size === 0;   // sepet boşken alttaki çubuk görünmez
  const bar = document.querySelector('[data-cart-link] .cb-total');   // alttaki sabit çubuk
  if (bar) {
    bar.textContent = cart.size ? (sum ? tl(sum) : total + ' paket') : 'Sepet';
    document.querySelector('[data-cb-sub]').textContent = cart.size ? total + ' paket · ' + deliveryWhen() : '';
    document.querySelector('[data-cb-go]').textContent = quickSend() ? 'Siparişi gönder' : 'Devam et';
  }
  for (const card of cards) {
    const id = card.dataset.product, count = cart.get(id) || 0, product = products.get(id);
    const button = card.querySelector('[data-add]');
    const shortcut = card.querySelector('[data-added]');
    card.classList.toggle('in-cart', count > 0);
    if (count) card.querySelector('[data-amount]').value = count;   // sepetteyken kart −/+ sepeti değiştirir
    const presets = [...card.querySelectorAll('[data-preset]')];   // öne çıkan ürün: hazır poşet düğmeleri
    if (presets.length) {
      presets.forEach(b => b.classList.toggle('on', Number(b.dataset.preset) === count));
      if (count && !presets.some(b => Number(b.dataset.preset) === count)) card.querySelector('.feat-custom').hidden = false;
      const per = Number((product.unit.match(/(\d+)\s*adet/i) || [])[1]);
      card.querySelector('[data-sum]').innerHTML = count ? '<span>' + count + ' ' + unitName(id) + (per > 1 ? ' · ' + count * per + ' adet' : '') + '</span>' + (product.price > 0 ? '<b>' + tl(count * product.price) + '</b>' : '') : product.out ? 'Bugün tükendi' : 'Poşet sayısını seçin';
    }
    button.hidden = count > 0;
    shortcut.hidden = !count;
    shortcut.textContent = orderPage ? 'Sepette ' + count + ' ' + unitName(id) + (product.price > 0 ? ' · ' + tl(count * product.price) : '')
      : count + ' ' + unitName(id) + (product.price > 0 ? ' · ' + tl(count * product.price) : '') + ' sepette · Siparişi tamamla ›';
    button.setAttribute('aria-label', product.name + (product.out ? ' bugün tükendi' : ' ekle' + (count ? ', sepette ' + count + ' paket' : '')));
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
    description.append(make('strong', product.name), make('small', product.unit + (product.price > 0 ? ' · ' + tl(product.price) : ''), 'muted'));
    const stepper = make('div', '', 'stepper');
    const less = make('button', count > 1 ? '−' : '×'); less.type = 'button';
    less.setAttribute('aria-label', count > 1 ? product.name + ' miktarını azalt' : product.name + ' ürününü kaldır');
    const quantity = make('input');
    quantity.type = 'number'; quantity.inputMode = 'numeric'; quantity.name = 'qty:' + id;
    quantity.min = '1'; quantity.max = maxQuantity; quantity.step = '1'; quantity.required = true; quantity.value = count;
    quantity.setAttribute('aria-label', product.name + ' paket miktarı');
    const more = make('button', '+'); more.type = 'button'; more.setAttribute('aria-label', product.name + ' miktarını artır');
    less.addEventListener('click', () => { setCount(id, count - 1); liveStatus.textContent = count > 1 ? product.name + ': ' + (count - 1) + ' paket' : product.name + ' sepetten kaldırıldı.'; });
    more.addEventListener('click', () => { setCount(id, count + 1); liveStatus.textContent = product.name + ': ' + (count + 1) + ' paket'; });
    quantity.addEventListener('change', () => { if (quantity.validity.valid) setCount(id, quantity.valueAsNumber); else quantity.reportValidity(); });
    stepper.append(less, quantity, more);
    const price = make('span', product.price > 0 ? tl(count * product.price) : '', 'line-total');
    row.append(description, stepper, price);
    return row;
  });

  if (rows.length) {
    const sum = estimate();
    if (sum) { const t = make('div', '', 'cart-total'); t.append(make('span', 'Tahmini tutar'), make('strong', tl(sum)), make('small', 'Bugünün fiyatıyla; kesin tutar teslimatta.', 'muted')); rows.push(t); }
  } else {
    const last = (load(LAST_KEY) || []).filter(([id, n]) => products.has(id) && !products.get(id).out && Number.isInteger(n) && n > 0 && n <= maxQuantity).slice(0, maxTypes);
    if (last.length) {   // geçen siparişi tek dokunuşla tekrarla
      const again = make('button', '', 'button wide repeat');
      again.type = 'button';
      again.append(make('span', 'Geçen siparişi tekrarla'), make('small', last.map(([id, n]) => n + ' ' + unitName(id) + ' ' + products.get(id).name).join(', ')));
      again.addEventListener('click', () => { for (const [id, n] of last) cart.set(id, n); renderCart(); liveStatus.textContent = 'Geçen sipariş sepete eklendi.'; form.querySelector('#send-order').scrollIntoView({ block: 'center' }); });
      rows.push(again);
    }
    const browse = make('a', 'Ürün seçin');
    browse.href = '#urunler';
    rows.push(make('p', 'Sepetiniz boş.', 'muted'), browse);
  }
  orderLines.textContent = '';   // replaceChildren: iOS 14 öncesinde yok
  orderLines.append(...rows);
  orderLines.classList.toggle('empty', cart.size === 0);
  updateCounts();
  orderDetails.hidden = cart.size === 0;
  orderDetails.disabled = cart.size === 0;
}

function bindCards() {
for (const card of cards) {
  const input = card.querySelector('[data-amount]');
  function changeAmount(delta) {
    input.setCustomValidity('');
    const id = card.dataset.product;
    if (cart.has(id)) return setCount(id, cart.get(id) + delta);   // sepetteyse doğrudan sepeti değiştir
    input.value = Math.min(maxQuantity, Math.max(1, (input.valueAsNumber || 0) + delta));
  }
  card.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => { setCount(card.dataset.product, Number(b.dataset.preset)); liveStatus.textContent = products.get(card.dataset.product).name + ': ' + b.dataset.preset + ' poşet'; }));
  if (card.querySelector('[data-custom]')) card.querySelector('[data-custom]').addEventListener('click', () => { const c = card.querySelector('.feat-custom'); c.hidden = false; c.querySelector('input').focus(); });
  card.querySelector('[data-less]').addEventListener('click', () => changeAmount(-1));
  card.querySelector('[data-more]').addEventListener('click', () => changeAmount(1));
  input.addEventListener('input', () => input.setCustomValidity(''));
  input.addEventListener('change', () => { const id = card.dataset.product; if (cart.has(id) && Number.isInteger(input.valueAsNumber)) setCount(id, input.valueAsNumber); });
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
    input.value = count + amount;
    liveStatus.textContent = products.get(id).name + ' sepete eklendi. Toplam ' + (count + amount) + ' paket.';
  });
}
}
bindCards();

const catalogSearch = document.querySelector('#catalog-search');
let category = 'all';
function filterProducts() {
  const term = (catalogSearch && catalogSearch.value || '').trim().toLocaleLowerCase('tr');
  for (const card of cards) {
    const matches = category === 'all' || category === card.dataset.category || (category === 'new' && card.dataset.new === 'yes');
    card.hidden = !(matches && products.get(card.dataset.product).name.toLocaleLowerCase('tr').includes(term));
  }
  document.querySelector('#no-products').hidden = cards.some(card => !card.hidden);
}
if (catalogSearch) catalogSearch.addEventListener('input', filterProducts);
for (const filter of filters) {
  filter.addEventListener('click', () => {
    category = filter.dataset.filter;
    for (const button of filters) button.setAttribute('aria-pressed', String(button === filter));
    filterProducts();
  });
}

// 16.00 kuralı, cumartesi ve tatil günleri: deliveryFrom (pages.js; defterdeki deliveryDay ile aynı kural)
function deliveryDate() { return deliveryFrom(new Date()).day; }
// "bugün akşam", "yarın akşam", "pazartesi akşamı"; tatil yüzünden kaydıysa tarihle ("11 Mart Perşembe akşamı", short: "11 Mart akşamı")
function deliveryWhen(short) {
  const now = new Date(), r = deliveryFrom(now), day = r.day, eve = r.half ? '' : ' akşam';
  const diff = Math.round((new Date(day.toDateString()) - new Date(now.toDateString())) / 864e5);
  if (r.why || diff > 6) return (short ? dayMonth(day) : dayLong(day)) + (r.half ? '' : ' akşamı');
  return diff === 0 ? 'bugün' + eve : diff === 1 ? 'yarın' + eve : DAYS_TR[day.getDay()].toLocaleLowerCase('tr') + (r.half ? '' : ' akşamı');
}
const holidayNote = () => { const why = deliveryFrom(new Date()).why; return why ? ' (' + why + ' nedeniyle)' : ''; };
const cutoffNow = document.querySelector('[data-cutoff-now]');
const whenEl = document.querySelector('[data-when]');
function syncWhen() {
  if (cutoffNow) { cutoffNow.textContent = 'Şimdi verirseniz ' + deliveryWhen() + ' teslim' + holidayNote() + '.'; cutoffNow.hidden = false; }
  if (whenEl) { const w = deliveryWhen(true); whenEl.textContent = w[0].toLocaleUpperCase('tr') + w.slice(1) + ' teslim'; }
}
syncWhen();
const districtInput = form.elements.namedItem('district');
const otherDistrict = form.elements.namedItem('otherDistrict');
const phone = form.elements.namedItem('phone');
// Talep kodu (UUID v4). crypto.randomUUID iOS 15.4 / Chrome 92 öncesinde yok: aynı biçim getRandomValues ile
function newOrderId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;   // sürüm 4, RFC 4122 varyantı
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}
const FAR_DISTRICT = { Korkuteli: 'Korkuteli’ye', Döşemealtı: 'Döşemealtı’na' };   // sevkiyat günlü ilçeler (ek ilçeye göre değişir)
function syncDistrict() {
  const other = districtInput.value === 'Diğer ilçe';
  document.querySelector('#other-label').hidden = !other;
  const hint = document.querySelector('#delivery-hint');
  hint.hidden = !districtInput.value;
  hint.textContent = other ? 'Bu ilçe için teslimat uygunluğunu WhatsApp’ta görüşelim.'
    : FAR_DISTRICT[districtInput.value] ? FAR_DISTRICT[districtInput.value] + ' sevkiyat gününü size ayrıca bildireceğiz.'
    : 'Şimdi verirseniz ' + deliveryWhen() + ' teslim edilir' + holidayNote() + '.';
  otherDistrict.required = other;
  otherDistrict.disabled = !other;
}
districtInput.addEventListener('change', syncDistrict);
// Haftalık düzenli sipariş: açılınca teslim gününü önerir; kapalıyken günler gönderilmez (fieldset disabled)
const weeklyOn = document.querySelector('#weekly-on'), wkDays = document.querySelector('#wk-days'), wkErr = document.querySelector('#wk-err');
weeklyOn.addEventListener('change', () => {
  wkDays.hidden = wkDays.disabled = !weeklyOn.checked;
  wkErr.hidden = true;
  const first = wkDays.querySelector('input[value="' + deliveryDate().getDay() + '"]');
  if (weeklyOn.checked && !wkDays.querySelector('input:checked') && first) first.checked = true;
});
wkDays.addEventListener('change', () => { wkErr.hidden = true; });
form.addEventListener('input', event => {
  if (event.target === phone) phone.setCustomValidity('');
});

// Kayıtlı işletme bilgileri: form yerine kısa özet, "Düzenle" ile açılır
function quickSend() { const el = document.querySelector('#saved-info'); return !!(el && !el.hidden && cart.size); }
const savedInfo = document.querySelector('#saved-info'), infoFields = document.querySelector('#info-fields');
function showSaved(on) {
  savedInfo.hidden = !on; infoFields.hidden = on;
  if (on) {
    const v = k => form.elements.namedItem(k).value;
    document.querySelector('#saved-name').textContent = v('business');
    document.querySelector('#saved-meta').textContent = [v('contact'), v('phone'), v('district') === 'Diğer ilçe' ? v('otherDistrict') : v('district')].filter(Boolean).join(' · ');
  }
}
{
  const info = load(INFO_KEY);
  if (info && typeof info === 'object') {
    for (const k of INFO_FIELDS) if (typeof info[k] === 'string') form.elements.namedItem(k).value = info[k].slice(0, 100);
    syncDistrict();
    showSaved(INFO_FIELDS.slice(0, 5).every(k => form.elements.namedItem(k).value));
  }
}
document.querySelector('#edit-info').addEventListener('click', () => { showSaved(false); form.elements.namedItem('business').focus(); });

// Tek adım: doğrula → talebi Hesap Defterim'e kaydet → onay sayfasında WhatsApp mesajı
function sendOrder(message) {
    const values = new FormData(form), read = key => (values.get(key) || '').trim();
    const digits = read('phone').replace(/\D/g, '');
    try {   // sonraki sipariş için yalnızca bu telefonda hatırla
      localStorage.setItem(INFO_KEY, JSON.stringify(Object.fromEntries(INFO_FIELDS.map(k => [k, read(k)]))));
      localStorage.setItem(LAST_KEY, JSON.stringify([...cart]));
    } catch {}
    window.yhSubmitOrder({
      id: orderKey.value,
      business: read('business'), btype: read('businessType'), contact: read('contact'),
      phone: '+' + (digits.length === 10 ? '90' + digits : /^0\d{10}$/.test(digits) ? '9' + digits : digits),
      district: read('district') === 'Diğer ilçe' ? read('otherDistrict') : read('district'),
      note: read('note'), source: sourceInput.value,
      weekly: values.getAll('weekly').map(Number),
      lines: [...cart].map(([id, count]) => ({ prod: products.get(id).name, qty: count, unit: products.get(id).unit, price: products.get(id).price })),
      cart: [...cart],   // yalnızca bu telefondaki "Siparişlerim" listesi için (Firestore'a gitmez)
    }, message);
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!cart.size || form.getAttribute('aria-busy') === 'true') return;
  if (form.elements.namedItem('website').value) return;   // bot tuzağı: insanlar bu gizli alanı görmez, otomatik doldurucular doldurur
  const values = new FormData(form);
  const read = key => values.get(key).trim();
  const phoneValue = read('phone');
  const digits = phoneValue.replace(/\D/g, '');
  const validPhone = /^(?:90|0)?\d{10}$/.test(digits) || (/^\+[\d\s().-]+$/.test(phoneValue) && /^\d{8,15}$/.test(digits));
  if (!validPhone || !/^\+?[\d\s().-]+$/.test(phoneValue)) {
    showSaved(false);
    phone.setCustomValidity('Geçerli bir iletişim telefonu girin.');
    phone.reportValidity();
    return;
  }
  const weekly = values.getAll('weekly').map(Number);   // sayfadaki sırayla: pazartesiden pazara
  if (weeklyOn.checked && !weekly.length) { wkErr.hidden = false; wkDays.querySelector('input').focus(); return; }
  // Sayfa uzun süre açık kaldıysa fiyat yeniden alınır (cloud.js); değiştiyse müşteri yeni tutarı görüp yeniden gönderir
  const was = [...cart].map(([id]) => ({ id, name: products.get(id).name, price: products.get(id).price }));
  priceNote.hidden = true;
  form.setAttribute('aria-busy', 'true');
  sendButton.querySelector('span').textContent = 'Talep kaydediliyor…';
  if (window.yhFreshPrices) await window.yhFreshPrices(4000);
  const changed = was.filter(w => !cart.has(w.id) || products.get(w.id).price !== w.price);   // beklerken açılıştaki katalog da gelmiş olabilir
  if (changed.length) {
    form.removeAttribute('aria-busy');
    sendButton.querySelector('span').textContent = 'Siparişi gönder';
    priceNote.textContent = 'Fiyat güncellendi: ' + changed.map(w => w.name + (cart.has(w.id) ? ' ' + tl(products.get(w.id).price) + (w.price > 0 ? ' (önceki ' + tl(w.price) + ')' : '') : ' sepetten çıktı')).join(', ') + '. Tutarı kontrol edip siparişi yeniden gönderin.';
    priceNote.hidden = false;
    priceNote.scrollIntoView({ block: 'center' });
    return;
  }
  orderKey.value = newOrderId();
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
  const sum = estimate();
  if (sum) message.push('Tahmini tutar: ' + sum.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺ (bugünün fiyatıyla)');
  if (sourceInput.value) message.push('Kaynak: ' + sourceInput.value);
  if (read('note')) message.push('Not: ' + read('note'));
  if (weekly.length) message.push('Düzenli sipariş: her hafta ' + weekly.map(d => DAYS_TR[d]).join(', '));
  sendOrder(message.join('\n'));
});
// Gizli (kayıtlı bilgi) alan geçersizse formu açıp hatayı göster
form.addEventListener('invalid', () => showSaved(false), true);

renderCart();
syncDistrict();
// Alttaki çubuk: bilgiler kayıtlıysa doğrudan gönderir, değilse forma götürür
if (document.querySelector('[data-cart-link]')) document.querySelector('[data-cart-link]').addEventListener('click', event => {
  if (quickSend()) { event.preventDefault(); form.requestSubmit ? form.requestSubmit(sendButton) : sendButton.click(); }   // requestSubmit: iOS 16 öncesinde yok
});
if (document.querySelector('[data-rules]')) document.querySelector('[data-rules]').addEventListener('click', () => { const n = document.querySelector('#cutoff-note'); n.hidden = !n.hidden; });
// /siparis: form ekrandayken alttaki "Siparişi tamamla" çubuğu gizlenir (gönder düğmesinin üstüne binmesin)
if (orderPage && 'IntersectionObserver' in window) {
  const bar = document.querySelector('.checkout-bar');
  new IntersectionObserver(([e]) => bar.classList.toggle('at-form', e.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe(form.querySelector('#order-details'));
}

// Poşet hesaplayıcı: günlük porsiyon × 7 ÷ (marul başına porsiyon) ÷ poşetteki adet
function bindNeed() {
const need = document.querySelector('[data-need]');
if (need) {
  const id = need.dataset.need, inp = need.querySelector('[data-need-in]'), out = need.querySelector('[data-need-out]'), add = need.querySelector('[data-need-add]');
  const per = Number(((products.get(id) && products.get(id).unit.match(/(\d+)\s*adet/i)) || [])[1]) || 10, perHead = Number(need.dataset.perHead) || 12;
  let n = 0;
  inp.addEventListener('input', () => {
    const daily = Math.min(5000, Math.max(0, Number(inp.value) || 0));
    n = daily ? Math.max(1, Math.ceil(daily * 7 / perHead / per)) : 0;
    out.textContent = n ? `Haftada yaklaşık ${n} ${unitName(id)} (günde ~${Math.ceil(daily / perHead)} adet marul). Teslimat sıklığınıza göre bölebilirsiniz.` : 'Sayıyı yazın, haftalık poşet ihtiyacınızı hesaplayalım.';
    add.hidden = !n; add.textContent = `Sepete ${n} ${unitName(id)} ekle`;
  });
  add.addEventListener('click', () => { if (n) { setCount(id, n); liveStatus.textContent = products.get(id).name + ': ' + n + ' ' + unitName(id); } });
}
}
bindNeed();
// Canlı katalog ürün bölümünü yeniledi: kartları yeniden bağla, sepet aynen kalır (katalogdan çıkan ürün düşer), fiyatlar güncellenir
// Tatil bilgisi geldi ya da değişti (cloud.js showTatil): teslim günü yazıları yeniden
window.yhWhenChanged = () => { syncWhen(); syncDistrict(); updateCounts(); };
window.yhProductsChanged = () => {
  readCards(); bindCards(); bindNeed();
  for (const id of [...cart.keys()]) if (!products.has(id) || products.get(id).out) cart.delete(id);   // katalogdan çıkan ya da bugün tükenen düşer
  renderCart();
};

window.addEventListener('pageshow', () => {
  form.removeAttribute('aria-busy');
  sendButton.querySelector('span').textContent = 'Siparişi gönder';
  try {
    if (orderKey.value && sessionStorage.getItem('yeşil-hat-son-talep') === orderKey.value) {
      cart.clear();
      closeReview();
      renderCart();
    }
  } catch {}
});
}
