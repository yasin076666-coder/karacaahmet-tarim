// Telefon bildirimi testi.
//   node scripts/push-test.js            → sunucu kodunun mantığı (emülatörsüz)
//   node scripts/push-test.js emu <log>  → emülatör (auth, firestore, functions) açıkken: kurallar + tetikleme
//   (bu ortamda emülatörü HTTPS_PROXY'siz başlatın, yoksa fonksiyon yüklenmez)
const assert = require('assert'), crypto = require('crypto'), fs = require('fs');
let fails = 0; const check = (ok, m) => { console.log((ok ? '  ✔ ' : '  ✘ ') + m); if (!ok) fails++; };
const OWNER = '9nEdBlMgTzZsxMF628YBvcPSX072', DOCS = 'http://localhost:8080/v1/projects/karacaahmet-tarim/databases/(default)/documents';
const enc = v => typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const b64u = b => Buffer.from(b).toString('base64url');
const fakeSub = host => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { endpoint: `https://${host}/push/` + crypto.randomUUID(), keys: { p256dh: b64u(e.getPublicKey()), auth: b64u(crypto.randomBytes(16)) } }; };

(async () => {
  if (process.argv[2] !== 'emu') {
    console.log('1) Bildirim metni ve gönderim');
    process.env.GCLOUD_PROJECT = 'karacaahmet-tarim';
    const { orderText, sendToAll } = require('../functions/index.js')._test;
    const t = orderText({ business: 'Kor Ateş', district: 'Kepez', lines: [{ prod: 'Kıvırcık Marul', qty: 3 }, { prod: 'Maydanoz', qty: 1 }] });
    check(t.title === 'Yeni sipariş: Kor Ateş' && t.body === '3 × Kıvırcık Marul, 1 × Maydanoz · Kepez', 'bildirim: ' + t.title + ' — ' + t.body);
    const deleted = [], docs = ['ok', 'gone', 'down'].map(k => ({ data: () => ({ sub: k }), ref: { delete: async () => deleted.push(k) } }));
    const sent = [];
    const out = await sendToAll({ get: async () => ({ docs }) }, { title: 'x' }, async (sub, body) => {
      sent.push([sub, JSON.parse(body).title]);
      if (sub === 'gone') throw Object.assign(new Error('Gone'), { statusCode: 410 });
      if (sub === 'down') throw Object.assign(new Error('timeout'), { statusCode: 503 });
    });
    check(sent.length === 3 && sent.every(s => s[1] === 'x'), 'bütün telefonlara gönderildi');
    check(deleted.join() === 'gone', 'izni kaldırılmış abonelik silindi, geçici hatalı olan kaldı');
    check(out.join() === 'ok,hata 410,hata 503', 'sonuç kaydı: ' + out.join());
  } else {
    const log = process.argv[3], api = (u, o = {}, h = {}) => fetch(u, { ...o, headers: { 'Content-Type': 'application/json', ...h } });
    const signIn = async (email) => {
      const r = await (await api('http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake', { method: 'POST', body: JSON.stringify({ email, password: 'test1234', returnSecureToken: true }) })).json();
      if (r.idToken) return r.idToken;
      await api('http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake', { method: 'POST', body: JSON.stringify(email.startsWith('sahip') ? { localId: OWNER, email, password: 'test1234' } : { email, password: 'test1234' }) }, { Authorization: 'Bearer owner' });
      return signIn(email);
    };
    const owner = await signIn('sahip@ornek.com'), other = await signIn('baska@ornek.com');
    const pushDoc = (tok, uid, id, fields) => api(`${DOCS}/users/${uid}/push/${id}`, { method: 'PATCH', body: JSON.stringify({ fields }) }, tok ? { Authorization: 'Bearer ' + tok } : {});
    // REST ile updatedAt = request.time yazılamadığı için :commit + dönüşüm
    const commitPush = async (tok, uid, id, extra = {}) => (await api(`${DOCS}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{
      update: { name: `projects/karacaahmet-tarim/databases/(default)/documents/users/${uid}/push/${id}`, fields: { ownerUid: enc(uid), sub: enc(fakeSub('push.example.invalid')), ua: enc('test'), ...extra } },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }] }] }) }, tok ? { Authorization: 'Bearer ' + tok } : {})).status;

    console.log('2) Abonelik kuralları');
    check(await commitPush(owner, OWNER, 'tel1') === 200, 'sahip kendi telefonunu kaydedebiliyor');
    check(await commitPush(other, OWNER, 'tel2') === 403, 'başka hesap sahibin aboneliğini yazamıyor');
    check(await commitPush(null, OWNER, 'tel3') === 403, 'kimliksiz ziyaretçi abonelik yazamıyor');
    check((await api(`${DOCS}/users/${OWNER}/push/tel1`)).status === 403, 'ziyaretçi abonelikleri okuyamıyor');
    check(await commitPush(owner, OWNER, 'tel4', { hack: enc('x') }) === 403, 'fazladan alan engellendi');
    check((await pushDoc(owner, OWNER, 'tel5', { ownerUid: enc(OWNER), sub: enc({ endpoint: 'http://kotu.example/x', keys: { p256dh: 'a', auth: 'b' } }), ua: enc('x') })).status === 403, 'https olmayan adres engellendi');

    console.log('3) Siteden sipariş → sunucu bildirimi');
    const before = fs.readFileSync(log, 'utf8').length;
    const order = async (id, tok, business, date = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })) => (await api(`${DOCS}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{
      update: { name: `projects/karacaahmet-tarim/databases/(default)/documents/users/${OWNER}/orders/${id}`, fields: { ownerUid: enc(OWNER), data: enc({ id, date, business, btype: '', contact: '', phone: '+905321112233', district: 'Kepez', source: '', note: '', lines: [{ prod: 'Kıvırcık Marul', qty: 2, unit: '1 poşet · 10 adet' }], state: 'yeni', saleId: '', customer: '' }) } },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) }, tok ? { Authorization: 'Bearer ' + tok } : {})).status;
    const siteId = crypto.randomUUID(), oldId = crypto.randomUUID();
    check(await order(siteId, null, 'Site Döner') === 200, 'siteden sipariş yazıldı');
    check(await order(oldId, owner, 'Eski Kafe', '2026-01-05') === 200, 'eski tarihli sipariş (yedekten dönüş gibi) yazıldı');
    let text = '';
    for (let i = 0; i < 60 && !text.includes(siteId); i++) { await new Promise(r => setTimeout(r, 500)); text = fs.readFileSync(log, 'utf8').slice(before); }
    await new Promise(r => setTimeout(r, 3000)); text = fs.readFileSync(log, 'utf8').slice(before);
    check(new RegExp('Sipariş bildirimi ' + siteId + ' hata').test(text), 'site siparişi için kayıtlı telefona gönderim denendi (test adresi olduğu için hata beklenir)');
    check(!text.includes(oldId), 'eski tarihli sipariş için bildirim yok');
  }
  console.log(fails ? `SONUÇ: ${fails} BAŞARISIZ` : 'SONUÇ: TÜM KONTROLLER GEÇTİ'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
