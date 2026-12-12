// ================= SİTE ÜRÜNLERİ VE GÜNLÜK FİYAT (Yeşil Hat Antalya) =================
// Site, ürünleri Firestore'daki site/catalog belgesinden okur. Buradaki her değişiklik hemen sitede görünür.
// Bu belge herkese açık okunur: içine yalnızca sitede görünecek bilgi yazılır.
const SITE_URL = 'https://yesilhatantalya.com.tr';
const SITE_DEFAULT = {
  categories: [{ id: 'yesillikler', name: 'Yeşillikler' }],
  products: [{ id: 'kivircik-marul', category_id: 'yesillikler', name: 'Kıvırcık Marul', description: 'Salata, dürüm ve sandviç hazırlığı için toptan kıvırcık marul.', unit: '1 poşet · 10 adet', image: '/img/marul.webp', active: 1, is_new: 0 }],
  campaigns: [], priceDate: ''
};
let siteCat = null;      // sunucudan okunan katalog
let siteEditId = null;   // düzenlenen ürün ('' = yeni ürün)
let sitePhoto = null;    // formda seçilen yeni fotoğraf (data URL)

const siteSlug = s => String(s || '').toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[c]))
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'urun';
const sitePer = unit => Number((String(unit || '').match(/(\d+)\s*adet/i) || [])[1]) || 0;
const siteTl = n => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
const sitePhotos = {};   // "foto:<ürün>:<sürüm>" → fotoğraf (site/foto-<ürün> belgesinden)
const siteImg = src => !src ? '' : src.startsWith('/') ? SITE_URL + src : src.startsWith('foto:') ? sitePhotos[src] || '' : src;
function siteMsg(t, tone) { const el = document.getElementById('site-msg'); el.textContent = t; el.className = 'sc-msg' + (tone ? ' sc-' + tone : ''); }
function siteDb() { return firebase.firestore().collection('site').doc('catalog'); }
const siteFotoDb = id => firebase.firestore().collection('site').doc('foto-' + id);

async function openSiteCatalog() {
  siteCat = null; siteShowForm(false); openModal('site-modal');
  document.getElementById('site-list').innerHTML = '';
  const user = window.firebase && firebase.apps.length && firebase.auth().currentUser;
  if (!user) return siteMsg('Siteyi yönetmek için önce ⚙️ Ayarlar’dan bulut hesabına giriş yapın.', 'err');
  siteMsg('Site ürünleri okunuyor…');
  try {
    const snap = await siteDb().get({ source: 'server' });
    siteCat = Object.assign({}, SITE_DEFAULT, snap.exists ? snap.data() : {});
    siteCat.products = (siteCat.products || []).map(p => Object.assign({}, p));
    siteCacheSave(siteCat); siteMsg(''); renderSiteCatalog(); siteInstallStats();
  } catch (e) { siteMsg('Site ürünleri okunamadı (internet bağlantısını kontrol edin): ' + e.message, 'err'); }
}

