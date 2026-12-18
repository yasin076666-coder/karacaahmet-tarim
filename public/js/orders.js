// ================= SİPARİŞLER (Yeşil Hat Antalya sitesi) =================
// Site, sipariş talebini kaydedip müşterinin WhatsApp'ından hazır bir mesaj gönderir.
// Bu mesaj buraya yapıştırılınca sipariş kaydı açılır; "Satışa çevir" ile normal satış formu dolar.
// Talep kodu sitedeki kodla aynıdır: aynı sipariş iki kez eklenmez, sitedeki panelde de aynı kodla bulunur.

const ORDER_STATES = { yeni: 'Yeni', hazir: 'Hazırlanıyor', yolda: 'Yolda', teslim: 'Teslim edildi', iptal: 'İptal' };
const ORDER_UUID = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i;
const ORDER_RANK = { yeni: 0, hazir: 1, yolda: 2, teslim: 3, iptal: 4 };
const orderOpen = o => o.state === 'yeni' || o.state === 'hazir' || o.state === 'yolda';   // henüz teslim edilmemiş
let orderFilter = 'open';
let orderDraft = null;      // yapıştırılan metinden çözülen sipariş (kaydetmeden önce)
let orderSaleFor = null;    // satış formu bu sipariş için açıldıysa sipariş kimliği

function normOrder(o) {
  const lines = (Array.isArray(o.lines) ? o.lines : []).filter(l => l && typeof l === 'object').map(l => ({
    prod: String(l.prod || '').trim(), qty: Math.max(0, num(l.qty)), unit: String(l.unit || ''),
    ...(num(l.price) > 0 ? { price: round2(num(l.price)) } : {})   // talep anında sitede gösterilen paket fiyatı
  }));
  const weekly = [...new Set(Array.isArray(o.weekly) ? o.weekly : [])].filter(d => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => (a + 6) % 7 - (b + 6) % 7);   // sitede "her hafta" seçilen günler (0 = pazar), pazartesiden
  return {
    id: safeId(o.id, 'O'),
    date: validDate(o.date),
    ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(o.time || '') ? { time: o.time } : {}),   // sipariş saati (teslimat günü için); yoksa alan eklenmez
    business: String(o.business || ''),
    btype: String(o.btype || ''),
    contact: String(o.contact || ''),
    phone: String(o.phone || ''),
    district: String(o.district || ''),
    source: String(o.source || ''),
    note: String(o.note || ''),
    lines,
    state: Object.hasOwn(ORDER_STATES, o.state) ? o.state : 'yeni',
    saleId: String(o.saleId || '').replace(/[^\w-]/g, ''),
    customer: String(o.customer || ''),
    ...(weekly.length ? { weekly } : {}),
    ...(o.branch ? { branch: String(o.branch).slice(0, 60) } : {}),   // restoran şubesi (WhatsApp siparişi penceresinden)
    ...(/^\d{4}-\d{2}-\d{2}$/.test(o.deliver || '') ? { deliver: o.deliver } : {})   // düzenli siparişten oluşturulanın teslim günü
  };
}
orders = normList(safeLoad('tp_orders'), normOrder);

// ---------- Mesajı çözme ----------
// WhatsApp kopyasındaki "[30.11.2026 09:12]" → sipariş tarihi ve saati; yoksa şimdi
function whatsAppStamp(raw) {
  const m = String(raw).match(/\[(\d{1,2})[./](\d{1,2})[./](\d{4})[ ,]+(\d{1,2}):(\d{2})/);
  if (m) return { date: `${m[3]}-${pad(m[2])}-${pad(m[1])}`, time: `${pad(m[4])}:${m[5]}` };
  const now = new Date(); return { date: getTodayString(), time: pad(now.getHours()) + ':' + pad(now.getMinutes()) };
}
// WhatsApp kopyalarken başa "[30.11.2026 13:20] Ad Soyad:" ekleyebilir, satırlar *kalın* gelebilir.
function parseOrderText(text) {
  const raw = String(text || '').replace(/\r/g, '');
  const code = (raw.match(/Talep\s*kodu\s*[:：]?\s*([0-9a-f-]{36})/i) || [])[1] || (raw.match(ORDER_UUID) || [])[0];
  const rows = raw.split('\n').map(s => s.replace(/^\s*\[[^\]]*\]\s*[^:]{0,40}:\s*/, '').replace(/[*_~]/g, '').trim()).filter(Boolean);
  const get = label => {
    const re = new RegExp('^' + label + '\\s*[:：]\\s*(.+)$', 'i');
    for (const r of rows) { const m = r.match(re); if (m) return m[1].trim(); }
    return '';
  };
  const lines = [];
  rows.forEach(r => {
    const m = r.match(/^(\d+(?:[.,]\d+)?)\s*[×xX*]\s*(.+?)\s*(?:\(([^()]*)\))?\s*$/);
    if (m && !/^(talep|işletme|yetkili|iletişim|ilçe|kaynak|not)\b/i.test(r)) lines.push({ prod: m[2].trim(), qty: num(m[1].replace(',', '.')), unit: (m[3] || '').trim() });
  });
  let business = get('İşletme') || get('Isletme'), btype = '';
  const bm = business.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (bm) { business = bm[1].trim(); btype = bm[2].trim(); }
  const o = {
    id: code ? code.toLowerCase() : '',
    ...whatsAppStamp(raw),
    business, btype,
    contact: get('Yetkili'),
    phone: get('İletişim telefonu') || get('Telefon'),
    district: get('İlçe') || get('Ilce'),
    source: get('Kaynak'),
    note: get('Not'),
    weekly: get('Düzenli sipariş').split(/[\s,]+/).map(w => DAYS_TR.findIndex(d => fk(d) === fk(w))).filter(i => i >= 0),
    lines
  };
  const problems = [];
  if (!o.id) problems.push('talep kodu');
  if (!o.business) problems.push('işletme adı');
  if (!lines.length) problems.push('ürün satırı');
  return { order: o, problems };
}

// Siparişteki satırı satış kalemine çevir: "3 × Kıvırcık Marul (1 poşet · 10 adet)" → 30 adet
// Defterde kayıtlı ürün adını kullan: sitede "Kıvırcık Marul", defterde "Kıvırcık" olabilir (stok ve raporlar bölünmesin)
function orderProdName(prod) {
  const k = fk(prod), names = [...new Map([...sales, ...purchases].flatMap(r => r.items.map(i => i.prod)).filter(Boolean).map(n => [fk(n), n.trim()])).values()];
  const exact = names.find(n => fk(n) === k); if (exact) return exact;
  const first = k.split(/\s+/)[0];
  return names.find(n => fk(n) === first) || names.find(n => k.includes(fk(n)) && fk(n).length >= 4) || prod;
}
function orderLineToItem(l) {
  const prod = orderProdName(l.prod);
  const per = (l.unit.match(/(\d+(?:[.,]\d+)?)\s*adet/i) || [])[1];
  if (per) return { prod, qty: round2(l.qty * num(per.replace(',', '.'))), unit: 'adet' };
  const u = UNITS.find(x => new RegExp('(^|\\s)' + x + '(\\s|$)', 'i').test(l.unit));
  return { prod, qty: l.qty, unit: u || lastUnit(prod) || 'adet' };
}
function orderSummary(o) {
  return o.lines.map(l => { const it = orderLineToItem(l); return `${it.qty} ${it.unit} ${it.prod}`; }).join(', ');
}

// Müşteri eşleştirme: önce şube telefonu (firma + şube), sonra kayıtlı telefon, sonra aynı isim; yoksa işletme adı yeni müşteri olur.
function matchOrderCustomer(o) {
  const tel = waPhone(o.phone), phones = getPhones();
  const names = [...new Map(sales.map(s => s.customer).filter(Boolean).map(n => [fk(n), n.trim()])).values()];
  const br = branchByPhone(tel);
  if (br) return { name: names.find(n => fk(n) === fk(br.name)) || br.name, known: true, by: 'şube telefonu', branch: br.branch };
  if (tel) {
    const hit = names.find(n => waPhone(phones[fk(n)]) === tel);
    if (hit) return { name: hit, known: true, by: 'telefon' };
    const key = Object.keys(phones).find(k => waPhone(phones[k]) === tel);
    if (key) return { name: names.find(n => fk(n) === key) || o.business, known: true, by: 'telefon' };
  }
  const same = names.find(n => fk(n) === fk(o.business));
  if (same) return { name: same, known: true, by: 'isim' };
  return { name: o.business, known: false, by: '' };
}
// Siparişin carisi: yapıştırırken eşleşen; siteden gelende kayıtlı telefon ya da aynı ad, yoksa işletme adı
const orderCust = o => o.customer || matchOrderCustomer(o).name;
// Siparişin şubesi: pencerede seçilen ya da (siteden gelende) şube telefonundan
const orderBranch = o => o.branch || (!o.customer && (branchByPhone(o.phone) || {}).branch) || '';
// Sipariş mesajlarının numarası: şubenin kayıtlı numarası, yoksa siparişteki numara
const orderTel = o => (o.branch && waPhone(branchPhone(orderCust(o), o.branch))) || waPhone(o.phone);

