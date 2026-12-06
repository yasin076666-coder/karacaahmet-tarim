// Firebase sürümü: katalog Firestore'dan okunur, sipariş talebi doğrudan Hesap Defterim'e yazılır.
// Sunucu yok: sayfalar pages.js şablonlarından tarayıcıda üretilir (yayın öncesi de hazır HTML olarak üretilir).
const YH = {
  project: 'karacaahmet-tarim',
  key: 'AIzaSyANOVIiEtQ4B34K1evdVpae6c5Q9wkXegk',  // Firebase web anahtarı (gizli değil; erişimi firestore.rules belirler)
  owner: '9nEdBlMgTzZsxMF628YBvcPSX072',           // siparişlerin düştüğü Hesap Defterim hesabı
  base: window.YH_FIRESTORE || 'https://firestore.googleapis.com',
};
const YH_DOCS = `/v1/projects/${YH.project}/databases/(default)/documents`;

// Firestore REST değer biçimi
function fsEnc(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsEnc) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fsEnc(x)])) } };
}
function fsDec(v) {
  const [t, x] = Object.entries(v)[0];
  if (t === 'mapValue') return Object.fromEntries(Object.entries(x.fields || {}).map(([k, y]) => [k, fsDec(y)]));
  if (t === 'arrayValue') return (x.values || []).map(fsDec);
  if (t === 'integerValue') return Number(x);
  if (t === 'nullValue') return null;
  return x;
}

// Katalog: site/catalog belgesi (herkes okur, yalnız defter sahibi yazar). Gelmezse yayındaki hazır katalog kalır.
async function loadCatalog() {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch(`${YH.base}${YH_DOCS}/site/catalog?key=${YH.key}`, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok) return null;
    const f = (await res.json()).fields || {};
    return { categories: f.categories ? fsDec(f.categories) : [], products: f.products ? fsDec(f.products) : [], campaigns: f.campaigns ? fsDec(f.campaigns) : [], priceDate: f.priceDate ? fsDec(f.priceDate) : '' };
  } catch (e) { return null; }
}
// Şablonun beklediği biçim: etkin ürünler (katalog sırasıyla), kategori adı eklenmiş
function storefrontData(c) {
  const cats = new Map(c.categories.map(x => [x.id, x.name]));
  const products = c.products.filter(p => p.active !== false && p.active !== 0 && cats.has(p.category_id))
    .map(p => ({ ...p, category: cats.get(p.category_id), priceDate: c.priceDate }));
  const featured = (products.find(p => p.featured) || products[0] || {}).id;   // öne çıkan: işaretli ya da katalogdaki ilk etkin ürün
  return { featured, categories: [...c.categories].sort((a, b) => a.name.localeCompare(b.name, 'tr')), products,
    campaigns: c.campaigns.filter(x => x.active !== false && x.active !== 0), canManage: false, chat: whatsapp(null, contactMessage) };
}
function showPage(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  document.title = doc.title;
  document.body.className = doc.body.className;
  document.body.innerHTML = doc.body.innerHTML;
}