function renderSiteCatalog() {
  renderSiteCampaigns();
  const d = siteCat.priceDate;
  document.getElementById('site-date').textContent = d ? (d === getTodayString() ? 'Fiyatlar bugün güncellendi' : 'Son fiyat güncellemesi: ' + d.split('-').reverse().join('.')) : 'Henüz fiyat girilmedi';
  document.getElementById('site-list').innerHTML = siteCat.products.map(p => `
    <div class="sc-row${p.active ? '' : ' sc-off'}">
      <div class="sc-img"${siteImg(p.image) ? '' : ` data-foto="${esc(p.image || '')}"`}>${siteImg(p.image) ? `<img src="${esc(siteImg(p.image))}" alt="">` : '<i class="fa-solid fa-leaf"></i>'}</div>
      <div class="sc-info"><b>${esc(p.name)}</b><small>${esc(p.unit)}${p.active ? '' : ' · sitede gizli'}${p.active && p.soldOut === getTodayString() ? ' · <b class="sc-out">bugün tükendi</b>' : ''}</small>
        <label class="sc-price"><input type="number" inputmode="decimal" min="0" step="any" data-price="${esc(p.id)}" value="${p.price > 0 ? p.price : ''}" placeholder="Fiyat" oninput="sitePriceInput(this)"> ₺
        <span data-per-of="${esc(p.id)}">${sitePerText(p.price, p.unit)}</span></label></div>
      <div class="sc-acts"><button type="button" class="or-btn" onclick="siteEditProduct('${esc(p.id)}')" aria-label="${esc(p.name)} düzenle"><i class="fa-solid fa-pen"></i></button>
      <button type="button" class="or-btn${p.active ? '' : ' or-btn-main'}" data-toggle="${esc(p.id)}" onclick="siteToggle('${esc(p.id)}')">${p.active ? 'Siteden kaldır' : 'Sitede yayınla'}</button>
      ${p.active ? `<button type="button" class="or-btn${p.soldOut === getTodayString() ? ' or-btn-main' : ''}" data-out="${esc(p.id)}" onclick="siteSoldOut('${esc(p.id)}')">${p.soldOut === getTodayString() ? 'Satışa aç' : 'Bugün tükendi'}</button>` : ''}</div>
    </div>`).join('') || '<p class="sc-empty">Henüz ürün yok. Aşağıdan ürün ekleyin.</p>';
  siteLoadPhotos();
}
// Fotoğrafı ayrı belgede olan ürün: listede önce yaprak simgesi, fotoğraf okununca yerine konur (pencere kapalıysa indirilmez)
function siteLoadPhotos() {
  if (getComputedStyle(document.getElementById('site-modal')).display === 'none') return;
  document.querySelectorAll('#site-list [data-foto^="foto:"]').forEach(async el => {
    const ref = el.dataset.foto;
    try {
      if (!sitePhotos[ref]) { const s = await siteFotoDb(ref.split(':')[1]).get(); if (s.exists) sitePhotos[ref] = s.data().data; }
      if (sitePhotos[ref]) el.innerHTML = `<img src="${esc(sitePhotos[ref])}" alt="">`;
    } catch (e) {}
  });
}
function sitePerText(price, unit) { const per = sitePer(unit); return price > 0 && per > 1 ? `(adet ${siteTl(round2(price / per))})` : ''; }
function sitePriceInput(el) {
  const p = siteCat.products.find(x => x.id === el.dataset.price);
  document.querySelector(`[data-per-of="${CSS.escape(p.id)}"]`).textContent = sitePerText(num(el.value), p.unit);
}

