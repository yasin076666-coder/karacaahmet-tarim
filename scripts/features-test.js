// Bugünün teslimatları, sipariş zamanı gelenler, toplu sipariş indirimi, ürün bazlı kâr, tatil günleri.
// node scripts/features-test.js public <tohum.json>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [dir, seedFile] = process.argv.slice(2); const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
let fails = 0; const check = (ok, m) => { console.log((ok ? '  ✔ ' : '  ✘ ') + m); if (!ok) fails++; };
const T = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
const s = http.createServer((q, res) => { const u = q.url.split('?')[0]; const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'text/html' }); res.end(b); }); }).listen(0, async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(s => { if (!sessionStorage.x) { for (const k in s) localStorage.setItem(k, s[k]); ['tp_orders', 'tp_snooze', 'tp_sitecamps'].forEach(k => localStorage.removeItem(k)); sessionStorage.x = 1; } }, seed);
  await c.clock.setFixedTime(new Date('2026-12-02T10:00:00'));   // çarşamba: cumartesi teslimat olmadığı için testler tarihten bağımsız
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const opened = []; await p.exposeFunction('__open', u => opened.push(u));
  await p.goto('http://localhost:' + s.address().port + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => { window.open = u => { window.__open(u); return null; }; });
  const today = await p.evaluate(() => getTodayString());
  const ago = n => p.evaluate(n => { const d = new Date(); d.setDate(d.getDate() - n); return toDateStr(d); }, n);
  const mkOrder = (id, district, date, time, qty, state = 'yeni', business = 'İşletme ' + id) => normOrderArgs({ id, district, date, time, qty, state, business });
  const normOrderArgs = a => a;
  const addOrders = list => p.evaluate(list => { list.forEach(a => orders.unshift(normOrder({ id: a.id, date: a.date, time: a.time, business: a.business, district: a.district, phone: '0532 111 22 33', state: a.state,
    lines: [{ prod: 'Kıvırcık Marul', qty: a.qty, unit: '1 poşet · 10 adet', price: 200 }] }))); saveAll(); renderOrders(); }, list);

  console.log('1) Bugünün teslimatları');
  const y = await ago(1);
  await addOrders([mkOrder('A1', 'Kepez', today, '09:00', 3), mkOrder('A2', 'Aksu', today, '10:00', 2), mkOrder('A3', 'Kepez', y, '17:30', 4),
    mkOrder('A4', 'Döşemealtı', today, '09:00', 5), mkOrder('A5', 'Kepez', today, '09:00', 1, 'teslim')]);
  // bugün 16.00 sonrası sipariş: yarın (cumartesiyse pazar) → bugünün listesinde olmamalı
  await addOrders([mkOrder('A6', 'Muratpaşa', today, '17:00', 9)]);
  await p.evaluate(() => { switchTab('tab-orders', true); setOrderFilter('today'); });
  const txt = await p.locator('#orders-list').innerText();
  check(txt.includes('İşletme A1') && txt.includes('İşletme A2') && txt.includes('İşletme A3'), 'bugün teslim edilecekler (dün 17.30 dahil) listede');
  check(!txt.includes('İşletme A5') && !txt.includes('İşletme A6'), 'teslim edilmiş ve yarına kalan sipariş yok');
  check(txt.includes('Sevkiyat günü belirlenecek') && txt.includes('İşletme A4'), 'Döşemealtı ayrı başlıkta');
  const heads = await p.$$eval('.or-dist', e => e.map(x => x.textContent));
  check(heads[0].startsWith('Aksu') && heads[1].startsWith('Kepez') && heads[1].includes('2 sipariş'), 'ilçeye göre gruplu: Aksu, Kepez (2 sipariş)');
  check((await p.locator('#today-load').innerText()).includes('14 poşet Kıvırcık Marul'), 'yükleme özeti: 3+2+4+5 = 14 poşet');
  await p.evaluate(() => setOrderFilter('open'));
  check(await p.locator('#today-load').isHidden(), 'başka filtrede yükleme özeti gizli');

  console.log('2) Sipariş zamanı gelenler');
  await p.evaluate(([d1, d2, d3, d4]) => {
    const mk = (cust, date) => normSale({ id: newId('S'), date, customer: cust, items: [{ prod: 'Kıvırcık', qty: 10, unit: 'adet', price: 20, total: 200 }], total: 200, paid: 200 });
    sales.push(mk('Düzenli Döner', d1), mk('Düzenli Döner', d2), mk('Düzenli Döner', d3), mk('Yeni Kafe', d4), mk('Yeni Kafe', d3));
    localStorage.setItem('tp_phones', JSON.stringify({ ...getPhones(), [fk('Düzenli Döner')]: '0532 999 88 77' }));
    localStorage.setItem('tp_sitecat', JSON.stringify([{ name: 'Kıvırcık Marul', unit: '1 poşet · 10 adet', price: 450 }]));
    saveAll(); renderOrders();
  }, [await ago(15), await ago(12), await ago(9), await ago(10)]);
  const due = await p.evaluate(() => dueCustomers().map(x => x.name + ':' + x.every + ':' + x.since));
  check(due.includes('Düzenli Döner:3:9'), '3 günde bir alan, 9 gündür almayan listede (' + due.filter(x => x.startsWith('Düzenli')) + ')');
  check(!due.some(x => x.startsWith('Yeni Kafe')), '2 alımlı müşteri listede değil (en az 3 gerekiyor)');
  check((await p.locator('#due-customers').textContent()).includes('Genelde 3 günde bir alıyor · son alım 9 gün önce'), 'Sipariş sekmesinde kart');
  await p.evaluate(() => { document.querySelector('#due-customers details').open = true; });   // 3'ten fazlaysa kapalı gelir
  await p.locator('.due-row', { hasText: 'Düzenli Döner' }).locator('text=Sor').click();
  const u = decodeURIComponent(opened.pop() || '');
  check(u.startsWith('https://wa.me/905329998877') && u.includes('marul ihtiyacınız var mı') && u.includes('Kıvırcık Marul 450 ₺'), 'WhatsApp "Marul lazım mı?" + bugünün fiyatı');
  check(!(await p.evaluate(() => dueCustomers().some(x => x.name === 'Düzenli Döner'))), 'sorulduktan sonra 3 gün listeden çıkıyor');
  await p.evaluate(() => { localStorage.removeItem('tp_snooze'); orders.unshift(normOrder({ id: 'B1', business: 'Düzenli Döner', customer: 'Düzenli Döner', date: getTodayString(), time: '09:00', state: 'yeni', lines: [{ prod: 'Kıvırcık', qty: 1, unit: '' }] })); });
  check(!(await p.evaluate(() => dueCustomers().some(x => x.name === 'Düzenli Döner'))), 'açık siparişi olan müşteri listede değil');

  console.log('3) Toplu sipariş indirimi');
  await p.evaluate(() => localStorage.setItem('tp_sitecamps', JSON.stringify([{ title: '10 poşet üzeri indirim', active: true, minQty: 10, discount: 20 }, { title: 'Gizli', active: false, minQty: 1, discount: 99 }, { title: 'Yazı', active: true }])));
  await p.evaluate(() => { orders.unshift(normOrder({ id: 'C1', business: 'Büyük Restoran', date: getTodayString(), time: '09:00', state: 'yeni', lines: [{ prod: 'Kıvırcık Marul', qty: 12, unit: '1 poşet · 10 adet', price: 450 }] })); });
  await p.evaluate(() => orderToSale('C1'));
  const pr = await p.$eval('#sale-items-container .item-row', r => [r.querySelector('.row-qty').value, r.querySelector('.row-price').value]);
  check(pr[0] === '120' && pr[1] === '43', '12 poşet: adet fiyatı 45 → 43 ₺ (poşet başı 20 ₺ indirim) → ' + pr);
  const nt = await p.locator('#sale-order-price').textContent(); console.log('    not:', nt);
  check(nt.includes('Kampanya uygulandı: 10 poşet üzeri indirim') && nt.includes('indirimli ₺5.160,00') && !nt.includes('Güncel fiyatı kullan'), 'formda "Kampanya uygulandı" notu');
  await p.evaluate(() => closeModal('sale-modal'));
  await p.evaluate(() => { orders.unshift(normOrder({ id: 'C2', business: 'Küçük Kafe', date: getTodayString(), time: '09:00', state: 'yeni', lines: [{ prod: 'Kıvırcık Marul', qty: 3, unit: '1 poşet · 10 adet', price: 450 }] })); });
  await p.evaluate(() => orderToSale('C2'));
  const pr2 = await p.$eval('#sale-items-container .item-row .row-price', i => i.value);
  check(pr2 === '45' && !(await p.locator('#sale-order-price').innerText()).includes('Kampanya'), '3 poşette indirim yok (45 ₺); gizli kampanya uygulanmıyor');
  await p.evaluate(() => closeModal('sale-modal'));

  console.log('4) Ürün bazlı kâr');
  await p.evaluate(() => {
    sales = []; purchases = []; wastes = [];
    const d = getTodayString();
    purchases.push(normPurchase({ id: 'P1', date: d, supplier: 'Hal', items: [{ prod: 'Testmarul', qty: 100, unit: 'adet', price: 10, total: 1000 }], total: 1000, paid: 1000 }));
    sales.push(normSale({ id: 'S1', date: d, customer: 'X', items: [{ prod: 'Testmarul', qty: 80, unit: 'adet', price: 15, total: 1200 }, { prod: 'Testmarul', qty: 5, unit: 'adet', price: 0, gift: true, cost: 50 }], total: 1200, paid: 0 }));
    wastes.push(normWaste({ id: 'W1', date: d, prod: 'Testmarul', unit: 'adet', qty: 10 }));
    saveAll(); currentFilterMode = 'today'; applyFilters(); switchTab('tab-tables', true);
  });
  const row = await p.$$eval('#tbl-products tbody tr', rs => rs.map(r => [...r.children].map(td => td.textContent.trim())).find(c => c[0].startsWith('Testmarul')));
  // kâr = 80 × (15 − 10) − fire 10 × 10 − hediye 50 = 400 − 100 − 50 = 250; birim 250/80 = 3,125; % = 250/1200 ≈ 21
  check(row && row[7].includes('10') && row[7].includes('100,00') && row[6].includes('3,13') && row[1].includes('250,00') && row[1].includes('%21'), 'kâr 250 ₺ = 400 − fire 100 − hediye 50; birim 3,13 ₺; %21 → ' + (row || []).join(' | '));
  console.log('5) Alış fiyatı uyarısı ve Bugün yapılacaklar');
  await p.evaluate(() => {
    const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return toDateStr(x); };
    purchases.push(normPurchase({ id: 'P2', date: d(20), supplier: 'Hal', items: [{ prod: 'Göbek', qty: 50, unit: 'adet', price: 10, total: 500 }], total: 500, paid: 500 }),
      normPurchase({ id: 'P3', date: d(1), supplier: 'Hal', items: [{ prod: 'Göbek', qty: 50, unit: 'adet', price: 12, total: 600 }], total: 600, paid: 600 }));
    sales.push(normSale({ id: 'S2', date: d(2), customer: 'Y', items: [{ prod: 'Göbek', qty: 10, unit: 'adet', price: 13, total: 130 }], total: 130, paid: 130 }));
    saveAll(); applyFilters();
  });
  const al = await p.evaluate(() => marginAlerts().map(marginText));
  check(al.some(t => t.includes('Göbek') && t.includes('%20 arttı') && t.includes('marj %8')), 'alış %20 arttı, marj %8 uyarısı → ' + al.find(t => t.includes('Göbek')));
  check((await p.locator('#today-card').innerText()).includes('Bugün yapılacaklar') && (await p.locator('#today-card').innerText()).includes('Göbek'), 'ana ekranda "Bugün yapılacaklar" kartında uyarı');
  console.log('6) Tatil günleri (yarın başlayan 2 günlük özel tatil; giriş yok → telefona kaydedilir)');
  await p.evaluate(() => { switchTab('tab-orders', true); localStorage.removeItem('tp_tatil'); tatilList = null; });
  await p.click('text=Tatil ve bayram günleri'); await p.click('#tt-main >> text=Tatil ekle');
  await p.selectOption('#tt-tpl', 'ozel'); await p.fill('#tt-name', 'Test Tatili'); await p.fill('#tt-first', '2026-12-03'); await p.selectOption('#tt-n', '2');
  let msg = await p.inputValue('#tt-text');
  check(msg.startsWith('Test Tatili nedeniyle 3 Aralık Perşembe ve 4 Aralık Cuma günleri teslimat yapılmayacaktır.') && msg.includes('son siparişler 2 Aralık Çarşamba saat 16.00’ya kadar') && msg.includes('6 Aralık Pazar akşamından itibaren'), 'metin kendiliğinden: kapalı günler, son sipariş, cumartesiyi atlayan dönüş günü');
  await p.click('.tt-day:nth-child(1) >> text=Yarım'); await p.fill('.tt-until input', '13:00'); await p.dispatchEvent('.tt-until input', 'change');
  msg = await p.inputValue('#tt-text');
  check(msg.includes('3 Aralık Perşembe yarım gün çalışıyoruz; saat 13.00’e kadar') && msg.includes('4 Aralık Cuma günü teslimat yapılmayacaktır'), 'yarım gün ve saati metne geçti (13.00’e)');
  check((await p.locator('#tt-prev').innerText()).includes('3 Aralık yarım gün, 4 Aralık teslimat yok'), 'sitedeki görünüm önizlemesi');
  await p.click('#tt-save');
  check((await p.locator('#tt-msg').innerText()).includes('Telefona kaydedildi') && (await p.locator('#tt-list').innerText()).includes('Test Tatili'), 'girişsiz: telefona kaydedildi, listede');
  const dl = await p.evaluate(() => { const o = { date: '2026-12-03', time: '14:00', district: 'Kepez' }; return [toDateStr(deliveryDay(o).day), deliveryLine(o, new Date('2026-12-03T14:00')), deliveryLine({ date: '2026-12-03', time: '12:30', district: 'Kepez' }, new Date('2026-12-03T12:30'))]; });
  check(dl[0] === '2026-12-06' && dl[1] === 'Test Tatili nedeniyle 6 Aralık Pazar akşam sevkiyatında teslim edilecektir.' && dl[2] === 'Bugün teslim edilecektir.', 'teslim günü tatili atlıyor; yarım günde "akşam" yok → ' + dl.slice(1).join(' | '));
  const tc = await p.locator('#today-card').innerText();
  check(tc.includes('Yarın yarım gün (Test Tatili): saat 13.00’e kadar') && tc.includes('Test Tatili duyurusunu müşterilere gönderin'), 'Bugün yapılacaklar: yarın yarım gün + duyuru hatırlatması');
  await p.locator('#tt-list button', { hasText: 'Duyur' }).click();
  const before = opened.length; await p.locator('#tt-ann-list button', { hasText: 'Gönder' }).first().click();
  const wa = decodeURIComponent(opened[before] || '');
  check(wa.includes('Test Tatili nedeniyle') && wa.includes('Sipariş: https://yesilhatantalya.com.tr/siparis') && (await p.locator('#tt-ann-list').innerText()).includes('✓ Tekrar'), 'WhatsApp duyurusu (sipariş bağlantısıyla), gönderilen işaretli');
  const mk = await p.evaluate(() => { setCustInfo('Pazarcı Ali', { type: 'pazarci' }); return tatilWaText(getTatil()[0], 'Pazarcı Ali'); });
  check(!mk.includes('Sipariş:') && !mk.includes('yesilhat') && mk.startsWith('Merhaba Pazarcı Ali'), 'pazarcıya site/işletme adı yok');
  const std = await p.evaluate(() => {   // perşembe düzenli sipariş: yarın yarım günse hatırlatılır, kapalıysa hatırlatılmaz
    orders.unshift(normOrder({ id: 'W1', business: 'Haftalık Kafe', date: toDateStr(new Date(Date.now() - 6 * 864e5)), time: '09:00', state: 'teslim', weekly: [4], lines: [{ prod: 'Kıvırcık Marul', qty: 2, unit: '1 poşet · 10 adet', price: 0 }] }));
    const has = () => dueCustomers().some(x => x.standing && x.name === 'Haftalık Kafe'), a = has();
    const t = getTatil(); t[0].days[0].mode = 'off'; setTatil(t); const b = has();
    orders = orders.filter(o => o.id !== 'W1'); return [a, b];
  });
  check(std[0] === true && std[1] === false, 'düzenli sipariş yarın tatilse hatırlatılmıyor');
  await p.evaluate(() => { tatilShow('main'); renderTatilList(); });
  await p.locator('#tt-list button[aria-label$="sil"]').click();   // onay penceresi otomatik kabul
  check((await p.locator('#tt-list').innerText()).includes('Kayıtlı tatil yok') && (await p.evaluate(() => toDateStr(deliveryDay({ date: '2026-12-03', time: '14:00', district: 'Kepez' }).day))) === '2026-12-03', 'silinince teslim günü normale döndü (16.00 öncesi: aynı gün)');
  await p.evaluate(() => closeModal('tatil-modal'));

  console.log('7) Düzenli ödemeler (bugün 2 Aralık)');
  await p.evaluate(() => { regs = []; saveAll(); setQuickDate('today'); switchTab('tab-expenses', true); });
  check((await p.locator('#rg-list').innerText()).includes('Düzenli ödeme ekle'), 'boşken açıklama ve "Düzenli ödeme ekle"');
  const addReg = async (o) => {
    await p.click('#rg-panel .rg-add'); await p.fill('#rg-name', o.name); await p.fill('#rg-amount', String(o.amount));
    if (o.day) await p.fill('#rg-day', String(o.day));
    await p.selectOption('#rg-cat', o.cat); await p.selectOption('#rg-method', o.method || 'bank');
    if (o.total) { await p.click('#rg-plan > summary'); await p.fill('#rg-total', String(o.total)); await p.fill('#rg-before', String(o.before)); await p.fill('#rg-fee', String(o.fee)); }
    await p.click('#reg-form button[type=submit]');
  };
  await addReg({ name: 'Eminevim', amount: 35000, cat: 'Eminevim', total: 3500000, before: 560000, fee: 297500 });
  await addReg({ name: 'Ev kirası', amount: 19000, cat: 'Ev kirası', day: 1 });
  await addReg({ name: 'Site aidatı', amount: 1500, cat: 'Site aidatı', day: 4 });
  const rgRow = n => p.locator('.rg-row', { hasText: n });
  let em = await rgRow('Eminevim').innerText();
  check(await p.evaluate(() => regs.length) === 3 && em.includes('Bu ay ödenmedi') && em.includes('₺560.000,00') && em.includes('%16') && em.includes('₺2.940.000,00') && em.includes('84 taksit kaldı') && em.includes('organizasyon ücreti ₺297.500,00 ödendi'), 'Eminevim: ödenen 560.000, %16, kalan 2.940.000, 84 taksit, organizasyon ücreti');
  check(await rgRow('Ev kirası').evaluate(e => e.classList.contains('rg-late')) && (await rgRow('Ev kirası').innerText()).includes('Gecikti · son gün 1 Aralık'), 'ayın 1’i geçti: kira gecikti (kırmızı)');
  check((await rgRow('Site aidatı').innerText()).includes('Son gün 4 Aralık · 2 gün kaldı'), 'aidat: son gün 4 Aralık, 2 gün kaldı');
  check((await p.locator('#rg-sub').innerText()) === 'Aralık · ₺55.500,00 · kalan ₺55.500,00', 'başlıkta ay toplamı ve kalan → ' + await p.locator('#rg-sub').innerText());
  let tcard = await p.locator('#today-card').innerText();
  check(tcard.includes('Ev kirası ₺19.000,00 · gecikti (son gün 1 Aralık)') && tcard.includes('Site aidatı ₺1.500,00 · son gün 4 Aralık') && !tcard.includes('Eminevim'), 'Bugün yapılacaklar: gecikmiş kira, 2 gün kalan aidat; günsüz Eminevim ay sonuna kadar yok');
  const net0 = await p.locator('#stat-net-profit').innerText(), exp0 = await p.locator('#stat-expenses').innerText(), mt0 = await p.evaluate(() => monthTotals().pop().c);
  await rgRow('Eminevim').locator('.rg-pay').click();
  check(await p.locator('#expense-modal').isVisible() && await p.inputValue('#expense-category') === 'Eminevim' && await p.inputValue('#expense-amount') === '35000' && await p.inputValue('#expense-desc') === 'Eminevim' && await p.evaluate(() => expMethod) === 'bank'
    && (await p.locator('#expense-modal-title').innerText()).includes('Eminevim ödemesi'), '"Öde": gider formu dolu (Eminevim, 35.000, banka)');
  await p.click('#expense-submit-btn');
  em = await rgRow('Eminevim').innerText();
  check(await rgRow('Eminevim').evaluate(e => e.classList.contains('rg-done')) && em.includes('Ödendi · 02.12.2026') && em.includes('₺595.000,00') && em.includes('%17') && em.includes('₺2.905.000,00') && em.includes('83 taksit kaldı'), 'ödendi: 595.000, %17, kalan 2.905.000, 83 taksit');
  check((await p.locator('#rg-sub').innerText()).endsWith('kalan ₺20.500,00'), 'ay kalanı 20.500');
  check(await p.locator('#stat-net-profit').innerText() === net0 && await p.locator('#stat-expenses').innerText() === exp0 && await p.evaluate(() => monthTotals().pop().c) === mt0, 'Eminevim net kârı, "Giderler"i ve grafik maliyetini değiştirmedi');
  check(await p.evaluate(() => !document.getElementById('ds-home').hidden && document.getElementById('stat-home').textContent === '₺35.000,00'), 'özette ayrı satır: Ev ve birikim ödemeleri 35.000');
  check(await p.evaluate(() => cashRows().filter(x => x.bank).some(x => x.amount === -35000)), 'bankadan 35.000 düştü');
  const reply = await p.evaluate(() => asstReport({ period: 'today', metric: 'expense' }));
  check(reply.includes('Ev ve birikim ödemeleri (kârdan ayrı): <b>₺35.000,00</b>'), 'asistan gider cevabında ayrı satır');
  // Elle girilen gider: ev kategorisi tek ödemedeyse açıklamasız da sayılır; genel kategoride yalnız açıklamasında adı geçen
  const m = await p.evaluate(() => {
    const t = normReg({ id: 'RT', name: 'Telefon', cat: 'Elektrik / Su / Fatura', amount: 500 }); regs.push(t);
    const r = regs.find(x => x.name === 'Ev kirası'), e = (category, desc) => ({ category, desc, amount: 1, date: getTodayString() });
    const out = [regOf(r, e('Ev kirası', '')), regOf(t, e('Elektrik / Su / Fatura', 'Elektrik')), regOf(t, e('Elektrik / Su / Fatura', 'Telefon faturası Aralık'))];
    regs = regs.filter(x => x.id !== 'RT'); return out;
  });
  check(m.join() === 'true,false,true', 'eşleşme: açıklamasız ev kirası sayılır; elektrik faturası telefon sayılmaz, "Telefon faturası" sayılır');
  await rgRow('Ev kirası').locator('.rg-main').click();
  check(await p.inputValue('#rg-name') === 'Ev kirası' && await p.inputValue('#rg-amount') === '19000' && await p.inputValue('#rg-day') === '1' && !(await p.locator('#rg-plan').evaluate(e => e.open)) && await p.locator('#rg-del').isVisible(), 'düzenleme penceresi dolu açıldı (plan kapalı, Sil görünür)');
  await p.fill('#rg-amount', '21000'); await p.click('#reg-form button[type=submit]');
  check((await rgRow('Ev kirası').innerText()).includes('₺21.000,00'), 'kira tutarı 21.000 oldu');
  await rgRow('Site aidatı').locator('.rg-main').click(); await p.click('#rg-del');   // onay otomatik kabul
  check(await p.evaluate(() => regs.length) === 2 && await p.evaluate(() => expenses.some(e => e.category === 'Eminevim')), 'silindi; girilmiş gider duruyor');
  await p.reload({ waitUntil: 'networkidle' });
  check(await p.evaluate(() => regs.map(r => r.name + ':' + r.amount).join()) === 'Eminevim:35000,Ev kirası:21000', 'yenileyince düzenli ödemeler duruyor');
  await p.evaluate(() => { document.getElementById('archive-date').value = getTodayString(); window.exportData = () => {}; });
  await p.evaluate(() => archiveRecords());
  check(await p.evaluate(() => !expenses.some(e => e.category === 'Eminevim') && regs.find(r => r.name === 'Eminevim').before === 595000) && (await rgRow('Eminevim').innerText()).includes('₺595.000,00'), 'arşivlenen taksit "önceden ödenen"e eklendi, ilerleme 595.000 kaldı');
  check(errs.length === 0, 'sayfa hatası yok ' + errs.slice(0, 2));
  console.log(fails ? `SONUÇ: ${fails} BAŞARISIZ` : 'SONUÇ: TÜM KONTROLLER GEÇTİ'); await b.close(); s.close(); process.exit(fails ? 1 : 0);
});
