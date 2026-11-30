// Firebase sürümü: katalog Firestore'dan okunur, sipariş talebi doğrudan Hesap Defterim'e yazılır.
// Sunucu yok: sayfalar pages.js şablonlarından tarayıcıda üretilir (yayın öncesi de hazır HTML olarak üretilir).
const YH = {
  project: 'karacaahmet-tarim',
  key: 'AIzaSyANOVIiEtQ4B34K1evdVpae6c5Q9wkXegk',  // Firebase web anahtarı (gizli değil; erişimi firestore.rules belirler)
  owner: '9nEdBlMgTzZsxMF628YBvcPSX072',           // siparişlerin düştüğü Hesap Defterim hesabı
  base: window.YH_FIRESTORE || 'https://firestore.googleapis.com',
  ntfy: 'yesilhat-5qt9wradrqn1',  // telefon bildirimi konusu (ntfy uygulaması); içine müşteri bilgisi yazılmaz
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
// Şablonun beklediği biçim: etkin ürünler, kategori adı eklenmiş, yeni ürünler önce
function storefrontData(c) {
  const cats = new Map(c.categories.map(x => [x.id, x.name]));
  const products = c.products.filter(p => p.active !== false && p.active !== 0 && cats.has(p.category_id))
    .map(p => ({ ...p, category: cats.get(p.category_id), priceDate: c.priceDate }))
    .sort((a, b) => (b.is_new ? 1 : 0) - (a.is_new ? 1 : 0) || a.name.localeCompare(b.name, 'tr'));
  return { categories: [...c.categories].sort((a, b) => a.name.localeCompare(b.name, 'tr')), products,
    campaigns: c.campaigns.filter(x => x.active !== false && x.active !== 0), canManage: false, chat: whatsapp(null, contactMessage) };
}
function showPage(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  document.title = doc.title;
  document.body.innerHTML = doc.body.innerHTML;
}

// Sipariş: yalnız yeni belge olarak eklenir (var olanın üzerine yazılamaz). Kural tarafı alanları ve uzunlukları doğrular.
async function saveOrder(order) {
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const data = { id: order.id, date: today, business: order.business, btype: order.btype, contact: order.contact, phone: order.phone,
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
// Defter sahibinin telefonlarına ntfy ile "yeni sipariş" bildirimi. Konu herkese açık bir serviste: yalnızca haber verilir, ayrıntı defterde.
function notifyPhones() {
  fetch('https://ntfy.sh/', { method: 'POST', keepalive: true, body: JSON.stringify({ topic: YH.ntfy, title: 'Yeşil Hat: yeni sipariş', message: 'Siteden yeni sipariş geldi. Ayrıntılar Hesap Defterim’de, Sipariş sekmesinde.',
    tags: ['shopping_cart'], priority: 4, click: 'https://karacaahmet-tarim.web.app/#siparis' }) }).catch(() => {});
}
window.yhSubmitOrder = async (order, message) => {
  let saved = true;
  try { if (await saveOrder(order) === 'saved') notifyPhones(); } catch (e) { saved = false; console.error('Sipariş kaydedilemedi:', e.message); }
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

(async function boot() {
  if (document.querySelector('#copy-text')) return initContact();
  if (!document.querySelector('#order-form')) return;
  const live = await loadCatalog();
  if (live && JSON.stringify(live) !== JSON.stringify({ ...YH_DEFAULT_CATALOG, priceDate: '' })) showPage(renderStorefront(storefrontData(live)));
  initOrderForm();
})();
