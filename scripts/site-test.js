// Yeşil Hat sitesi testi (Firebase emülatörüyle). Gerçek veriye dokunmaz.
// Kullanım: emülatörler açıkken  node scripts/site-test.js
// Siteden verilen sipariş Firestore'a düşer mi, kurallar kötü niyetli yazmayı engelliyor mu, defter siparişi görüyor mu?
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OWNER = '9nEdBlMgTzZsxMF628YBvcPSX072', EMAIL = 'site@ornek.com', PASS = 'test1234';
const FS = 'http://localhost:8080', DOCS = FS + '/v1/projects/karacaahmet-tarim/databases/(default)/documents';
let fails = 0; const check = (ok, m) => { console.log((ok ? '  ✔ ' : '  ✘ ') + m); if (!ok) fails++; };
const T = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const serve = (dir, port) => new Promise(r => http.createServer((q, res) => {
  let u = q.url.split('?')[0]; if (u === '/') u = '/index.html'; else if (!path.extname(u)) u += '.html'; // cleanUrls
  const f = path.join(dir, u);
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'text/html' }); res.end(b); });
}).listen(port, r));
const api = (url, opt = {}, admin = false) => fetch(url, { ...opt, headers: { 'Content-Type': 'application/json', ...(admin ? { Authorization: 'Bearer owner' } : {}) } });
const uuid = () => require('crypto').randomUUID();
const enc = v => typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const order = (id, over = {}) => ({ id, date: '2026-11-30', business: 'Test Döner', btype: 'Dönerci', contact: 'Ali', phone: '+905321112233', district: 'Kepez', source: '', note: '', lines: [{ prod: 'Kıvırcık Marul', qty: 2, unit: '1 poşet · 10 adet' }], state: 'yeni', saleId: '', customer: '', ...over });
// Sitenin yaptığı yazmanın aynısı (kimliksiz). Dönen HTTP kodu.
const commit = async (uid, id, data, extra = {}) => (await api(`${DOCS}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{
  update: { name: `projects/karacaahmet-tarim/databases/(default)/documents/users/${uid}/orders/${id}`, fields: { ownerUid: enc(uid), data: enc(data), ...extra } },
  updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) })).status;

(async () => {
  await serve(path.join(ROOT, 'site/public'), 8820); await serve(path.join(ROOT, 'public'), 8821);
  await api(`${DOCS}/site/catalog`, { method: 'DELETE' }, true);
  const b = await chromium.launch();
  const site = async (opts = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    if (opts.block) await ctx.route('http://localhost:8080/**', r => r.abort());
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    p.reqs = []; p.on('request', r => p.reqs.push(r.url()));
    await p.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); return p;
  };
  const placeOrder = async (p, prod = '') => {
    const card = prod ? `[data-product="${prod}"]` : '[data-product]';
    if (await p.locator(`${card} [data-preset="2"]`).count()) await p.locator(`${card} [data-preset="2"]`).first().click();   // öne çıkan ürün: hazır poşet
    else { await p.locator(`${card} [data-more]`).first().click(); await p.locator(`${card} [data-add]`).first().click(); }  // 2 poşet
    await p.fill('[name=business]', 'Kor Ateş Döner'); await p.selectOption('[name=businessType]', 'Dönerci');
    await p.fill('[name=contact]', 'Mehmet Yılmaz'); await p.fill('[name=phone]', '0532 111 22 33');
    await p.selectOption('[name=district]', 'Kepez'); await p.fill('[name=note]', 'Sabah teslim');
    await p.click('#send-order'); await p.waitForSelector('#copy-text');
    return p.getAttribute('[data-saved]', 'data-saved');
  };

  console.log('1) Sitede sipariş → Firestore');
  let p = await site();
  check(await p.locator('[data-product]').count() === 1 && (await p.title()).includes('Yeşil Hat'), 'ana sayfa açıldı, varsayılan ürün (Kıvırcık Marul) görünüyor');
  const id = await placeOrder(p);
  check(/Talebiniz kaydedildi/.test(await p.locator('h1').innerText()) && (await p.locator('.receipt-code').innerText()).includes(id), 'onay sayfası: "Talebiniz kaydedildi" + talep kodu');
  check((await p.locator('a.button.wide').getAttribute('href')).startsWith('https://wa.me/905535758560?text='), 'WhatsApp düğmesi doğru numaraya gidiyor');
  const doc = await (await api(`${DOCS}/users/${OWNER}/orders/${id}`, {}, true)).json();
  const d = doc.fields && doc.fields.data.mapValue.fields;
  check(d && d.business.stringValue === 'Kor Ateş Döner' && d.phone.stringValue === '+905321112233' && d.state.stringValue === 'yeni'
    && d.lines.arrayValue.values[0].mapValue.fields.qty.integerValue === '2' && !!doc.fields.updatedAt.timestampValue && /^\d\d:\d\d$/.test(d.time.stringValue), 'sipariş defterin Firestore\'una yazıldı (işletme, telefon, 2 poşet, durum yeni, saat ' + (d.time && d.time.stringValue) + ')');
  check(p.errs.length === 0, 'sayfa hatası yok ' + p.errs.slice(0, 2));
  await p.context().close();

  console.log('2) Kurallar');
  check((await api(`${DOCS}/users/${OWNER}/orders/${id}`)).status === 403, 'ziyaretçi siparişleri OKUYAMAZ');
  check(await commit(OWNER, id, order(id, { business: 'Sahte' })) !== 200, 'var olan siparişin üzerine YAZILAMAZ');
  check((await api(`${DOCS}/users/${OWNER}/orders/${id}?updateMask.fieldPaths=data`, { method: 'PATCH', body: JSON.stringify({ fields: { data: enc(order(id, { state: 'iptal' })) } }) })).status === 403, 'sipariş DEĞİŞTİRİLEMEZ');
  check((await api(`${DOCS}/users/${OWNER}/orders/${id}`, { method: 'DELETE' })).status === 403, 'sipariş SİLİNEMEZ');
  let n = uuid(); check(await commit(OWNER, n, order(n)) === 200, 'geçerli yeni talep kabul ediliyor');
  const bad = {
    'başka hesaba yazma': () => { const x = uuid(); return commit('baskaKullanici123', x, order(x)); },
    'satış kaydına yazma': async () => (await api(`${DOCS}/users/${OWNER}/sales/S1`, { method: 'PATCH', body: JSON.stringify({ fields: { ownerUid: enc(OWNER), data: enc({ id: 'S1' }) } }) })).status,
    'uuid olmayan kod': () => commit(OWNER, 'abc', order('abc')),
    'durum "teslim"': () => { const x = uuid(); return commit(OWNER, x, order(x, { state: 'teslim' })); },
    'satışa bağlı': () => { const x = uuid(); return commit(OWNER, x, order(x, { saleId: 'S1' })); },
    'fazladan alan': () => { const x = uuid(); return commit(OWNER, x, order(x, { price: 1 })); },
    'fazladan üst alan': () => { const x = uuid(); return commit(OWNER, x, order(x), { hack: enc('1') }); },
    'miktar 0': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [{ prod: 'M', qty: 0, unit: '' }] })); },
    'miktar 501': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [{ prod: 'M', qty: 501, unit: '' }] })); },
    '11 ürün çeşidi': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: Array(11).fill({ prod: 'M', qty: 1, unit: '' }) })); },
    '10. satır bozuk': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [...Array(9).fill({ prod: 'M', qty: 1, unit: '' }), { prod: 'M', qty: 1, unit: '', x: 1 }] })); },
    'uzun ürün adı (81)': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [{ prod: 'a'.repeat(81), qty: 1, unit: '' }] })); },
    'miktar sayı değil': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [{ prod: 'M', qty: '5', unit: '' }] })); },
    'fiyat yazı': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [{ prod: 'M', qty: 1, unit: '', price: '200' }] })); },
    'eksi fiyat': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [{ prod: 'M', qty: 1, unit: '', price: -5 }] })); },
    '10. satırda eksi fiyat': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [...Array(9).fill({ prod: 'M', qty: 1, unit: '', price: 100 }), { prod: 'M', qty: 1, unit: '', price: -1 }] })); },
    'boş ürün listesi': () => { const x = uuid(); return commit(OWNER, x, order(x, { lines: [] })); },
    'uzun not (301)': () => { const x = uuid(); return commit(OWNER, x, order(x, { note: 'a'.repeat(301) })); },
    'boş işletme': () => { const x = uuid(); return commit(OWNER, x, order(x, { business: '' })); },
    'kimlik ≠ belge': () => { const x = uuid(); return commit(OWNER, x, order(uuid())); },
    'düzenli gün 7': () => { const x = uuid(); return commit(OWNER, x, order(x, { weekly: [7] })); },
    'düzenli gün yazı': () => { const x = uuid(); return commit(OWNER, x, order(x, { weekly: ['1'] })); },
    'boş gün listesi': () => { const x = uuid(); return commit(OWNER, x, order(x, { weekly: [] })); },
    'gün listesi değil': () => { const x = uuid(); return commit(OWNER, x, order(x, { weekly: 2 })); },
    '8 gün': () => { const x = uuid(); return commit(OWNER, x, order(x, { weekly: [0, 1, 2, 3, 4, 5, 6, 1] })); },
  };
  for (const [name, fn] of Object.entries(bad)) check(await fn() === 403, 'engellendi: ' + name);
  n = uuid(); check(await commit(OWNER, n, order(n, { lines: Array(10).fill({ prod: 'a'.repeat(80), qty: 500, unit: 'b'.repeat(40), price: 1234.5 }), note: 'a'.repeat(300), weekly: [1, 2, 3, 4, 5, 6, 0] })) === 200, 'sınırda geçerli talep (10 çeşit, 500 adet, 300 harf not, 7 düzenli gün) kabul');
  n = uuid(); check(await commit(OWNER, n, order(n, { weekly: [2, 4] })) === 200, 'haftalık düzenli sipariş günleri (salı, perşembe) kabul');
  check((await api(`${DOCS}/site/catalog`, { method: 'PATCH', body: JSON.stringify({ fields: { products: enc([]) } }) })).status === 403, 'ziyaretçi kataloğu DEĞİŞTİREMEZ');
  check((await api(`${DOCS}/site/baska`)).status !== 403, 'katalog herkese açık okunur');
  check((await api(`${DOCS}/site/foto-x`, { method: 'PATCH', body: JSON.stringify({ fields: { data: enc('data:image/png;base64,AA') } }) })).status === 403, 'ziyaretçi ürün fotoğrafı YAZAMAZ');

  console.log('3) Katalog Firestore\'dan');
  const cat = { categories: [{ id: 'yesillikler', name: 'Yeşillikler' }, { id: 'baharat', name: 'Baharat' }],
    products: [{ id: 'kivircik-marul', category_id: 'yesillikler', name: 'Kıvırcık Marul', description: 'x', unit: '1 poşet · 10 adet', image: '/img/marul.webp', active: 1, is_new: 0 },
      { id: 'maydanoz', category_id: 'yesillikler', name: 'Maydanoz', description: 'Taze', unit: '1 bağ', image: '', active: 1, is_new: 1 },
      { id: 'eski', category_id: 'baharat', name: 'Pasif Ürün', description: '', unit: '', image: '', active: 0, is_new: 0 }], campaigns: [] };
  await api(`${DOCS}/site/catalog`, { method: 'PATCH', body: JSON.stringify({ fields: Object.fromEntries(Object.entries(cat).map(([k, v]) => [k, enc(v)])) }) }, true);
  p = await site(); await p.waitForFunction(() => document.querySelectorAll('[data-product]').length === 2);
  const names = await p.$$eval('[data-product] [data-name]', e => e.map(x => x.textContent));
  check(names.join() === 'Kıvırcık Marul,Maydanoz', 'katalogdaki ürünler gösteriliyor: ilk ürün öne çıkan kartta, pasif ürün gizli (' + names + ')');
  await p.locator('[data-product="maydanoz"] [data-add]').click();
  check((await p.locator('#form-count').innerText()).includes('1 ürün'), 'katalogdan gelen ürün sepete eklenebiliyor');
  await p.context().close();

  console.log('3b) Yavaş internet: ekran katalogu beklemez, katalog gelince yalnız ürünler yenilenir; telefondaki son katalog');
  { const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    let release; const gate = new Promise(r => { release = r; });
    await c.route(/\/site\/catalog/, async r => { await gate; r.continue(); });   // katalog biz bırakana kadar gelmez
    const q = await c.newPage(); const eq = []; q.on('pageerror', e => eq.push(e.message));
    await q.goto('http://localhost:8820/siparis', { waitUntil: 'domcontentloaded' });
    await q.click('[data-product="kivircik-marul"] [data-preset="2"]');
    check((await q.locator('#form-count').innerText()).includes('2 paket'), 'katalog gelmeden hazır poşet düğmesi çalışıyor (2 paket sepette)');
    await q.fill('[name=business]', 'Yavaş Hat Döner');
    await q.evaluate(() => { const f = document.querySelector('#order-form'); f.dataset.ayni = '1'; f.scrollIntoView();
      document.documentElement.style.overflowAnchor = 'none'; });   // iPhone Safari gibi: tarayıcı kaydırmayı kendisi sabitlemesin
    const top = await q.evaluate(() => document.querySelector('#order-form').getBoundingClientRect().top);
    release(); await q.waitForFunction(() => document.querySelector('[data-product="maydanoz"]')); await q.waitForTimeout(300);
    const st = await q.evaluate(() => ({ same: document.querySelector('#order-form').dataset.ayni === '1', top: document.querySelector('#order-form').getBoundingClientRect().top, biz: document.querySelector('[name=business]').value }));
    check(st.same && st.biz === 'Yavaş Hat Döner' && (await q.locator('#form-count').innerText()).includes('2 paket'), 'katalog gelince sayfa yenilenmedi: yazılan işletme adı ve sepet yerinde');
    check(Math.abs(st.top - top) < 3, `ürünler yenilenirken form ekranda yerinde kaldı (kayma ${Math.round(st.top - top)} px)`);
    await q.click('[data-product="maydanoz"] [data-add]');
    check((await q.locator('#form-count').innerText()).includes('2 ürün'), 'katalogla gelen yeni ürün sepete eklenebiliyor');
    check(eq.length === 0, 'sayfa hatası yok ' + eq.join(' | '));
    await c.route('http://localhost:8080/**', r => r.abort());   // aynı telefon, internet yok
    const q2 = await c.newPage(); await q2.goto('http://localhost:8820/siparis', { waitUntil: 'domcontentloaded' });
    check(await q2.locator('[data-product="maydanoz"]').count() === 1, 'internet yokken telefondaki son katalog beklemeden gösteriliyor (Maydanoz)');
    await q2.evaluate(() => { const k = JSON.parse(localStorage.getItem('yeşil-hat-katalog')); k.day = '2000-01-01'; k.catalog.products[0].price = 150; k.catalog.campaigns = [{ title: 'Eski kampanya', description: '' }]; localStorage.setItem('yeşil-hat-katalog', JSON.stringify(k)); });
    await q2.reload({ waitUntil: 'domcontentloaded' });
    check(await q2.locator('[data-product="maydanoz"]').count() === 1 && !(await q2.locator('#katalog').innerText()).includes('150') && await q2.locator('.op-camp').count() === 0, 'eski günden kalan katalogda fiyat ve kampanya gösterilmiyor');
    await c.close(); }

  console.log('3c) Bugün tükendi');
  { const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const put = c2 => api(`${DOCS}/site/catalog`, { method: 'PATCH', body: JSON.stringify({ fields: Object.fromEntries(Object.entries(c2).map(([k, v]) => [k, enc(v)])) }) }, true);
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    const q = await c.newPage(); const eq = []; q.on('pageerror', e => eq.push(e.message));
    await q.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await q.waitForFunction(() => document.querySelector('[data-product="maydanoz"]'));
    await q.click('[data-product="maydanoz"] [data-add]');
    await put({ ...cat, products: cat.products.map(x => x.id === 'maydanoz' ? { ...x, soldOut: today } : x.id === 'kivircik-marul' ? { ...x, soldOut: '2000-01-01' } : x) });
    await q.reload({ waitUntil: 'networkidle' }); await q.waitForFunction(() => document.querySelector('[data-product="maydanoz"][data-out="1"]'));
    check(await q.locator('[data-product="maydanoz"] [data-add]').isDisabled() && (await q.locator('[data-product="maydanoz"] [data-add]').innerText()) === 'Tükendi', 'tükenen ürün sitede görünüyor, düğmesi "Tükendi" ve kapalı');
    check(await q.locator('.cart-line').count() === 0, 'sepetteki ürün tükenince sepetten düştü');
    await q.click('[data-product="kivircik-marul"] [data-preset="2"]');
    check((await q.locator('#form-count').innerText()).includes('2 paket') && await q.locator('.feat .out-tag').count() === 0, 'dünkü "tükendi" işareti etkisiz: Kıvırcık sipariş edilebiliyor');
    check(eq.length === 0, 'sayfa hatası yok ' + eq.join(' | '));
    await put(cat); await c.close(); }

  console.log('4) Firestore\'a ulaşılamazsa');
  p = await site({ block: true });
  check(await p.locator('[data-product]').count() === 1, 'hazır katalogla açılıyor');
  check(await p.getAttribute('.feat img', 'src') === '/img/arsiv/g/kivircik-akdeniz.webp' && await p.locator('.feat img').evaluate(i => i.complete && i.naturalWidth > 0), 'öne çıkan ürün fotoğrafının küçük (geniş) kopyası yüklendi');
  { const dir = path.join(ROOT, 'site/public/img/arsiv'), all = fs.readdirSync(dir).filter(f => f.endsWith('.webp'));
    check(all.length > 0 && all.every(f => ['k', 'g', 'o'].every(d => fs.existsSync(path.join(dir, d, f)))), `her arşiv fotoğrafının küçük (k/), geniş (g/) ve orta (o/) kopyası var (${all.length}); eksikse: python3 -I scripts/kucuk-gorseller.py`); }
  await placeOrder(p);
  check(/WhatsApp/.test(await p.locator('h1').innerText()) && (await p.inputValue('#contact-text')).includes('Kor Ateş Döner'), 'kayıt olmasa da WhatsApp mesajı hazır gösteriliyor');
  await p.context().close();

  console.log('5) Defter siparişi görüyor');
  await api(`http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, { method: 'POST', body: JSON.stringify({ localId: OWNER, email: EMAIL, password: PASS }) }, true);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.KT_EMULATOR = true; });
  const dp = await ctx.newPage(); dp.on('dialog', x => x.accept());
  await dp.goto('http://localhost:8821/', { waitUntil: 'networkidle' });
  await dp.evaluate(([e, pw]) => firebase.auth().signInWithEmailAndPassword(e, pw), [EMAIL, PASS]);
  let seen = false; for (let i = 0; i < 60 && !seen; i++) { seen = await dp.evaluate(x => orders.some(o => o.id === x), id); if (!seen) await dp.waitForTimeout(250); }
  check(seen, 'siteden gelen sipariş defterin Sipariş listesinde');
  const o = await dp.evaluate(x => orders.find(o => o.id === x), id);
  check(o && o.business === 'Kor Ateş Döner' && o.lines[0].qty === 2 && o.note === 'Sabah teslim', 'sipariş bilgileri doğru');
  await dp.evaluate(x => setOrderState(x, 'hazir'), id);
  let st = ''; for (let i = 0; i < 40 && st !== 'hazir'; i++) { await dp.waitForTimeout(250); const r = await (await api(`${DOCS}/users/${OWNER}/orders/${id}`, {}, true)).json(); st = r.fields.data.mapValue.fields.state.stringValue; }
  check(st === 'hazir', 'defter sahibi siparişi güncelleyebiliyor (durum buluta gitti)');

  console.log('6) Yeni sipariş bildirimi');
  const id2 = uuid(); await commit(OWNER, id2, order(id2, { business: 'Lezzet Kafe' }));
  check(await dp.waitForFunction(() => { const t = document.getElementById('order-toast'); return t && t.classList.contains('show') && t.textContent.includes('Lezzet Kafe'); }, null, { timeout: 15000 }).then(() => true, () => false), 'siteden sipariş gelince üstte "Yeni sipariş: Lezzet Kafe" bildirimi');
  await dp.click('#order-toast');
  check(await dp.evaluate(() => !document.getElementById('tab-orders').classList.contains('hidden') && !document.getElementById('order-toast').classList.contains('show')), 'bildirime dokununca Sipariş sekmesi açılıyor');
  await dp.evaluate(x => setOrderState(x, 'hazir'), id2); await dp.waitForTimeout(1500);
  check(await dp.evaluate(() => !document.getElementById('order-toast').classList.contains('show')), 'kendi yaptığımız değişiklik bildirim çıkarmıyor');

  console.log('7) Site ürünleri ve günlük fiyat (defterden)');
  await dp.evaluate(() => openSiteCatalog());
  await dp.waitForFunction(() => document.querySelectorAll('#site-list .sc-row').length === 3);
  await dp.fill('[data-price="kivircik-marul"]', '150');
  check((await dp.locator('[data-per-of="kivircik-marul"]').innerText()) === '(adet 15 ₺)', 'fiyat yazınca adet fiyatı hesaplanıyor: (adet 15 ₺)');
  await dp.click('text=Günlük fiyatları yayınla'); await dp.waitForSelector('#site-msg.sc-ok');
  const today = await dp.evaluate(() => getTodayString());
  let cdoc = (await (await api(`${DOCS}/site/catalog`)).json()).fields;
  check(cdoc.priceDate.stringValue === today && cdoc.products.arrayValue.values.find(v => v.mapValue.fields.id.stringValue === 'kivircik-marul').mapValue.fields.price.integerValue === '150', 'fiyat ve bugünün tarihi siteye yazıldı');
  await dp.evaluate(() => siteEditProduct(''));
  await dp.fill('#site-form [name=name]', 'Roka'); await dp.fill('#site-form [name=unit]', '1 kasa · 20 adet'); await dp.fill('#site-form [name=price]', '90');
  await dp.fill('#site-form [name=category]', 'Yeşillikler'); await dp.check('#site-form [name=active]');
  await dp.setInputFiles('#site-form [name=photo]', path.join(ROOT, 'site/public/img/marul.webp'));
  await dp.waitForSelector('#site-photo-prev img');
  await dp.click('#site-form button[type=submit]'); await dp.waitForSelector('#site-msg.sc-ok');
  check(await dp.evaluate(() => !document.getElementById('site-main').classList.contains('hidden') && document.querySelectorAll('#site-list .sc-row').length === 4), 'yeni ürün listeye eklendi');
  cdoc = (await (await api(`${DOCS}/site/catalog`)).json()).fields;
  const rokaImg = cdoc.products.arrayValue.values.find(v => v.mapValue.fields.id.stringValue === 'roka').mapValue.fields.image.stringValue;
  const rokaFoto = (await (await api(`${DOCS}/site/foto-roka`)).json()).fields;
  check(/^foto:roka:/.test(rokaImg) && /^data:image\//.test(rokaFoto.data.stringValue) && !JSON.stringify(cdoc).includes('data:image'), 'fotoğraf ayrı belgede (site/foto-roka), katalogda yalnızca adı (' + rokaImg + '): katalog küçük kalıyor');
  await dp.evaluate(() => { for (const k in sitePhotos) delete sitePhotos[k]; openSiteCatalog(); });
  check(await dp.waitForFunction(() => { const r = [...document.querySelectorAll('#site-list .sc-row')].find(x => x.textContent.includes('Roka')); return r && r.querySelector('img[src^="data:image/"]'); }, null, { timeout: 8000 }).then(() => true, () => false), 'defter listesinde fotoğraf ayrı belgeden okunup gösteriliyor');
  p = await site(); await p.waitForFunction(() => document.querySelector('[data-product="roka"]'));
  const kv = await p.locator('[data-product="kivircik-marul"] [data-price]').textContent();
  check(/Bugünün fiyatı/i.test(kv) && /150 ₺/.test(kv) && kv.includes('(adet 15 ₺)'), 'sitede: Bugünün fiyatı 150 ₺ (adet 15 ₺) → ' + kv.replace(/\s+/g, ' '));
  check(await p.waitForFunction(() => /^data:image\/(?!gif)/.test(document.querySelector('[data-product="roka"] img').src), null, { timeout: 8000 }).then(() => true, () => false), 'yeni ürün fotoğrafıyla sitede (ayrı belgeden geldi)');
  check((await p.locator('[data-product="roka"] [data-price]').textContent()).includes('(adet 4,5 ₺)'), 'kuruşlu adet fiyatı: (adet 4,5 ₺)');
  await p.context().close();
  await dp.click('[data-out="roka"]'); await dp.waitForFunction(() => /Bugün tükendi/.test(document.getElementById('site-msg').textContent));
  check((await dp.locator('[data-out="roka"]').textContent()) === 'Satışa aç' && (await dp.locator('#site-list').innerText()).includes('bugün tükendi'), 'defterde "Bugün tükendi" → listede işaretli, düğme "Satışa aç"');
  p = await site(); await p.waitForFunction(() => document.querySelector('[data-product="roka"][data-out="1"]'));
  check(await p.locator('[data-product="roka"] [data-add]').isDisabled(), 'sitede Roka "Tükendi", sepete eklenemiyor');
  await p.context().close();
  await dp.click('[data-out="roka"]'); await dp.waitForFunction(() => /yeniden satışta/.test(document.getElementById('site-msg').textContent));
  p = await site(); await p.waitForFunction(() => document.querySelector('[data-product="roka"]') && !document.querySelector('[data-product="roka"][data-out]'));
  check(await p.locator('[data-product="roka"] [data-add]').isEnabled(), '"Satışa aç" ile yeniden sipariş verilebiliyor');
  await p.context().close();
  await dp.click('[data-toggle="roka"]'); await dp.waitForFunction(() => /listede/.test(document.getElementById('site-msg').textContent));
  check(await dp.locator('[data-toggle="roka"]').textContent() === 'Sitede yayınla', 'ürün kartında: Sitede yayınla düğmesine döndü');
  p = await site(); await p.waitForTimeout(800);
  check(await p.locator('[data-product="roka"]').count() === 0 && !p.reqs.some(u => u.includes('foto-roka')), 'karttan kaldırılan ürün sitede yok, fotoğrafı da indirilmiyor');
  await p.context().close();
  await dp.click('[data-toggle="roka"]'); await dp.waitForFunction(() => /sitede yayınlandı/.test(document.getElementById('site-msg').textContent));
  p = await site(); await p.waitForFunction(() => document.querySelector('[data-product="roka"]'));
  check(true, 'karttan yeniden yayınlanan ürün sitede'); await p.context().close();
  await dp.evaluate(() => siteEditProduct('roka')); await dp.click('#site-del'); await dp.waitForSelector('#site-msg.sc-ok');
  p = await site(); await p.waitForTimeout(800);
  check(await p.locator('[data-product="roka"]').count() === 0 && await p.locator('[data-product="kivircik-marul"]').count() === 1, 'ürün siteden kaldırıldı');
  { let gone = false; for (let i = 0; i < 20 && !gone; i++) { gone = (await api(`${DOCS}/site/foto-roka`)).status === 404; if (!gone) await dp.waitForTimeout(200); }
    check(gone, 'ürün silinince fotoğraf belgesi de silindi'); }
  await p.context().close();

  console.log('7b) Satışa çevirince site fiyatı');
  await dp.evaluate(() => { closeModal('site-modal'); localStorage.removeItem('tp_sitecat'); });
  await dp.evaluate(x => orderToSale(x), id);
  const row = await dp.$eval('#sale-items-container .item-row', r => [r.querySelector('.row-qty').value, r.querySelector('.row-unit').value, r.querySelector('.row-price').value]);
  check(row.join() === '20,adet,15', 'buluttaki günlük fiyat satış formunda: 20 adet × 15 ₺ → ' + row);
  await dp.evaluate(() => closeModal('sale-modal'));

  console.log('7c) Talep anındaki fiyat siparişte saklanır');
  p = await site(); await p.waitForFunction(() => document.querySelector('[data-product="kivircik-marul"] [data-price]'));
  const qid = await placeOrder(p, 'kivircik-marul');
  check((await p.inputValue('#contact-text')).includes('Tahmini tutar: 300 ₺'), 'müşteri mesajında "Tahmini tutar: 300 ₺"');
  await p.context().close();
  const qd = (await (await api(`${DOCS}/users/${OWNER}/orders/${qid}`, {}, true)).json()).fields.data.mapValue.fields;
  check(qd.lines.arrayValue.values[0].mapValue.fields.price.integerValue === '150', 'siparişe talep anındaki poşet fiyatı (150 ₺) kaydedildi');
  await dp.evaluate(() => openSiteCatalog()); await dp.waitForSelector('[data-price="kivircik-marul"]');
  await dp.fill('[data-price="kivircik-marul"]', '165'); await dp.click('text=Günlük fiyatları yayınla'); await dp.waitForSelector('#site-msg.sc-ok');
  await dp.evaluate(() => closeModal('site-modal'));
  await dp.waitForFunction(x => orders.some(o => o.id === x), qid, { timeout: 15000 });
  await dp.evaluate(() => switchTab('tab-orders', true));
  check((await dp.locator('#orders-list').innerText()).includes('Talep anındaki tutar: ₺300,00'), 'sipariş kartında "Talep anındaki tutar: ₺300,00"');
  await dp.evaluate(x => orderToSale(x), qid);
  const note = (await dp.locator('#sale-order-price').textContent()).replace(/\s+/g, ' ');
  check(/Talep anında ₺300,00/.test(note) && /Güncel fiyatla ₺330,00/.test(note), 'satış formunda: ' + note.replace(/\s+/g, ' '));
  const rp = () => dp.$eval('#sale-items-container .item-row', r => [r.querySelector('.row-qty').value, r.querySelector('.row-price').value].join());
  check(await rp() === '20,15', 'önerilen fiyat talep anındaki: 20 adet × 15 ₺');
  await dp.click('#sale-order-price button');
  check(await rp() === '20,16.5', '"Güncel fiyatı kullan" → 20 adet × 16,5 ₺');
  await dp.evaluate(() => closeModal('sale-modal'));
  await dp.evaluate(() => openModal('sale-modal'));
  check(await dp.evaluate(() => document.getElementById('sale-order-price').classList.contains('hidden')), 'normal satışta fiyat notu görünmüyor');
  await dp.evaluate(() => closeModal('sale-modal'));

  console.log('8) Telefon bildirimi aboneliği');
  await dp.evaluate(() => {
    const fake = { toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/test-telefon', keys: { p256dh: 'BTest', auth: 'aTest' } }) };
    PushManager.prototype.getSubscription = async () => null; PushManager.prototype.subscribe = async () => fake; // gerçek push servisi testte yok
    let perm = 'default'; Object.defineProperty(Notification, 'permission', { get: () => perm }); Notification.requestPermission = async () => (perm = 'granted'); // headless izin veremiyor
  });
  await dp.evaluate(() => askOrderNotify());
  const subs = await (await api(`${DOCS}/users/${OWNER}/push`, {}, true)).json();
  check((subs.documents || []).some(d => d.fields.sub.mapValue.fields.endpoint.stringValue.endsWith('test-telefon')), '"Bildirimleri aç" telefonu buluta kaydetti');
  check(await dp.evaluate(() => document.getElementById('notify-btn').classList.contains('hidden')), 'kayıttan sonra düğme gizlendi');

  console.log('9) Sipariş ekranı: hazır poşet, canlı tutar, hatırlama, tek dokunuşla gönder');
  const ctx9 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx9.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
  await ctx9.route('https://ntfy.sh/**', r => r.fulfill({ status: 200, body: '{}' }));
  p = await ctx9.newPage(); await p.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelector('.feat[data-product="kivircik-marul"] [data-price]'));
  const K = '[data-product="kivircik-marul"]';
  await p.click(`${K} [data-preset="1"]`);
  check(await p.locator(`${K} [data-preset="1"].on`).count() === 1 && (await p.locator(`${K} [data-sum]`).innerText()).replace(/\s+/g, ' ').includes('1 poşet · 10 adet 165 ₺'), 'hazır "1" poşet: seçili, özet "1 poşet · 10 adet · 165 ₺"');
  await p.click(`${K} [data-preset="2"]`);
  check((await p.locator('#form-count').innerText()).includes('2 paket · 330 ₺'), 'hazır "2": sepet 2 paket · 330 ₺');
  check((await p.locator('.cb-total').innerText()) === '330 ₺' && (await p.locator('[data-cb-sub]').innerText()).includes('2 paket'), 'alt çubukta toplam "330 ₺ · 2 paket"');
  await p.locator('.cart-line .stepper button').last().click();
  check((await p.locator('.cart-line .line-total').innerText()) === '495 ₺' && (await p.locator('.cart-total strong').innerText()) === '495 ₺' && await p.locator(`${K} [data-preset="3"].on`).count() === 1, 'sepette + ile 3 poşet: 495 ₺, hazır "3" seçili');
  await p.click(`${K} [data-custom]`); await p.fill(`${K} [data-amount]`, '7'); await p.locator(`${K} [data-amount]`).dispatchEvent('change');
  check((await p.locator('#form-count').innerText()).includes('7 paket') && await p.locator(`${K} [data-preset].on`).count() === 0, '"Başka miktar" ile 7 poşet (hazır düğme seçili değil)');
  await p.click(`${K} [data-preset="1"]`);
  check((await p.locator('.cart-line .stepper button').first().innerText()) === '×', '1 pakete inince sepetteki − düğmesi × (kaldır)');
  await p.locator('.cart-line .stepper button').first().click();
  check(await p.locator('.cart-line').count() === 0 && await p.locator(`${K} [data-preset].on`).count() === 0 && (await p.locator(`${K} [data-sum]`).innerText()) === 'Poşet sayısını seçin', '× ile sepetten çıktı');
  const id9 = await placeOrder(p, 'kivircik-marul');
  check(!!id9, 'tek adımda gönderildi');
  await p.goto('http://localhost:8820/siparis?tekrar', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelector('.button.repeat'));
  check((await p.locator('.button.repeat').innerText()).includes('2 poşet Kıvırcık Marul'), '"Geçen siparişi tekrarla: 2 poşet Kıvırcık Marul"');
  await p.click('.button.repeat');
  check(await p.locator('#saved-info').isVisible() && (await p.locator('#saved-name').innerText()) === 'Kor Ateş Döner' && await p.locator('#info-fields').isHidden(), 'işletme bilgileri hatırlandı: form yerine "Kor Ateş Döner" özeti');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
  check((await p.locator('[data-cb-go]').innerText()) === 'Siparişi gönder', 'bilgiler kayıtlı: alttaki çubukta "Siparişi gönder"');
  await p.click('[data-cart-link]'); await p.waitForSelector('#copy-text');
  const id9b = await p.getAttribute('[data-saved]', 'data-saved');
  const d9 = (await (await api(`${DOCS}/users/${OWNER}/orders/${id9b}`, {}, true)).json()).fields.data.mapValue.fields;
  check(d9.business.stringValue === 'Kor Ateş Döner' && d9.phone.stringValue === '+905321112233' && d9.lines.arrayValue.values[0].mapValue.fields.qty.integerValue === '2', 'tekrarla → çubuktan gönder: iki dokunuşla kaydedildi');
  await p.goto('http://localhost:8820/siparis?duzenle', { waitUntil: 'networkidle' }); await p.click(`${K} [data-preset="1"]`);
  await p.click('#edit-info');
  check(await p.locator('#info-fields').isVisible() && (await p.inputValue('[name=business]')) === 'Kor Ateş Döner', '"Düzenle" ile kayıtlı bilgiler açılıp değiştirilebiliyor');
  await ctx9.close();

  console.log('9b) Eski tarayıcılar: randomUUID / requestSubmit / replaceChildren yok; çerez ve depolama kapalı');
  { const old = await b.newContext({ viewport: { width: 390, height: 844 } });
    await old.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; delete Crypto.prototype.randomUUID; delete HTMLFormElement.prototype.requestSubmit; delete Element.prototype.replaceChildren; });
    const o = await old.newPage(); const eo = []; o.on('pageerror', e => eo.push(e.message));
    await o.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    check(await o.locator('.checkout-bar').isHidden(), 'sepet boşken alttaki çubuk gizli');
    const ido = await placeOrder(o, 'kivircik-marul');
    check(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(ido) && (await api(`${DOCS}/users/${OWNER}/orders/${ido}`, {}, true)).ok, 'randomUUID olmadan talep kodu üretildi, sipariş kaydedildi');
    await o.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await o.click(`${K} [data-preset="1"]`);
    await o.evaluate(() => scrollTo(0, 0)); await o.waitForTimeout(400); await o.click('[data-cart-link]'); await o.waitForSelector('#copy-text');
    check(!!(await o.getAttribute('[data-saved]', 'data-saved')), 'requestSubmit olmadan alttaki çubuktan gönderildi');
    check(eo.length === 0, 'eski tarayıcı benzetiminde sayfa hatası yok ' + eo.join(' | '));
    await old.close();
    const ns = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ns.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080';
      for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('Erişim engellendi', 'SecurityError'); } }); });
    const q = await ns.newPage(); const eq = []; q.on('pageerror', e => eq.push(e.message));
    await q.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    const idq = await placeOrder(q, 'kivircik-marul');
    await q.goto('http://localhost:8820/siparislerim', { waitUntil: 'networkidle' });
    check(!!idq && eq.length === 0 && (await q.locator('#my-orders').innerText()).includes('henüz sipariş verilmedi'), 'çerez/depolama kapalıyken sipariş gidiyor, Siparişlerim açılıyor ' + eq.join(' | '));
    await ns.close();
    const js = fs.readFileSync(path.join(ROOT, 'site/public/site.js'), 'utf8'), css = fs.readFileSync(path.join(ROOT, 'site/public/style.css'), 'utf8');
    check(!/\?\.(?=[\w$([])|\?\?/.test(js) && !css.includes(':has('), "site.js'de ?. / ?? yok (eski tarayıcıda sözdizimi hatası), CSS'te :has( yok"); }

  console.log('9c) Haftalık düzenli sipariş');
  { const wc = await b.newContext({ viewport: { width: 390, height: 844 } });
    await wc.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    const w = await wc.newPage(); const ew = []; w.on('pageerror', e => ew.push(e.message));
    await w.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await w.click(`${K} [data-preset="2"]`);
    await w.fill('[name=business]', 'Haftalık Döner'); await w.selectOption('[name=businessType]', 'Dönerci');
    await w.fill('[name=contact]', 'Ayşe'); await w.fill('[name=phone]', '0532 111 22 44'); await w.selectOption('[name=district]', 'Kepez');
    check(await w.locator('#wk-days').isHidden(), 'gün seçimi başta kapalı');
    await w.check('#weekly-on');
    const want = await w.evaluate(() => { const d = new Date(); if (d.toTimeString().slice(0, 5) >= '16:00') d.setDate(d.getDate() + 1); if (d.getDay() === 6) d.setDate(d.getDate() + 1); return String(d.getDay()); });
    check(await w.locator('#wk-days').isVisible() && JSON.stringify(await w.$$eval('#wk-days input:checked', l => l.map(x => x.value))) === `["${want}"]`, '"Her hafta tekrarlansın": günler açıldı, teslim günü seçili');
    const box = await w.locator('.wk-chips label').first().boundingBox();
    check(box && box.height >= 44 && box.width >= 44, `gün düğmesi parmakla basılacak boyutta (${box && Math.round(box.width)}×${box && Math.round(box.height)})`);
    await w.locator(`#wk-days input[value="${want}"]`).click({ force: true });   // varsayılanı kaldır: hiç gün yok
    await w.click('#send-order');
    check(await w.locator('#wk-err').isVisible() && await w.locator('#copy-text').count() === 0, 'gün seçilmezse "En az bir gün seçin", gönderilmiyor');
    for (const v of ['1', '4']) await w.locator(`#wk-days input[value="${v}"]`).click({ force: true });
    check(await w.locator('#wk-err').isHidden(), 'gün seçince uyarı kalktı');
    await w.click('#send-order'); await w.waitForSelector('#copy-text');
    const idw = await w.getAttribute('[data-saved]', 'data-saved');
    const dw = (await (await api(`${DOCS}/users/${OWNER}/orders/${idw}`, {}, true)).json()).fields.data.mapValue.fields;
    check(JSON.stringify((dw.weekly && dw.weekly.arrayValue.values || []).map(v => v.integerValue)) === '["1","4"]', 'Firestore\'da düzenli günler: pazartesi, perşembe');
    check((await w.locator('#contact-text').textContent()).includes('Düzenli sipariş: her hafta Pazartesi, Perşembe'), 'WhatsApp mesajında "Düzenli sipariş: her hafta Pazartesi, Perşembe"');
    await w.goto('http://localhost:8820/siparislerim', { waitUntil: 'networkidle' }); await w.waitForSelector('.mo-card');
    check((await w.locator('.mo-weekly').first().innerText()) === 'Her hafta: Pazartesi, Perşembe', 'Siparişlerim\'de "Her hafta: Pazartesi, Perşembe"');
    await w.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await w.click(`${K} [data-preset="1"]`);
    await w.click('#edit-info').catch(() => {});
    check(!(await w.isChecked('#weekly-on')) && await w.locator('#wk-days').isHidden(), 'yeni siparişte düzenli sipariş kapalı başlar');
    check(ew.length === 0, 'sayfa hatası yok ' + ew.join(' | '));
    await wc.close(); }

  console.log('10) Ana sayfa vitrini ve /siparis');
  const ctx10 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx10.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
  await ctx10.route('https://ntfy.sh/**', r => r.fulfill({ status: 200, body: '{}' }));
  p = await ctx10.newPage(); const e10 = []; p.on('pageerror', e => e10.push(e.message)); p.reqs10 = []; p.on('request', r => p.reqs10.push(r.url()));
  await p.goto('http://localhost:8820/', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelectorAll('.show-card').length === 2);
  check(await p.evaluate(() => { scrollTo(0, 1e6); return [...document.querySelectorAll('.footer-links a')].pop().getBoundingClientRect().bottom <= document.querySelector('.mobile-actions').getBoundingClientRect().top; }), 'telefonda alt menünün son bağlantısı sabit çubuğun altında kalmıyor');
  await p.waitForFunction(() => [...document.querySelectorAll('.kitchen-grid img, .origin-grid img')].every(i => i.complete && i.naturalWidth > 0));
  check(await p.evaluate(() => { const k = [...document.querySelectorAll('.kitchen-grid img')], o = [...document.querySelectorAll('.origin-grid img')];
    return k.length === 4 && o.length === 3 && k.every(i => i.currentSrc.includes('/img/arsiv/o/')) && o.every(i => i.currentSrc.includes('/img/arsiv/g/')); }) && !p.reqs10.some(u => /\/img\/arsiv\/(kivircik|duz)[\w-]*\.webp/.test(u)),
    'telefonda galeri fotoğrafları küçük kopyadan (dikey kartlar 600 px, yatay kartlar 3:2; asıl fotoğraf inmiyor)');
  check(await p.evaluate(() => [...document.querySelectorAll('.brand img')].every(i => i.currentSrc.endsWith('/img/logo-144.webp') && i.naturalWidth === 144)) && !p.reqs10.some(u => u.includes('/img/logo.webp')), 'logo küçük kopyadan (logo-144)');
  const heroSrc = () => p.evaluate(() => { const i = document.querySelector('.hero-image img'); return i.complete && i.naturalWidth > 0 ? i.currentSrc.replace(/^.*\/img\//, '') : ''; });
  check(await heroSrc() === 'sef-tel-744.avif' && !p.reqs10.some(u => u.endsWith('/img/sef.webp')), 'telefonda üst fotoğraf görünen kısmı kırpılmış kopyadan (sef-tel, AVIF); asıl inmiyor');
  await p.setViewportSize({ width: 1366, height: 768 });
  check(await p.waitForFunction(() => { const i = document.querySelector('.hero-image img'); return i.complete && i.naturalWidth > 0 && i.currentSrc.endsWith('/img/sef.webp'); }, null, { timeout: 5000 }).then(() => true, () => false), 'masaüstünde üst fotoğraf asıl dosyadan');
  await p.setViewportSize({ width: 390, height: 844 });
  check(await p.getAttribute('.hero-actions a.primary', 'href') === '/siparis' && await p.locator('#order-form').count() === 0, 'ana sayfada sipariş formu yok; "Sipariş oluştur" /siparis\'e gidiyor');
  check((await p.locator('.show-card').first().textContent()).includes('165 ₺') && await p.locator('.show-card a[href="/siparis"]').count() === 2 && await p.locator('.how-steps li').count() === 3, 'vitrinde güncel fiyatlı ürünler, "Sipariş ver" bağlantıları ve 3 adım');
  await p.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelectorAll('[data-product]').length === 2 && document.querySelector('.feat [data-price]'));
  await p.click('[data-product="maydanoz"] [data-add]');
  await p.goto('http://localhost:8820/', { waitUntil: 'networkidle' }); await p.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelector('.cart-line'));
  check(await p.locator('h1').innerText() === 'Kaç poşet istersiniz?' && (await p.locator('.cart-line strong').innerText()) === 'Maydanoz', 'sepet sayfalar arasında korunuyor');
  await p.click('[data-product="kivircik-marul"] [data-preset="2"]');
  await p.locator('.cart-line', { hasText: 'Maydanoz' }).locator('.stepper button').first().click();   // maydanozu çıkar (1 → ×)
  check((await p.locator('.cb-total').innerText()) === '330 ₺', 'alt çubukta 330 ₺');
  await p.fill('[name=business]', 'Sipariş Ekranı Kafe'); await p.selectOption('[name=businessType]', 'Kafe');
  await p.fill('[name=contact]', 'Ayşe'); await p.fill('[name=phone]', '0533 222 33 44'); await p.selectOption('[name=district]', 'Aksu');
  await p.click('#send-order'); await p.waitForSelector('#copy-text');
  const id10 = await p.getAttribute('[data-saved]', 'data-saved');
  const d10 = (await (await api(`${DOCS}/users/${OWNER}/orders/${id10}`, {}, true)).json()).fields.data.mapValue.fields;
  check(d10.business.stringValue === 'Sipariş Ekranı Kafe' && d10.lines.arrayValue.values.length === 1 && d10.lines.arrayValue.values[0].mapValue.fields.qty.integerValue === '2', '/siparis ekranından sipariş deftere kaydedildi');
  check(e10.length === 0, 'sayfa hatası yok ' + e10.slice(0, 2));
  for (const [day, hhmm, want] of [['01', '10:30', 'bugün akşam'], ['01', '16:30', 'yarın akşam'], ['04', '17:00', 'pazar akşamı'], ['05', '10:00', 'yarın akşam']]) {   // 16.00 ve cumartesi kuralı
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(([t]) => { const R = Date, f = new R(`2026-12-${t}:00`).getTime(); window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [f])); } static now() { return f; } }; window.YH_FIRESTORE = 'http://localhost:8080'; }, [day + 'T' + hhmm]);
    const q = await c.newPage(); await q.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    await q.waitForFunction(() => document.querySelector('.feat [data-price]'));
    const note = await q.locator('[data-cutoff-now]').innerText(), rules = await q.locator('#cutoff-note').textContent(), head = await q.locator('[data-when]').innerText();
    await q.click('[data-product="kivircik-marul"] [data-preset="1"]'); await q.selectOption('[name=district]', 'Kepez');
    const hint = await q.locator('#delivery-hint').innerText(); await q.selectOption('[name=district]', 'Döşemealtı');
    const hint2 = await q.locator('#delivery-hint').innerText();
    check(note.includes(`Şimdi verirseniz ${want} teslim`) && head.toLocaleLowerCase('tr').startsWith(want) && rules.includes('16.00’ya kadar') && hint.includes(want) && hint2.includes('Döşemealtı’na sevkiyat gününü'), `${day}.12 ${hhmm}: "${want} teslim" (başlık, not, ilçe ipucu); Döşemealtı'da sevkiyat günü`);
    await c.close();
  }
  await ctx10.close();

  console.log('11) Eski adresten yeni alan adına yönlendirme');
  for (const up of [true, false]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c.route(/^https:\/\/(yesilhat-antalya\.web\.app|yesilhatantalya\.com\.tr)\//, async r => {
      const url = new URL(r.request().url());
      if (url.hostname === 'yesilhatantalya.com.tr' && !up) return r.abort();   // alan adı henüz açık değil
      if (url.hostname === 'firestore.googleapis.com') return r.abort();
      let u = url.pathname; if (u === '/') u = '/index.html'; else if (!path.extname(u)) u += '.html';
      try { r.fulfill({ status: 200, contentType: { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' }[path.extname(u)] || 'text/html', body: fs.readFileSync(path.join(ROOT, 'site/public', u)) }); }
      catch (e) { r.fulfill({ status: 404, body: '' }); }
    });
    await c.route('https://firestore.googleapis.com/**', r => r.abort());
    const q = await c.newPage();
    await q.goto('https://yesilhat-antalya.web.app/siparis?utm_source=brosur', { waitUntil: 'load' });
    await q.waitForTimeout(2500);
    if (up) check(q.url() === 'https://yesilhatantalya.com.tr/siparis?utm_source=brosur' && (await q.inputValue('#order-source')) === 'Broşür', 'yeni adres açıkken eski karekod → yesilhatantalya.com.tr/siparis (kaynak Broşür korunuyor)');
    else check(q.url().startsWith('https://yesilhat-antalya.web.app/siparis') && await q.locator('.feat, .order-item').count() > 0, 'yeni adres açık değilse yönlendirmiyor, eski adreste çalışıyor');
    await c.close();
  }

  console.log('12) Kampanyalar, Siparişlerim, KVKK, harita');
  // kampanyayı defterden ekle
  await dp.evaluate(() => openSiteCatalog()); await dp.waitForSelector('#site-camps');
  await dp.fill('#camp-title', 'İlk siparişe 1 poşet hediye'); await dp.fill('#camp-desc', 'Yeni müşterilere');
  await dp.click('text=Kampanya ekle'); await dp.waitForSelector('#site-msg.sc-ok');
  check((await dp.locator('#site-camps').innerText()).includes('İlk siparişe 1 poşet hediye'), 'defterden kampanya eklendi');
  const c12 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c12.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
  await c12.route('https://ntfy.sh/**', r => r.fulfill({ status: 200, body: '{}' }));
  p = await c12.newPage(); const e12 = []; p.on('pageerror', e => e12.push(e.message));
  await p.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await p.waitForFunction(() => document.querySelector('.op-camp'));
  check((await p.locator('.op-camp').innerText()).includes('İlk siparişe 1 poşet hediye'), 'sipariş ekranında kampanya bandı');
  await p.goto('http://localhost:8820/', { waitUntil: 'networkidle' }); await p.waitForFunction(() => document.querySelector('.campaign-grid'));
  check((await p.locator('.campaign-grid').innerText()).includes('Yeni müşterilere'), 'ana sayfada kampanya');
  await p.locator('.dmap img').scrollIntoViewIfNeeded(); await p.waitForFunction(() => document.querySelector('.dmap img').complete);
  check(await p.locator('.dmap img').evaluate(i => i.naturalWidth > 0) && await p.locator('.dmap .dm-key').count() === 2 && (await p.locator('.dmap').innerText()).includes('OpenStreetMap'), 'ana sayfada teslimat haritası (görsel yüklendi, açıklama ve OSM atfı var)');
  await dp.evaluate(() => siteToggleCampaign(0)); await dp.waitForTimeout(800);
  await p.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await p.waitForTimeout(900);
  check(await p.locator('.op-camp').count() === 0, 'gizlenen kampanya sitede görünmüyor');
  // Siparişlerim
  await p.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await p.waitForFunction(() => document.querySelector('.feat [data-price]'));
  check((await p.locator('#order-form .fine a[href="/kvkk"]').count()) === 1, 'sipariş formunda KVKK aydınlatma metni bağlantısı');
  check(await p.locator('#urunler').count() === 1, 'sipariş ekranında "Ürün seçin" bağlantısının hedefi var');
  { const pub = f => fs.readFileSync(path.join(ROOT, 'site/public', f), 'utf8');
    check(pub('404.html').includes('Sayfa bulunamadı') && pub('siparislerim.html').includes('noindex') && ['teslimat-bolgeleri.html', 'kvkk.html', 'siparis.html'].every(f => pub(f).includes('og:image" content="https://yesilhatantalya.com.tr/img/paylasim.jpg')) && fs.existsSync(path.join(ROOT, 'site/public/img/paylasim.jpg')),
      '404 sayfası, Siparişlerim Google dışı, sayfalarda paylaşım görseli'); }
  const id12 = await placeOrder(p, 'kivircik-marul');
  check(await p.locator('.receipt-mine[href="/siparislerim"]').count() === 1, 'onay sayfasında "Siparişlerim" bağlantısı');
  await p.goto('http://localhost:8820/siparislerim', { waitUntil: 'networkidle' }); await p.waitForSelector('.mo-card .mo-state');
  check((await p.locator('.mo-card').first().innerText()).includes('2 poşet Kıvırcık Marul') && (await p.locator('.mo-state').first().innerText()) === 'Alındı', 'Siparişlerim: yeni sipariş "Alındı"');
  await dp.evaluate(() => closeModal('site-modal'));
  await dp.waitForFunction(x => orders.some(o => o.id === x), id12, { timeout: 15000 });
  await dp.evaluate(x => setOrderState(x, 'hazir'), id12); await dp.waitForTimeout(1500);
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForSelector('.mo-card .mo-state');
  check((await p.locator('.mo-state').first().innerText()) === 'Hazırlanıyor', 'defterde "Hazırlanıyor" yapılınca Siparişlerim\'de "Hazırlanıyor"');
  await dp.evaluate(x => setOrderState(x, 'yolda'), id12); await dp.waitForTimeout(1500);
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForSelector('.mo-card .mo-state');
  check((await p.locator('.mo-state').first().innerText()) === 'Yolda', 'defterde "Yola çıktı" deyince Siparişlerim\'de "Yolda"');
  await p.click('.mo-again'); await p.waitForURL('**/siparis'); await p.waitForFunction(() => document.querySelector('.cart-line'));
  check((await p.locator('.cart-line').first().innerText()).includes('Kıvırcık Marul'), '"Tekrar sipariş ver" sepeti dolduruyor');
  // kurallar
  check((await api(`${DOCS}/orderStatus/${id12}`)).status === 200, 'durum kodu bilen herkese açık (yalnızca o sipariş)');
  check((await api(`${DOCS}/orderStatus`)).status === 403, 'durum listesi kimseye açık değil');
  check((await api(`${DOCS}/orderStatus/${id12}?updateMask.fieldPaths=state`, { method: 'PATCH', body: JSON.stringify({ fields: { state: { stringValue: 'teslim' } } }) })).status === 403, 'ziyaretçi durumu değiştiremiyor');
  // KVKK
  await p.goto('http://localhost:8820/kvkk', { waitUntil: 'load' });
  check((await p.locator('h1').innerText()) === 'KVKK Aydınlatma Metni' && (await p.locator('main').innerText()).includes('KVKK m. 11'), 'KVKK sayfası açılıyor');
  check(e12.length === 0, 'sayfa hatası yok ' + e12.slice(0, 2));
  await c12.close();

  console.log('13) Bot tuzağı');
  { const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    const q = await c.newPage(); await q.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); await q.waitForFunction(() => document.querySelector('.feat [data-price]'));
    await q.click('[data-product="kivircik-marul"] [data-preset="1"]');
    await q.fill('[name=business]', 'Bot'); await q.selectOption('[name=businessType]', 'Kafe'); await q.fill('[name=contact]', 'B'); await q.fill('[name=phone]', '0533 000 00 00'); await q.selectOption('[name=district]', 'Aksu');
    await q.evaluate(() => { document.querySelector('[name=website]').value = 'http://spam.example'; });
    await q.click('#send-order'); await q.waitForTimeout(1500);
    check(await q.locator('#copy-text').count() === 0 && await q.locator('#order-form').count() === 1, 'gizli alan doldurulunca sipariş gönderilmiyor');
    check(await q.locator('[name=website]').isVisible() === false || (await q.locator('.hp').boundingBox()).x < 0, 'gizli alan ekranda görünmüyor');
    await c.close(); }

  console.log('14) Ana ekrana ekle: uygulama tanımı, çevrimdışı açılış, kart');
  { const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/public/manifest.webmanifest'), 'utf8'));
    const png = f => { const buf = fs.readFileSync(path.join(ROOT, 'site/public', f)); return [buf.readUInt32BE(16), buf.readUInt32BE(20)].join('x'); };
    check(man.name === 'Yeşil Hat Antalya' && man.start_url === '/siparis' && man.display === 'standalone' && man.icons.every(i => png(i.src) === i.sizes)
      && man.icons.some(i => i.purpose === 'maskable') && png('/apple-touch-icon.png') === '180x180', 'uygulama tanımı: ad, /siparis ile açılır, 192/512/maskable ve iPhone simgesi doğru boyutta');
    const html = fs.readFileSync(path.join(ROOT, 'site/public/siparis.html'), 'utf8');
    check(html.includes('rel="manifest"') && html.includes('rel="apple-touch-icon"'), 'sayfalarda uygulama tanımı ve iPhone simgesi bağlı');
    const ac = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ac.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    const a = await ac.newPage(); const ea = []; a.on('pageerror', e => ea.push(e.message));
    await a.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    await a.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await a.reload({ waitUntil: 'networkidle' });
    check(await a.evaluate(() => !!navigator.serviceWorker.controller), 'çevrimdışı kopya (service worker) çalışıyor');
    await ac.setOffline(true);
    for (const u of ['/siparis?utm_source=brosur', '/', '/siparislerim']) {
      const r = await a.goto('http://localhost:8820' + u, { waitUntil: 'load' }).catch(e => null);
      check(r && r.ok() && await a.locator('.op-brand, .brand').count() > 0, `internet yokken ${u} açılıyor`);
    }
    await a.goto('http://localhost:8820/siparis', { waitUntil: 'load' }); await a.waitForTimeout(300);
    await a.click(`${K} [data-preset="1"]`);
    check((await a.locator('#form-count').innerText()).includes('1 paket'), 'internet yokken ürün seçilip sepete eklenebiliyor');
    await ac.setOffline(false);
    check(ea.length === 0, 'sayfa hatası yok ' + ea.join(' | '));
    await ac.close();
    // iPhone (Safari): onay sayfasında tarif, kapatılınca bir daha çıkmaz
    const ic = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
    await ic.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    const i = await ic.newPage();
    await i.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    await placeOrder(i, 'kivircik-marul');
    check(await i.locator('#install-hint').isVisible() && (await i.locator('#install-hint').innerText()).includes('Ana Ekrana Ekle') && await i.locator('[data-ih-add]').isHidden(), 'iPhone onay sayfasında "Paylaş → Ana Ekrana Ekle" tarifi');
    await i.click('[data-ih-close]');
    await i.goto('http://localhost:8820/siparislerim', { waitUntil: 'networkidle' });
    check(await i.locator('#install-hint').isHidden(), 'kapatılan kart Siparişlerim\'de de çıkmıyor');
    await ic.close();
    // Android (Chrome): "Ekle" düğmesi tarayıcının ekleme penceresini açar
    const dc = await b.newContext({ viewport: { width: 390, height: 844 } });
    await dc.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    const d = await dc.newPage();
    await d.goto('http://localhost:8820/siparislerim', { waitUntil: 'networkidle' });
    check(await d.locator('#install-hint').isHidden(), 'ekleme desteklenmeyen tarayıcıda kart yok');
    await d.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = 1; }; window.dispatchEvent(e); });
    check(await d.locator('#install-hint').isVisible() && await d.locator('[data-ih-add]').isVisible(), 'Chrome ekleme sunarsa kartta "Ekle" düğmesi');
    await d.click('[data-ih-add]');
    check(await d.evaluate(() => window.__prompted === 1) && await d.locator('#install-hint').isHidden(), '"Ekle" → tarayıcının ekleme penceresi, kart kapandı');
    await dc.close();
    // Ana ekrandan açılmış: kart yok, kaynak "Ana ekran", WhatsApp bağlantısı doğrudan uygulamaya
    const sc = await b.newContext({ viewport: { width: 390, height: 844 } });
    await sc.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; Object.defineProperty(navigator, 'standalone', { get: () => true }); });
    const st = await sc.newPage();
    await st.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    check(await st.inputValue('#order-source') === 'Uygulama (Diğer)', 'ana ekrandan verilen siparişin kaynağı "Uygulama (cihaz türü)"');
    const aid = await placeOrder(st, 'kivircik-marul');
    const ad = (await (await api(`${DOCS}/users/${OWNER}/orders/${aid}`, {}, true)).json()).fields.data.mapValue.fields;
    check(ad.source.stringValue === 'Uygulama (Diğer)', 'kayıtta kaynak "Uygulama (Diğer)" (kural sınırı 20 harf içinde)');
    check(await st.locator('#install-hint').isHidden(), 'ana ekrandan açılınca ekleme kartı yok');
    await st.evaluate(() => { window.addEventListener('click', e => { window.__waPrevented = e.defaultPrevented; e.preventDefault(); }); });
    await st.click('a.button.wide');
    check(await st.evaluate(() => window.__waPrevented === true) && st.context().pages().length === 1, 'ana ekranda "WhatsApp sohbetini aç" wa.me yerine doğrudan WhatsApp uygulamasını açar');
    // Uygulama sayımı: cihaz numarası + tür + ilk/son açılış (sunucu saati); aynı gün bir kez, ertesi gün yalnız "son" değişir
    const installs = async () => (await (await api(`${DOCS}/users/${OWNER}/installs`, {}, true)).json()).documents || [];
    const oldDay = () => st.evaluate(() => { const s = JSON.parse(localStorage.getItem('yeşil-hat-cihaz')); s.day = '2000-01-01'; localStorage.setItem('yeşil-hat-cihaz', JSON.stringify(s)); });
    const pinged = () => st.waitForFunction(() => (JSON.parse(localStorage.getItem('yeşil-hat-cihaz') || '{}').day || '2000-01-01') !== '2000-01-01');
    await pinged(); let ins = await installs(); const f0 = ins.length === 1 && ins[0].fields;
    check(f0 && f0.p.stringValue === 'other' && !!f0.first.timestampValue && f0.first.timestampValue === f0.last.timestampValue && Object.keys(f0).length === 3, 'ana ekrandan açılan cihaz bir kez sayıldı (tür, ilk/son açılış; başka bilgi yok)');
    await oldDay(); await st.goto('http://localhost:8820/siparislerim', { waitUntil: 'networkidle' }); await pinged();
    ins = await installs(); const f1 = ins.length === 1 && ins[0].fields;
    check(f1 && f1.first.timestampValue === f0.first.timestampValue && new Date(f1.last.timestampValue) > new Date(f0.last.timestampValue), 'ertesi gün aynı cihaz yeni kayıt açmaz, yalnız son açılış güncellenir');
    await api(`${DOCS}/${ins[0].name.split('/documents/')[1]}`, { method: 'DELETE' }, true);
    await oldDay(); await st.goto('http://localhost:8820/siparislerim', { waitUntil: 'networkidle' }); await pinged();
    check((await installs()).length === 1, 'defterden silinen cihaz kaydı, cihaz yeniden açınca yeniden yazılır');
    await sc.close();
    // Kurallar: kimliksiz yalnız bu biçimde yazılır, okunamaz
    const iname = x => `projects/karacaahmet-tarim/databases/(default)/documents/users/${OWNER}/installs/${x}`;
    const now = f => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' });
    const iw = async w => (await api(`${DOCS}:commit`, { method: 'POST', body: JSON.stringify({ writes: [w] }) })).status;
    const mk = (x, fields, tr = ['first', 'last']) => ({ update: { name: iname(x), fields }, updateTransforms: tr.map(now), currentDocument: { exists: false } });
    check(await iw(mk('a'.repeat(20), { p: enc('ios') })) === 200, 'kurallar: geçerli cihaz kaydı yazılır');
    check(await iw(mk('b'.repeat(20), { p: enc('linux-hack') })) === 403, 'kurallar: bilinmeyen cihaz türü reddedilir');
    check(await iw(mk('c'.repeat(20), { p: enc('ios'), phone: enc('5321112233') })) === 403, 'kurallar: fazladan alan (kişi bilgisi) reddedilir');
    check(await iw(mk('BAD-ID', { p: enc('ios') })) === 403, 'kurallar: biçimsiz cihaz numarası reddedilir');
    check(await iw(mk('d'.repeat(20), { p: enc('ios'), first: { timestampValue: '2020-01-01T00:00:00Z' } }, ['last'])) === 403, 'kurallar: uydurma ilk açılış tarihi reddedilir');
    check(await iw({ update: { name: iname('a'.repeat(20)), fields: { p: enc('android') } }, updateMask: { fieldPaths: ['p'] }, currentDocument: { exists: true } }) === 403, 'kurallar: kayıtlı cihazın türü sonradan değiştirilemez');
    check((await api(`${DOCS}/users/${OWNER}/installs`)).status === 403 && (await api(`${DOCS}/users/${OWNER}/installs/${'a'.repeat(20)}`)).status === 403, 'kurallar: kimliksiz cihaz listesi okunamaz');
    // Defter > Site penceresi: cihaz türüne göre sayı
    await dp.evaluate(() => openSiteCatalog());
    check(await dp.waitForFunction(() => /Uygulama olarak kullanan: 2 cihaz/.test(document.getElementById('site-installs').textContent), null, { timeout: 10000 }).then(() => true, () => false)
      && /iPhone 1 · Diğer 1/.test(await dp.locator('#site-installs').textContent()) && /Son 30 günde açan: 2/.test(await dp.locator('#site-installs').textContent()), 'defterde "Uygulama olarak kullanan: 2 cihaz · iPhone 1 · Diğer 1"');
    await dp.evaluate(() => closeModal('site-modal')); }

  console.log('15) Sipariş kaynağı sayfalar arasında korunur');
  { const kc = await b.newContext({ viewport: { width: 390, height: 844 } });
    await kc.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    const k = await kc.newPage(); const ek = []; k.on('pageerror', e => ek.push(e.message));
    const src = async () => { await k.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' }); return k.inputValue('#order-source'); };
    check(await src() === '', 'doğrudan gelende kaynak boş');
    await k.goto('http://localhost:8820/?utm_source=constructor', { waitUntil: 'load' });
    check(await src() === '', 'tanınmayan utm_source kaynak yazmaz');
    await k.goto('http://localhost:8820/', { waitUntil: 'load', referer: 'https://www.google.com.tr/' });
    await k.goto('http://localhost:8820/teslimat-bolgeleri', { waitUntil: 'load' });
    check(await src() === 'Google', 'Google\'dan ana sayfaya gelip başka sayfa gezdikten sonra siparişte kaynak "Google"');
    await k.goto('http://localhost:8820/', { waitUntil: 'load', referer: 'https://l.instagram.com/' });
    check(await src() === 'Instagram', 'sonra Instagram\'dan gelince kaynak "Instagram" olur');
    const sid = await placeOrder(k, 'kivircik-marul');
    const sd = (await (await api(`${DOCS}/users/${OWNER}/orders/${sid}`, {}, true)).json()).fields.data.mapValue.fields;
    check(sd.source.stringValue === 'Instagram' && (await k.locator('#contact-text').textContent()).includes('Kaynak: Instagram'), 'kayıtta ve WhatsApp mesajında kaynak Instagram');
    await k.goto('http://localhost:8820/?utm_source=magnet', { waitUntil: 'load' });
    check(await src() === 'Magnet', 'magnet karekodu kaynağı "Magnet" yapar');
    check(ek.length === 0, 'sayfa hatası yok ' + ek.join(' | '));
    await kc.close(); }

  console.log('16) Bağlantı takılırsa sipariş yeniden denenir');
  { const tc = await b.newContext({ viewport: { width: 390, height: 844 } });
    await tc.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    let tries = 0; await tc.route(/:commit/, r => { if (++tries > 1) r.continue(); });   // ilk deneme hiç cevap almaz
    const t = await tc.newPage(); await t.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    const t0 = Date.now(), tid = await placeOrder(t, 'kivircik-marul'), secs = (Date.now() - t0) / 1000;
    const td = await (await api(`${DOCS}/users/${OWNER}/orders/${tid}`, {}, true)).json();
    check(tries === 2 && /Talebiniz kaydedildi/.test(await t.locator('h1').innerText()) && !!td.fields && secs < 25, `ilk deneme takıldı, 10 sn sonra ikinci denemede kaydedildi (${tries} deneme, ${secs.toFixed(1)} sn)`);
    await tc.close(); }

  console.log('17) Tatil duyurusu ve teslim günü (defterden site/tatil)');
  { const TT = [{ id: 'rb27', name: 'Ramazan Bayramı', show: 7, msg: 'Bayram boyunca teslimat yapılmaz.', days: [
      { date: '2027-03-08', label: 'Arefe', mode: 'half', until: '12:00' }, { date: '2027-03-09', label: '1. gün', mode: 'off' },
      { date: '2027-03-10', label: '2. gün', mode: 'off' }, { date: '2027-03-11', label: '3. gün', mode: 'open' }] }];
    check((await api(`${DOCS}/site/tatil`, { method: 'PATCH', body: JSON.stringify({ fields: { list: enc(TT) } }) })).status === 403, 'kurallar: tatil duyurusunu kimliksiz kimse yazamaz');
    await api(`${DOCS}/site/tatil`, { method: 'PATCH', body: JSON.stringify({ fields: { list: enc(TT) } }) }, true);
    const errs = [];
    const at = async (when, url = '/siparis', ctxOpts = {}) => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...ctxOpts });
      await c.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
      await c.clock.setFixedTime(new Date(when));
      const g = await c.newPage(); g.on('pageerror', e => errs.push(e.message));
      await g.goto('http://localhost:8820' + url, { waitUntil: 'networkidle' }); return g;
    };
    const text = async (g, s) => (await g.locator(s).count()) ? (await g.locator(s).first().textContent()).replace(/\s+/g, ' ').trim() : '';
    let g = await at('2027-02-27T10:00', '/');
    check(await g.locator('details.tatil').count() === 0, 'duyuru 7 günden önce görünmez');
    await g.context().close();
    g = await at('2027-03-03T10:00', '/');
    check(await text(g, '.tatil-t') === 'Ramazan Bayramı: 8 Mart yarım gün, 9–10 Mart teslimat yok' && await g.locator('details.tatil').evaluate(el => el.previousElementSibling.matches('.site-header')), 'ana sayfa: 5 gün kala başlığın altında "Ramazan Bayramı: 8 Mart yarım gün, 9–10 Mart teslimat yok"');
    await g.click('details.tatil summary');
    const tds = await g.locator('.td-strip li').evaluateAll(l => l.map(x => x.className + '|' + x.textContent));
    check(tds.length === 4 && /td-half\|Pazartesi8 MartArefeYarım günSipariş 12\.00’ye kadar/.test(tds[0]) && /td-off/.test(tds[1]) && /td-off/.test(tds[2]) && /td-open\|.*Teslimat var/.test(tds[3])
      && await g.locator('.tatil-body p').textContent() === 'Bayram boyunca teslimat yapılmaz.', 'dokununca duyuru metni ve gün gün durum (arefe yarım gün, sipariş 12.00’ye kadar)');
    await g.context().close();
    g = await at('2027-03-05T17:30');   // cuma akşamı: cumartesi atlanır, tatil daha gelmedi
    check(await text(g, '[data-when]') === 'Pazar akşamı teslim' && await g.locator('.op-top + details.tatil').count() === 1, 'sipariş sayfası: şerit üstte; cuma 17.30 → "Pazar akşamı teslim" (tatilden önce)');
    await g.context().close();
    g = await at('2027-03-08T11:00');   // arefe, yarım gün saatinden önce
    check(await text(g, '[data-when]') === 'Bugün teslim' && await text(g, '[data-cutoff-now]') === 'Şimdi verirseniz bugün teslim.', 'arefe 11.00 → "Bugün teslim" (yarım günde "akşam" yazmaz)');
    await g.context().close();
    g = await at('2027-03-08T12:30');   // arefe, yarım gün bitti
    check(await text(g, '[data-when]') === '11 Mart akşamı teslim' && await text(g, '[data-cutoff-now]') === 'Şimdi verirseniz 11 Mart Perşembe akşamı teslim (Ramazan Bayramı nedeniyle).', 'arefe 12.30 → "11 Mart Perşembe akşamı teslim (Ramazan Bayramı nedeniyle)"');
    const hid = await placeOrder(g, 'kivircik-marul');
    check(/Talebiniz kaydedildi/.test(await g.locator('h1').innerText()) && !!(await (await api(`${DOCS}/users/${OWNER}/orders/${hid}`, {}, true)).json()).fields, 'tatilde de sipariş alınır');
    await g.context().close();
    g = await at('2027-03-11T10:00', '/');
    check(await g.locator('details.tatil').count() === 0, 'son tatil günü geçince duyuru kalkar');
    await g.context().close();
    // Önce telefondaki kopyayla çizilir; belge silinince (404) şerit de kalkar
    g = await at('2027-03-03T10:00', '/');
    await api(`${DOCS}/site/tatil`, { method: 'DELETE' }, true);
    await g.reload({ waitUntil: 'networkidle' });
    check(await g.locator('details.tatil').count() === 0 && await g.evaluate(() => localStorage.getItem('yeşil-hat-tatil')) === '[]', 'defterden silinen duyuru sitede de kalkar');
    await g.context().close();
    check(errs.length === 0, 'sayfa hatası yok ' + errs.slice(0, 2).join(' | ')); }

  console.log('18) /uygulama: yükleme rehberi');
  { const errs = [];
    const guide = async (ctxOpts = {}, init) => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...ctxOpts });
      await c.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
      if (init) await c.addInitScript(init);
      const g = await c.newPage(); g.on('pageerror', e => errs.push(e.message));
      await g.goto('http://localhost:8820/uygulama', { waitUntil: 'networkidle' }); return g;
    };
    const tab = g => g.locator('[data-ug-tab][aria-selected=true]').getAttribute('data-ug-tab');
    const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
    const INSTA = 'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0 Mobile Safari/537.36 Instagram 330.0.0.0 Android';
    let g = await guide();
    check(/Uygulamayı yükleyin/.test(await g.locator('h1').textContent()) && await tab(g) === 'pc' && await g.locator('#ug-pc').isVisible() && await g.locator('#ug-ios').isHidden() && await g.locator('#ug-state').isHidden(), 'bilgisayarda "Bilgisayar" sekmesi açık, diğerleri gizli');
    await g.click('[data-ug-tab=ios]');
    check(await tab(g) === 'ios' && await g.locator('#ug-ios').isVisible() && await g.locator('#ug-ios .ug-steps > li').count() === 5 && await g.locator('#ug-pc').isHidden(), 'iPhone sekmesi: 5 adım');
    await g.keyboard.press('ArrowRight');
    check(await tab(g) === 'android' && await g.evaluate(() => document.activeElement.dataset.ugTab) === 'android', 'ok tuşuyla sekme değişir');
    await g.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = 1; }; window.dispatchEvent(e); });
    check(await g.locator('[data-ug=now]').isVisible(), 'tarayıcı yüklemeyi sunarsa "Şimdi yükle" kutusu');
    await g.click('[data-ug-now]');
    check(await g.evaluate(() => window.__prompted === 1) && await g.locator('#ug-state').isHidden(), '"Şimdi yükle" → tarayıcının yükleme penceresi');
    await g.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    check(await g.locator('[data-ug=done]').isVisible(), 'yüklenince "Uygulama yüklü" kutusu');
    check(await g.locator('footer a[href="/uygulama"]').count() > 0 && await g.locator('.ug-qr img[src="/img/qr-uygulama.svg"]').count() === 1, 'alt bilgide rehber bağlantısı, bilgisayarda telefona geçmek için karekod');
    check(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'telefonda yana kayma yok');
    await g.context().close();
    g = await guide({ userAgent: IPHONE });
    check(await tab(g) === 'ios' && await g.locator('#ug-ios').isVisible(), 'iPhone\'dan açınca iPhone sekmesi seçili gelir');
    await g.context().close();
    g = await guide({ userAgent: INSTA });
    check(await tab(g) === 'android' && await g.locator('[data-ug=inapp]').isVisible() && await g.locator('[data-ug-chrome]').isVisible(), 'Instagram içinden açılınca "Chrome\'da açın" uyarısı (Android)');
    await g.click('[data-ug-copy]'); await g.waitForFunction(() => document.querySelector('[data-ug-copied]').textContent, null, { timeout: 5000 }).catch(() => {});
    check(/kopyalandı|\/uygulama/.test(await g.locator('[data-ug-copied]').textContent()), 'bağlantıyı kopyala düğmesi çalışır (izin yoksa adresi gösterir)');
    await g.context().close();
    g = await guide({}, () => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    check(await g.locator('[data-ug=done]').isVisible(), 'uygulamanın içinden açılınca "Uygulama yüklü"');
    await g.context().close();
    const fj = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8')), siteH = [].concat(fj.hosting).find(h => (h.public || '').includes('site'));
    check(siteH.redirects.some(r => r.source === '/u' && r.destination === '/uygulama'), 'kısa adres /u → /uygulama (karekod)');
    check(fs.readFileSync(path.join(ROOT, 'site/public/sitemap.xml'), 'utf8').includes('https://yesilhatantalya.com.tr/uygulama</loc>'), 'site haritasında /uygulama');
    check(errs.length === 0, 'sayfa hatası yok ' + errs.slice(0, 2).join(' | ')); }

  console.log('19) Açık kalan sayfa: fiyat değişince eski fiyatla sipariş gitmez');
  { const t0 = Date.now(), day = n => new Date(t0 - n * 864e5).toISOString().slice(0, 10), trDate = d => d.split('-').reverse().join('.');
    const cat = (price, d = day(0)) => JSON.stringify({ fields: { categories: enc([{ id: 'yesillikler', name: 'Yeşillikler' }]), campaigns: enc([]), priceDate: enc(d),
      products: enc([{ id: 'kivircik-marul', category_id: 'yesillikler', name: 'Kıvırcık Marul', description: 'Toptan kıvırcık marul.', unit: '1 poşet · 10 adet', image: '/img/arsiv/kivircik-akdeniz.webp', price, active: 1 }]) } });
    await api(`${DOCS}/site/catalog`, { method: 'PATCH', body: cat(400, day(1)) }, true);   // dün yayınlanan fiyat
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(() => { window.YH_FIRESTORE = 'http://localhost:8080'; });
    await c.clock.setFixedTime(new Date(t0));
    const g = await c.newPage(), e19 = []; g.on('pageerror', e => e19.push(e.message));
    await g.goto('http://localhost:8820/siparis', { waitUntil: 'networkidle' });
    const K = '[data-product="kivircik-marul"]', priceOf = () => g.locator(`${K} [data-price]`).first().textContent();
    await g.waitForFunction(k => /400/.test((document.querySelector(k + ' [data-price]') || {}).textContent || ''), K);
    check((await g.locator('.feat-date').innerText()) === 'Fiyat güncelleme tarihi: ' + trDate(day(1)), 'sipariş ekranında fiyat güncelleme tarihi (dünkü fiyat dünün tarihiyle)');
    await api(`${DOCS}/site/catalog`, { method: 'PATCH', body: cat(450) }, true);   // gece fiyat değişti, sekme açık kaldı
    await c.clock.setFixedTime(new Date(t0 + 4 * 60000));
    await g.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await g.waitForTimeout(600);
    check(/400/.test(await priceOf()), '5 dakikadan kısa sürede sayfaya dönünce fiyat yeniden sorulmaz');
    await c.clock.setFixedTime(new Date(t0 + 10 * 60000));
    await g.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    check(await g.waitForFunction(k => /450/.test(document.querySelector(k + ' [data-price]').textContent), K, { timeout: 8000 }).then(() => true, () => false), 'sayfaya 10 dk sonra dönünce fiyat kendiliğinden 450 ₺ oldu');
    check((await g.locator('.feat-date').innerText()).endsWith(trDate(day(0))), 'fiyatla birlikte güncelleme tarihi de bugüne döndü');
    await api(`${DOCS}/site/catalog`, { method: 'PATCH', body: cat(500) }, true);   // sepet dolarken yine değişti
    await g.click(`${K} [data-preset="2"]`);
    await g.fill('[name=business]', 'Kor Ateş Döner'); await g.selectOption('[name=businessType]', 'Dönerci');
    await g.fill('[name=contact]', 'Mehmet Yılmaz'); await g.fill('[name=phone]', '0532 111 22 33'); await g.selectOption('[name=district]', 'Kepez');
    await c.clock.setFixedTime(new Date(t0 + 20 * 60000));
    await g.click('#send-order');
    const shown = await g.waitForSelector('#price-note:not([hidden])', { timeout: 8000 }).then(() => g.locator('#price-note').innerText(), () => '');
    check(shown.includes('Kıvırcık Marul 500 ₺ (önceki 450 ₺)') && await g.locator('#copy-text').count() === 0, 'gönderirken fiyat değişmişti: sipariş gitmedi, not → ' + shown);
    check((await g.locator('.cart-total strong').innerText()) === '1.000 ₺' && (await g.locator('#send-order span').innerText()) === 'Siparişi gönder', 'sepet yeni fiyatla 1.000 ₺, gönder düğmesi yeniden hazır');
    await g.click('#send-order'); await g.waitForSelector('#copy-text');
    const d19 = (await (await api(`${DOCS}/users/${OWNER}/orders/${await g.getAttribute('[data-saved]', 'data-saved')}`, {}, true)).json()).fields.data.mapValue.fields;
    check(d19.lines.arrayValue.values[0].mapValue.fields.price.integerValue === '500', 'ikinci gönderişte sipariş güncel fiyatla (500 ₺) kaydedildi');
    check(!e19.length, 'sayfa hatası yok' + (e19.length ? ': ' + e19.join(' | ') : ''));
    await c.close(); }

  console.log(fails ? `SONUÇ: ${fails} BAŞARISIZ` : 'SONUÇ: TÜM KONTROLLER GEÇTİ'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
