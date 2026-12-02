// Pazarcılar testi.  node scripts/markets-test.js public <tohum.json>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [dir, seedFile] = process.argv.slice(2); const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
let fails = 0; const check = (ok, m) => { console.log((ok ? '  ✔ ' : '  ✘ ') + m); if (!ok) fails++; };
const T = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
const s = http.createServer((q, res) => { const u = q.url.split('?')[0]; const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'text/html' }); res.end(b); }); }).listen(0, async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(s => { if (!sessionStorage.x) { for (const k in s) localStorage.setItem(k, s[k]); localStorage.removeItem('tp_markets'); sessionStorage.x = 1; } }, seed);
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const prompts = []; p.on('dialog', d => { const a = prompts.shift(); a === undefined ? d.accept() : d.accept(a); });
  const opened = []; await p.exposeFunction('__open', u => opened.push(u)); await p.addInitScript(() => { window.open = u => { window.__open(u); return null; }; });
  await p.goto('http://localhost:' + s.address().port + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => { window.open = u => { window.__open(u); return null; }; });
  const NAME = await p.evaluate(() => sales[0].customer);
  await p.evaluate(() => switchTab('tab-reports', true));

  console.log('1) Ekstreden pazarcı işaretleme');
  check((await p.locator('#all-markets').innerText()).includes('Henüz pazarcı yok'), 'başta pazarcı yok');
  const idx = await p.evaluate(n => partyNames.customer.findIndex(x => fk(x) === fk(n)), NAME);
  await p.evaluate(i => openStatement('customer', i), idx);
  check(await p.locator('#stmt-market').isVisible() && !(await p.locator('#stmt-market').isChecked()), 'ekstrede "Pazarcı" kutusu var, işaretsiz');
  await p.locator('#stmt-market').check();
  await p.evaluate(() => closeModal('stmt-modal'));
  check((await p.locator('#all-markets').innerText()).includes(NAME) && !(await p.locator('#all-customers').innerText()).includes(NAME), `"${NAME}" Pazarcılar bölümüne geçti, müşterilerden çıktı`);
  check(await p.evaluate(n => !!window.__ktGetData().markets[fk(n)], NAME), 'pazarcı işareti eşitleme verisinde (iki telefona gider)');

  console.log('2) Yeni pazarcı ekleme');
  prompts.push('Ahmet Pazar', '0532 444 55 66');
  await p.click('text=+ Pazarcı ekle');
  check((await p.locator('#all-markets').innerText()).includes('Ahmet Pazar'), 'satışı olmayan yeni pazarcı listede');
  check(await p.evaluate(() => getPhones()[fk('Ahmet Pazar')] === '0532 444 55 66'), 'telefonu kaydedildi');

  console.log('3) Pazarcıya satış → WhatsApp önerisi');
  const addSale = async (cust, qty, price, paid) => {
    await p.evaluate(() => openModal('sale-modal'));
    await p.fill('#sale-customer', cust);
    await p.locator('#sale-items-container .row-prod').first().fill('Kıvırcık');
    await p.locator('#sale-items-container .row-qty').first().fill(String(qty));
    await p.locator('#sale-items-container .row-unit').first().selectOption('adet').catch(() => {});
    await p.locator('#sale-items-container .row-price').first().fill(String(price));
    await p.fill('#sale-paid', String(paid));
    await p.locator('#sale-form').evaluate(f => f.requestSubmit());
  };
  await addSale('Ahmet Pazar', 30, 15, 100);
  check(await p.locator('#market-wa.show').isVisible() && (await p.locator('#market-wa').innerText()).includes('Ahmet Pazar'), 'satış kaydedilince altta "Ahmet Pazar · Gönder" önerisi');
  await p.click('#market-wa .mk-send');
  const u = decodeURIComponent(opened.pop() || '');
  check(u.startsWith('https://wa.me/905324445566?text='), 'WhatsApp doğru numarayla açıldı');
  check(u.includes('Satış fişi') && u.includes('Kıvırcık 30 adet × ₺15,00 = ₺450,00') && u.includes('Bu satış: ₺450,00') && u.includes('Ödenen: ₺100,00') && u.includes('*Toplam bakiye: ₺350,00*') && !u.includes('Önceki bakiye'), 'fiş: kalem, bu satış 450, ödenen 100, toplam bakiye 350');
  await addSale('Ahmet Pazar', 10, 15, 0);
  await p.click('#market-wa .mk-send');
  const u2 = decodeURIComponent(opened.pop() || '');
  check(u2.includes('Önceki bakiye: ₺350,00') && u2.includes('*Toplam bakiye: ₺500,00*'), 'ikinci satışta önceki bakiye 350, toplam 500');
  await addSale('Ahmet Pazar', 10, 15, 150);
  await p.click('#market-wa .mk-send');
  const u3 = decodeURIComponent(opened.pop() || '');
  check(u3.includes('Toplam bakiye: ₺500,00') && u3.includes('Ödenen: ₺150,00'), 'peşin ödenen satış: bakiye değişmedi (500)');

  console.log('4) Pazarcı olmayan müşteri ve telefonsuz pazarcı');
  await p.evaluate(() => { const t = document.getElementById('market-wa'); t && t.classList.remove('show'); });
  await addSale('Normal Müşteri', 5, 15, 0);
  check(!(await p.locator('#market-wa.show').count()), 'pazarcı olmayan müşteride öneri çıkmıyor');
  await p.evaluate(() => setMarket('Telefonsuz Pazar', true));
  await addSale('Telefonsuz Pazar', 5, 20, 100);
  prompts.push('0533 777 88 99');
  await p.click('#market-wa .mk-send');
  const u4 = decodeURIComponent(opened.pop() || '');
  check(u4.startsWith('https://wa.me/905337778899') && await p.evaluate(() => getPhones()[fk('Telefonsuz Pazar')] === '0533 777 88 99'), 'telefon yoksa sorup kaydediyor ve WhatsApp açılıyor');
  check(!u4.includes('bakiye'), 'tamamı ödenen satışta bakiye satırı yok');

  console.log('5) İşareti kaldırma ve kalıcılık');
  await p.reload({ waitUntil: 'networkidle' }); await p.evaluate(() => switchTab('tab-reports', true));
  check((await p.locator('#all-markets').innerText()).includes('Ahmet Pazar'), 'yeniden açınca pazarcılar duruyor');
  await p.evaluate(() => setMarket('Ahmet Pazar', false));
  check(!(await p.locator('#all-markets').innerText()).includes('Ahmet Pazar') && (await p.locator('#all-customers').innerText()).includes('Ahmet Pazar'), 'işaret kaldırılınca müşterilere döndü');
  check(errs.length === 0, 'sayfa hatası yok ' + errs.slice(0, 2));
  console.log(fails ? `SONUÇ: ${fails} BAŞARISIZ` : 'SONUÇ: TÜM KONTROLLER GEÇTİ'); await b.close(); s.close(); process.exit(fails ? 1 : 0);
});