// Katalog belgesini yaz. Kategoriler ürünlerden çıkarılır; fiyat tarihi bugüne ayarlanır.
async function sitePublish(okText) {
  const cats = new Map();
  siteCat.products.forEach(p => { if (!cats.has(p.category_id)) cats.set(p.category_id, p._cat || (siteCat.categories.find(c => c.id === p.category_id) || {}).name || 'Ürünler'); });
  const products = siteCat.products.map(({ _cat, ...p }) => p);
  products.forEach(p => { if (p.soldOut && p.soldOut !== getTodayString()) delete p.soldOut; });   // dünkü "tükendi" işareti kalmasın
  const doc = { categories: [...cats].map(([id, name]) => ({ id, name })), products, campaigns: siteCat.campaigns || [], priceDate: getTodayString() };
  siteMsg('Sitede yayınlanıyor…');
  try {
    // Yeni fotoğraf ayrı belgeye (site/foto-<ürün>), katalogda yalnızca adı kalır: katalog birkaç KB olur,
    // site fiyatları yavaş internette de hızlı alır, gizli ürünün fotoğrafı indirilmez (eskiden içindeydi, 1 MB sınırı vardı)
    for (const p of products) if (/^data:/.test(p.image || '')) {
      await siteFotoDb(p.id).set({ data: p.image });
      const ref = 'foto:' + p.id + ':' + Date.now().toString(36); sitePhotos[ref] = p.image; p.image = ref;
    }
    await siteDb().set(Object.assign({}, doc, { updatedAt: firebase.firestore.FieldValue.serverTimestamp() }));
    Object.assign(siteCat, doc); siteCat.products = products.map(p => Object.assign({}, p));
    siteCacheSave(doc); renderSiteCatalog(); siteMsg(okText || 'Sitede yayınlandı ✓', 'ok'); return true;
  } catch (e) {
    siteMsg(/permission/i.test(e.message) ? 'Bu hesabın siteyi değiştirme yetkisi yok.' : 'Yayınlanamadı (internet bağlantısını kontrol edin): ' + e.message, 'err'); return false;
  }
}
// Listede yazılan fiyatları ürünlere aktar (yayınlanmamış fiyat başka işlemde kaybolmasın)
// Ürün listede kalır; yalnızca sitede görünüp görünmeyeceği değişir
async function siteToggle(id) {
  siteSyncPrices();
  const p = siteCat.products.find(x => x.id === id); if (!p) return;
  p.active = p.active ? 0 : 1;
  if (!await sitePublish(p.name + (p.active ? ' sitede yayınlandı ✓' : ' siteden kaldırıldı (listede duruyor) ✓'))) { p.active = p.active ? 0 : 1; renderSiteCatalog(); }
}
// "Bugün tükendi": ürün sitede görünür ama sipariş alınmaz; ertesi gün kendiliğinden satışa döner
async function siteSoldOut(id) {
  siteSyncPrices();
  const p = siteCat.products.find(x => x.id === id); if (!p) return;
  const was = p.soldOut, out = was !== getTodayString();
  if (out) p.soldOut = getTodayString(); else delete p.soldOut;
  if (!await sitePublish(p.name + (out ? ': sitede “Bugün tükendi” yazıyor ✓' : ' yeniden satışta ✓'))) { if (was) p.soldOut = was; else delete p.soldOut; renderSiteCatalog(); }
}
function siteSyncPrices() {
  document.querySelectorAll('[data-price]').forEach(el => { const p = siteCat.products.find(x => x.id === el.dataset.price); if (p) p.price = round2(num(el.value)); });
}
function sitePublishPrices() { siteSyncPrices(); return sitePublish('Günlük fiyatlar sitede yayınlandı ✓'); }

// ---------- Kampanyalar (sitede yazı olarak gösterilir; fiyatı kendiliğinden değiştirmez) ----------
function renderSiteCampaigns() {
  const list = siteCat.campaigns || [];
  document.getElementById('site-camps').innerHTML = list.map((c, i) => `<div class="sc-camp-row${c.active === false ? ' sc-off' : ''}"><div><b>${esc(c.title)}</b>${c.description ? `<small>${esc(c.description)}</small>` : ''}${c.minQty > 0 && c.discount > 0 ? `<small class="sc-auto">Otomatik: ${c.minQty}+ poşette poşet başı ${siteTl(c.discount)} indirim</small>` : ''}</div>
    <button type="button" class="or-btn" onclick="siteToggleCampaign(${i})">${c.active === false ? 'Göster' : 'Gizle'}</button>
    <button type="button" class="or-btn or-btn-del" aria-label="${esc(c.title)} kampanyasını sil" onclick="siteDeleteCampaign(${i})"><i class="fa-regular fa-trash-can"></i></button></div>`).join('')
    || '<p class="sc-empty">Kampanya yok.</p>';
}
async function siteAddCampaign() {
  const t = document.getElementById('camp-title'), d = document.getElementById('camp-desc'), mq = document.getElementById('camp-min'), dc = document.getElementById('camp-disc');
  if (!t.value.trim()) return siteMsg('Kampanya başlığını yazın.', 'err');
  siteSyncPrices();
  const minQty = Math.max(0, Math.floor(num(mq.value))), discount = round2(Math.max(0, num(dc.value)));
  if ((minQty > 0) !== (discount > 0)) return siteMsg('Otomatik indirim için hem en az poşet sayısını hem poşet başı indirimi yazın (ya da ikisini de boş bırakın).', 'err');
  siteCat.campaigns = [...(siteCat.campaigns || []), { title: t.value.trim().slice(0, 60), description: d.value.trim().slice(0, 160), active: true, ...(minQty ? { minQty, discount } : {}) }];
  if (await sitePublish('Kampanya sitede yayınlandı ✓')) { t.value = ''; d.value = ''; mq.value = ''; dc.value = ''; }
}
function siteToggleCampaign(i) { siteSyncPrices(); const c = siteCat.campaigns[i]; c.active = c.active === false; sitePublish(c.active ? 'Kampanya sitede gösteriliyor ✓' : 'Kampanya gizlendi ✓'); }
function siteDeleteCampaign(i) {
  const c = siteCat.campaigns[i]; if (!c || !confirm(`“${c.title}” kampanyası silinsin mi?`)) return;
  siteSyncPrices(); siteCat.campaigns = siteCat.campaigns.filter((_, j) => j !== i); sitePublish('Kampanya silindi ✓');
}