// Sipariş: yalnız yeni belge olarak eklenir (var olanın üzerine yazılamaz). Kural tarafı alanları ve uzunlukları doğrular.
async function saveOrder(order) {
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const time = new Date().toTimeString().slice(0, 5);   // 16.00 kuralı: aynı gün / ertesi gün teslimat
  const data = { id: order.id, date: today, time, business: order.business, btype: order.btype, contact: order.contact, phone: order.phone,
    district: order.district, source: order.source, note: order.note, lines: order.lines, state: 'yeni', saleId: '', customer: '' };
  const name = `projects/${YH.project}/databases/(default)/documents/users/${YH.owner}/orders/${order.id}`;
  const res = await fetch(`${YH.base}${YH_DOCS}:commit?key=${YH.key}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes: [{
      update: { name, fields: { ownerUid: fsEnc(YH.owner), data: fsEnc(data) } },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
      currentDocument: { exists: false },
    }] }),
  });
  if (res.ok) return 'saved';
  const err = await res.json().catch(() => ({}));
  if (res.status === 409 || /ALREADY_EXISTS|FAILED_PRECONDITION/.test(JSON.stringify(err))) return 'exists'; // aynı talep kodu: zaten kayıtlı
  throw new Error((err.error && err.error.message) || 'HTTP ' + res.status);
}
// ---------- Siparişlerim: liste bu telefonda, durum orderStatus/{kod} belgesinden (yalnızca kodu bilen okur) ----------
const MY_KEY = 'yeşil-hat-siparislerim';
const myOrders = () => { try { const l = JSON.parse(localStorage.getItem(MY_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
function rememberOrder(o) {
  const now = new Date(), total = o.lines.every(l => l.price > 0) ? o.lines.reduce((t, l) => t + l.qty * l.price, 0) : 0;
  const entry = { id: o.id, at: now.toISOString(), business: o.business, lines: o.lines.map(({ prod, qty, unit }) => ({ prod, qty, unit })), cart: o.cart || [], total };
  try { localStorage.setItem(MY_KEY, JSON.stringify([entry, ...myOrders().filter(x => x.id !== o.id)].slice(0, 30))); } catch (e) {}
}
async function orderState(id) {
  try {
    const res = await fetch(`${YH.base}${YH_DOCS}/orderStatus/${id}?key=${YH.key}`, { cache: 'no-store' });
    if (!res.ok) return 'yeni';
    return fsDec((await res.json()).fields.state) || 'yeni';
  } catch (e) { return ''; }
}
const STATE_TR = { yeni: 'Alındı', hazir: 'Hazırlanıyor', teslim: 'Teslim edildi', iptal: 'İptal edildi', '': 'Durum alınamadı' };
async function renderMine() {
  const box = document.querySelector('#my-orders'), list = myOrders();
  if (!list.length) { box.innerHTML = '<div class="mo-card"><p class="muted">Bu telefondan henüz sipariş verilmedi.</p><a class="button primary" href="/siparis">Sipariş ver</a></div>'; return; }
  const states = await Promise.all(list.map(o => orderState(o.id)));
  box.innerHTML = list.map((o, i) => {
    const d = new Date(o.at), when = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' · ' + d.toTimeString().slice(0, 5);
    const lines = o.lines.map(l => `${l.qty} ${escapeHtml((String(l.unit).match(/^\s*1\s+([^\s·]+)/) || [, '×'])[1])} ${escapeHtml(l.prod)}`).join(', ');
    return `<article class="mo-card"><div class="mo-top"><b>${escapeHtml(when)}</b><span class="mo-state s-${states[i] || 'x'}">${STATE_TR[states[i]] || STATE_TR.yeni}</span></div>
      <p class="mo-lines">${lines}</p><div class="mo-foot"><strong>${o.total ? tl(o.total) : ''}</strong>${o.cart.length ? `<button type="button" class="mo-again" data-again="${i}">Tekrar sipariş ver</button>` : ''}</div></article>`;
  }).join('');
  box.querySelectorAll('[data-again]').forEach(b => b.addEventListener('click', () => {
    try { sessionStorage.setItem('yeşil-hat-sepet', JSON.stringify(list[Number(b.dataset.again)].cart)); } catch (e) {}
    location.href = '/siparis';
  }));
}

window.yhSubmitOrder = async (order, message) => {
  let saved = true;
  try { await saveOrder(order); } catch (e) { saved = false; console.error('Sipariş kaydedilemedi:', e.message); }
  if (saved) rememberOrder(order);
  // Kayıt başarısız olsa da müşteri WhatsApp mesajıyla talebini iletebilir (defterde "yapıştır" ile eklenir)
  showPage(contactPage(null, message, saved ? order.id : ''));
  if (!saved) document.querySelector('.contact-card h1').textContent = 'Talebinizi WhatsApp’tan iletin';
  if (!saved) document.querySelector('.contact-card > p').textContent = 'Talebiniz şu anda kaydedilemedi. Lütfen aşağıdaki mesajı WhatsApp’tan gönderin; siparişiniz bize ulaşır.';
  initContact();
  window.scrollTo(0, 0);
};

// İletişim / onay sayfası: kopyala düğmesi ve sepet temizliği (orijinal iletisim.js)
function initContact() {
  const code = document.querySelector('[data-saved]').dataset.saved;
  if (code) { try { sessionStorage.removeItem('yeşil-hat-sepet'); sessionStorage.setItem('yeşil-hat-son-talep', code); } catch (e) {} }
  document.querySelector('#copy-text').addEventListener('click', async () => {
    const field = document.querySelector('#contact-text'), status = document.querySelector('#copy-status');
    try { await navigator.clipboard.writeText(field.value); status.textContent = 'Mesaj kopyalandı.'; }
    catch (e) { field.focus(); field.select(); status.textContent = 'Mesaj seçildi. Kopyala seçeneğine dokunun.'; }
  });
}

// Eski adres (web.app / firebaseapp.com) → yesilhatantalya.com.tr, aynı sayfa ve parametrelerle (eski karekodlar da yeni adrese gider).
// Yeni adres yanıt vermiyorsa (alan adı/sertifika henüz hazır değilse) yönlendirmez; site eski adreste çalışmaya devam eder.
const YH_DOMAIN = 'https://yesilhatantalya.com.tr';
function yhMoveTarget(loc) {
  return /(^|\.)yesilhat-antalya\.(web\.app|firebaseapp\.com)$/.test(loc.hostname) ? YH_DOMAIN + loc.pathname + loc.search + loc.hash : null;
}
(function yhMove() {
  const to = yhMoveTarget(location); if (!to) return;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 3000);
  fetch(YH_DOMAIN + '/img/favicon.png', { mode: 'no-cors', cache: 'no-store', signal: ctl.signal })
    .then(() => { clearTimeout(t); location.replace(to); }, () => clearTimeout(t));
})();

(async function boot() {
  if (document.querySelector('#copy-text')) return initContact();
  if (document.querySelector('[data-page="siparislerim"]')) return renderMine();
  const home = document.querySelector('[data-page="home"]');
  if (!document.querySelector('#order-form') && !home) return;
  const live = await loadCatalog();
  const render = document.querySelector('[data-page="siparis"]') ? renderOrderPage : renderStorefront;   // /siparis ya da ana sayfa
  if (live && JSON.stringify(live) !== JSON.stringify({ ...YH_DEFAULT_CATALOG, priceDate: '' })) showPage(render(storefrontData(live)));
  if (document.querySelector('#order-form')) initOrderForm();
})();
