// Siteden gelen sipariş testi.  node scripts/orders-test.js public <tohum.json>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [dir, seedFile] = process.argv.slice(2); const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
let fails = 0; const check = (ok, m) => { console.log((ok ? '  ✔ ' : '  ✘ ') + m); if (!ok) fails++; };
const T = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const MSG = `[30.11.2026 09:12] Kor Ateş Restoran: *Merhaba, Yeşil Hat Antalya için sipariş talebim var.*
Talep kodu: 3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90
İşletme: Kor ateş (Restoran)
Yetkili: Mehmet Yılmaz
İletişim telefonu: 0532 111 22 33
İlçe: Muratpaşa
3 × Kıvırcık Marul (1 poşet · 10 adet)
2 × Maydanoz (1 bağ)
Kaynak: Web sitesi
Not: Sabah 9'dan önce teslim`;
const s = http.createServer((q, res) => { const u = q.url.split('?')[0]; const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'text/html' }); res.end(b); }); }).listen(0, async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(s => { if (!sessionStorage.x) { for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.x = 1; } }, seed);
  const p = await c.newPage(); const errs = [], bad = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) bad.push(r.url()); }); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:' + s.address().port + '/', { waitUntil: 'networkidle' });
  const paste = async t => { await p.evaluate(() => openOrderPaste()); await p.fill('#order-text', t); await p.locator('#order-text').dispatchEvent('input'); };

  console.log('1) Mesajı okuma');
  await paste(MSG);
  const pv = await p.locator('#order-preview').innerText();
  check(pv.includes('Kor ateş') && pv.includes('30 adet Kıvırcık') && pv.includes('2 bağ Maydanoz'), 'önizleme: işletme ve ürünler doğru (poşet → 30 adet)');
  check(pv.includes('Kayıtlı müşteri'), 'kayıtlı müşteriyle eşleşti');
  check(!(await p.locator('#order-save').isDisabled()), '"Siparişi ekle" düğmesi açık');
  await paste('merhaba nasılsın');
  check(await p.locator('#order-save').isDisabled(), 'sipariş olmayan metinde ekle düğmesi kapalı');
  await paste(MSG); await p.evaluate(() => saveOrderFromText());
  const o = await p.evaluate(() => orders[0]);
  check(o && o.id === '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90' && o.state === 'yeni' && o.phone === '0532 111 22 33' && o.lines.length === 2, 'sipariş talep koduyla kaydedildi');
  check((await p.locator('#order-banner').innerText()).includes('1 yeni sipariş'), 'ana ekranda "1 yeni sipariş" uyarısı');

  check(o.date === '2026-11-30' && o.time === '09:12', 'sipariş tarihi ve saati WhatsApp kopyasından okundu (30.11.2026 09:12)');
  console.log('1a) Sipariş kartı, sayılar, arama');
  await p.evaluate(() => { switchTab('tab-orders', true); setOrderFilter('open'); });
  const card = p.locator('#orders-list .oc').first();
  check((await card.locator('.oc-st').innerText()) === 'Yeni' && (await card.locator('.oc-late').innerText()).includes('Teslim günü geçti'), 'kartta durum "Yeni" ve geçmiş teslim günü uyarısı');
  check(await p.evaluate(() => document.querySelector('[data-of="open"] b').textContent === '1' && document.getElementById('or-open-n').textContent === '1 açık'), 'açık sipariş sayısı düğmede ve başlıkta: 1');
  const when = await p.evaluate(id => { const o = orders.find(x => x.id === id), w = patch => (orderWhen({ ...o, ...patch }) || {}).t || null;
    return { today: w({ date: getTodayString(), time: '09:00' }), sat: new Date().getDay() === 6, planned: w({ district: 'Korkuteli' }), none: w({ time: undefined, district: 'Kepez' }), done: w({ state: 'teslim' }) }; }, o.id);
  check(when.today === (when.sat ? 'Yarın teslim' : 'Bugün teslim') && when.planned === 'Sevkiyat günü belirlenecek' && when.none === null && when.done === null, `teslim etiketi: "${when.today}"; sevkiyatlı ilçede "belirlenecek"; saatsiz ve teslim edilmişte yok`);
  await p.fill('#or-q', 'maydanoz');
  check(await p.locator('#orders-list .oc').count() === 1, 'sipariş aramada ürün adıyla bulunuyor');
  await p.fill('#or-q', 'zzzz');
  check(await p.locator('#orders-list .oc').count() === 0 && (await p.locator('#orders-empty').innerText()) === 'Aramaya uyan sipariş yok.', 'eşleşmeyen aramada boş liste mesajı');
  await p.fill('#or-q', '');
  console.log('1b) Onay mesajı ve teslimat günü');
  const msg = (patch, now) => p.evaluate(([id, patch, now]) => orderConfirmText({ ...orders.find(x => x.id === id), ...patch }, new Date(now)), [o.id, patch, now]);
  // sipariş alındı mesajı: kullanıcının belirlediği metin
  const SON = 'Bizi tercih ettiğiniz için teşekkür eder, bol kazançlar dileriz. 🌿', tes1 = t => '\n🚚 Teslimat: ' + t + '\n' + SON;
  let m = await msg({ time: '09:12', district: 'Muratpaşa' }, '2026-11-30T10:00');
  check(m === 'Merhaba, siparişiniz alınmıştır. ✅\n🥬 3 poşet kıvırcık marul (30 adet)\n🥬 2 bağ maydanoz' + tes1('Bugün akşam sevkiyatında teslim edilecektir.'), '16.00 öncesi (pazartesi): "Bugün akşam sevkiyatında"; fiyatsız siparişte fiyat/tutar satırı yok → ' + JSON.stringify(m));
  m = await msg({ time: '17:30', district: 'Kepez' }, '2026-11-30T17:35');
  check(m.endsWith(tes1('Yarın (Salı) akşam sevkiyatında teslim edilecektir.')), '16.00 sonrası: "Yarın (Salı) akşam sevkiyatında"');
  m = await msg({ time: '17:30', district: 'Kepez' }, '2026-12-01T08:00');
  check(m.endsWith(tes1('Bugün akşam sevkiyatında teslim edilecektir.')), 'dün 17.30 siparişin onayı bugün gönderilirse: "Bugün akşam"');
  // 2026-12-04 cuma, 12-05 cumartesi, 12-06 pazar
  m = await msg({ date: '2026-12-04', time: '10:00', district: 'Kepez' }, '2026-12-04T10:05');
  check(m.endsWith(tes1('Bugün akşam sevkiyatında teslim edilecektir.')), 'cuma 10.00: bugün akşam');
  m = await msg({ date: '2026-12-04', time: '17:00', district: 'Kepez' }, '2026-12-04T17:05');
  check(m.endsWith(tes1('Cumartesi sevkiyat olmadığı için Pazar akşam sevkiyatında teslim edilecektir.')), 'cuma 17.00: "Cumartesi sevkiyat olmadığı için Pazar akşam"');
  m = await msg({ date: '2026-12-05', time: '10:00', district: 'Kepez' }, '2026-12-05T10:05');
  check(m.endsWith(tes1('Cumartesi sevkiyat olmadığı için yarın (Pazar) akşam sevkiyatında teslim edilecektir.')), 'cumartesi 10.00: "yarın (Pazar) akşam"');
  m = await msg({ date: '2026-12-05', time: '18:00', district: 'Kepez' }, '2026-12-05T18:05');
  check(m.endsWith(tes1('Yarın (Pazar) akşam sevkiyatında teslim edilecektir.')), 'cumartesi 18.00: "Yarın (Pazar) akşam sevkiyatında" (kullanıcının örneği)');
  m = await msg({ date: '2026-12-06', time: '10:00', district: 'Kepez' }, '2026-12-06T10:05');
  check(m.endsWith(tes1('Bugün akşam sevkiyatında teslim edilecektir.')), 'pazar 10.00: bugün akşam (pazar teslimat var)');
  m = await msg({ date: '2026-12-06', time: '17:00', district: 'Kepez' }, '2026-12-06T17:05');
  check(m.endsWith(tes1('Yarın (Pazartesi) akşam sevkiyatında teslim edilecektir.')), 'pazar 17.00: yarın (Pazartesi) akşam');
  m = await msg({ time: '16:00', district: 'Kepez' }, '2026-11-30T16:05');
  check(m.includes('Yarın (Salı)'), 'tam 16.00: ertesi gün');
  m = await msg({ time: '10:00', district: 'Döşemealtı' }, '2026-11-30T10:05');
  check(m.endsWith(tes1('Döşemealtı için sevkiyat gününü size ayrıca bildireceğiz.')), 'Döşemealtı: sevkiyat günü ayrıca bildirilecek');
  m = await msg({ time: '10:00', district: 'korkuteli' }, '2026-11-30T10:05');
  check(m.includes('Korkuteli için sevkiyat'), 'Korkuteli (küçük harfle yazılsa da)');
  m = await msg({ time: '', district: 'Kepez' }, '2026-11-30T10:05');
  check(m.endsWith(tes1('Zamanını kısa süre içinde bildireceğiz.')), 'saati bilinmeyen eski siparişte genel ifade');
  m = await msg({ time: '09:00', lines: [{ prod: 'Kıvırcık Marul', qty: 3, unit: '1 poşet · 10 adet', price: 200 }] }, '2026-11-30T10:00');
  check(m.includes('\n💰 Güncel Fiyat: Poşeti 200 ₺ (Adet 20 ₺)\n🧾 Toplam Tutar: 600 ₺\n🚚'), 'fiyatlı siparişte "Güncel Fiyat: Poşeti 200 ₺ (Adet 20 ₺)" ve "Toplam Tutar: 600 ₺"');
  const ex = await p.evaluate(() => orderConfirmText(normOrder({ id: 'Z1', date: '2026-12-12', time: '21:35', business: 'Deneme Döner', customer: 'Deneme Döner', lines: [{ prod: 'Kıvırcık Marul', qty: 2, unit: '1 poşet · 10 adet', price: 500 }] }), new Date('2026-12-12T21:38')));
  check(ex === ['Merhaba, siparişiniz alınmıştır. ✅', '🥬 2 poşet kıvırcık marul (20 adet)', '💰 Güncel Fiyat: Poşeti 500 ₺ (Adet 50 ₺)', '🧾 Toplam Tutar: 1.000 ₺', '🚚 Teslimat: Yarın (Pazar) akşam sevkiyatında teslim edilecektir.', SON].join('\n'), 'kullanıcının örneği birebir → ' + JSON.stringify(ex));
  const mx = await p.evaluate(() => orderConfirmText(normOrder({ id: 'Z2', date: '2026-12-12', time: '10:00', business: 'Deneme Döner', customer: 'Deneme Döner', lines: [{ prod: 'Kıvırcık Marul', qty: 2, unit: '1 poşet · 10 adet', price: 500 }, { prod: 'Maydanoz', qty: 1, unit: '1 bağ', price: 30 }] }), new Date('2026-12-12T10:05')));
  check(mx.includes('🥬 2 poşet kıvırcık marul (20 adet)\n🥬 1 bağ maydanoz\n💰 Güncel Fiyat (kıvırcık marul): Poşeti 500 ₺ (Adet 50 ₺)\n💰 Güncel Fiyat (maydanoz): Bağı 30 ₺\n🧾 Toplam Tutar: 1.030 ₺\n'), 'iki üründe her fiyatın yanında ürün adı, toplam 1.030 ₺ → ' + JSON.stringify(mx));
  // teslim mesajı: kullanıcının belirlediği metin (kalemler + kapanış)
  const tes = (...ls) => [...ls, '', 'Emeğinize sağlık, bol kazançlar dileriz! 🙏', '', "📲 Yarınki akşam sevkiyatı için gece bile kolayca sipariş verebilirsiniz (Saat 16.00'ya kadar):", '', '👉 https://yesilhatantalya.com.tr/siparis', 'Yeşil Hat Antalya 🌿'].join('\n');
  m = await msg({ state: 'teslim' }, '2026-11-30T10:00');
  const kb = await p.evaluate(() => { const b = round2(openRecs('customer', 'Kor ateş').reduce((t, x) => t + x.total - x.paid, 0)); return b > 0 ? tlText(b) : ''; });
  check(m === tes('✅ Siparişiniz teslim edildi · 30 Kasım', '🥬 3 poşet Kıvırcık Marul', '🥬 2 bağ Maydanoz', ...(kb ? ['', '💰 Kalan borcunuz: ' + kb] : [])), `satışa bağlanmamış teslim: sipariş kalemleri (tutarsız), ${kb ? 'kalan borç ' + kb : 'borç yok'} → ` + JSON.stringify(m));

  console.log('2) Tekrar koruması');
  await paste(MSG);
  check((await p.locator('#order-preview').innerText()).includes('zaten ekli') && await p.locator('#order-save').isDisabled(), 'aynı sipariş ikinci kez eklenemiyor');
  await p.evaluate(() => closeModal('order-modal'));
  check(await p.evaluate(() => orders.length) === 1, 'tek sipariş var');

  console.log('3) Durumlar');
  await p.evaluate(id => setOrderState(id, 'hazir'), o.id);
  check(await p.evaluate(id => orders.find(x => x.id === id).state, o.id) === 'hazir', '"Hazırlanıyor" yapıldı');
  check(await p.evaluate(() => document.querySelector('#orders-list').innerHTML.includes('Yola çıktı')), 'hazırlanan siparişte "Yola çıktı" düğmesi');
  await p.evaluate(id => setOrderState(id, 'yolda'), o.id);
  check(await p.evaluate(id => { const x = orders.find(y => y.id === id); return x.state === 'yolda' && orderOpen(x) && document.querySelector('#orders-list').textContent.includes('Yolda'); }, o.id), '"Yola çıktı" → durum Yolda, sipariş açık siparişlerde kalıyor');
  check((await p.evaluate(id => onWayText(orders.find(x => x.id === id)), o.id)).includes('Siparişiniz yola çıktı'), 'müşteriye "Siparişiniz yola çıktı" mesajı hazır');

  console.log('4) Satışa çevirme');
  const lp = await p.evaluate(() => lastPrice('Maydanoz', sales));
  // Sitede Kıvırcık Marul'un günlük fiyatı 150 ₺/poşet (10 adet); Maydanoz'un site fiyatı yok
  await p.evaluate(() => localStorage.setItem('tp_sitecat', JSON.stringify([{ name: 'Kıvırcık Marul', unit: '1 poşet · 10 adet', price: 150 }, { name: 'Maydanoz', unit: '1 bağ', price: 0 }])));
  await p.evaluate(id => orderToSale(id), o.id);
  const rows = await p.$$eval('#sale-items-container .item-row', rs => rs.map(r => [r.querySelector('.row-prod').value, r.querySelector('.row-qty').value, r.querySelector('.row-unit').value, r.querySelector('.row-price').value]));
  check(await p.inputValue('#sale-customer') === 'Kor ateş', 'satış formunda müşteri: Kor ateş');
  check(rows[0][0] === 'Kıvırcık' && rows[0][1] === '30' && rows[0][2] === 'adet' && +rows[0][3] === 15, `ilk kalem: Kıvırcık 30 adet × site fiyatı 15 ₺ (150 ₺ poşet / 10) → ${rows[0]}`);
  check(+rows[1][3] === (lp || 0) || (rows[1][3] === '' && !lp), `site fiyatı olmayan Maydanoz: son satış fiyatı ${lp} → ${rows[1]}`);
  await p.fill('#sale-items-container .item-row .row-price', '14');
  check(await p.inputValue('#sale-items-container .item-row .row-price') === '14', 'fiyat elle değiştirilebiliyor');
  await p.locator('#sale-form').evaluate(f => f.requestSubmit());
  const linked = await p.evaluate(id => { const x = orders.find(y => y.id === id); const s = sales.find(z => z.id === x.saleId); return { state: x.state, sale: !!s, total: s && s.total }; }, o.id);
  check(linked.state === 'teslim' && linked.sale, `kaydedilince sipariş "Teslim edildi" ve satışa bağlı (${linked.total} ₺)`);
  // satıştan sonra altta teslim mesajı önerisi: numara siparişte yazılı olduğundan pencere sormadan WhatsApp açılır
  const wa = await p.evaluate(() => { window.__wa = []; window.open = u => { window.__wa.push(u); return null; }; const had = getPhones()[fk('Kor ateş')]; return { strip: (document.querySelector('#market-wa.show') || {}).textContent || '', want: 'https://wa.me/' + (waPhone(had) || waPhone('0532 111 22 33')) }; });
  check(wa.strip.includes('teslim mesajını'), 'satışa çevirince altta "teslim mesajını gönderin" önerisi');
  await p.click('#market-wa .mk-send');
  const wu = decodeURIComponent(await p.evaluate(() => window.__wa.pop() || ''));
  check(wu.startsWith(wa.want) && wu.includes('✅ Siparişiniz teslim edildi') && wu.includes('🥬 3 poşet Kıvırcık — 420 ₺') && /\n💰 Kalan borcunuz: [\d.,]+ ₺\n\nEmeğinize/.test(wu) && await p.locator('#wa-modal').isHidden(), 'öneriden "Gönder": siparişteki numarayla teslim mesajı; 30 adet sipariş paketiyle "3 poşet" → ' + wu.slice(0, 40));

  console.log('4b) Teslim mesajı');
  // 800 ₺'lik satış; paid = ödenen, prev = müşterinin önceki açık satışı
  const ts = (paid, prev) => p.evaluate(([paid, prev]) => { if (prev) sales.push(normSale({ id: 'S_once', date: '2026-12-01', customer: 'Deneme Lokanta', items: [], total: prev, paid: 0 })); const r = teslimText(normSale({ id: 'T1', date: '2026-12-11', customer: 'Deneme Lokanta', items: [{ prod: 'Düz marul', qty: 2, unit: 'poşet', price: 400, total: 800 }], total: 800, paid })); sales = sales.filter(x => x.id !== 'S_once'); return r; }, [paid, prev]);
  const ilk = ['✅ Siparişiniz teslim edildi · 11 Aralık', '🥬 2 poşet Düz marul — 800 ₺'];
  let t = await ts(800, 0);
  check(t === tes(...ilk), 'ödendi, borç yok: örnek mesaj birebir');
  t = await ts(0, 0);
  check(t === tes(...ilk, '', '💰 Kalan borcunuz: 800 ₺'), 'ödenmedi: "💰 Kalan borcunuz: 800 ₺"');
  t = await ts(300, 500);
  check(t === tes(...ilk, '', 'Önceki borcunuz: 500 ₺', 'Ödenen: 300 ₺', '💰 Kalan borcunuz: 1.000 ₺'), 'önceki borç 500 ₺, 300 ₺ ödendi: kalan 1.000 ₺');
  t = await ts(800, 500);
  check(t === tes(...ilk, '', 'Önceki borcunuz: 500 ₺', 'Ödenen: 800 ₺', '💰 Kalan borcunuz: 500 ₺'), 'bu satış ödendi, önceki borç duruyor: kalan 500 ₺');
  t = await p.evaluate(id => deliveredText({ ...orders.find(x => x.id === id), saleId: '' }, new Date('2026-12-02T18:00')), o.id);
  check(/\n🥬 2 bağ Maydanoz\n\n💰 Kalan borcunuz: [\d.,]+ ₺\n\nEmeğinize/.test(t) && !t.includes('Önceki') && !t.includes('Ödenen'), 'satışsız teslim: yalnız kalan borç');
  t = await p.evaluate(() => teslimText(normSale({ id: 'T2', date: '2026-12-11', customer: 'Deneme Lokanta', items: [{ prod: 'Kıvırcık', qty: 25, unit: 'adet', price: 15, total: 375 }, { prod: 'Maydanoz', qty: 1, unit: 'bağ', gift: true }], total: 375, paid: 375 })));
  check(t === tes('✅ Siparişiniz teslim edildi · 11 Aralık', '🥬 25 adet Kıvırcık — 375 ₺', '🥬 1 bağ Maydanoz — hediye'), 'birden çok kalem, hediye; siparişe bağlı olmayan adet olduğu gibi');
  t = await p.evaluate(id => { setCustType('Pazar Deneme', 'pazarci'); const r = deliveredText({ ...orders.find(x => x.id === id), saleId: '', customer: 'Pazar Deneme' }, new Date('2026-12-02T18:00')); setCustType('Pazar Deneme', ''); return r; }, o.id);
  check(t === '✅ Siparişiniz teslim edildi · 2 Aralık\n🥬 3 poşet Kıvırcık Marul\n🥬 2 bağ Maydanoz\n\nTeşekkür ederiz.', 'pazarcıya satışsız teslim: site ve işletme adı yok');

  console.log('5) Kalıcılık, yedek, silme');
  await p.reload({ waitUntil: 'networkidle' });
  check(await p.evaluate(id => orders.some(x => x.id === id && x.state === 'teslim'), o.id), 'yeniden açınca sipariş duruyor');
  check(await p.evaluate(() => { let got = null; const u = URL.createObjectURL; URL.createObjectURL = x => { got = x; return u.call(URL, x); }; exportData(); return got && got.size > 0; }), 'yedek alınabiliyor');
  check(await p.evaluate(() => JSON.stringify(window.__ktGetData().orders).includes('3f2a9c1e')), 'eşitleme verisinde siparişler var');
  await p.evaluate(id => deleteOrder(id), o.id);
  check(await p.evaluate(() => orders.length) === 0, 'sipariş silindi');

  console.log('6) Haftalık düzenli sipariş');
  check(JSON.stringify(await p.evaluate(m => parseOrderText(m + '\nDüzenli sipariş: her hafta Pazartesi, Salı').order.weekly, MSG)) === '[1,2]', 'mesajdaki "her hafta Pazartesi, Salı" okundu (Pazartesi, Pazar sayılmadı)');
  const tmDay = await p.evaluate(() => (new Date().getDay() + 1) % 7), dayName = await p.evaluate(d => DAYS_TR[d], tmDay);
  await paste(MSG.replace('3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90', '7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d').replace('Not: ', `Düzenli sipariş: her hafta ${dayName}\nNot: `));
  check((await p.locator('#order-preview').innerText()).includes('Her hafta: ' + dayName), 'önizlemede "Her hafta: ' + dayName + '"');
  await p.click('#order-save');
  const wk = await p.evaluate(() => orders[0]);
  check(JSON.stringify(wk.weekly) === `[${tmDay}]`, 'düzenli sipariş günleri kaydedildi');
  check((await p.locator('#orders-list .oc').first().innerText()).includes('Her hafta: ' + dayName) && await p.evaluate(() => document.querySelector('#orders-list .rc-menu').textContent.includes('Düzenli siparişi durdur')), 'kartta "Her hafta" ve ⋯ menüde "Düzenli siparişi durdur"');
  check((await p.evaluate(id => orderConfirmText(findOrder(id)), wk.id)).includes('🔁 Düzenli sipariş: her hafta ' + dayName), 'onay mesajında düzenli sipariş günü');
  await p.reload({ waitUntil: 'networkidle' });
  const due = await p.evaluate(() => dueCustomers().find(c => c.standing));
  check(due && due.standing === wk.id && due.market === dayName, 'yeniden açınca da bir gün önce "Sipariş zamanı gelenler"de düzenli sipariş');
  check(await p.evaluate(() => { const t = document.getElementById('due-customers').textContent; return t.includes('Her hafta') && t.includes('Oluştur') && t.includes('Atla'); }), 'satırda ürünler, "Oluştur" ve "Atla"');
  check(await p.evaluate(() => document.getElementById('today-card').textContent.includes('Yarın düzenli siparişi olan müşteri')), '"Bugün yapılacaklar"da "Yarın düzenli siparişi olan müşteri"');
  await p.evaluate(k => makeStanding(k), due.key);
  const made = await p.evaluate(() => orders[0]);
  check(await p.evaluate(() => orders.length) === 2 && made.id !== wk.id && !made.weekly && made.source === 'Düzenli sipariş' && made.state === 'yeni' && made.lines.every(l => !l.price) && made.lines.length === wk.lines.length, '"Oluştur": aynı ürünlerle fiyatsız yeni sipariş');
  const mw = await p.evaluate(id => [orderWhen(findOrder(id)), findOrder(id).deliver, dueCustomers().filter(c => c.standing).length], made.id);
  check(mw[0] && mw[0].t === 'Yarın teslim' && mw[2] === 0, 'yeni sipariş "Yarın teslim", hatırlatma kalktı ' + JSON.stringify(mw));
  await p.evaluate(id => { orders = orders.filter(x => x.id !== id); saveAll(); renderOrders(); }, made.id);
  await p.evaluate(k => snoozeDue(k, 0), due.key);
  check(!(await p.evaluate(() => dueCustomers().some(c => c.standing))), '"Atla": bu seferlik hatırlatma yok');
  await p.evaluate(() => { localStorage.removeItem('tp_snooze'); renderOrders(); });
  await p.evaluate(id => stopWeekly(id), wk.id);
  check(await p.evaluate(() => !orders.some(o => o.weekly) && !dueCustomers().some(c => c.standing) && document.querySelector('#orders-list .rc-menu').textContent.includes('Her hafta tekrarla')), '"Düzenli siparişi durdur": hatırlatma bitti');
  await p.evaluate(id => { orders = orders.filter(x => x.id !== id); saveAll(); }, wk.id);

  console.log('7) Tablolar: sipariş kaynakları');
  const ks = await p.evaluate(() => {
    const keep = orders, t = getTodayString(), s0 = sales[0];
    const O = (id, over) => normOrder({ id, date: t, business: 'X', phone: '', source: '', state: 'yeni', lines: [], ...over });
    orders = [
      O('k1', { time: '09:00', business: 'A Döner', phone: '0532 000 00 01', source: 'Broşür', state: 'teslim', saleId: s0.id }),
      O('k2', { time: '10:00', business: 'A Döner Lara', phone: '+90 532 000 00 01', source: 'Ana ekran' }),   // aynı telefon: yeni değil
      O('k3', { business: 'B Kafe', phone: '0533 000 00 02', source: 'Broşür' }),
      O('k4', { business: 'C', phone: '0534 000 00 03', source: 'Magnet', state: 'iptal' }),                 // iptal sayılmaz
      O('k5', { business: 'D' }),                                                                             // kaynaksız → Diğer
      O('k6', { business: 'E', phone: '0535 000 00 04', source: 'Instagram', date: '2020-01-01' }),          // dönem dışı
      O('k7', { business: 'F', phone: '0536 000 00 05', source: '__proto__' })                               // siteden gelen tuhaf metin
    ];
    currentFilterMode = 'today'; applyFilters(); switchTab('tab-tables', true);
    const cells = sel => [...document.querySelectorAll(sel)].map(r => [...r.cells].map(c => c.textContent.trim()));
    const out = { rows: cells('#tbl-sources tbody tr'), foot: cells('#tbl-sources tfoot tr')[0], money: formatMoney(s0.total), polluted: ({}).n !== undefined };
    orders = keep; currentFilterMode = 'month'; applyFilters();
    out.empty = (() => { const k = orders; orders = []; renderTables(); const e = document.getElementById('tbl-sources').textContent; orders = k; renderTables(); return e; })();
    return out;
  });
  const kr = Object.fromEntries(ks.rows.map(r => [r[0], r.slice(1).join('|')]));
  check(kr['Broşür'] === `2|2|${ks.money}` && ks.rows[0][0] === 'Broşür', 'Broşür: 2 sipariş, 2 yeni müşteri, satışa çevrilen tutar ' + JSON.stringify(kr['Broşür']));
  check(kr['Ana ekran'] === '1|-|-', 'aynı telefondan ikinci sipariş yeni müşteri sayılmıyor (Ana ekran 1 sipariş, 0 yeni)');
  check(!kr['Magnet'] && !kr['Instagram'], 'iptal edilen ve dönem dışı siparişler sayılmıyor');
  check(ks.rows[ks.rows.length - 1][0] === 'Diğer' && kr['Diğer'] === '1|1|-', 'kaynaksız sipariş "Diğer" satırında, en altta');
  check(kr['__proto__'] === '1|1|-' && !ks.polluted, 'siteden gelen "__proto__" kaynağı düz bir satır, uygulamayı bozmuyor');
  check(ks.foot.join('|') === `Toplam|5|4|${ks.money}`, 'toplam satırı: 5 sipariş, 4 yeni müşteri ' + ks.foot.join('|'));
  check(ks.empty.includes('Bu dönemde sipariş yok'), 'sipariş yoksa "Bu dönemde sipariş yok"');
  console.log('8) Özel fiyat siparişten satışa, uygulamaya davet');
  const OID = 'aaaaaaaa-1111-4111-8111-111111111111';
  const conf = await p.evaluate(id => {
    window.__wa = []; window.open = u => { window.__wa.push(u); return null; };
    const t = getTodayString(), S = (sid, c, q) => normSale({ id: sid, date: t, customer: c, items: [{ prod: 'Kıvırcık', qty: q, unit: 'adet', price: 15, total: q * 15 }], total: q * 15, paid: q * 15, payments: [] });
    sales.unshift(S('SY1', 'Deneme Yemek', 30), S('SY2', 'Davetsiz Yemek', 20), S('SY3', 'Davetsiz Yemek', 30), S('SY4', 'Davetsiz Yemek', 20));
    setCustInfo('Deneme Yemek', { type: 'yemek', prices: { [fk('Kıvırcık')]: 12 } }); setPhone('Deneme Yemek', '0532 700 00 01');
    setCustInfo('Davetsiz Yemek', { type: 'yemek' }); setCustInfo('Davetli Yemek', { type: 'yemek', invited: t });
    // siteden gelen sipariş: işletme adı farklı yazılmış, telefon carininki
    orders.unshift(normOrder({ id, date: t, time: '10:00', business: 'Deneme Mutfak', phone: '+90 532 700 00 01', state: 'yeni', lines: [{ prod: 'Kıvırcık Marul', qty: 3, unit: '1 poşet · 10 adet', price: 150 }] }));
    saveAll(); applyFilters();
    return orderConfirmText(findOrder(id));
  }, OID);
  check(conf.includes('💰 Güncel Fiyat: Poşeti 120 ₺ (Adet 12 ₺)\n🧾 Toplam Tutar: 360 ₺'), 'onay mesajında fiyat ve toplam özel fiyatla (30 adet × 12 = 360 ₺, sitedeki 450 ₺ değil) → ' + JSON.stringify(conf));
  await p.evaluate(id => orderToSale(id), OID);
  const sp = await p.evaluate(() => ({ cust: document.getElementById('sale-customer').value, price: document.querySelector('#sale-items-container .row-price').value, qty: document.querySelector('#sale-items-container .row-qty').value, note: document.getElementById('sale-order-price').textContent }));
  check(sp.cust === 'Deneme Yemek', 'site siparişi telefonla kayıtlı cariye bağlandı (işletme adı farklı yazılsa da) → ' + sp.cust);
  check(+sp.price === 12 && +sp.qty === 30, 'satışa çevirince özel fiyat (12 ₺) kendiliğinden geldi, site fiyatı (15 ₺) değil → ' + sp.price);
  check(sp.note.includes('Müşteriye özel fiyat: Kıvırcık ₺12,00') && sp.note.includes('Talep anında ₺450,00 · özel fiyatla ₺360,00'), 'notta özel fiyat ve talep tutarı → ' + sp.note);
  await p.evaluate(() => closeModal('sale-modal'));
  await p.evaluate(() => switchTab('tab-reports', true));
  await p.click('button.pn-link:has-text("Uygulamaya davet")');
  check(await p.locator('#invite-modal').isVisible() && (await p.locator('#inv-sum').innerText()).includes('uygulamada'), 'Cari > "Uygulamaya davet" penceresi açıldı');
  const inv = await p.evaluate(() => [...document.querySelectorAll('#inv-list .inv-h, #inv-list .due-row')].map(e => e.classList.contains('inv-h') ? '#' + e.textContent.trim() : e.querySelector('b').textContent + '|' + e.querySelector('small').textContent));
  const secOf = n => { let h = ''; for (const x of inv) { if (x[0] === '#') h = x; else if (x.startsWith(n + '|')) return h; } return ''; };
  check(secOf('Davetsiz Yemek').startsWith('#Davet edilmedi') && secOf('Davetli Yemek').startsWith('#Davet gitti') && secOf('Deneme Yemek').startsWith('#Uygulamada'), 'bölümler: davet edilmedi / davet gitti / uygulamada (site siparişi telefonla eşleşti)');
  check((inv.find(x => x.startsWith('Davetsiz Yemek|')) || '').includes('20 adet Kıvırcık · telefon yok'), 'davet edilmeyen satırında her zamanki sipariş (20, 30, 20 → 20 adet) ve "telefon yok"');
  await p.locator('#inv-list .due-row', { hasText: 'Davetsiz Yemek' }).locator('button').click();
  check(await p.locator('#wa-modal').isVisible(), 'telefonu olmayan müşteride numara penceresi açıldı');
  await p.click('#wa-pick');
  const iu = decodeURIComponent(await p.evaluate(() => window.__wa.pop() || ''));
  check(iu.startsWith('https://wa.me/?text=') && iu.includes('Her zamanki siparişinizi (20 adet Kıvırcık)') && iu.includes('yesilhatantalya.com.tr/siparis') && !iu.includes('özel fiyat'), 'davet mesajı her zamanki siparişi anıyor; özel fiyatı yoksa o satır yok');
  check(await p.evaluate(() => custInfo('Davetsiz Yemek').invited === getTodayString() && !!window.__ktGetData().cust[fk('Davetsiz Yemek')].invited), 'gönderilince davet günü kaydedildi (iki telefona eşitlenir)');
  check((await p.locator('#inv-list .due-row', { hasText: 'Davetsiz Yemek' }).innerText()).includes('Davet gitti: Bugün'), 'satır "Davet gitti: Bugün" oldu');
  check((await p.evaluate(() => inviteText({ name: 'Deneme Yemek' }))).includes('Size özel fiyatınız aynen geçerli'), 'özel fiyatlı müşterinin davetinde "Size özel fiyatınız aynen geçerli"');
  await p.evaluate(() => closeModal('invite-modal'));

  console.log('9) WhatsApp siparişi penceresi (elle girilen sipariş)');
  await p.evaluate(() => {
    localStorage.setItem('tp_sitecat', JSON.stringify([{ name: 'Kıvırcık Marul', unit: '1 poşet · 10 adet', price: 500, active: 1 }, { name: 'Düz marul', unit: '1 poşet 10 adet', price: 400, active: 1 }, { name: 'Maydanoz', unit: '1 poşet 20 adet', price: 300, active: 0 }]));
    setCustInfo('Deneme Döner', { type: 'yemek', branches: ['Merkez', 'Sahil'] }); setPhone('Deneme Döner', '0532 700 00 09');
    window.__wa = []; window.open = u => { window.__wa.push(u); return null; };
    switchTab('tab-orders', true);
  });
  check(await p.evaluate(() => !needText('Deneme Döner').includes('Maydanoz') && needText('Deneme Döner').includes('Kıvırcık Marul 500 ₺')), 'ihtiyaç mesajında sitede gizli ürünün fiyatı yok');
  await p.click('.or-add button:has-text("WhatsApp siparişi")');
  check(await p.locator('#wo-modal').isVisible() && await p.evaluate(() => document.activeElement.id === 'wo-cust') && await p.locator('#wo-send').isDisabled() && (await p.locator('#wo-send').innerText()).includes('Önce müşteriyi yazın'), 'Sipariş > "WhatsApp siparişi": pencere açıldı, müşteri kutusu odaklı, gönder kapalı');
  const wp = await p.locator('#wo-prods .wo-p b').allInnerTexts();
  check(wp.join('|') === 'Kıvırcık Marul|Düz marul', 'yalnız sitede yayındaki ürünler (gizli Maydanoz yok) → ' + wp.join('|'));
  await p.fill('#wo-cust', 'deneme dö');
  await p.locator('[data-i]', { hasText: 'Deneme Döner' }).first().click();
  check(await p.inputValue('#wo-cust') === 'Deneme Döner' && await p.locator('#wo-branch-wrap').isVisible() && (await p.locator('#wo-send').innerText()).includes('Önce ürün seçin'), 'öneriden müşteri seçildi, şube seçimi çıktı, "Önce ürün seçin"');
  await p.selectOption('#wo-branch', 'Merkez');
  const plus = p.locator('#wo-prods .wo-p').first().locator('button[aria-label$="artır"]');
  await plus.click(); await plus.click();
  const wpv = await p.locator('#wo-prev').innerText();
  check(wpv.startsWith('Merhaba, siparişiniz alınmıştır. ✅\n🥬 2 poşet kıvırcık marul (20 adet)\n💰 Güncel Fiyat: Poşeti 500 ₺ (Adet 50 ₺)\n🧾 Toplam Tutar: 1.000 ₺\n🚚 Teslimat: ') && wpv.endsWith(SON) && await p.inputValue('#wo-prods .wo-p >> nth=0 >> input') === '2', 'iki kez "+": önizlemede sizin metniniz (2 poşet, 1.000 ₺) → ' + JSON.stringify(wpv));
  await p.click('#wo-send');
  const wu2 = decodeURIComponent(await p.evaluate(() => window.__wa.pop() || ''));
  const wo = await p.evaluate(() => orders[0]);
  check(wu2.startsWith('https://wa.me/905327000009?text=Merhaba, siparişiniz alınmıştır. ✅') && await p.locator('#wo-modal').isHidden(), '"Kaydet ve gönder": kayıtlı numarayla WhatsApp açıldı');
  check(wo.source === 'WhatsApp' && wo.customer === 'Deneme Döner' && wo.branch === 'Merkez' && wo.state === 'yeni' && wo.lines.length === 1 && wo.lines[0].qty === 2 && wo.lines[0].price === 500 && wo.phone === '0532 700 00 09' && !!wo.time, 'sipariş kaydedildi: kaynak WhatsApp, şube, 2 poşet × 500 ₺, telefon, saat → ' + JSON.stringify(wo));
  const wc = await p.locator('#orders-list .oc').first().innerText();
  check(wc.includes('Deneme Döner') && wc.includes('Merkez şubesi') && wc.includes('WhatsApp'), 'sipariş kartında müşteri, şube ve kaynak');
  await p.evaluate(id => orderToSale(id), wo.id);
  check(await p.inputValue('#sale-customer') === 'Deneme Döner' && await p.inputValue('#sale-branch') === 'Merkez', 'satışa çevirince müşteri ve şube hazır geldi');
  await p.evaluate(() => closeModal('sale-modal'));
  check(await p.evaluate(() => inviteList().find(x => x.name === 'Deneme Döner').app === ''), 'elle girilen WhatsApp siparişi "Uygulamada" sayılmıyor');
  // özel fiyatlı müşteri
  await p.evaluate(() => { setCustInfo('Deneme Döner', { prices: { [fk('Kıvırcık')]: 45 } }); openWaOrder(); document.getElementById('wo-cust').value = 'Deneme Döner'; woRender(); });
  check((await p.locator('#wo-prods .wo-p').first().innerText()).includes('450 ₺ (özel fiyat)'), 'özel fiyatlı müşteride ürün satırında "450 ₺ (özel fiyat)"');
  await p.locator('#wo-prods .wo-p').first().locator('input').fill('2');
  check((await p.locator('#wo-prev').innerText()).includes('💰 Güncel Fiyat: Poşeti 450 ₺ (Adet 45 ₺)\n🧾 Toplam Tutar: 900 ₺'), 'önizlemede özel fiyat (poşeti 450 ₺, toplam 900 ₺)');
  // telefonu olmayan yeni müşteri: numara penceresi; yazılan numara siparişe de geçer
  await p.fill('#wo-cust', 'Yeni Kebapçı'); await p.locator('#wo-cust').evaluate(e => e.blur());
  await p.locator('#wo-prods .wo-p').first().locator('input').fill('');
  await p.locator('#wo-prods .wo-p').nth(1).locator('input').fill('3');
  check((await p.locator('#wo-prev').innerText()).includes('🥬 3 poşet düz marul (30 adet)\n💰 Güncel Fiyat: Poşeti 400 ₺ (Adet 40 ₺)\n🧾 Toplam Tutar: 1.200 ₺'), 'elle yazılan miktar: 3 poşet düz marul, 1.200 ₺');
  await p.click('#wo-send');
  check(await p.locator('#wa-modal').isVisible(), 'numarası olmayan müşteride numara penceresi açıldı');
  await p.fill('#wa-tel', '0533 111 22 44'); await p.click('#wa-save');
  const wu3 = decodeURIComponent(await p.evaluate(() => window.__wa.pop() || '')), wo2 = await p.evaluate(() => orders[0]);
  check(wu3.startsWith('https://wa.me/905331112244?text=Merhaba, siparişiniz alınmıştır.') && wo2.customer === 'Yeni Kebapçı' && wo2.phone === '0533 111 22 44' && !wo2.branch, 'numara cariye ve siparişe kaydedildi, WhatsApp açıldı');

  console.log('10) Kısa WhatsApp mesajı (2 poşet / 2 poşet kıvırcık / 20 düz)');
  const rd = await p.evaluate(() => {
    woCatLoad();
    const show = r => (r.q ? Object.entries(r.q).map(([k, v]) => v + ' ' + k).join(' + ') : '-') + (r.guess ? ' ?' : '');
    return Object.fromEntries([['Deneme Döner', '2 poşet marul alabilir miyiz\nTeşekkürler'], ['Deneme Döner', '2 poşet kıvırcık'], ['Deneme Döner', '20 düz'], ['Yeni Kebapçı', '2 poşet'],
      ['', '2 poşet marul'], ['Deneme Döner', 'kıvırcık 3 poşet, 1 düz'], ['Deneme Döner', '2 poşet kıvırcık 1 poşet marul'], ['Deneme Döner', 'iki poşet kıvırcık'],
      ['Deneme Döner', '2 poşet kıvırcık 500 lira'], ['Deneme Döner', '2 poşet maydanoz'], ['Deneme Döner', 'merhaba'], ['Deneme Döner', '2 kasa'], ['Deneme Döner', '15 kıvırcık'],
      ['Deneme Döner', '[12.12.2026 21:35] Deneme: 3x kıvırcık']]
      .map(([c, m]) => [c + '|' + m, show(waMsgRead(m, c))]));
  });
  const rdx = (k, v, why) => check(rd[k] === v, `${why}: ${JSON.stringify(k.split('|')[1])} → ${rd[k]}`);
  rdx('Deneme Döner|2 poşet marul alabilir miyiz\nTeşekkürler', '2 Kıvırcık Marul ?', 'yalnız "marul": müşterinin her zamanki ürünü');
  rdx('Deneme Döner|2 poşet kıvırcık', '2 Kıvırcık Marul', 'ürünlü mesaj');
  rdx('Deneme Döner|20 düz', '2 Düz marul', 'birimsiz 20 = 20 adet = 2 poşet');
  rdx('Yeni Kebapçı|2 poşet', '2 Düz marul ?', 'ürünsüz: düz alan müşteride Düz marul');
  rdx('|2 poşet marul', '2 Kıvırcık Marul ?', 'geçmişi olmayan müşteride ilk ürün');
  rdx('Deneme Döner|kıvırcık 3 poşet, 1 düz', '3 Kıvırcık Marul + 1 Düz marul', 'iki ürün, ürün önce yazılmış');
  rdx('Deneme Döner|2 poşet kıvırcık 1 poşet marul', '2 Kıvırcık Marul + 1 Düz marul ?', 'kıvırcık ayrıca yazılmışsa "marul" öbür marul');
  rdx('Deneme Döner|iki poşet kıvırcık', '2 Kıvırcık Marul', 'yazıyla sayı');
  rdx('Deneme Döner|2 poşet kıvırcık 500 lira', '2 Kıvırcık Marul', 'fiyat miktar sayılmıyor');
  rdx('Deneme Döner|2 poşet maydanoz', '-', 'sitede gizli ürün eklenmiyor');
  rdx('Deneme Döner|merhaba', '-', 'miktarsız mesaj');
  rdx('Deneme Döner|2 kasa', '-', 'ürünsüz başka birim tahmin edilmiyor');
  rdx('Deneme Döner|15 kıvırcık', '1.5 Kıvırcık Marul', '15 adet = 1,5 poşet');
  rdx('Deneme Döner|[12.12.2026 21:35] Deneme: 3x kıvırcık', '3 Kıvırcık Marul', 'WhatsApp kopyasındaki "[saat] Ad:" ve "3x"');
  check(await p.evaluate(() => waMsgRead('2 poşet maydanoz', 'Deneme Döner').note === 'Sitede yok, eklenmedi: Maydanoz.'), 'notta "Sitede yok, eklenmedi: Maydanoz."');
  await p.evaluate(() => openWaOrder());
  await p.fill('#wo-cust', 'Deneme Döner'); await p.locator('#wo-cust').evaluate(e => e.blur());
  await p.fill('#wo-msg', '2 poşet marul alabilir miyiz\nTeşekkürler');
  const ins = () => p.evaluate(() => [...document.querySelectorAll('#wo-prods .wo-step input')].map(e => e.value).join('|'));
  check(await ins() === '2|' && (await p.locator('#wo-hint').innerText()).includes('her zamanki ürünü Kıvırcık Marul') && (await p.locator('#wo-prev').innerText()).includes('🥬 2 poşet kıvırcık marul (20 adet)'), 'pencerede mesaj yazılınca miktar, not ve önizleme doldu');
  await p.fill('#wo-msg', '20 düz');
  check(await ins() === '|2' && await p.locator('#wo-hint').isHidden(), '"20 düz": 2 poşet düz marul, not yok');
  await p.evaluate(() => closeModal('wo-modal'));
  await paste('2 poşet');
  check(await p.locator('.or-to-wa').isVisible() && (await p.locator('#order-preview').innerText()).includes('kısa bir WhatsApp mesajı') && await p.locator('#order-save').isDisabled(), '"Mesaj yapıştır"a kısa mesaj: "WhatsApp siparişi olarak aç" önerisi');
  await p.click('.or-to-wa');
  check(await p.locator('#wo-modal').isVisible() && await p.locator('#order-modal').isHidden() && await p.inputValue('#wo-msg') === '2 poşet' && await ins() === '2|', 'yönlendirince mesaj pencerede, müşterisizken ilk ürün');
  await p.fill('#wo-cust', 'Yeni Kebapçı'); await p.locator('#wo-cust').evaluate(e => e.blur());
  check(await ins() === '|2' && (await p.locator('#wo-hint').innerText()).includes('her zamanki ürünü Düz marul'), 'müşteri yazılınca ürün yeniden tahmin edildi (Düz marul)');
  await p.click('#wo-send');
  const wo3 = await p.evaluate(() => orders[0]), wu4 = decodeURIComponent(await p.evaluate(() => window.__wa.pop() || ''));
  check(wo3.customer === 'Yeni Kebapçı' && wo3.lines.length === 1 && wo3.lines[0].prod === 'Düz marul' && wo3.lines[0].qty === 2 && wu4.includes('🥬 2 poşet düz marul (20 adet)'), 'kaydedildi ve mesaj gönderildi: 2 poşet düz marul');
  await paste('merhaba nasılsın');
  check(await p.locator('.or-to-wa').count() === 0 && (await p.locator('#order-preview').innerText()).includes('bulunamadı'), 'sipariş olmayan metinde öneri yok, eski uyarı');
  await p.evaluate(() => closeModal('order-modal'));

  console.log('11) Pazarcı siparişinde fiyat (yemek şirketi ve müşteride site fiyatı)');
  await p.evaluate(() => {
    setCustInfo('Deneme Pazarcı', { type: 'pazarci' }); setPhone('Deneme Pazarcı', '0532 700 00 11');
    sales.unshift(normSale({ id: 'PZ1', date: getTodayString(), customer: 'Deneme Pazarcı', items: [{ prod: 'Kıvırcık', qty: 50, unit: 'adet', price: 12, total: 600 }], total: 600, paid: 600, payments: [] }));
    saveAll(); openWaOrder();
  });
  await p.fill('#wo-cust', 'Deneme Pazarcı'); await p.locator('#wo-cust').evaluate(e => e.blur());
  const pz = await p.evaluate(() => ({ n: document.querySelectorAll('#wo-prods .wo-price').length, v: [...document.querySelectorAll('#wo-prods .wo-price input')].map(e => e.value),
    dz: custPrice('Deneme Pazarcı', orderProdName('Düz marul')), sub: [...document.querySelectorAll('#wo-prods .bp-rt small')].map(e => e.textContent) }));
  check(pz.n === 2 && pz.v[0] === '12' && pz.v[1] === String(pz.dz || '') && pz.sub[0] === '1 poşet · 10 adet · 120 ₺' && !pz.sub.join().includes('500'), 'pazarcıda her ürüne "Adet fiyatı" kutusu, son pazarcı fiyatıyla dolu (12 ₺ → poşet 120 ₺); site fiyatı yok → ' + JSON.stringify(pz));
  await p.fill('#wo-msg', '20 kıvırcık');
  check(await ins() === '2|' && (await p.locator('#wo-prev').innerText()).includes('🥬 2 poşet kıvırcık marul (20 adet)\n💰 Güncel Fiyat: Poşeti 120 ₺ (Adet 12 ₺)\n🧾 Toplam Tutar: 240 ₺'), 'mesajdan 2 poşet; onay mesajında pazarcı fiyatı (poşeti 120 ₺, toplam 240 ₺)');
  check(await p.evaluate(() => [...document.querySelectorAll('#wo-prods .wo-price input')].map(e => e.value).join('|')) === '12|' + (pz.dz || ''), 'mesaj okununca fiyat kutuları bozulmadı');
  await p.locator('#wo-prods .wo-p').first().locator('.wo-price input').fill('13');
  check((await p.locator('#wo-prev').innerText()).includes('Poşeti 130 ₺ (Adet 13 ₺)\n🧾 Toplam Tutar: 260 ₺') && (await p.locator('#wo-prods .wo-p').first().locator('.bp-rt small').innerText()) === '1 poşet · 10 adet · 130 ₺', 'fiyat 13 yazılınca satır (130 ₺) ve mesaj güncellendi');
  await p.locator('#wo-prods .wo-p').first().locator('button[aria-label$="artır"]').click();
  check(await ins() === '3|' && await p.locator('#wo-prods .wo-p').first().locator('.wo-price input').inputValue() === '13', '"+" pazarcıda da miktarı artırıyor, fiyat yerinde');
  await p.click('#wo-send');
  const pzo = await p.evaluate(() => orders[0]), pzu = decodeURIComponent(await p.evaluate(() => window.__wa.pop() || ''));
  check(pzo.customer === 'Deneme Pazarcı' && pzo.lines.length === 1 && pzo.lines[0].qty === 3 && pzo.lines[0].price === 130 && pzu.includes('Toplam Tutar: 390 ₺') && !pzu.includes('Yeşil Hat'), 'siparişe girilen fiyat yazıldı (3 poşet × 130 ₺), mesajda site adı yok');
  await p.evaluate(id => orderToSale(id), pzo.id);
  const pzs = await p.evaluate(() => ({ price: document.querySelector('#sale-items-container .row-price').value, qty: document.querySelector('#sale-items-container .row-qty').value, note: document.getElementById('sale-order-price').textContent }));
  check(+pzs.price === 13 && +pzs.qty === 30 && !pzs.note.includes('Güncel fiyatla'), 'satışa çevirince girilen fiyat (adet 13 ₺) geldi, site fiyatı önerilmedi → ' + JSON.stringify(pzs));
  await p.evaluate(() => closeModal('sale-modal'));
  await p.evaluate(() => { openWaOrder(); document.getElementById('wo-cust').value = 'Deneme Yemek'; woRender(); });
  check(await p.locator('#wo-prods .wo-price').count() === 0 && (await p.locator('#wo-prods .wo-p').nth(1).innerText()).includes('400 ₺'), 'yemek şirketinde fiyat kutusu yok, site fiyatı (400 ₺) yazıyor');
  await p.evaluate(() => closeModal('wo-modal'));
  console.log('12) Şube telefonu: mesajlar şubeye, siteden gelen sipariş firma + şubeyle');
  await p.evaluate(() => { setBranchPhone('Deneme Döner', 'Sahil', '0532 700 00 10'); window.__wa = []; openWaOrder(); document.getElementById('wo-cust').value = 'Deneme Döner'; woRender(); document.getElementById('wo-branch').value = 'Sahil'; woStep(0, 1); });
  await p.click('#wo-send');
  const sbo = await p.evaluate(() => orders[0]), sbu = decodeURIComponent(await p.evaluate(() => window.__wa.pop() || ''));
  check(sbo.branch === 'Sahil' && sbo.phone === '0532 700 00 10' && sbu.startsWith('https://wa.me/905327000010?text=Merhaba, siparişiniz alınmıştır.'), 'WhatsApp siparişinde Sahil şubesi seçilince onay şubenin numarasına, siparişe şube numarası yazıldı');
  await p.evaluate(id => { window.__wa = []; setBranchPhone('Deneme Döner', 'Merkez', '0532 700 00 11'); setOrderState(id, 'hazir'); }, wo.id);
  check(decodeURIComponent(await p.evaluate(() => window.__wa.pop() || '')).startsWith('https://wa.me/905327000011?text=🚚 *Siparişiniz hazır*'), 'Merkez şubesine sonradan numara yazılınca eski siparişin hazır mesajı da şubeye');
  const SID = 'bbbbbbbb-2222-4222-8222-222222222222';
  const sb = await p.evaluate(id => {
    orders.unshift(normOrder({ id, date: getTodayString(), time: '10:00', business: 'Deneme Döner Sahil', phone: '+90 532 700 00 10', state: 'yeni', lines: [{ prod: 'Kıvırcık Marul', qty: 1, unit: '1 poşet · 10 adet', price: 500 }] }));
    saveAll(); setOrderFilter('open'); const o = findOrder(id);
    return { cust: orderCust(o), br: orderBranch(o), app: inviteList().find(x => x.name === 'Deneme Döner').app };
  }, SID);
  check(sb.cust === 'Deneme Döner' && sb.br === 'Sahil' && !!sb.app, 'siteden şube numarasıyla gelen sipariş: firma Deneme Döner, Sahil şubesi, firma "Uygulamada" → ' + JSON.stringify(sb));
  check((await p.locator('#orders-list .oc').first().innerText()).includes('Sahil şubesi'), 'sipariş kartında şube görünüyor');
  await p.evaluate(id => orderToSale(id), SID);
  check(await p.inputValue('#sale-customer') === 'Deneme Döner' && await p.inputValue('#sale-branch') === 'Sahil', 'satışa çevirince firma ve şube kendiliğinden seçildi');
  await p.evaluate(() => closeModal('sale-modal'));
  await paste(MSG.replace('3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90', 'cccccccc-3333-4333-8333-333333333333').replace('0532 111 22 33', '0532 700 00 10'));
  check((await p.locator('#order-preview').innerText()).includes('Kayıtlı müşteri: Deneme Döner · Sahil şubesi (şube telefonu eşleşti)'), 'yapıştırılan mesajda şube numarası: firma ve şube önizlemede');
  await p.evaluate(() => saveOrderFromText());
  check(await p.evaluate(() => { const o = orders[0]; return o.customer === 'Deneme Döner' && o.branch === 'Sahil' && getPhones()[fk('Deneme Döner')] === '0532 700 00 09'; }), 'kaydedilen siparişte firma ve şube; firmanın numarası değişmedi');
  check(errs.length === 0 && bad.length === 0, 'sayfa hatası ve eksik dosya yok ' + JSON.stringify([...errs, ...bad].slice(0, 3)));
  console.log(fails ? `SONUÇ: ${fails} BAŞARISIZ` : 'SONUÇ: TÜM KONTROLLER GEÇTİ'); await b.close(); s.close(); process.exit(fails ? 1 : 0);
});