// ---------- WhatsApp siparişi: WhatsApp'tan ya da telefonla gelen sipariş elle girilir; onay mesajı güncel site fiyatıyla (orderConfirmText) ----------
let woCat = [], woQ = {}, woKey = '', woGuess = null, woPrice = {}, woPriceFor = null;   // woGuess: mesajda ürün yazılmayınca tahmin yapılan müşteri (müşteri değişince mesaj yeniden okunur); woPrice: pazarcıya girilen adet fiyatı (woPriceFor: hangi pazarcı)
function woCatLoad() {   // sitede yayındaki ürünler (cihazdaki son katalog; eski kopyada active yoksa hepsi)
  let c = []; try { c = JSON.parse(localStorage.getItem('tp_sitecat') || '[]'); } catch (e) {}
  woCat = c.filter(p => p && p.name && p.active !== 0);
}
function openWaOrder(msg = '') {
  woQ = {}; woKey = ''; woGuess = null; woPrice = {}; woPriceFor = null; woCatLoad();
  document.getElementById('wo-cust').value = '';
  document.getElementById('wo-branch').value = '';
  document.getElementById('wo-msg').value = msg;
  openModal('wo-modal'); woMsg();
  document.getElementById('wo-cust').focus();
  if (window.firebase && firebase.apps.length && firebase.auth().currentUser) siteRefreshCache().then(() => { woCatLoad(); woRender(); });   // fiyat bugün değiştiyse
}
// Yazılan ad kayıtlı bir cariyse onun yazılışı (büyük/küçük harf farkı ayrı cari açmasın)
function woName() {
  const v = document.getElementById('wo-cust').value.trim();
  return [...Object.values(getCust()).map(c => c.name), ...sales.map(s => s.customer)].find(x => x && fk(x) === fk(v)) || v;
}
function woDraft() {
  const name = woName(), now = new Date(), mk = isMarket(name);
  return normOrder({ id: newId('O'), date: getTodayString(), time: pad(now.getHours()) + ':' + pad(now.getMinutes()), business: name, customer: name,
    phone: custTel(name, document.getElementById('wo-branch').value), source: 'WhatsApp', branch: document.getElementById('wo-branch').value, state: 'yeni',
    lines: woCat.filter(p => woQ[p.name] > 0).map(p => ({ prod: p.name, qty: woQ[p.name], unit: p.unit, price: mk ? round2(num(woPrice[p.name]) * (sitePer(p.unit) || 1)) : p.price })) });   // pazarcı: girilen fiyat, diğerleri: site fiyatı
}
function woRender() {
  if (woGuess !== null && woGuess !== fk(woName())) return woMsg();
  const name = woName(), info = custInfo(name), bs = info.branches || [], sel = document.getElementById('wo-branch'), cur = sel.value;
  sel.innerHTML = '<option value="">Şube seçin</option>' + bs.map(b => `<option>${esc(b)}</option>`).join('');
  if (bs.includes(cur)) sel.value = cur;
  document.getElementById('wo-branch-wrap').hidden = !bs.length;
  // Pazarcının fiyatı ayrı: her ürüne fiyat kutusu, ilk değer defterin pazarcı önerisi (custPrice); site fiyatı yemek şirketi ve müşteriler için
  const mk = isMarket(name);
  if (mk && woPriceFor !== fk(name)) { woPriceFor = fk(name); woPrice = {}; woCat.forEach(p => { const v = custPrice(name, orderProdName(p.name)); if (v > 0) woPrice[p.name] = v; }); }
  // ürün satırları yalnız katalog, özel fiyat ya da pazarcı değişince yeniden çizilir: ad yazıp hemen "+"ya basınca dokunuş kaybolmasın
  const sps = mk ? {} : info.prices || {}, key = JSON.stringify([woCat, sps, mk && woPriceFor]);
  if (key !== woKey) {
    woKey = key;
    document.getElementById('wo-prods').innerHTML = woCat.map((p, i) => {
      const x = linePack({ prod: p.name, qty: 1, unit: p.unit, price: p.price }, sps), nm = esc(p.name);
      const pl = sitePer(p.unit) > 1 ? 'Adet' : (unitWord(p) || 'Birim').replace(/^./, c => c.toLocaleUpperCase('tr-TR'));
      return `<li class="bp-r wo-p"><div class="bp-rt"><b>${nm}</b><small>${mk ? woSub(p) : `${esc(p.unit)} · ${x.pk ? tlText(x.pk) : 'fiyat yok'}${x.sp ? ' (özel fiyat)' : ''}`}</small></div>
        <div class="wo-step"><button type="button" onclick="woStep(${i},-1)" aria-label="${nm} azalt">−</button><input type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="${woQ[p.name] || ''}" aria-label="${nm} ${esc(x.w || 'adet')} sayısı" oninput="woSet(${i},this.value)"><button type="button" onclick="woStep(${i},1)" aria-label="${nm} artır">+</button></div>${mk ? `
        <label class="wo-price"><span>${esc(pl)} fiyatı</span><input type="number" min="0" step="any" inputmode="decimal" placeholder="0" value="${woPrice[p.name] || ''}" aria-label="${nm} ${esc(pl.toLocaleLowerCase('tr-TR'))} fiyatı" oninput="woSetPrice(${i},this)"><span>₺</span></label>` : ''}</li>`;
    }).join('') || '<li class="bp-r"><small>Site ürünleri bu telefona henüz gelmedi. İnternet varken Sipariş > Ürünler ve site fiyatları\'nı bir kez açın.</small></li>';
  }
  const o = woDraft(), why = !name ? 'Önce müşteriyi yazın' : !o.lines.length ? 'Önce ürün seçin' : '', btn = document.getElementById('wo-send');
  document.getElementById('wo-prev').textContent = why ? '' : orderConfirmText(o);
  btn.disabled = document.getElementById('wo-save').disabled = !!why;
  btn.innerHTML = why || '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i>Kaydet ve gönder';
}
// Müşterinin mesajı yazılınca/yapıştırılınca miktarlar mesajdan gelir
function woMsg() {
  const name = woName(), r = waMsgRead(document.getElementById('wo-msg').value, name);
  woGuess = r.guess ? fk(name) : null;
  if (r.q) { woQ = r.q; document.querySelectorAll('#wo-prods .wo-step input').forEach((e, i) => { e.value = (woCat[i] && woQ[woCat[i].name]) || ''; }); }
  document.getElementById('wo-hint').textContent = r.note;
  woRender();
}
// Kısa WhatsApp mesajı → { q: {site ürünü: paket}, guess, note }: "2 poşet", "2 poşet kıvırcık", "20 düz", "kıvırcık 3 poşet, 1 düz".
// Birim yazılmamışsa paketteki adetten (10) az sayı paket, fazlası adet ("20 düz" = 2 poşet). Ürün yazılmamışsa müşterinin
// her zamanki ürünü; yalnız "marul" yazılmışsa her zamanki marulu (mesajda kıvırcık ayrıca yazılmışsa öbür marul).
const WA_SUF = ['', 'u', 'i', 'e', 'a', 'de', 'da', 'den', 'dan', 'te', 'ta', 'ten', 'tan', 'ler', 'lar', 'leri', 'lari', 'ye', 'ya', 'yi', 'yu', 'si', 'su', 'lik', 'luk'];
const waWord = (w, k) => [k, k.replace(/k$/, 'g')].some(b => w.startsWith(b) && WA_SUF.includes(w.slice(b.length)));   // ek almış hali: kıvırcığı, düzden
function waMsgRead(text, name) {
  const raw = String(text || '').trim();
  if (!raw) return { q: null, guess: false, note: '' };
  // ürün sözlüğü: sitede yayındakiler; sitede gizli ya da yalnız defterde olan ürünler "yok" diye bildirilsin, tahmin edilmesin
  const key = n => asstFold(n).split(' ').find(w => w && w !== 'marul') || 'marul', voc = new Map();
  const add = (n, p) => { const k = key(n); if (k !== 'marul' && !voc.has(k)) voc.set(k, p ? { p } : { miss: n.trim() }); };
  let all = []; try { all = JSON.parse(localStorage.getItem('tp_sitecat') || '[]'); } catch (e) {}
  woCat.forEach(p => add(p.name, p)); all.forEach(p => p && p.name && add(p.name));
  [...sales, ...purchases].forEach(r => r.items.forEach(i => i.prod && add(prodName(i.prod))));
  const prodOf = w => { for (const [k, v] of voc) if (waWord(w, k)) return v; for (const [k, v] of voc) if (w.length >= 4 && k.startsWith(w)) return v; return null; };
  const toks = asstNormalize(raw.replace(/^\s*\[[^\]]*\]\s*[^:\n]{0,40}:\s*/gm, ' ')   // WhatsApp'tan "[saat] Ad: mesaj" diye kopyalanmışsa
    .replace(/(\d)\s*[x×*](?!\p{L})/gu, '$1 ').replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/(\p{L})(?=\d)/gu, '$1 ')).split(' ').map(w => asstFold(w).replace(/'/g, ''));
  const PCS = ['adet', 'tane'], PKG = ['poset', 'torba', 'paket', 'kasa', 'koli', 'bag', 'demet', 'cuval', 'kg', 'kilo'], items = [];
  let cur = {};
  const done = () => { if (cur.q > 0 && (cur.u || cur.m)) items.push(cur); cur = {}; };
  toks.forEach((w, i) => {
    if (/^\d+(?:\.\d+)?$/.test(w)) {
      if (/^(lira|tl|@)$/.test(toks[i + 1] || '') || /^(lira|tl|saat)$/.test(toks[i - 1] || '')) return;   // fiyat ya da saat
      if (cur.q) done();
      cur.q = +w; return;
    }
    const u = PCS.some(k => waWord(w, k)) ? 'adet' : PKG.find(k => waWord(w, k));
    if (u) { cur.u = u; return; }
    const m = waWord(w, 'marul') ? 'marul' : prodOf(w);
    if (!m) return;
    if (m === 'marul') { if (!cur.m) cur.m = m; return; }
    if (cur.m && cur.m !== 'marul' && cur.m !== m) done();   // "kıvırcık 2 poşet düz 1 poşet": yeni ürün yeni kalem
    cur.m = m;
  });
  done();
  const usual = woUsual(name), named = new Set(items.map(x => x.m && x.m.p).filter(Boolean)), q = {}, miss = [], guessed = [];
  items.forEach(x => {
    if (x.m && x.m.miss) return miss.push(x.m.miss);
    let p = x.m && x.m.p;
    if (!p) {
      if (x.u && !['poset', 'torba', 'paket', 'adet'].includes(x.u)) return;   // "2 bağ": ürünsüz başka birim tahmin edilmez
      const lettuce = woCat.filter(c => / marul|^marul/.test(asstFold(c.name)) && !named.has(c));
      p = (x.m === 'marul' ? (lettuce.includes(usual) ? usual : lettuce[0]) : null) || usual || woCat[0];
      if (!p) return;
      if (!guessed.includes(p.name)) guessed.push(p.name);
    }
    const per = linePack({ prod: p.name, qty: 1, unit: p.unit, price: p.price }, {}).per;
    q[p.name] = round2((q[p.name] || 0) + ((x.u === 'adet' || (!x.u && per && x.q >= per)) && per ? x.q / per : x.q));
  });
  const has = Object.keys(q).length, note = [
    guessed.length ? `Ürün tam yazılmamış; ${usual && guessed.includes(usual.name) ? 'her zamanki ürünü ' : ''}${guessed.join(', ')} seçildi.` : '',
    miss.length ? `Sitede yok, eklenmedi: ${[...new Set(miss)].join(', ')}.` : '',
    !has && !miss.length ? 'Mesajda miktar bulunamadı; aşağıdan seçin.' : ''].filter(Boolean).join(' ');
  return { q: has ? q : null, guess: guessed.length > 0, note };
}
// Müşterinin her zamanki ürünü: son 5 satış/siparişinde en sık geçen site ürünü (eşitlikte en yenisi)
function woUsual(name) {
  const k = fk(name || ''); if (!k) return null;
  const dn = woCat.map(c => fk(orderProdName(c.name))), site = n => woCat.find((c, i) => fk(c.name) === fk(n) || dn[i] === fk(prodName(n)));
  const recs = [...orders.filter(o => o.state !== 'iptal' && fk(orderCust(o)) === k).map(o => ({ d: o.date, ps: o.lines.map(l => l.prod) })),
    ...sales.filter(s => fk(s.customer) === k).map(s => ({ d: s.date, ps: s.items.filter(i => !i.gift).map(i => i.prod) }))]
    .sort((a, b) => b.d.localeCompare(a.d)).slice(0, 5), cnt = new Map();
  recs.forEach(r => new Set(r.ps.map(site).filter(Boolean)).forEach(p => cnt.set(p, (cnt.get(p) || 0) + 1)));
  return ([...cnt].sort((a, b) => b[1] - a[1])[0] || [])[0] || null;
}
// Pazarcı satırı: "1 poşet · 10 adet · 130 ₺" (girilen adet fiyatı × paketteki adet)
const woSub = p => { const v = num(woPrice[p.name]); return esc(p.unit) + (v > 0 ? ' · ' + tlText(round2(v * (sitePer(p.unit) || 1))) : ''); };
function woSetPrice(i, el) { const p = woCat[i]; woPrice[p.name] = Math.max(0, num(el.value)); el.closest('.wo-p').querySelector('.bp-rt small').innerHTML = woSub(p); woRender(); }
function woSet(i, v) { woQ[woCat[i].name] = Math.max(0, num(v)); woRender(); }
function woStep(i, d) {
  const p = woCat[i], q = Math.max(0, (woQ[p.name] || 0) + d);
  woQ[p.name] = q; document.querySelectorAll('#wo-prods .wo-step input')[i].value = q || '';
  woRender();
}
// Kaydet (sipariş Açık listesine, teslim gününde Bugün'e düşer); send: onay mesajı WhatsApp'ta (numara yoksa sorulur)
function woSave(send) {
  const o = woDraft(); if (!o.customer || !o.lines.length) return;
  orders.unshift(o); saveAll(); closeModal('wo-modal');
  orderFilter = 'open'; renderOrders();
  if (send) waTo(o.customer, orderConfirmText(o), () => { const t = custTel(o.customer, o.branch); if (!o.phone && t) { o.phone = t; saveAll(); renderOrders(); } }, o.branch);
}
// ---------- Yapıştırma penceresi ----------
function openOrderPaste() {
  orderDraft = null;
  document.getElementById('order-text').value = '';
  document.getElementById('order-preview').classList.add('hidden');
  document.getElementById('order-save').disabled = true;
  document.getElementById('order-clip').style.display = navigator.clipboard && navigator.clipboard.readText ? '' : 'none';
  document.getElementById('order-modal').style.display = 'flex';
}
async function pasteOrderFromClipboard() {
  try {
    const t = await navigator.clipboard.readText();
    document.getElementById('order-text').value = t || '';
    previewOrder();
  } catch (e) {
    document.getElementById('order-clip').style.display = 'none';
    const box = document.getElementById('order-text'); box.focus();
    showOrderPreview('<span class="or-warn">Pano okunamadı. Kutuya basılı tutup <b>Yapıştır</b> deyin.</span>');
  }
}
function showOrderPreview(html) {
  const el = document.getElementById('order-preview'); el.innerHTML = html; el.classList.remove('hidden');
}
function previewOrder() {
  const text = document.getElementById('order-text').value, btn = document.getElementById('order-save');
  orderDraft = null; btn.disabled = true;
  if (!text.trim()) return document.getElementById('order-preview').classList.add('hidden');
  const { order, problems } = parseOrderText(text);
  if (problems.length && !order.id) { woCatLoad(); if (waMsgRead(text, '').q) return showOrderPreview('<span class="or-warn">Bu kısa bir WhatsApp mesajı; siteden gelen sipariş değil.</span><button type="button" class="pn-btn pn-btn-main or-to-wa" onclick="closeModal(\'order-modal\');openWaOrder(document.getElementById(\'order-text\').value)"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i>WhatsApp siparişi olarak aç</button>'); }
  if (problems.length) return showOrderPreview(`<span class="or-warn">Bu mesajda ${problems.join(', ')} bulunamadı. Siteden gelen mesajın tamamını kopyalayın.</span>`);
  const dup = orders.find(x => x.id === order.id);
  if (dup) return showOrderPreview(`<span class="or-warn">Bu sipariş zaten ekli: <b>${esc(dup.business)}</b> · ${formatDate(dup.date)} · ${ORDER_STATES[dup.state]}</span>`);
  const m = matchOrderCustomer(order);
  orderDraft = order;
  btn.disabled = false;
  showOrderPreview(`<b>${esc(order.business)}</b>${order.btype ? ' · ' + esc(order.btype) : ''}<br>
    ${esc(orderSummary(order))}<br>
    ${esc(order.district)}${order.contact ? ' · ' + esc(order.contact) : ''}<br>
    ${order.weekly.length ? `Her hafta: ${weekText(order)}<br>` : ''}
    ${m.known ? `<span class="or-ok">Kayıtlı müşteri: <b>${esc(m.name)}</b>${m.branch ? ' · ' + esc(m.branch) + ' şubesi' : ''} (${m.by} eşleşti)</span>` : '<span class="or-new">Yeni müşteri olarak eklenecek</span>'}`);
}
function saveOrderFromText() {
  if (!orderDraft) return;
  if (orders.some(x => x.id === orderDraft.id)) return previewOrder();
  const m = matchOrderCustomer(orderDraft);
  const o = normOrder({ ...orderDraft, customer: m.name, branch: m.branch, state: 'yeni' });
  orders.unshift(o);
  // Telefonu müşteri kartına yaz (cari ekstreden WhatsApp hatırlatması için); var olanın üstüne yazmaz, şube telefonu firmaya yazılmaz
  if (o.phone && !m.branch && !getPhones()[fk(m.name)]) setPhone(m.name, o.phone);
  saveAll();
  closeModal('order-modal');
  orderFilter = 'open';
  switchTab('tab-orders', true);
  renderOrders();
}

// ---------- Liste ----------
function setOrderFilter(f) { orderFilter = f; renderOrders(); }
// Açık siparişin teslim günü: Bugün / Yarın / gün adı; geçtiyse uyarı; sevkiyat günlü ilçede belirlenecek
function orderWhen(o) {
  if (!orderOpen(o)) return null;
  const d = deliveryDay(o);
  if (!d) return PLANNED_DISTRICTS.some(x => fk(x) === fk(o.district)) ? { t: 'Sevkiyat günü belirlenecek' } : null;
  const day = toDateStr(d.day), t = getTodayString(), tm = new Date(); tm.setDate(tm.getDate() + 1);
  return day < t ? { t: 'Teslim günü geçti', late: 1 } : { t: (day === t ? 'Bugün' : day === toDateStr(tm) ? 'Yarın' : WEEKDAYS[d.day.getDay()]) + ' teslim' };
}
function orderCard(o) {
  const sale = o.saleId && sales.find(s => s.id === o.saleId), tel = orderTel(o), oid = esc(o.id), br = orderBranch(o);
  const btn = (label, fn, cls = '', aria = '') => `<button type="button" onclick="${fn}" class="oc-btn ${cls}"${aria ? ` aria-label="${aria}"` : ''}>${label}</button>`;
  const acts = [];
  if (sale) acts.push(btn('<i class="fa-solid fa-receipt" aria-hidden="true"></i>Satışı aç', `editRecord('sale','${esc(sale.id)}')`, 'oc-btn-main'));
  else if (o.state !== 'iptal') acts.push(btn('<i class="fa-solid fa-arrow-trend-up" aria-hidden="true"></i>Satışa çevir', `orderToSale('${oid}')`, 'oc-btn-main'));
  if (o.state === 'yeni') acts.push(btn('Hazırla', `setOrderState('${oid}','hazir')`));   // durum: Hazırlanıyor
  if (o.state === 'hazir') acts.push(btn('<i class="fa-solid fa-truck" aria-hidden="true"></i>Yola çıktı', `setOrderState('${oid}','yolda')`));   // sitede "Yolda"
  if (tel && o.state !== 'iptal') acts.push(btn('<i class="fa-brands fa-whatsapp" aria-hidden="true"></i>', `orderWhatsApp('${oid}')`, 'oc-btn-wa', 'WhatsApp\'tan yaz'));
  // "⋯" menüsü: seyrek işlemler
  const mi = (fn, ic, t, cls = '') => `<button type="button"${cls} onclick="this.closest('details').open=false;${fn}"><i class="${ic}" aria-hidden="true"></i>${t}</button>`;
  const more = [o.weekly ? mi(`stopWeekly('${oid}')`, 'fa-regular fa-circle-stop', 'Düzenli siparişi durdur')
    : o.customer ? mi(`openCustModal('', findOrder('${oid}').customer)`, 'fa-solid fa-repeat', 'Her hafta tekrarla') : '',
    o.state === 'yeni' ? mi(`setOrderState('${oid}','yolda')`, 'fa-solid fa-truck', 'Yola çıktı') : '',
    o.state === 'iptal' || o.state === 'teslim' ? mi(`setOrderState('${oid}','yeni')`, 'fa-solid fa-rotate-left', 'Yeniden aç') : '',
    o.state !== 'teslim' && !sale ? mi(`setOrderState('${oid}','teslim')`, 'fa-solid fa-check', 'Teslim edildi (satışsız)') : '',
    o.state !== 'iptal' && !sale ? mi(`setOrderState('${oid}','iptal')`, 'fa-solid fa-ban', 'İptal et') : '',
    mi(`deleteOrder('${oid}')`, 'fa-regular fa-trash-can', 'Sil', ' class="rc-del"')].join('');
  const who = o.customer || o.business, w = orderWhen(o), risk = orderOpen(o) && custRisk(who);
  const meta = [o.btype && `<span><i class="fa-solid fa-utensils" aria-hidden="true"></i>${esc(o.btype)}</span>`, o.district && `<span><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${esc(o.district)}</span>`, br && `<span><i class="fa-solid fa-store" aria-hidden="true"></i>${esc(br)} şubesi</span>`,
    o.contact && `<span><i class="fa-regular fa-user" aria-hidden="true"></i>${esc(o.contact)}</span>`, w && `<span class="oc-when${w.late ? ' oc-late' : ''}"><i class="fa-solid fa-truck" aria-hidden="true"></i>${w.t}</span>`,
    o.weekly && `<span class="oc-weekly"><i class="fa-solid fa-repeat" aria-hidden="true"></i>Her hafta: ${weekText(o)}</span>`].filter(Boolean).join('');
  const saleLine = sale ? `<div class="oc-sale"><i class="fa-solid fa-receipt" aria-hidden="true"></i><span>Satış ${formatMoney(sale.total)}, ${sale.paid >= sale.total ? 'tahsil edildi' : 'kalan ' + formatMoney(round2(sale.total - sale.paid))}</span></div>` : (o.saleId ? '<div class="oc-note">Bağlı satış silinmiş</div>' : '');
  return `<article class="rc oc"><div class="oc-main">
    <div class="rc-top"><span class="rc-name">${esc(who)}</span><span class="oc-st oc-st-${o.state}">${ORDER_STATES[o.state]}</span></div>
    ${meta ? `<div class="oc-meta">${meta}</div>` : ''}
    <div class="oc-items">${o.lines.map(l => { const it = orderLineToItem(l); return `<div><b>${esc(it.qty)} ${esc(it.unit)}</b> ${esc(it.prod)}${l.unit || l.price ? ` <small>${l.unit ? esc(l.qty) + ' × ' + esc(l.unit) : ''}${l.unit && l.price ? ', ' : ''}${l.price ? formatMoney(l.price) : ''}</small>` : ''}</div>`; }).join('')}
      ${orderQuote(o) ? `<div class="oc-quote">Talep anındaki tutar: <b>${formatMoney(orderQuote(o))}</b></div>` : ''}</div>
    ${o.note ? `<div class="oc-note"><i class="fa-regular fa-note-sticky" aria-hidden="true"></i><span>${esc(o.note)}</span></div>` : ''}
    ${risk ? `<div class="oc-risk"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>${esc(riskText(risk))}</span></div>` : ''}
    ${saleLine}
    <div class="oc-foot"><span>${dayTitle(o.date)}${o.time ? ' ' + esc(o.time) : ''}</span>${o.source ? `<span>${esc(o.source)}</span>` : ''}<span>Kod ${esc(o.id.slice(0, 8))}</span></div>
  </div><div class="oc-acts">${acts.join('')}<details class="rc-more"><summary aria-label="Diğer işlemler"><i class="fa-solid fa-ellipsis" aria-hidden="true"></i></summary><div class="rc-menu">${more}</div></details></div></article>`;
}
function renderOrders() {
  const list = document.getElementById('orders-list');
  if (!list) return;
  const open = orders.filter(orderOpen);
  if (orderFilter === 'today') return renderToday(list, open);
  document.getElementById('today-load').classList.add('hidden');
  const pass = o => orderFilter === 'all' || (orderFilter === 'open' ? orderOpen(o) : orderFilter === 'done' ? o.state === 'teslim' : o.state === 'iptal');
  const q = fk(document.getElementById('or-q')?.value || '');
  const shown = orders.filter(pass).filter(o => !q || fk([o.customer, o.business, o.district, o.contact, ...o.lines.map(l => l.prod)].join(' ')).includes(q))
    .sort((a, b) => ORDER_RANK[a.state] - ORDER_RANK[b.state] || b.date.localeCompare(a.date));
  list.innerHTML = shown.map(orderCard).join('');
  const empty = document.getElementById('orders-empty');
  empty.textContent = !orders.length ? 'Henüz sipariş yok. WhatsApp\'tan gelen siparişi yukarıdaki düğmelerle ekleyin.' : q ? 'Aramaya uyan sipariş yok.' : 'Bu listede sipariş yok.';
  empty.classList.toggle('hidden', shown.length > 0);
  orderChrome(open);
}
function orderChrome(open) {
  renderDueCustomers();
  renderTodayCard(open);
  document.querySelectorAll('[data-of]').forEach(b => { const on = b.dataset.of === orderFilter; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const today = getTodayString(), todayN = open.filter(o => { const d = deliveryDay(o); return !d || toDateStr(d.day) <= today; }).length;
  document.querySelector('[data-of="today"] b').textContent = todayN || '';
  document.querySelector('[data-of="open"] b').textContent = open.length || '';
  document.getElementById('or-open-n').textContent = open.length ? `${open.length} açık` : '';
  const badge = document.getElementById('order-badge');
  badge.textContent = open.length; badge.classList.toggle('hidden', !open.length);
  const fresh = orders.filter(o => o.state === 'yeni').length, banner = document.getElementById('order-banner');
  banner.innerHTML = `<span class="pn-ic pn-ic-g" aria-hidden="true"><i class="fa-solid fa-bell"></i></span><span class="pn-tt"><b>${fresh} yeni sipariş bekliyor</b><small>Siparişler sekmesinde açın</small></span><i class="fa-solid fa-chevron-right pn-chev" aria-hidden="true"></i>`;
  banner.classList.toggle('hidden', !fresh);
}

// ---------- Bugünün teslimatları: bugün (ya da gecikmiş) teslim edilecek açık siparişler, ilçeye göre; yükleme özeti ----------
function renderToday(list, open) {
  const today = getTodayString();
  const due = open.filter(o => { const d = deliveryDay(o); return d && toDateStr(d.day) <= today; });
  const planned = open.filter(o => !deliveryDay(o));
  const load = {};   // ürün → paket sayısı (yüklenecek)
  [...due, ...planned].forEach(o => o.lines.forEach(l => { const u = unitWord(l) || l.unit || 'adet', k = l.prod + '|' + u; load[k] = (load[k] || 0) + l.qty; }));
  const box = document.getElementById('today-load');
  box.innerHTML = Object.keys(load).length ? '<div class="tl-h"><i class="fa-solid fa-truck-ramp-box" aria-hidden="true"></i><b>Yüklenecek</b></div><div class="tl-chips">' + Object.entries(load).map(([k, n]) => { const [p, u] = k.split('|'); return `<span>${round2(n)} ${esc(u)} ${esc(p)}</span>`; }).join('') + '</div>' : '';
  box.classList.toggle('hidden', !Object.keys(load).length);
  const group = (arr, title) => {
    const by = {}; arr.forEach(o => { (by[o.district || 'İlçe belirtilmemiş'] = by[o.district || 'İlçe belirtilmemiş'] || []).push(o); });
    return Object.keys(by).sort((a, b) => a.localeCompare(b, 'tr')).map(d => `<h4 class="or-dist">${esc(d)} <span>${by[d].length} sipariş</span></h4>` + by[d].map(orderCard).join('')).join('');
  };
  list.innerHTML = (due.length ? group(due) : '') + (planned.length ? '<h3 class="or-sec">Sevkiyat günü belirlenecek</h3>' + group(planned) : '');
  const empty = document.getElementById('orders-empty');
  empty.textContent = 'Bugün teslim edilecek sipariş yok.';
  empty.classList.toggle('hidden', due.length + planned.length > 0);
  orderChrome(open);
}

// ---------- Satış formunda borç riski uyarısı ----------
function showSaleRisk() {
  const el = document.getElementById('sale-risk'); if (!el) return;
  const r = custRisk(document.getElementById('sale-customer').value.trim());
  el.textContent = r ? riskText(r) : ''; el.classList.toggle('hidden', !r);
  // Şubesi olan müşteride şube seçimi
  const bs = custInfo(document.getElementById('sale-customer').value.trim()).branches || [], sel = document.getElementById('sale-branch'), cur = sel.value;
  sel.innerHTML = '<option value="">Şube seçin</option>' + bs.map(b => `<option>${esc(b)}</option>`).join('');
  if (bs.includes(cur)) sel.value = cur;
  document.getElementById('sale-branch-wrap').classList.toggle('hidden', !bs.length);
}
['input', 'change'].forEach(t => document.addEventListener(t, e => { if (e.target && e.target.id === 'sale-customer') showSaleRisk(); }));

// ---------- Alış fiyatı ve kâr marjı uyarısı ----------
// Her ürün (aynı birim) için: son alış fiyatı önceki 60 günün ortalamasından %10+ yüksekse ya da son satış fiyatına göre marj %10'un altına düştüyse
function marginAlerts() {
  const by = {};
  purchases.forEach(p => p.items.forEach(i => { if (i.price > 0) (by[fk(i.prod) + '|' + i.unit] = by[fk(i.prod) + '|' + i.unit] || { name: i.prod.trim(), unit: i.unit, rows: [] }).rows.push({ d: p.date, p: i.price }); }));
  const out = [];
  Object.values(by).forEach(g => {
    g.rows.sort((a, b) => a.d.localeCompare(b.d)); const last = g.rows[g.rows.length - 1];
    if (daysSince(last.d) > 14) return;   // yalnızca güncel alımlar
    const from = toDateStr(new Date(Date.parse(last.d + 'T12:00') - 60 * 864e5)), prev = g.rows.filter(r => r.d < last.d && r.d >= from);
    const avg = prev.length ? prev.reduce((t, r) => t + r.p, 0) / prev.length : 0;
    let sell = null; sales.forEach(s => s.items.forEach(i => { if (fk(i.prod) === fk(g.name) && i.unit === g.unit && i.price > 0 && !i.gift && (!sell || s.date >= sell.d)) sell = { d: s.date, p: i.price }; }));
    const rise = avg > 0 && last.p >= avg * 1.1, margin = sell ? (sell.p - last.p) / sell.p : null;
    if (rise || (margin !== null && margin < 0.1)) out.push({ name: g.name, unit: g.unit, buy: last.p, avg, sell: sell && sell.p, rise, pct: avg ? Math.round((last.p / avg - 1) * 100) : 0, margin: margin === null ? null : Math.round(margin * 100) });
  });
  return out;
}
const marginText = a => `${a.name}: ` + (a.rise ? `alış fiyatı %${a.pct} arttı (${formatMoney(a.avg)} → ${formatMoney(a.buy)})` : `alış ${formatMoney(a.buy)}`) + (a.margin !== null ? ` · satış ${formatMoney(a.sell)}, marj %${a.margin}` : '');

// ---------- Bugün yapılacaklar (ana ekran) ----------
function renderTodayCard(open) {
  const el = document.getElementById('today-card'); if (!el) return;
  const today = getTodayString();
  const deliver = open.filter(o => { const d = deliveryDay(o); return !d || toDateStr(d.day) <= today; }).length;
  const dueAll = dueCustomers(), mkt = dueAll.filter(c => c.pz).length, lap = dueAll.filter(c => c.lapsed).length, std = dueAll.filter(c => c.standing).length, due = dueAll.length - mkt - lap - std;
  const risky = [...new Set(sales.map(s => fk(s.customer)))].map(k => sales.find(s => fk(s.customer) === k).customer).filter(n => custRisk(n)).length;
  const alerts = marginAlerts();
  const item = (cls, icon, text, n, go) => `<button type="button" class="td-item ${cls}" onclick="${go}"><i class="fa-solid ${icon}"></i><span>${text}</span>${n !== '' ? `<b>${n}</b>` : ''}</button>`;
  const rows = [deliver ? item('', 'fa-truck', 'Bugün teslim edilecek sipariş', deliver, "switchTab('tab-orders',true);setOrderFilter('today')") : '',
    getDayPrices().date !== today && sales.length ? item('', 'fa-tags', 'Bugünün satış fiyatlarını girin', '', 'openDayPrices()') : '',
    std ? item('td-warn', 'fa-repeat', 'Yarın düzenli siparişi olan müşteri', std, "switchTab('tab-orders',true)") : '',
    mkt ? item('td-warn', 'fa-store', 'Yarın pazarı olan pazarcı', mkt, "switchTab('tab-orders',true)") : '',
    due ? item('td-warn', 'fa-clock', 'Sipariş zamanı gelen müşteri', due, "switchTab('tab-orders',true)") : '',
    lap ? item('td-risk', 'fa-user-clock', 'Uzun süredir almayan müşteri', lap, "switchTab('tab-orders',true)") : '',
    risky ? item('td-risk', 'fa-triangle-exclamation', `Borcu ${RISK_DAYS} günü ya da limiti geçen müşteri`, risky, "switchTab('tab-reports',true)") : '',
    ...cardAlerts().filter(a => a.k !== 'fee' || +today.slice(8) <= 7).map(a => item(a.k === 'late' ? 'td-risk' : 'td-warn', a.k === 'fee' ? 'fa-receipt' : 'fa-credit-card', esc(a.text), '', "switchTab('tab-cards',true)")),
    ...regAlerts(today).map(a => item(a.late ? 'td-risk' : 'td-warn', 'fa-calendar-check', esc(a.text), '', "switchTab('tab-expenses',true)")),
    ...alerts.map(a => item('td-warn', 'fa-chart-line', esc(marginText(a)), '', "switchTab('tab-tables',true)")),
    ...tatilAlerts().map(a => item('td-warn', a.icon, esc(a.text), a.n || '', a.go))].filter(Boolean);
  el.innerHTML = rows.length ? '<h3>Bugün yapılacaklar</h3>' + rows.join('') : '';
  el.classList.toggle('hidden', !rows.length);
}

// ---------- Sipariş zamanı gelen düzenli müşteriler ----------
// En az 3 farklı günde alım yapan müşterinin alım aralığının ortancası; son alımdan bu yana bunun 1,5 katı (en az +2 gün) geçtiyse listelenir.
function dueCustomers(today = getTodayString()) {
  const by = {};
  sales.forEach(s => { if (s.customer) (by[fk(s.customer)] = by[fk(s.customer)] || { name: s.customer.trim(), days: new Set() }).days.add(s.date); });
  const openNames = new Set(orders.filter(orderOpen).map(o => fk(o.customer || o.business)));
  let snooze = {}; try { snooze = JSON.parse(localStorage.getItem('tp_snooze') || '{}'); } catch (e) {}
  const dayN = d => Date.parse(d + 'T12:00') / 864e5;
  const ct = getCust(), tomorrow = (new Date(today + 'T12:00').getDay() + 1) % 7;
  const hasDays = k => ct[k] && ct[k].type !== 'tedarikci' && (ct[k].days || []).length;
  // Sitede "her hafta" seçilen sipariş (müşterinin günlü son siparişi): yarın günü varsa, yarına teslim siparişi yoksa ve bugün atlanmadıysa
  const tm = toDateStr(new Date(Date.parse(today + 'T12:00') + 864e5)), tpl = {};
  orders.forEach(o => { const k = fk(o.customer || o.business); if (o.weekly && o.state !== 'iptal' && (!tpl[k] || o.date > tpl[k].date)) tpl[k] = o; });
  const booked = new Set(orders.filter(o => { const d = o.state !== 'iptal' && deliveryDay(o); return d && toDateStr(d.day) === tm; }).map(o => fk(o.customer || o.business)));
  const tmOff = (t => !!t && t.mode === 'off')(tatilDay(tm));   // yarın tatil: teslimat yok, düzenli sipariş hatırlatılmaz (pazarcının pazarı hatırlatılır)
  const standing = Object.entries(tpl).filter(([k, o]) => !tmOff && o.weekly.includes(tomorrow) && !booked.has(k) && snooze[k] !== today)
    .map(([k, o]) => ({ key: k, name: o.customer || o.business, market: DAYS_TR[tomorrow], standing: o.id }));
  // Günü seçili cari (pazarcının pazar günü, diğerlerinin düzenli sipariş günü): yarın günü varsa ve bugün alım yapmadıysa (aralık hesabı yerine günler esas)
  const markets = Object.keys(ct).filter(k => hasDays(k) && ct[k].days.includes(tomorrow) && !(tmOff && ct[k].type !== 'pazarci')
    && !(by[k] && by[k].days.has(today)) && !openNames.has(k) && snooze[k] !== today && !tpl[k])   // yalnız bugünkü erteleme sayılır (eski 3 günlük erteleme pazarı gizlemez)
    .map(k => ({ key: k, name: ct[k].name, market: DAYS_TR[tomorrow], pz: ct[k].type === 'pazarci' }));
  return standing.concat(markets, Object.entries(by).map(([k, c]) => {
    const ds = [...c.days].sort(); if (ds.length < 3) return null;
    const gaps = ds.slice(1).map((d, i) => dayN(d) - dayN(ds[i])).sort((a, b) => a - b), every = Math.max(1, Math.round(gaps[Math.floor(gaps.length / 2)]));
    const last = ds[ds.length - 1], since = Math.round(dayN(today) - dayN(last));
    const lapsed = since >= Math.max(every * 3, 10);   // normal sıklığının 3 katı (en az 10 gün) geçti: uzun süredir almadı
    if (since < Math.max(every * 1.5, every + 2) || openNames.has(k) || (snooze[k] && snooze[k] >= today) || tpl[k]) return null;
    if (hasDays(k) && (!lapsed || markets.some(m => m.key === k))) return null;   // günü seçili cari yalnız uzun süre almadıysa
    return { key: k, name: c.name, every, since, last, lapsed };
  }).filter(Boolean).sort((a, b) => b.since / b.every - a.since / a.every));
}
function renderDueCustomers() {
  const box = document.getElementById('due-customers'); if (!box) return;
  const list = dueCustomers();
  box.classList.toggle('hidden', !list.length);
  box.innerHTML = list.length ? `<details${list.length <= 3 ? ' open' : ''}><summary class="pn-h"><span class="pn-ic pn-ic-a" aria-hidden="true"><i class="fa-regular fa-clock"></i></span><span class="pn-tt"><b>Sipariş zamanı gelenler</b><small>WhatsApp'tan ihtiyacını sorun</small></span><b class="due-n">${list.length}</b><i class="fa-solid fa-chevron-down pn-chev" aria-hidden="true"></i></summary>` + list.map(c => c.standing ? `<div class="due-row"><div><b>${esc(c.name)}</b><small>Her hafta ${c.market} · yarın: ${esc(linesText(findOrder(c.standing)))}</small></div>
    <button type="button" class="oc-btn oc-btn-main" onclick="makeStanding('${esc(c.key)}')">Oluştur</button>
    <button type="button" class="oc-btn" aria-label="${esc(c.name)} yarınki düzenli siparişi atla" onclick="snoozeDue('${esc(c.key)}',0)">Atla</button></div>`
    : `<div class="due-row"><div><b>${esc(c.name)}</b><small>${c.market ? (c.pz ? `Pazarcı · yarın ${c.market} pazarı var` : `Düzenli sipariş · yarın ${c.market}`) : `${c.lapsed ? '<em>Uzun süredir almadı</em> ' : ''}Genelde ${c.every} günde bir alıyor · son alım ${c.since} gün önce`}</small></div>
    <button type="button" class="oc-btn oc-btn-wa due-ask" onclick="askNeedWhatsApp('${esc(c.key)}')"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i>Sor</button>
    <button type="button" class="oc-btn" aria-label="${esc(c.name)} için 3 gün sorma" onclick="snoozeDue('${esc(c.key)}')">Sonra</button></div>`).join('') + '</details>' : '';
}
function snoozeDue(key, days = custInfo(key).days ? 0 : 3) {
  let s = {}; try { s = JSON.parse(localStorage.getItem('tp_snooze') || '{}'); } catch (e) {}
  const d = new Date(); d.setDate(d.getDate() + days); s[key] = toDateStr(d);   // pazarcı ve düzenli sipariş: yalnız bugün
  try { localStorage.setItem('tp_snooze', JSON.stringify(s)); } catch (e) {}
  renderDueCustomers();
}
function needText(name, c = {}) {
  if (isMarket(name)) return `Merhaba ${name}, ${c.market ? 'yarınki ' + c.market + ' pazarı' : 'pazar'} için marul ihtiyacınız var mı? 🌿\nSiparişinizi bu mesaja yazmanız yeterli.`;   // site/işletme bilgisi yok
  let cat = []; try { cat = JSON.parse(localStorage.getItem('tp_sitecat') || '[]'); } catch (e) {}
  const prices = cat.filter(p => p.price > 0 && p.active !== 0).map(p => `${p.name} ${tlText(p.price)}`).join(', ');
  return `Merhaba ${name}, ${c.market ? `yarın (${c.market}) için ` : ''}marul ihtiyacınız var mı? 🌿` + (prices ? `\nBugünün fiyatı: ${prices} (poşet).` : '') + `\nSipariş için bu mesaja yazmanız ya da yesilhatantalya.com.tr/siparis adresini kullanmanız yeterli.\n${getBiz() || 'Yeşil Hat Antalya'}`;
}
function askNeedWhatsApp(key) {
  const c = dueCustomers().find(x => x.key === key) || { name: key };
  waTo(c.name, needText(c.name, c), () => snoozeDue(key));
}
// Düzenli siparişten yarın teslim edilecek yeni sipariş (fiyatsız: satışa çevirirken güncel fiyat önerilir)
function makeStanding(key) {
  const c = dueCustomers().find(x => x.key === key && x.standing), t = c && findOrder(c.standing); if (!t) return;
  const now = new Date(), tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  orders.unshift(normOrder({ ...t, id: newId('O'), date: getTodayString(), time: pad(now.getHours()) + ':' + pad(now.getMinutes()), deliver: toDateStr(tm),
    weekly: [], state: 'yeni', saleId: '', source: 'Düzenli sipariş', lines: t.lines.map(({ prod, qty, unit }) => ({ prod, qty, unit })) }));
  saveAll(); renderOrders();
}
function stopWeekly(id) {
  const o = findOrder(id); if (!o) return;
  const k = fk(o.customer || o.business);
  if (!confirm(`${o.customer || o.business} için düzenli sipariş durdurulsun mu? Hatırlatma artık gelmez.`)) return;
  orders.forEach(x => { if (x.weekly && fk(x.customer || x.business) === k) delete x.weekly; });
  saveAll(); renderOrders();
}

// ---------- Uygulamaya davet: siteden sipariş vermeyen yemek şirketlerine sırayla WhatsApp ----------
// Davet günü custInfo.invited (iki telefonda eşitlenir); siteden siparişi olan (cari adı ya da telefonu eşleşen) "Uygulamada" sayılır
function inviteList() {
  const tel = {}, app = {}, ph = getPhones();
  Object.keys(ph).forEach(k => { const t = waPhone(ph[k]); if (t) tel[t] = k; });
  Object.values(getCust()).forEach(c => Object.values(c.bphones || {}).forEach(v => { const t = waPhone(v); if (t && c.name && !tel[t]) tel[t] = fk(c.name); }));   // şubeden gelen sipariş firmayı "Uygulamada" sayar
  orders.forEach(o => o.source !== 'WhatsApp' && [fk(o.customer || o.business), tel[waPhone(o.phone)]].forEach(k => { if (k && !(app[k] >= o.date)) app[k] = o.date; }));
  const since = toDateStr(new Date(Date.now() - 60 * 864e5)), vol = {};
  sales.forEach(s => { if (s.date >= since) vol[fk(s.customer)] = (vol[fk(s.customer)] || 0) + s.total; });
  return Object.entries(getCust()).filter(([, v]) => v.type === 'yemek' && v.name)
    .map(([k, v]) => ({ key: k, name: v.name, app: app[k] || '', invited: v.invited || '', vol: vol[k] || 0 }))
    .sort((a, b) => !!a.app - !!b.app || !!a.invited - !!b.invited || b.vol - a.vol);   // önce davet edilmemiş, en çok alan başta
}
// Her zamanki sipariş: son 5 satışın en az yarısındaki ürünler, ortanca miktarla ("30 adet Kıvırcık, 10 adet Düz marul")
function usualOrder(name) {
  const last = sales.filter(s => fk(s.customer) === fk(name)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5), m = new Map();
  last.forEach(s => {
    const one = new Map();
    s.items.forEach(i => { if (i.gift || !(i.qty > 0)) return; const n = prodName(i.prod).trim(), k = fk(n) + '|' + i.unit; one.set(k, { n, u: i.unit, q: round2(((one.get(k) || {}).q || 0) + i.qty) }); });
    one.forEach((v, k) => { const e = m.get(k) || { n: v.n, u: v.u, qs: [] }; e.qs.push(v.q); m.set(k, e); });
  });
  return [...m.values()].filter(e => e.qs.length * 2 >= last.length).sort((a, b) => b.qs.length - a.qs.length).slice(0, 3)
    .map(e => `${e.qs.sort((a, b) => a - b)[(e.qs.length - 1) >> 1]} ${e.u} ${e.n}`).join(', ');
}
function inviteText(x) {
  const usual = usualOrder(x.name), sp = Object.keys(custInfo(x.name).prices || {}).length;
  return [`Merhaba ${x.name},`, `${usual ? `Her zamanki siparişinizi (${usual})` : 'Marul siparişlerinizi'} artık telefondan, gece bile verebilirsiniz:`, 'yesilhatantalya.com.tr/siparis', '',
    '• Bir kez verdikten sonra "Geçen siparişi tekrarla" ile tek dokunuş', '• Sipariş anında bize ulaşır, yazılı kalır', '• "Hazırlanıyor – Yolda" diye takip edersiniz',
    '• 16.00’ya kadar verilen sipariş aynı gün akşam kapınızda', sp ? '• Size özel fiyatınız aynen geçerli' : null, '',
    'Telefonunuza uygulama olarak eklemek için: yesilhatantalya.com.tr/uygulama', 'İsterseniz bir sonraki teslimatta birlikte kuralım.', `${getBiz() || 'Yeşil Hat Antalya'} 🌿`].filter(x => x !== null).join('\n');
}
let invList = [];
function renderInvite() {
  invList = inviteList();
  const n = { todo: 0, sent: 0, app: 0 }, st = x => x.app ? 'app' : x.invited ? 'sent' : 'todo', next = invList.findIndex(x => st(x) === 'todo');
  invList.forEach(x => n[st(x)]++);
  document.getElementById('inv-sum').textContent = invList.length ? `Yemek şirketleri: ${n.app} / ${invList.length} uygulamada` : '';
  const row = (x, i) => `<div class="due-row${i === next ? ' me-next' : ''}"><div><b>${esc(x.name)}</b><small>${x.app ? 'Uygulamadan son sipariş: ' + dayTitle(x.app)
    : (x.invited ? `Davet gitti: ${dayTitle(x.invited)} · henüz sipariş yok` : esc(usualOrder(x.name)) || 'Son satış yok') + (waPhone(getPhones()[x.key]) ? '' : ' · telefon yok')}</small></div>`
    + (x.app ? '<i class="fa-solid fa-circle-check inv-ok" aria-label="Uygulamada"></i>' : `<button type="button" class="oc-btn ${x.invited ? '' : 'oc-btn-wa'}" onclick="sendInvite(${i})">${x.invited ? 'Tekrar' : '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i>Gönder'}</button>`) + '</div>';
  const sec = (k, t) => n[k] ? `<h4 class="inv-h">${t} <b>${n[k]}</b></h4>` + invList.map((x, i) => st(x) === k ? row(x, i) : '').join('') : '';
  document.getElementById('inv-list').innerHTML = invList.length ? sec('todo', 'Davet edilmedi') + sec('sent', 'Davet gitti') + sec('app', 'Uygulamada')
    : '<p class="bp-note">Yemek şirketi yok. Cari ekstresinden müşterinin türünü "Yemek şirketi" yapın.</p>';
}
function openInvite() { renderInvite(); openModal('invite-modal'); }
function sendInvite(i) {
  const x = invList[i]; if (!x) return;
  waTo(x.name, inviteText(x), () => { setCustInfo(x.name, { invited: getTodayString() }); renderInvite(); });
}

// ---------- İşlemler ----------
function findOrder(id) { return orders.find(o => o.id === id); }
function setOrderState(id, state) {
  const o = findOrder(id); if (!o) return;
  o.state = state; saveAll(); renderOrders(); publishOrderStatus(o);
  const tel = orderTel(o);
  if (state === 'hazir' && tel && confirm('Müşteriye "siparişiniz hazır, teslimat rotasındasınız" mesajı gönderilsin mi?')) openWhatsApp(tel, readyText(o));
  if (state === 'yolda' && tel && confirm('Müşteriye "siparişiniz yola çıktı" mesajı gönderilsin mi?')) openWhatsApp(tel, onWayText(o));
  if (state === 'teslim' && tel && confirm('Müşteriye "teslim edildi" mesajı gönderilsin mi?')) openWhatsApp(tel, deliveredText(o));
}
// Hazırlanıyor mesajı (pazarcıya site/işletme adı yok)
function readyText(o, now = new Date()) {
  const d = deliveryDay(o), day = d && toDateStr(d.day), today = toDateStr(now), tom = toDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const when = !d ? '' : day <= today ? 'bu akşamki ' : day === tom ? 'yarın akşamki ' : '';
  const items = linesText(o), mk = isMarket(o.customer || o.business);
  return [`🚚 *Siparişiniz hazır*`, `Merhaba ${o.contact || o.business}, siparişiniz hazırlandı; ${when}teslimat rotamızdasınız.`, `🥬 ${items}`, '', 'Bir değişiklik olursa bu numaradan yazmanız yeterli.', mk ? null : 'Yeşil Hat Antalya 🌿'].filter(x => x !== null).join('\n');
}
// Yola çıktı mesajı (pazarcıya site/işletme adı yok)
function onWayText(o) {
  const items = linesText(o), mk = isMarket(o.customer || o.business);
  return [`🚚 *Siparişiniz yola çıktı*`, `Merhaba ${o.contact || o.business}, siparişiniz yola çıktı; kısa süre içinde teslim edilecek.`, `🥬 ${items}`, '', 'Bir değişiklik olursa bu numaradan yazmanız yeterli.', mk ? null : 'Yeşil Hat Antalya 🌿'].filter(x => x !== null).join('\n');
}
// Sitedeki "Siparişlerim" sayfası durumu buradan okur (yalnızca sipariş kodunu bilen müşteri görür)
function publishOrderStatus(o) {
  if (!o || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(o.id) || !(window.firebase && firebase.apps.length && firebase.auth().currentUser)) return;
  firebase.firestore().collection('orderStatus').doc(o.id)
    .set({ state: o.state, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(e => console.warn('Sipariş durumu siteye yazılamadı:', e.message));
}
function deleteOrder(id) {
  const o = findOrder(id); if (!o) return;
  if (!confirm(`${o.customer || o.business} siparişi silinsin mi?${o.saleId ? ' (Bağlı satış silinmez.)' : ''}`)) return;
  toTrash('orders', o, `Sipariş · ${o.customer || o.business}`);
  orders = orders.filter(x => x.id !== id); saveAll(); renderOrders();
}
function orderWhatsApp(id) {
  const o = findOrder(id), tel = o && orderTel(o); if (!tel) return;
  openWhatsApp(tel, orderConfirmText(o));
}
// Müşteriye giden onay / teslim mesajı
const DELIVERY_CUTOFF = '16:00';                         // bu saate kadar verilen sipariş aynı gün teslim
const PLANNED_DISTRICTS = ['Döşemealtı', 'Korkuteli'];   // sevkiyat günü ayrıca bildirilir
const tlText = n => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
// Siparişin teslim günü (16.00, cumartesi ve tatil günleri kuralı: holidays.js nextDeliveryDay). Sevkiyat günlü ilçede ya da saati bilinmeyende null.
function deliveryDay(o) {
  if (o.deliver) return { day: new Date(o.deliver + 'T12:00'), late: false, sat: false };   // düzenli siparişten oluşturuldu: gün belli
  if (PLANNED_DISTRICTS.some(x => fk(x) === fk(o.district)) || !o.time) return null;
  return nextDeliveryDay(o.date, o.time);
}
// Onay mesajındaki "🚚 Teslimat: …": "Yarın (Pazar) akşam sevkiyatında teslim edilecektir." (kullanıcının metni); tatil ya da cumartesi atlandıysa nedeni başta
function deliveryLine(o, now) {
  const d = PLANNED_DISTRICTS.find(x => fk(x) === fk(o.district));
  if (d) return `${d} için sevkiyat gününü size ayrıca bildireceğiz.`;
  const r = deliveryDay(o), today = toDateStr(now), tomorrow = toDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)), when = r && toDateStr(r.day);
  if (!r || when < today) return 'Zamanını kısa süre içinde bildireceğiz.';
  const why = r.hol ? r.hol + ' nedeniyle ' : r.sat ? 'Cumartesi sevkiyat olmadığı için ' : '', dn = DAYS_TR[r.day.getDay()];
  const day = when === today ? 'Bugün' : when === tomorrow ? (why ? 'yarın' : 'Yarın') + ` (${dn})` : r.hol ? tatilDate(when) : dn;
  return why + day + (r.half ? ' teslim edilecektir.' : ' akşam sevkiyatında teslim edilecektir.');
}
const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// "1 poşet · 10 adet" → "poşet" (paket birimi)
const unitWord = l => (l.unit.match(/^\s*1\s+([^\s·(]+)/) || [])[1];
const linesText = o => o.lines.map(l => `${l.qty} ${unitWord(l) ? unitWord(l) + ' ' : '× '}${l.prod}`).join(', ');   // "5 poşet Kıvırcık Marul, …"
const weekText = o => o.weekly.map(d => DAYS_TR[d]).join(', ');
// Teslim mesajı: bağlı satış varsa satıştan (pazarcıya satış fişi), yoksa sipariş kalemleriyle
function deliveredText(o, now = new Date()) {
  const sale = o.saleId && sales.find(x => x.id === o.saleId);
  return sale ? marketSaleText(sale) : teslimText(null, o, now);
}
// "Siparişiniz teslim edildi" (metin kullanıcının belirlediği gibi): satıştan kalem — tutar, satışsız siparişte sipariş kalemleri.
// Siteden gelen siparişte adet, sipariş edilen paketle yazılır (20 adet → 2 poşet). Kalan borç varsa önceki borç, ödenen ve kalan
// (bu satış dışındaki açık kayıtlar + bu satışın kalanı; borç yoksa bu bölüm yok). Pazarcıya site/işletme adı gitmez.
function teslimText(s, o, now = new Date()) {
  const d = s ? new Date(s.date + 'T12:00') : now, n = v => (+v).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  const ol = s ? (orders.find(x => x.saleId === s.id) || {}).lines || [] : [];
  const name = String((s ? s.customer : orderCust(o)) || '').trim();
  const prev = name ? round2(openRecs('customer', name).filter(x => !s || x.id !== s.id).reduce((t, x) => t + x.total - (x.paid || 0), 0)) : 0;
  const kalan = round2(prev + (s ? Math.max(0, s.total - (s.paid || 0)) : 0));
  const borc = kalan > 0.005 ? ['', ...(s && prev > 0 ? [`Önceki borcunuz: ${tlText(prev)}`] : []), ...(s && s.paid > 0 ? [`Ödenen: ${tlText(s.paid)}`] : []), `💰 Kalan borcunuz: ${tlText(kalan)}`] : [];
  const amt = i => {
    const l = i.unit === 'adet' && ol.find(l => unitWord(l) && fk(orderLineToItem(l).prod) === fk(i.prod)), per = l ? orderLineToItem({ ...l, qty: 1 }).qty : 0;
    return per > 1 && Number.isInteger(i.qty / per) ? `${n(i.qty / per)} ${unitWord(l)}` : `${n(i.qty)} ${i.unit}`;
  };
  return [`✅ Siparişiniz teslim edildi · ${d.getDate()} ${MONTHS_TR[d.getMonth()]}`,
    ...(s ? s.items.map(i => `🥬 ${amt(i)} ${i.prod} — ${i.gift ? 'hediye' : tlText(i.total || round2(i.qty * i.price))}`)
      : o.lines.map(l => { const it = orderLineToItem(l), w = unitWord(l); return `🥬 ${w ? n(l.qty) + ' ' + w : n(it.qty) + ' ' + it.unit} ${l.prod}`; })),
    ...borc, ...(isMarket(name) ? ['', 'Teşekkür ederiz.'] : ['', 'Emeğinize sağlık, bol kazançlar dileriz! 🙏', '',
      "📲 Yarınki akşam sevkiyatı için gece bile kolayca sipariş verebilirsiniz (Saat 16.00'ya kadar):", '', '👉 https://yesilhatantalya.com.tr/siparis', 'Yeşil Hat Antalya 🌿'])].join('\n');
}
// Sipariş alındı mesajı (metin kullanıcının belirlediği gibi; işletme/site adı yok, pazarcıya da aynı).
// Fiyat satırları yalnız her kalemin fiyatı biliniyorsa; birden çok üründe her fiyatın yanında ürün adı.
const POSS = { poşet: 'Poşeti', kasa: 'Kasası', bağ: 'Bağı', çuval: 'Çuvalı', paket: 'Paketi', koli: 'Kolisi', demet: 'Demeti', kg: 'Kilosu', adet: 'Adedi', tane: 'Tanesi' };
function orderConfirmText(o, now = new Date()) {
  if (o.state === 'teslim') return deliveredText(o, now);
  const cn = orderCust(o), sps = isMarket(cn) ? {} : custInfo(cn).prices || {}, n = v => (+v).toLocaleString('tr-TR', { maximumFractionDigits: 2 }), lc = x => x.toLocaleLowerCase('tr-TR');
  const rows = o.lines.map(l => ({ l, ...linePack(l, sps) })), many = rows.length > 1, priced = rows.length && rows.every(r => r.pk > 0);
  return ['Merhaba, siparişiniz alınmıştır. ✅',
    ...rows.map(r => `🥬 ${r.w ? n(r.l.qty) + ' ' + r.w : n(r.it.qty) + ' ' + r.it.unit} ${lc(r.l.prod)}` + (r.w && r.per ? ` (${n(r.l.qty * r.per)} adet)` : '')),
    ...(priced ? rows.map(r => `💰 Güncel Fiyat${many ? ' (' + lc(r.l.prod) + ')' : ''}: ${POSS[lc(r.w || (r.per ? 'paket' : r.it.unit))] || 'Fiyatı'} ${tlText(r.pk)}` + (r.per ? ` (Adet ${tlText(round2(r.pk / r.per))})` : ''))
      .concat(`🧾 Toplam Tutar: ${tlText(round2(rows.reduce((t, r) => t + r.l.qty * r.pk, 0)))}`) : []),
    `🚚 Teslimat: ${deliveryLine(o, now)}`, o.weekly ? `🔁 Düzenli sipariş: her hafta ${weekText(o)}` : null,
    'Bizi tercih ettiğiniz için teşekkür eder, bol kazançlar dileriz. 🌿'].filter(x => x !== null).join('\n');
}
// Sipariş satırının paket fiyatı: müşteriye özel fiyat (satış birimi başına) varsa ondan, yoksa talep anındaki paket fiyatı
function linePack(l, sps) {
  const it = orderLineToItem(l), one = orderLineToItem({ ...l, qty: 1 }), per = one.unit === 'adet' && one.qty > 1 ? one.qty : 0, sp = sps[fk(prodName(it.prod))];
  return { it, w: unitWord(l), per, sp: sp > 0, pk: sp > 0 ? round2(sp * (per || 1)) : l.price || 0 };
}
// Satış formunu siparişten doldur. Fiyat: sitedeki günlük fiyat, yoksa o ürünün son satış fiyatı (kontrol edip Kaydet'e basılır).
async function orderToSale(id) {
  const o = findOrder(id); if (!o) return;
  // Güncel site fiyatını al (en çok 2 sn bekle; internet yoksa son okunan fiyat kullanılır)
  if (window.firebase && firebase.apps.length && firebase.auth().currentUser) await Promise.race([siteRefreshCache(), new Promise(r => setTimeout(r, 2000))]);
  openModal('sale-modal');
  orderSaleFor = id;
  const quote = orderQuote(o), cur = [], rowP = [], spl = [];
  const cust = orderCust(o), mk = isMarket(cust), sps = custInfo(cust).prices || {};   // pazarcı: siparişe girilen fiyat geçerli, site fiyatı/kampanyası değil
  document.getElementById('sale-customer').value = cust;
  document.getElementById('sale-date').value = getTodayString();
  const cont = document.getElementById('sale-items-container');
  cont.innerHTML = '';
  const camp = mk ? null : bulkCampaign(o), perOf = l => num(((l.unit.match(/(\d+(?:[.,]\d+)?)\s*adet/i) || [])[1] || '1').replace(',', '.')) || 1;
  const off = (l, p) => camp && p ? round2(Math.max(0, p - camp.discount / perOf(l))) : p;   // poşet başı indirim → adet başına
  o.lines.forEach(l => {
    const it = orderLineToItem(l), sp = mk && l.price > 0 ? 0 : sps[fk(prodName(it.prod))];
    const now = sp > 0 ? sp : mk ? 0 : off(l, sitePriceFor(l) || lastPrice(it.prod, sales) || 0);   // müşteriye özel fiyat önce
    // Özel fiyat sitedeki liste fiyatından önce gelir; yoksa talep anında gösterilen (müşteriye söylenen) fiyat; güncel fiyat ayrıca gösterilir
    const p = sp > 0 ? sp : off(l, orderItemPrice(l)) || now || (mk && custPrice(cust, it.prod)) || 0;
    if (sp > 0) spl.push(`${esc(it.prod)} ${formatMoney(sp)}`);
    cur.push(now); rowP.push(p);
    addItemRow('sale-items-container', 'sale', { prod: it.prod, qty: it.qty, unit: it.unit, price: p || '' });
  });
  const note = document.getElementById('sale-order-price'), sum = ps => round2(o.lines.reduce((t, l, i) => t + orderLineToItem(l).qty * ps[i], 0));
  note.innerHTML = spl.length ? `<div>💲 Müşteriye özel fiyat: <b>${spl.join(', ')}</b></div>` : '';   // satırlar div: not esnek kutu, <br> satır kırmıyor
  if (camp) note.innerHTML += `<div>🎁 Kampanya uygulandı: <b>${esc(camp.title)}</b> (${camp.minQty}+ poşet, poşet başı ${tlText(camp.discount)} indirim)</div>`;
  if (quote) {
    const nowTotal = sum(cur), base = sum(rowP);   // indirim ya da özel fiyat varsa talep tutarı da onunla karşılaştırılır
    const differs = cur.every(Boolean) && nowTotal !== base;
    note.innerHTML += `<div>Talep anında <b>${formatMoney(quote)}</b>` + (camp || spl.length ? ` · ${spl.length ? 'özel fiyatla' : 'indirimli'} <b>${formatMoney(base)}</b>` : '') + (differs ? ` · Güncel fiyatla <b>${formatMoney(nowTotal)}</b></div><button type="button" class="or-btn" onclick="useCurrentOrderPrices()">Güncel fiyatı kullan</button>` : ' · fiyat değişmedi</div>');
  }
  note._cur = cur; note.classList.toggle('hidden', !note.innerHTML);
  showSaleRisk();
  const br = orderBranch(o); if (br) document.getElementById('sale-branch').value = br;
  setModalTexts('sale', 'Siparişi Satışa Çevir', 'Satışı Kaydet');
  calcModalTotal('sale-items-container', 'sale-total-preview');
}
// Toplu sipariş kampanyası: siparişteki toplam paket sayısına uyan en yüksek indirimli etkin kampanya
function bulkCampaign(o) {
  let list = []; try { list = JSON.parse(localStorage.getItem('tp_sitecamps') || '[]'); } catch (e) {}
  const total = o.lines.reduce((t, l) => t + num(l.qty), 0);
  return list.filter(c => c.active !== false && c.minQty > 0 && c.discount > 0 && total >= c.minQty).sort((a, b) => b.discount - a.discount)[0] || null;
}
// Talep anındaki tutar (sitede fiyat gösterildiyse): Σ paket × paket fiyatı
function orderQuote(o) { return o.lines.length && o.lines.every(l => l.price > 0) ? round2(o.lines.reduce((t, l) => t + l.qty * l.price, 0)) : 0; }
// Talep fiyatını satış birimine çevir: "1 poşet · 10 adet" → paket fiyatı / 10 (satır adede çevrildiği için)
function orderItemPrice(l) { if (!(l.price > 0)) return 0; const per = (l.unit.match(/(\d+(?:[.,]\d+)?)\s*adet/i) || [])[1]; return per ? round2(l.price / num(per.replace(',', '.'))) : l.price; }
function useCurrentOrderPrices() {
  const cur = document.getElementById('sale-order-price')._cur || [];
  document.querySelectorAll('#sale-items-container .item-row .row-price').forEach((el, i) => { if (cur[i]) el.value = cur[i]; });
  calcModalTotal('sale-items-container', 'sale-total-preview');
}
// Kaydet'e basılınca yeni satışı siparişe bağla ve siparişi teslim edildi yap
(function () {
  const origSave = saveSale, origClose = closeModal;
  saveSale = function (e) {
    const forOrder = orderSaleFor, before = new Set(sales.map(s => s.id));
    const r = origSave.apply(this, arguments);
    const created = sales.find(s => !before.has(s.id));
    if (forOrder && created) {
      const o = findOrder(forOrder);
      if (o) { o.saleId = created.id; o.state = 'teslim'; saveAll(); publishOrderStatus(o); }
      renderOrders();
    }
    return r;
  };
  closeModal = function (id) {
    if (id === 'sale-modal') orderSaleFor = null;
    return origClose.apply(this, arguments);
  };
  const origOpen = openModal;
  openModal = function (id) { if (id === 'sale-modal') { orderSaleFor = null; document.getElementById('sale-order-price').classList.add('hidden'); document.getElementById('sale-risk').classList.add('hidden'); } return origOpen.apply(this, arguments); };
  const origApply = applyFilters;
  applyFilters = function () { const r = origApply.apply(this, arguments); renderOrders(); return r; };
})();
window.addEventListener('DOMContentLoaded', renderOrders);

// ---------- Yeni sipariş bildirimi ----------
// Buluttan (siteden veya öbür telefondan) yeni sipariş gelince üstte bildirim; uygulama arka plandaysa telefon bildirimi.
function notifyNewOrders(list) {
  if (!list.length) return;
  const o = list[0], title = list.length > 1 ? `${list.length} yeni sipariş geldi` : 'Yeni sipariş: ' + (o.business || 'Site');
  const body = list.length > 1 ? list.map(x => x.business).join(', ') : orderSummary(o) + (o.district ? ' · ' + o.district : '');
  let t = document.getElementById('order-toast');
  if (!t) {
    t = document.createElement('button'); t.type = 'button'; t.id = 'order-toast'; t.className = 'or-toast'; t.setAttribute('role', 'alert');
    t.onclick = () => { t.classList.remove('show'); switchTab('tab-orders', true); };
    document.body.appendChild(t);
  }
  t.innerHTML = `<i class="fa-solid fa-bell"></i><span><b>${esc(title)}</b><small>${esc(body)}</small></span><em>Gör ›</em>`;
  t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 10000);
  try { navigator.vibrate && navigator.vibrate([150, 80, 150]); } catch (e) {}
}

// ---------- Telefon bildirimi (uygulama kapalıyken de) ----------
// Telefon bir bildirim aboneliği alır ve buluta yazar; siteden sipariş gelince sunucu (functions/index.js) bu aboneliğe gönderir.
const PUSH_KEY = 'BMbLSB0rsQxZ_mY-T63V7TWaNRLeNXTdyOqQ_dJsry73MJiDIzh27WHpLSKFMJQ4Ap26r-p_VUuABM_NzrYZ0qw'; // functions/index.js ile aynı
const pushUser = () => window.firebase && firebase.apps.length && firebase.auth().currentUser;
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && window.Notification;
async function pushSubscribe() {
  const user = pushUser();
  if (!user || !pushOk() || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(PUSH_KEY.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = sub.toJSON();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  const id = [...new Uint8Array(hash)].slice(0, 20).map(b => b.toString(16).padStart(2, '0')).join('');
  const book = window.__ktBook; // ortak defterde ana hesabın bildirim listesine yazılır
  if (!book) return false;     // hesap kontrolü bitmeden yazma (yanlış deftere düşmesin)
  await firebase.firestore().collection('users').doc(book).collection('push').doc(id)
    .set({ ownerUid: book, sub: { endpoint, keys }, ua: navigator.userAgent.slice(0, 200), updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
  localStorage.setItem('tp_push', id);
  return true;
}
async function askOrderNotify() {
  if (!pushOk()) return alert('iPhone’da bildirim için uygulamayı Safari’de açıp Paylaş → “Ana Ekrana Ekle” ile ekleyin, sonra ana ekrandaki simgeden açıp bu düğmeye tekrar basın.');
  if (!pushUser()) return alert('Bildirim için önce ⚙️ Ayarlar’dan bulut hesabına giriş yapın.');
  try {
    if (await Notification.requestPermission() !== 'granted') return alert('Bildirim izni verilmedi. Telefon ayarlarından bu uygulamaya bildirim izni verebilirsiniz.');
    if (await pushSubscribe()) alert('Bildirimler açık ✓ Siteden sipariş gelince uygulama kapalıyken de haber verilecek.');
  } catch (e) { alert('Bildirim açılamadı: ' + (e.message || e)); }
  finally { updateNotifyBtn(); }
}
function updateNotifyBtn() {
  const b = document.getElementById('notify-btn'); if (!b) return;
  const p = window.Notification && Notification.permission;
  const ios = /iPhone|iPad/.test(navigator.userAgent) && !pushOk();
  b.classList.toggle('hidden', !(ios || p === 'default' || (p === 'granted' && !localStorage.getItem('tp_push'))));
}
// Bildirime dokunulunca Sipariş sekmesi (abonelik tazeleme firebase-sync.js'te, defter belli olunca)
window.addEventListener('load', () => {
  if (location.hash === '#siparis') switchTab('tab-orders', true);
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'siparis') switchTab('tab-orders', true); });
});
updateNotifyBtn();