// ---------- Ürün formu ----------
function siteShowForm(show) {
  document.getElementById('site-form').classList.toggle('hidden', !show);
  document.getElementById('site-main').classList.toggle('hidden', show);
}
function siteEditProduct(id) {
  siteSyncPrices();
  const p = siteCat.products.find(x => x.id === id) || { name: '', description: '', unit: '', price: '', image: '', active: 1, is_new: 1, category_id: '' };
  siteEditId = id || ''; sitePhoto = null;
  const f = document.getElementById('site-form');
  f.querySelector('h4').textContent = id ? 'Ürünü düzenle' : 'Yeni ürün';
  f.elements.name.value = p.name; f.elements.description.value = p.description || ''; f.elements.unit.value = p.unit || '';
  f.elements.price.value = p.price > 0 ? p.price : ''; f.elements.active.checked = !!p.active; f.elements.isNew.checked = !!p.is_new;
  f.elements.category.value = (siteCat.categories.find(c => c.id === p.category_id) || {}).name || (siteCat.categories[0] || {}).name || 'Yeşillikler';
  document.getElementById('site-cats').innerHTML = siteCat.categories.map(c => `<option value="${esc(c.name)}">`).join('');
  f.elements.photo.value = '';
  document.getElementById('site-photo-prev').innerHTML = siteImg(p.image) ? `<img src="${esc(siteImg(p.image))}" alt="">` : '';
  document.getElementById('site-del').classList.toggle('hidden', !id);
  siteMsg(''); siteShowForm(true);
}
// Fotoğrafı sitedeki kart boyutuna (600×400) kırp ve küçült
function sitePhotoPicked(input) {
  const file = input.files && input.files[0]; if (!file) return;
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const W = 600, H = 400, c = document.createElement('canvas'); c.width = W; c.height = H;
    const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
    c.getContext('2d').drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    let data = c.toDataURL('image/webp', 0.72);
    if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/jpeg', 0.75); // iPhone Safari webp üretemeyebilir
    sitePhoto = data; URL.revokeObjectURL(url);
    document.getElementById('site-photo-prev').innerHTML = `<img src="${data}" alt="">`;
  };
  img.onerror = () => { URL.revokeObjectURL(url); siteMsg('Fotoğraf açılamadı.', 'err'); };
  img.src = url;
}
async function siteSaveProduct() {
  const f = document.getElementById('site-form'), v = k => f.elements[k].value.trim();
  if (!v('name')) return siteMsg('Ürün adını yazın.', 'err');
  if (!v('unit')) return siteMsg('Satış birimini yazın (örn. 1 poşet · 10 adet).', 'err');
  const cat = v('category') || 'Ürünler';
  let p = siteCat.products.find(x => x.id === siteEditId);
  if (!p) {
    let id = siteSlug(v('name')), i = 2; while (siteCat.products.some(x => x.id === id)) id = siteSlug(v('name')) + '-' + i++;
    p = { id, image: '' }; siteCat.products.push(p);
  }
  Object.assign(p, { name: v('name').slice(0, 80), description: v('description').slice(0, 300), unit: v('unit').slice(0, 40), price: round2(num(v('price'))),
    category_id: siteSlug(cat), _cat: cat.slice(0, 40), active: f.elements.active.checked ? 1 : 0, is_new: f.elements.isNew.checked ? 1 : 0 });
  if (sitePhoto) p.image = sitePhoto;
  if (await sitePublish('Ürün kaydedildi ve sitede yayınlandı ✓')) siteShowForm(false);
}
async function siteDeleteProduct() {
  const p = siteCat.products.find(x => x.id === siteEditId); if (!p) return;
  if (!confirm(`${p.name} tamamen silinsin mi? (Yalnızca sitede gizlemek için "Siteden kaldır" düğmesini kullanın.)`)) return;
  siteCat.products = siteCat.products.filter(x => x !== p);
  if (await sitePublish(p.name + ' silindi ✓')) { siteShowForm(false); siteFotoDb(p.id).delete().catch(() => {}); }
}

