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
// Sayfa beklemez (form hemen çalışır), bu yüzden yavaş internette de 8 sn'ye kadar beklenir.
async function loadCatalog(ms = 8000) {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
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
// Telefonda son katalog: bugün alındıysa olduğu gibi; daha eskiyse fiyatsız ve kampanyasız (eski fiyat/kampanya görünmesin)
const CAT_KEY = 'yeşil-hat-katalog';
const localDay = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
function cachedCatalog() {
  try {
    const c = JSON.parse(localStorage.getItem(CAT_KEY) || 'null');
    if (!c || !c.catalog || !Array.isArray(c.catalog.products) || !Array.isArray(c.catalog.categories)) return null;
    return c.day === localDay() ? c.catalog : { ...c.catalog, campaigns: [], products: c.catalog.products.map(p => ({ ...p, price: 0 })) };
  } catch (e) { return null; }
}
// Ayrı belgedeki ürün fotoğrafları (site/foto-<ürün>): yalnız sayfada gösterilen ürünlerinki, sayfa açıkken bir kez indirilir
// shortcut: fotoğraf telefonda saklanmaz, her ziyarette iner; fotoğraflı ürün çoğalırsa localStorage'a al
const photos = {};
function yhPhotos() {
  for (const el of document.querySelectorAll('img[data-foto]')) {
    const ref = el.dataset.foto;
    photos[ref] = photos[ref] || fetch(`${YH.base}${YH_DOCS}/site/foto-${encodeURIComponent(ref.split(':')[1])}?key=${YH.key}`)
      .then(r => r.ok ? r.json() : null).then(d => (d && d.fields && d.fields.data && d.fields.data.stringValue) || '', () => '');
    photos[ref].then(src => { if (/^data:image\//.test(src)) el.src = src; });
  }
}
// Yalnız ürün bölümünü (#katalog) yeniler: form, sepet, yazılanlar yerinde kalır; açık miktar kutusu, hesaplayıcı,
// odak ve kaydırma konumu korunur. Sipariş formu varsa kartlar yeniden bağlanır (siparis.js yhProductsChanged).
function swapCatalog(html) {
  const now = document.querySelector('#katalog'), next = new DOMParser().parseFromString(html, 'text/html').querySelector('#katalog');
  if (!now || !next) { showPage(html); return yhPhotos(); }
  const key = el => el.dataset.need ? 'need' : 'product';   // ürün kartı (data-product) ya da hesaplayıcı (data-need)
  const keep = [...now.querySelectorAll('[data-product], [data-need]')].map(el => {
    const field = el.querySelector('[data-amount], [data-need-in]'), custom = el.querySelector('.feat-custom');
    return { k: key(el), id: el.dataset[key(el)], value: field && field.value, focused: !!field && field === document.activeElement, open: el.open, custom: !!custom && !custom.hidden };
  });
  // Ekrandaki ilk ürün kartı ya da katalogun altındaki ilk öğe yerinde kalsın (iPhone Safari kaydırmayı kendisi sabitlemez;
  // sabitleyen tarayıcıda kayma 0 ölçülür). Sayfanın en üstündeyken sabitlenmez: yeni kampanya bandı görünsün.
  const after = []; for (let el = now.nextElementSibling; el; el = el.nextElementSibling) after.push(el);
  const cardId = el => el.dataset.product || el.dataset.show;
  const anchor = window.scrollY > 0 && [...now.querySelectorAll('[data-product], [data-show]'), ...after].find(el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0; });
  const anchorTop = anchor ? anchor.getBoundingClientRect().top : 0;
  now.replaceWith(next);
  for (const k of keep) {
    const n = [...next.querySelectorAll('[data-' + k.k + ']')].find(x => x.dataset[k.k] === k.id); if (!n) continue;
    const field = n.querySelector('[data-amount], [data-need-in]');
    if (field && k.value != null) field.value = k.value;
    if (k.open) n.open = true;
    if (k.custom && n.querySelector('.feat-custom')) n.querySelector('.feat-custom').hidden = false;
    if (field && k.focused) field.focus({ preventScroll: true });
  }
  const again = anchor && (cardId(anchor) ? [...next.querySelectorAll('[data-product], [data-show]')].find(x => cardId(x) === cardId(anchor)) : anchor);
  const shift = again ? again.getBoundingClientRect().top - anchorTop : 0;
  if (Math.abs(shift) > 1) {
    const root = document.documentElement, smooth = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto'; window.scrollBy(0, shift); root.style.scrollBehavior = smooth;
  }
  yhPhotos();
  if (window.yhProductsChanged) {
    window.yhProductsChanged();
    const needIn = next.querySelector('[data-need-in]');
    if (needIn && needIn.value) needIn.dispatchEvent(new Event('input'));   // hesaplayıcı sonucunu yeniden yaz
  }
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
  if (order.weekly && order.weekly.length) data.weekly = order.weekly;   // haftalık düzenli sipariş günleri (0 = pazar)
  const name = `projects/${YH.project}/databases/(default)/documents/users/${YH.owner}/orders/${order.id}`;
  const body = JSON.stringify({ writes: [{
    update: { name, fields: { ownerUid: fsEnc(YH.owner), data: fsEnc(data) } },
    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
    currentDocument: { exists: false },
  }] });
  // Bağlantı takılırsa müşteri beklemesin: ağ hatası, zaman aşımı ya da sunucu hatasında bir kez daha denenir.
  // Talep kodu aynı ve exists:false: ilk deneme ulaştıysa ikincisi "zaten var" döner, çift kayıt olmaz.
  let r = await commitOnce(body).catch(() => null);
  if (!r || r.status >= 500) r = await commitOnce(body);
  if (r.ok) return 'saved';
  if (r.status === 409 || /ALREADY_EXISTS|FAILED_PRECONDITION/.test(JSON.stringify(r.err))) return 'exists'; // aynı talep kodu: zaten kayıtlı
  throw new Error((r.err.error && r.err.error.message) || 'HTTP ' + r.status);
}
async function commitOnce(body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);   // en çok 10 sn
  try {
    const res = await fetch(`${YH.base}${YH_DOCS}:commit?key=${YH.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: ctl.signal });
    return { ok: res.ok, status: res.status, err: res.ok ? {} : await res.json().catch(() => ({})) };
  } finally { clearTimeout(t); }
}
// ---------- Siparişlerim: liste bu telefonda, durum orderStatus/{kod} belgesinden (yalnızca kodu bilen okur) ----------
const MY_KEY = 'yeşil-hat-siparislerim';
const myOrders = () => { try { const l = JSON.parse(localStorage.getItem(MY_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
function rememberOrder(o) {
  const now = new Date(), total = o.lines.every(l => l.price > 0) ? o.lines.reduce((t, l) => t + l.qty * l.price, 0) : 0;
  const entry = { id: o.id, at: now.toISOString(), business: o.business, lines: o.lines.map(({ prod, qty, unit }) => ({ prod, qty, unit })), cart: o.cart || [], total, weekly: o.weekly || [] };
  try { localStorage.setItem(MY_KEY, JSON.stringify([entry, ...myOrders().filter(x => x.id !== o.id)].slice(0, 30))); } catch (e) {}
}
async function orderState(id) {
  try {
    const res = await fetch(`${YH.base}${YH_DOCS}/orderStatus/${id}?key=${YH.key}`, { cache: 'no-store' });
    if (!res.ok) return 'yeni';
    return fsDec((await res.json()).fields.state) || 'yeni';
  } catch (e) { return ''; }
}
const STATE_TR = { yeni: 'Alındı', hazir: 'Hazırlanıyor', yolda: 'Yolda', teslim: 'Teslim edildi', iptal: 'İptal edildi', '': 'Durum alınamadı' };
async function renderMine() {
  const box = document.querySelector('#my-orders'), list = myOrders();
  if (!list.length) { box.innerHTML = '<div class="mo-card"><p class="muted">Bu telefondan henüz sipariş verilmedi.</p><a class="button primary" href="/siparis">Sipariş ver</a></div>'; return; }
  const states = await Promise.all(list.map(o => orderState(o.id)));
  box.innerHTML = list.map((o, i) => {
    const d = new Date(o.at), when = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' · ' + d.toTimeString().slice(0, 5);
    const lines = o.lines.map(l => `${l.qty} ${escapeHtml((String(l.unit).match(/^\s*1\s+([^\s·]+)/) || [, '×'])[1])} ${escapeHtml(l.prod)}`).join(', ');
    return `<article class="mo-card"><div class="mo-top"><b>${escapeHtml(when)}</b><span class="mo-state s-${states[i] || 'x'}">${STATE_TR[states[i]] || STATE_TR.yeni}</span></div>
      <p class="mo-lines">${lines}</p>${o.weekly && o.weekly.length ? `<p class="mo-weekly">Her hafta: ${o.weekly.map(d => DAYS_TR[d]).join(', ')}</p>` : ''}<div class="mo-foot"><strong>${o.total ? tl(o.total) : ''}</strong>${o.cart.length ? `<button type="button" class="mo-again" data-again="${i}">Tekrar sipariş ver</button>` : ''}</div></article>`;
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
  initInstallHint();
}

// ---------- Ana ekrana ekle (onay sayfası ve Siparişlerim'deki kart) ----------
const IH_KEY = 'yeşil-hat-ekle-kapali';
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const appPlatform = () => isIOS ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : /Windows/.test(navigator.userAgent) ? 'windows' : /Macintosh/.test(navigator.userAgent) ? 'mac' : 'other';
const APP_NAME = { ios: 'iPhone', android: 'Android', windows: 'Windows', mac: 'Mac', other: 'Diğer' };   // siparişte kaynak: "Uygulama (iPhone)"
const inAppBrowser = () => /FBAN|FBAV|Instagram|TikTok|musical_ly|Line\//.test(navigator.userAgent);   // uygulama içi tarayıcı ana ekrana ekleyemez
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; initInstallHint(); initGuide(); });   // Chrome/Android: kendi kartımızda sorulur
window.addEventListener('appinstalled', () => { const box = document.querySelector('#install-hint'); if (box) box.hidden = true; initGuide(true); });
function initInstallHint() {
  const box = document.querySelector('#install-hint'); if (!box) return;
  let closed = false; try { closed = !!localStorage.getItem(IH_KEY); } catch (e) {}
  box.hidden = closed || isStandalone() || inAppBrowser() || !(installEvent || isIOS);
  if (box.hidden) return;
  box.querySelector('[data-ih-how]').textContent = installEvent ? 'Sonraki siparişte uygulama gibi tek dokunuşla açılır.'
    : 'Paylaş düğmesine dokunup “Ana Ekrana Ekle”yi seçin; sonraki siparişte uygulama gibi açılır.';
  const add = box.querySelector('[data-ih-add]');
  add.hidden = !installEvent;
  add.onclick = () => { const ev = installEvent; installEvent = null; box.hidden = true; if (ev) ev.prompt(); };   // istek bir kez sorulabilir
  box.querySelector('[data-ih-close]').onclick = () => { box.hidden = true; try { localStorage.setItem(IH_KEY, '1'); } catch (e) {} };
}
// Ana ekran uygulamasında wa.me boş sayfada kalıyor (defterdeki openWhatsApp ile aynı çözüm): doğrudan WhatsApp uygulaması
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="https://wa.me/"]');
  if (!a || !isStandalone()) return;
  const u = new URL(a.href), text = u.searchParams.get('text');
  e.preventDefault();
  location.href = 'whatsapp://send?phone=' + u.pathname.slice(1) + (text ? '&text=' + encodeURIComponent(text) : '');
});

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

// Ziyaretçinin nereden geldiği, girdiği ilk sayfada bulunur ve sekme kapanana kadar saklanır:
// Instagram'dan ana sayfaya gelip oradan sipariş sayfasına geçende de kaynak kaybolmaz.
// Karekodlar: /b → ?utm_source=brosur (broşür), /m → magnet, /k → kartvizit.
const SRC_KEY = 'yeşil-hat-kaynak';
(function rememberSource() {
  const SRC = { instagram: 'Instagram', tiktok: 'TikTok', brosur: 'Broşür', magnet: 'Magnet', kartvizit: 'Kartvizit' };
  const utm = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase();
  let ref = ''; try { ref = new URL(document.referrer).hostname; } catch (e) {}
  const s = SRC.hasOwnProperty(utm) ? SRC[utm] : /(^|\.)instagram\.com$/.test(ref) ? 'Instagram' : /(^|\.)tiktok\.com$/.test(ref) ? 'TikTok'
    : /(^|\.)google\.[a-z.]+$|googlequicksearchbox/.test(ref) ? 'Google' : '';
  if (s) try { sessionStorage.setItem(SRC_KEY, s); } catch (e) {}
})();

// ---------- Tatil duyurusu (site/tatil, defterdeki "Tatil günleri"): üstte ince şerit, sipariş ekranında teslim günü tatili atlar ----------
const TATIL_KEY = 'yeşil-hat-tatil';
function showTatil(list) {
  TATIL = Array.isArray(list) ? list : [];
  document.querySelectorAll('details.tatil').forEach(el => el.remove());
  const head = document.querySelector('.op-top, .site-header'), html = tatilActive(localDay()).map(tatilBanner).join('');
  if (head && html) head.insertAdjacentHTML('afterend', html);
  if (window.yhWhenChanged) window.yhWhenChanged();
}
async function loadTatil() {
  let cached = null; try { cached = JSON.parse(localStorage.getItem(TATIL_KEY) || 'null'); } catch (e) {}
  if (Array.isArray(cached)) showTatil(cached);   // beklemeden, son bilinenle
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(`${YH.base}${YH_DOCS}/site/tatil?key=${YH.key}`, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok && res.status !== 404) return;
    const f = res.ok ? (await res.json()).fields || {} : {}, list = f.list ? fsDec(f.list) : [];
    try { localStorage.setItem(TATIL_KEY, JSON.stringify(list)); } catch (e) {}
    if (JSON.stringify(list) !== JSON.stringify(cached)) showTatil(list);
  } catch (e) {}
}

// ---------- Uygulama sayımı: ana ekrandan açılan cihaz günde bir kez bildirir ----------
// Yalnız rastgele bir cihaz numarası, cihaz türü ve ilk/son açılış zamanı (sunucu saati); kişi bilgisi yok. Defter > Site penceresi sayar.
const APP_KEY = 'yeşil-hat-cihaz';
async function pingInstall() {
  if (!isStandalone() || yhMoveTarget(location)) return;
  let st; try { st = JSON.parse(localStorage.getItem(APP_KEY) || '{}') || {}; } catch (e) { return; }   // depolama yoksa sayılmaz
  if (st.day === localDay()) return;
  if (!/^[a-z0-9]{20}$/.test(st.id || '')) st = { id: Array.from(crypto.getRandomValues(new Uint8Array(20)), x => (x % 36).toString(36)).join('') };
  const name = `projects/${YH.project}/databases/(default)/documents/users/${YH.owner}/installs/${st.id}`, now = { setToServerValue: 'REQUEST_TIME' };
  const make = { update: { name, fields: { p: fsEnc(appPlatform()) } }, updateTransforms: [Object.assign({ fieldPath: 'first' }, now), Object.assign({ fieldPath: 'last' }, now)], currentDocument: { exists: false } };
  const touch = { transform: { document: name, fieldTransforms: [Object.assign({ fieldPath: 'last' }, now)] }, currentDocument: { exists: true } };
  const send = w => commitOnce(JSON.stringify({ writes: [w] }));
  try {
    let r = await send(st.made ? touch : make);
    if (!r.ok && r.status < 500) r = await send(st.made ? make : touch);   // kayıt silinmişse yeniden ekle; zaten varsa yalnız son açılış
    if (r.ok) { st.made = 1; st.day = localDay(); localStorage.setItem(APP_KEY, JSON.stringify(st)); }
  } catch (e) {}
}

// ---------- /uygulama: yükleme rehberi (sekmeler, "Şimdi yükle", uygulama içi tarayıcı uyarısı, yüklü durumu) ----------
function initGuide(installed) {
  const box = document.querySelector('#ug-state'); if (!box) return;
  const tabs = [...document.querySelectorAll('[data-ug-tab]')];
  if (tabs.length && !initGuide.tabs) {
    initGuide.tabs = true;
    const pick = id => tabs.forEach(t => { const on = t.dataset.ugTab === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; document.getElementById('ug-' + t.dataset.ugTab).hidden = !on; });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t.dataset.ugTab));
      t.addEventListener('keydown', e => { const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (k) { const n = tabs[(i + k + tabs.length) % tabs.length]; pick(n.dataset.ugTab); n.focus(); } });
    });
    document.querySelector('.ug-tabs').hidden = false;
    pick(isIOS ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'pc');
  }
  const show = name => { for (const el of box.children) el.hidden = el.dataset.ug !== name; box.hidden = !name; };
  if (installed || isStandalone()) return show('done');
  if (inAppBrowser()) {
    show('inapp');
    const intent = box.querySelector('[data-ug-chrome]'); if (intent) intent.hidden = !/Android/.test(navigator.userAgent);
    const copy = box.querySelector('[data-ug-copy]');
    if (copy && !copy.onclick) copy.onclick = async () => {
      const url = location.origin + '/uygulama', st = box.querySelector('[data-ug-copied]');
      try { await navigator.clipboard.writeText(url); st.textContent = 'Bağlantı kopyalandı. Safari ya da Chrome’u açıp adres çubuğuna yapıştırın.'; }
      catch (e) { st.textContent = url; }
    };
    return;
  }
  if (installEvent) {
    show('now');
    box.querySelector('[data-ug-now]').onclick = () => { const ev = installEvent; installEvent = null; show(''); if (ev) ev.prompt(); };
    return;
  }
  show('');
}

// Zayıf çekimde/çevrimdışı anında açılış (sw.js). Eski adreste kaydedilmez: oradan yeni adrese yönlendirilir.
if ('serviceWorker' in navigator && window.isSecureContext && !yhMoveTarget(location)) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
// Canlı katalog ekrandakinden farklıysa ürün bölümü yenilenir (değiştiyse true). Sayfa uzun süre açık kalınca (geceden kalan
// sekme) eski fiyatla sipariş gitmesin: sayfaya dönünce ve gönderirken (siparis.js) 5 dakikadan eski fiyat yeniden alınır.
let catRender = null, catShown = '', catAt = 0;
async function freshCatalog(ms) {
  const live = await loadCatalog(ms);
  if (!live) return false;
  catAt = Date.now();
  try { localStorage.setItem(CAT_KEY, JSON.stringify({ day: localDay(), catalog: live })); } catch (e) {}
  if (JSON.stringify(live) === catShown || !document.querySelector('#katalog')) return false;   // onay sayfasına geçildiyse sayfaya dokunma
  catShown = JSON.stringify(live);
  swapCatalog(catRender(storefrontData(live)));
  return true;
}
window.yhFreshPrices = ms => catRender && Date.now() - catAt > 5 * 60000 ? freshCatalog(ms) : Promise.resolve(false);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') window.yhFreshPrices(); });
(async function boot() {
  loadTatil(); pingInstall();
  if (document.querySelector('#copy-text')) return initContact();
  if (document.querySelector('[data-page="uygulama"]')) return initGuide();
  if (document.querySelector('[data-page="siparislerim"]')) { initInstallHint(); return renderMine(); }
  const home = document.querySelector('[data-page="home"]');
  if (!document.querySelector('#order-form') && !home) return;
  catRender = document.querySelector('[data-page="siparis"]') ? renderOrderPage : renderStorefront;   // /siparis ya da ana sayfa
  catShown = JSON.stringify({ ...YH_DEFAULT_CATALOG, priceDate: '' });   // hazır sayfadaki katalog
  const cached = cachedCatalog();
  if (cached && JSON.stringify(cached) !== catShown) { swapCatalog(catRender(storefrontData(cached))); catShown = JSON.stringify(cached); }   // beklemeden
  if (document.querySelector('#order-form')) initOrderForm();   // form hemen çalışır; canlı katalog arkadan gelir
  freshCatalog();
})();
