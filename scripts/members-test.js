// Ortak defter kullanıcıları testi (Firebase emülatörüyle). Gerçek veriye dokunmaz.
// Kullanım: emülatörler (auth, firestore) açıkken  node scripts/members-test.js <tohum.json>
// Ana hesap kullanıcı ekler → kişi kendi e-postasıyla girer, aynı defteri görür → kayıtlar iki yönde eşitlenir → çıkarılınca erişim biter.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const seed = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const OWNER = '9nEdBlMgTzZsxMF628YBvcPSX072', P = 'karacaahmet-tarim';
const AUTH = 'http://localhost:9099', DOCS = `http://localhost:8080/v1/projects/${P}/databases/(default)/documents`;
let fails = 0; const check = (ok, m) => { console.log((ok ? '  ✔ ' : '  ✘ ') + m); if (!ok) fails++; };
const api = (u, o = {}, h = {}) => fetch(u, { ...o, headers: { 'Content-Type': 'application/json', ...h } });
const admin = { Authorization: 'Bearer owner' };
const signUp = async (email, localId) => (await (await api(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, { method: 'POST', body: JSON.stringify({ email, password: 'test1234', ...(localId ? { localId } : {}) }) }, localId ? admin : {})).json());
const token = async email => (await (await api(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', body: JSON.stringify({ email, password: 'test1234', returnSecureToken: true }) })).json()).idToken;
const setAccount = (localId, extra) => api(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${P}/accounts:update`, { method: 'POST', body: JSON.stringify({ localId, ...extra }) }, admin);
const readSales = async tok => (await api(`${DOCS}/users/${OWNER}/sales`, {}, { Authorization: 'Bearer ' + tok })).status;

http.createServer((q, res) => {
  const f = path.join(__dirname, '..', 'public', q.url === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); res.end(b); });
}).listen(8860, async () => {
  const b = await chromium.launch();
  const phone = async local => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(s => { window.KT_EMULATOR = true; if (!sessionStorage.x) { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.x = 1; } }, local);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8860/', { waitUntil: 'networkidle' }); return p;
  };
  const status = p => p.evaluate(() => document.getElementById('fb-status').textContent);
  const until = async (p, fn, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await p.waitForTimeout(250); } return false; };
  const signIn = async (p, email, pw = 'test1234') => { await p.evaluate(([e, x]) => firebase.auth().signInWithEmailAndPassword(e, x), [email, pw]); return until(p, async () => (await status(p)).startsWith('Eşitlendi') || /erişimi kaldırıldı/.test(await status(p))); };
  const nSales = p => p.evaluate(() => sales.length);
  try {
    await signUp('sahip@ornek.com', OWNER);
    console.log('1) Ana hesap');
    const A = await phone(seed);
    check(await signIn(A, 'sahip@ornek.com'), 'ana hesap girdi ve eşitledi');
    const ownerSales = await nSales(A);
    check(await A.evaluate(() => document.getElementById('fb-users').style.display === 'block' && /Ana hesap/.test(document.getElementById('fb-who').textContent)), 'Ayarlar\'da "Kullanıcılar" bölümü ana hesaba görünüyor');

    console.log('2) Kullanıcı ekleme');
    await A.evaluate(() => document.getElementById('fb-settings-toggle').click());
    await A.fill('#fb-user-name', 'Mehmet'); await A.fill('#fb-user-email', 'Mehmet@Ornek.com'); await A.click('#fb-user-add');
    check(await until(A, async () => /Mehmet eklendi/.test(await status(A))), 'Mehmet eklendi mesajı');
    const mdoc = await (await api(`${DOCS}/users/${OWNER}/members/mehmet@ornek.com`, {}, admin)).json();
    const muid = mdoc.fields && mdoc.fields.uid && mdoc.fields.uid.stringValue;
    check(!!muid && mdoc.fields.name.stringValue === 'Mehmet', 'kullanıcı kaydı (küçük harf e-posta, ad, hesap kimliği)');
    const codes = (await (await api(`${AUTH}/emulator/v1/projects/${P}/oobCodes`)).json()).oobCodes || [];
    check(codes.some(c => c.email === 'mehmet@ornek.com' && c.requestType === 'PASSWORD_RESET'), 'Mehmet\'e parola belirleme e-postası gitti');
    check(await A.evaluate(() => firebase.auth().currentUser.email === 'sahip@ornek.com'), 'ekleme sırasında ana hesap oturumu açık kaldı');
    check(await until(A, async () => (await A.locator('#fb-user-list').innerText()).includes('mehmet@ornek.com')), 'listede görünüyor');

    console.log('3) Kullanıcı kendi e-postasıyla girer');
    await setAccount(muid, { password: 'mehmet123' }); // e-postadaki bağlantıyla parola belirlemiş gibi
    const B = await phone({});
    check(await signIn(B, 'mehmet@ornek.com', 'mehmet123'), 'Mehmet girdi ve eşitledi');
    check(await nSales(B) === ownerSales && ownerSales > 0, `aynı defter: ${await nSales(B)} satış (ana hesapta ${ownerSales})`);
    const stray = await (await api(`${DOCS}/users/${muid}/meta`, {}, admin)).json();
    check(!(stray.documents || []).length, 'Mehmet adına ayrı (boş) defter açılmadı');
    check(await B.evaluate(() => window.__ktBook) === '9nEdBlMgTzZsxMF628YBvcPSX072', 'Mehmet\'in telefonu ana hesabın defterine bağlı');
    check(await B.evaluate(() => document.getElementById('fb-users').style.display === 'none' && /Ortak defter kullanıcısı/.test(document.getElementById('fb-who').textContent)), 'kullanıcıda "Kullanıcılar" bölümü yok');

    console.log('4) Kayıtlar iki yönde eşitlenir');
    await B.evaluate(() => { openModal('sale-modal'); });
    await B.fill('#sale-customer', 'Mehmetin Müşterisi'); await B.locator('#sale-items-container .row-prod').first().fill('Maydanoz');
    await B.locator('#sale-items-container .row-qty').first().fill('3'); await B.locator('#sale-items-container .row-price').first().fill('20');
    await B.locator('#sale-form').evaluate(f => f.requestSubmit());
    check(await until(A, async () => A.evaluate(() => sales.some(s => s.customer === 'Mehmetin Müşterisi'))), 'Mehmet\'in satışı ana hesaba geldi');
    await A.evaluate(() => { openModal('sale-modal'); });
    await A.fill('#sale-customer', 'Sahibin Müşterisi'); await A.locator('#sale-items-container .row-prod').first().fill('Roka');
    await A.locator('#sale-items-container .row-qty').first().fill('1'); await A.locator('#sale-items-container .row-price').first().fill('50');
    await A.locator('#sale-form').evaluate(f => f.requestSubmit());
    check(await until(B, async () => B.evaluate(() => sales.some(s => s.customer === 'Sahibin Müşterisi'))), 'ana hesabın satışı Mehmet\'e geldi');

    console.log('5) Kurallar');
    const mt = await token('mehmet@ornek.com').catch(() => null) || (await (await api(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', body: JSON.stringify({ email: 'mehmet@ornek.com', password: 'mehmet123', returnSecureToken: true }) })).json()).idToken;
    await signUp('yabanci@ornek.com'); const st = await token('yabanci@ornek.com');
    check(await readSales(st) === 403, 'eklenmemiş hesap defteri okuyamıyor');
    check((await api(`${DOCS}/users/${OWNER}/members/yabanci@ornek.com`, { method: 'PATCH', body: JSON.stringify({ fields: { email: { stringValue: 'yabanci@ornek.com' }, name: { stringValue: 'X' } } }) }, { Authorization: 'Bearer ' + st })).status === 403, 'kimse kendini kullanıcı olarak ekleyemiyor');
    check((await api(`${DOCS}/users/${OWNER}/members/baska@ornek.com`, { method: 'PATCH', body: JSON.stringify({ fields: { email: { stringValue: 'baska@ornek.com' }, name: { stringValue: 'X' } } }) }, { Authorization: 'Bearer ' + mt })).status === 403, 'kullanıcı başkasını ekleyemiyor (yalnız ana hesap)');
    // Önceden başkasının açtığı hesap: e-posta doğrulanmadıkça giremez
    const eve = await signUp('eve@ornek.com'); const et = await token('eve@ornek.com');
    await A.fill('#fb-user-name', 'Eve'); await A.fill('#fb-user-email', 'eve@ornek.com'); await A.click('#fb-user-add');
    await until(A, async () => /Eve eklendi/.test(await status(A)));
    check(await readSales(et) === 403, 'önceden açılmış, e-postası doğrulanmamış hesap giremiyor');
    await setAccount(eve.localId, { emailVerified: true }); const et2 = await token('eve@ornek.com');
    check(await readSales(et2) === 200, 'e-postayı doğrulayınca (parola bağlantısıyla) girebiliyor');

    console.log('6) Kullanıcıyı çıkarma');
    await A.locator('[data-remove="mehmet@ornek.com"]').click();
    check(await until(A, async () => /Erişim kaldırıldı/.test(await status(A))), 'ana hesap Mehmet\'i çıkardı');
    check(await readSales(mt) === 403, 'Mehmet artık buluttaki defteri okuyamıyor');
    check(await until(B, async () => /erişimi kaldırıldı/.test(await status(B))), 'açık olan Mehmet\'in telefonunda hemen "erişim kaldırıldı" mesajı');
    check(await nSales(B) === 0, 'ortak defterin Mehmet\'in telefonundaki kopyası silindi');
    check(await nSales(A) === ownerSales + 2, 'ana hesabın kayıtları duruyor (Mehmet\'in girdiği satış dahil)');
    await B.reload({ waitUntil: 'load' }); await B.waitForTimeout(3000);
    check(await nSales(B) === 0 && !/Eşitlendi/.test(await status(B)), 'yeniden açınca da defter yok, eşitleme yapılmıyor');
    check(A.errs.length === 0 && B.errs.length === 0, 'sayfa hatası yok ' + [...A.errs, ...B.errs].slice(0, 2));
  } catch (e) { console.error(e); fails++; }
  console.log(fails ? `SONUÇ: ${fails} BAŞARISIZ` : 'SONUÇ: TÜM KONTROLLER GEÇTİ'); await b.close(); process.exit(fails ? 1 : 0);
});