// ---------- Site fiyatı satış formunda ----------
// Son okunan katalog cihazda saklanır; sipariş satışa çevrilince fiyat buradan gelir (internet yoksa da).
function siteCacheSave(cat) {
  try {
    localStorage.setItem('tp_sitecat', JSON.stringify((cat.products || []).map(p => ({ name: p.name, unit: p.unit, price: p.price, active: p.active === 0 || p.active === false ? 0 : 1 }))));   // active: sitede gösterilir mi (site/cloud.js ile aynı)
    localStorage.setItem('tp_sitecamps', JSON.stringify(cat.campaigns || []));   // toplu sipariş indirimi için
  } catch (e) {}
}
async function siteRefreshCache() {
  try { const snap = await siteDb().get(); if (snap.exists) siteCacheSave(snap.data()); } catch (e) {}
  if (window.tatilRefresh) tatilRefresh();   // tatil günleri (holidays.js)
}
// Siteyi uygulama olarak (ana ekrandan) açan cihazlar: site her cihazdan günde bir kez bildirir (users/{defter}/installs).
// iPhone yükleme anını bildirmez: sayılan, uygulamayı en az bir kez açan cihazdır; silinen uygulama anlaşılamaz (bu yüzden son 30 gün ayrı).
const INSTALL_NAMES = { ios: 'iPhone', android: 'Android', windows: 'Windows', mac: 'Mac', other: 'Diğer' };
async function siteInstallStats() {
  const el = document.getElementById('site-installs'); if (!el || !window.__ktBook) return;
  try {
    const snap = await firebase.firestore().collection('users').doc(window.__ktBook).collection('installs').get(), by = {}, now = Date.now();
    let act = 0;
    snap.forEach(d => { const x = d.data(), p = INSTALL_NAMES[x.p] ? x.p : 'other'; by[p] = (by[p] || 0) + 1; if (x.last && x.last.toMillis && now - x.last.toMillis() < 30 * 864e5) act++; });
    el.innerHTML = snap.size ? `<b><i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i> Uygulama olarak kullanan: ${snap.size} cihaz</b><span>${Object.keys(INSTALL_NAMES).filter(p => by[p]).map(p => `${INSTALL_NAMES[p]} ${by[p]}`).join(' · ')}</span><small>Son 30 günde açan: ${act} · iPhone yüklemeyi bildirmez; ana ekrandan en az bir kez açan sayılır.</small>`
      : '<b><i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i> Uygulama olarak kullanan henüz yok</b><small>Müşteri siteyi ana ekrana ekleyip açınca burada sayılır.</small>';
  } catch (e) { el.textContent = ''; }
}
// Sipariş satırı için satış birim fiyatı: satır adede çevrildiyse (1 poşet · 10 adet) poşet fiyatı / adet sayısı
function sitePriceFor(line) {
  let list = []; try { list = JSON.parse(localStorage.getItem('tp_sitecat') || '[]'); } catch (e) {}
  const p = list.find(x => fk(x.name) === fk(line.prod));
  if (!p || !(p.price > 0)) return 0;
  const per = sitePer(p.unit);
  return sitePer(line.unit) && per > 1 ? round2(p.price / per) : p.price;
}
