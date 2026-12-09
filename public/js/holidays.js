// ================= TATİL GÜNLERİ (bayram, yılbaşı, özel gün) =================
// Sipariş > "Tatil günleri" penceresinde girilir, site/tatil belgesine yazılır: sitede üstte duyuru şeridi, sipariş ekranında
// ve burada (deliveryDay) teslim günü tatili atlar. Cihazdaki son liste tp_tatil (girişte siteRefreshCache yeniler).
// Gün: { date, label, mode: 'off' (teslimat yok) | 'half' (yarım gün: until saatine kadar verilen sipariş aynı gün) | 'open', until }
// Aynı teslim günü kuralı sitede: site/src/pages.js deliveryFrom.
let tatilList = null;
function getTatil() {
  if (!tatilList) { try { tatilList = JSON.parse(localStorage.getItem('tp_tatil') || '[]'); } catch (e) {} if (!Array.isArray(tatilList)) tatilList = []; }
  return tatilList;
}
function setTatil(list) { tatilList = list; try { localStorage.setItem('tp_tatil', JSON.stringify(list)); } catch (e) {} }
function tatilDay(k, list = getTatil()) { for (const h of list) for (const x of h.days || []) if (x.date === k) return Object.assign({ name: h.name }, x); return null; }
const tatilSorted = h => (h.days || []).slice().sort((a, b) => a.date < b.date ? -1 : 1);
const tatilClosed = h => tatilSorted(h).filter(x => x.mode !== 'open');
const tatilDate = k => { const d = new Date(k + 'T12:00'); return d.getDate() + ' ' + MONTHS_TR[d.getMonth()] + ' ' + DAYS_TR[d.getDay()]; };   // "11 Mart Perşembe"
const tatilDM = k => { const d = new Date(k + 'T12:00'); return d.getDate() + ' ' + MONTHS_TR[d.getMonth()]; };
const tatilAddDays = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return toDateStr(d); };
// Geçmiş tatiller listeden düşer (son günü dünden eski)
const tatilFresh = (list, today = getTodayString()) => (Array.isArray(list) ? list : []).filter(h => (h.days || []).some(x => x.date >= today));

// "16:00" → "16.00’ya", abl: "16.00’dan". Ek saatin okunuşuna göre: on altıya, on ikiye, on üçe, otuza; on üçten, kırktan
const SAAT_SES = ['a0', 'e0', 'ev', 'eh', 'eh', 'eh', 'av', 'ev', 'e0', 'a0'], SAAT_SES10 = ['a0', 'a0', 'ev', 'a0', 'ah', 'ev'];
function saatEki(hm, abl) {
  const [h, m] = String(hm).split(':'), n = Number(m) || Number(h), [v, e] = n % 10 || !n ? SAAT_SES[n % 10] : SAAT_SES10[n / 10];
  return h + '.' + m + '’' + (abl ? (e === 'h' ? 't' : 'd') + v + 'n' : (e === 'v' ? 'y' : '') + v);
}

// Teslim günü: date günü time saatinde verilen sipariş. 16.00'dan (yarım günde o günün saatinden) sonra ertesi gün; cumartesi ve
// kapalı günler atlanır (tatilde "yarım"/"var" işaretli cumartesi teslimat günüdür). hol: kaymaya yol açan tatil, sat: cumartesi atlandı.
function nextDeliveryDay(date, time, list = getTatil()) {
  const t = tatilDay(date, list), cut = (t && t.mode === 'half' && t.until) || DELIVERY_CUTOFF, late = time >= cut, day = new Date(date + 'T12:00');
  if (late) day.setDate(day.getDate() + 1);
  let sat = false, hol = '';
  for (let i = 0; i < 60; i++) {
    const x = tatilDay(toDateStr(day), list);
    if (x ? x.mode !== 'off' : day.getDay() !== 6) return { day, late, sat, hol, cut, half: !!x && x.mode === 'half' };
    if (x) hol = x.name; else sat = true;
    day.setDate(day.getDate() + 1);
  }
  return { day, late, sat, hol, cut, half: false };
}

// Kısa özet: "8 Mart yarım gün, 9–10 Mart teslimat yok"
function tatilSummary(h) {
  const days = tatilSorted(h), out = days.filter(x => x.mode === 'half').map(x => tatilDM(x.date) + ' yarım gün'), groups = [];
  days.filter(x => x.mode === 'off').forEach(x => { const g = groups[groups.length - 1]; if (g && tatilAddDays(g.to, 1) === x.date) g.to = x.date; else groups.push({ from: x.date, to: x.date }); });
  const range = g => g.from === g.to ? tatilDM(g.from) : g.from.slice(5, 7) === g.to.slice(5, 7) ? +g.from.slice(8) + '–' + tatilDM(g.to) : tatilDM(g.from) + '–' + tatilDM(g.to);
  if (groups.length) out.push(groups.map(range).join(', ') + ' teslimat yok');
  return out.join(', ');
}
// Duyuru metni (sitede ve WhatsApp'ta; işletme/site adı içermez, pazarcıya da gider). list: kayıtlı diğer tatiller + bu tatil
function tatilMsg(h, list = getTatil().filter(x => x.id !== h.id).concat(h)) {
  const days = tatilSorted(h), closed = days.filter(x => x.mode !== 'open'); if (!closed.length) return '';
  const lbl = x => x.label && !/^\d+\. gün$/.test(x.label) ? ' (' + x.label.toLocaleLowerCase('tr') + ')' : '';
  const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ve ' + a[a.length - 1];
  const s = [], bayram = /bayram/i.test(h.name);
  for (let i = 0; i < days.length; i++) {
    const x = days[i];
    if (x.mode === 'half') s.push(`${tatilDate(x.date)}${lbl(x)} yarım gün çalışıyoruz; saat ${saatEki(x.until || '12:00')} kadar verilen siparişler aynı gün teslim edilir.`);
    if (x.mode !== 'off') continue;
    const run = [x]; while (days[i + 1] && days[i + 1].mode === 'off') run.push(days[++i]);
    s.push(`${and(run.map(y => tatilDate(y.date) + lbl(y)))} ${run.length > 1 ? 'günleri' : 'günü'} teslimat yapılmayacaktır.`);
  }
  s[0] = h.name + ' nedeniyle ' + s[0];
  if (closed[0].mode === 'off') {   // tatilden önceki son teslimat günü ve o günün son sipariş saati
    let k = closed[0].date;
    for (let i = 0; i < 14; i++) { k = tatilAddDays(k, -1); const x = tatilDay(k, list); if (x ? x.mode !== 'off' : new Date(k + 'T12:00').getDay() !== 6) break; }
    const x = tatilDay(k, list);
    s.push(`${bayram ? 'Bayram' : 'Tatil'} öncesi teslim edilecek son siparişler ${tatilDate(k)} saat ${saatEki(x && x.mode === 'half' && x.until || DELIVERY_CUTOFF)} kadar alınır.`);
  }
  const offs = days.filter(x => x.mode === 'off');
  if (offs.length) {
    const r = nextDeliveryDay(offs[offs.length - 1].date, '23:59', list);
    s.push(`${tatilDate(toDateStr(r.day))} ${r.half ? 'gününden' : 'akşamından'} itibaren teslimat normal düzende devam eder; bu arada verilen siparişler o ${r.half ? 'gün' : 'akşam'} teslim edilir.`);
  }
  if (bayram) s.push('İyi bayramlar dileriz.'); else if (/yılbaşı|yeni yıl/i.test(h.name)) s.push('Mutlu yıllar dileriz.');
  return s.join(' ');
}
// Hazır şablonlar: dini bayramlar Diyanet takvimiyle (2027); resmi tatiller her yıl aynı gün. Günü geçenler listelenmez.
function tatilTemplates(today = getTodayString()) {
  const y = +today.slice(0, 4), next = md => ((y + '-' + md) >= today ? y : y + 1) + '-' + md;
  return [
    { name: 'Ramazan Bayramı', first: '2027-03-08', n: 4, arefe: 1, modes: ['off', 'off', 'off', 'open'] },
    { name: 'Kurban Bayramı', first: '2027-05-15', n: 5, arefe: 1, modes: ['off', 'off', 'off', 'open', 'open'] },
    { name: 'Yılbaşı', first: next('01-01') },
    { name: 'Ulusal Egemenlik ve Çocuk Bayramı', first: next('04-23') },
    { name: 'Emek ve Dayanışma Günü', first: next('05-01') },
    { name: 'Gençlik ve Spor Bayramı', first: next('05-19') },
    { name: 'Demokrasi ve Milli Birlik Günü', first: next('07-15') },
    { name: 'Zafer Bayramı', first: next('08-30') },
    { name: 'Cumhuriyet Bayramı', first: next('10-28'), n: 2, arefe: 1, modes: ['half', 'off'] },
  ].map(t => Object.assign({ n: 1, arefe: 0, modes: ['off'] }, t)).filter(t => tatilAddDays(t.first, t.n - 1) >= today)
    .sort((a, b) => a.first < b.first ? -1 : 1);
}
const tatilLabels = (n, arefe) => arefe ? ['Arefe'].concat(Array.from({ length: n - 1 }, (_, i) => (i + 1) + '. gün')) : n === 1 ? [''] : Array.from({ length: n }, (_, i) => (i + 1) + '. gün');

// ---------- Pencere ----------
let ttEdit = null;   // düzenlenen tatil: { id, name, first, n, arefe, modes, untils, show, msg, msgEdited }
const $tt = id => document.getElementById(id);
const tatilDb = () => firebase.firestore().collection('site').doc('tatil');
const tatilUser = () => window.firebase && firebase.apps.length && firebase.auth().currentUser;
function tatilNote(t, tone) { const el = $tt('tt-msg'); el.textContent = t; el.className = 'sc-msg' + (tone ? ' sc-' + tone : ''); }
function tatilShow(which) { ['main', 'form', 'ann'].forEach(w => $tt('tt-' + w).classList.toggle('hidden', w !== which)); }
async function openHolidays() {
  tatilShow('main'); tatilNote(''); renderTatilList(); openModal('tatil-modal');
  if (!tatilUser()) return tatilNote('Telefona kaydedilir. Sitede duyurmak için önce ⚙️ Ayarlar’dan bulut hesabına giriş yapın.', 'err');
  try { const s = await tatilDb().get({ source: 'server' }); setTatil(tatilFresh(s.exists ? s.data().list : [])); renderTatilList(); }
  catch (e) { tatilNote('Sunucudan okunamadı; telefondaki son liste gösteriliyor.', 'err'); }
}
async function tatilRefresh() {   // girişte (siteRefreshCache): diğer telefonda girilen tatiller
  try {
    const s = await tatilDb().get(), list = tatilFresh(s.exists ? s.data().list : []);
    if (JSON.stringify(list) !== JSON.stringify(getTatil())) { setTatil(list); if (typeof applyFilters === 'function') applyFilters(); }
  } catch (e) {}
}
function renderTatilList() {
  const list = tatilFresh(getTatil());
  $tt('tt-list').innerHTML = list.map(h => {
    const c = tatilClosed(h), from = c.length ? tatilAddDays(c[0].date, -(Number(h.show) || 7)) : '';
    return `<div class="tt-item"><div class="tt-info"><b>${esc(h.name)}</b><small>${esc(tatilSummary(h) || 'Teslimat günleri değişmiyor')}</small>${from ? `<small>Sitede ${esc(tatilDM(from))}’dan itibaren görünür</small>` : ''}</div>
      <div class="tt-acts"><button type="button" class="or-btn or-btn-wa" onclick="openTatilAnnounce('${esc(h.id)}')"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Duyur</button>
      <button type="button" class="or-btn" onclick="tatilEditOpen('${esc(h.id)}')" aria-label="${esc(h.name)} düzenle"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>
      <button type="button" class="or-btn or-btn-del" onclick="tatilDelete('${esc(h.id)}')" aria-label="${esc(h.name)} sil"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div></div>`;
  }).join('') || '<p class="tt-empty">Kayıtlı tatil yok. Bayram ya da özel gün eklediğinizde sitede duyurulur.</p>';
}
// Form: şablon → ad, ilk gün, gün sayısı; her gün Yok / Yarım / Var; duyuru süresi; metin kendiliğinden yazılır (elle değiştirilebilir)
function tatilEditOpen(id) {
  const h = id && getTatil().find(x => x.id === id);
  const tpls = tatilTemplates();
  $tt('tt-tpl').innerHTML = '<option value="">Şablon seçin…</option>' + tpls.map((t, i) => `<option value="${i}">${esc(t.name)} · ${esc(tatilDM(t.first))} ${t.first.slice(0, 4)}</option>`).join('') + '<option value="ozel">Özel gün (kendiniz girin)</option>';
  $tt('tt-tpl').closest('label').classList.toggle('hidden', !!h);
  if (h) {
    const ds = tatilSorted(h);
    ttEdit = { id: h.id, name: h.name, first: ds[0].date, n: ds.length, arefe: ds[0].label === 'Arefe' ? 1 : 0, modes: ds.map(x => x.mode), untils: ds.map(x => x.until || '12:00'), show: Number(h.show) || 7, msg: h.msg || '', msgEdited: !!h.msg && h.msg !== tatilMsg(h) };
  } else ttEdit = { id: '', name: '', first: tatilAddDays(getTodayString(), 1), n: 1, arefe: 0, modes: ['off'], untils: ['12:00'], show: 7, msg: '', msgEdited: false };
  $tt('tt-form-title').textContent = h ? 'Tatili düzenle' : 'Tatil ekle';
  tatilFillForm(); tatilShow('form'); tatilNote('');
  (h ? $tt('tt-name') : $tt('tt-tpl')).focus();
}
function tatilPickTpl() {
  const v = $tt('tt-tpl').value; if (!v) return;
  const t = v === 'ozel' ? { name: '', first: tatilAddDays(getTodayString(), 1), n: 1, arefe: 0, modes: ['off'] } : tatilTemplates()[+v];
  Object.assign(ttEdit, { name: t.name, first: t.first, n: t.n, arefe: t.arefe, modes: t.modes.slice(), untils: t.modes.map(() => '12:00'), msgEdited: false });
  tatilFillForm();
  if (v === 'ozel') $tt('tt-name').focus();
}
function tatilFillForm() {
  $tt('tt-name').value = ttEdit.name; $tt('tt-first').value = ttEdit.first; $tt('tt-n').value = String(ttEdit.n); $tt('tt-show').value = String(ttEdit.show);
  tatilRenderDays();
}
function tatilFormInput() {   // ad, ilk gün, gün sayısı, duyuru süresi değişti
  ttEdit.name = $tt('tt-name').value.trim(); ttEdit.show = +$tt('tt-show').value || 7;
  const first = $tt('tt-first').value, n = Math.min(9, Math.max(1, +$tt('tt-n').value || 1));
  if (/^\d{4}-\d{2}-\d{2}$/.test(first)) ttEdit.first = first;
  if (n !== ttEdit.n) {   // yeni günler "teslimat yok" ile eklenir
    ttEdit.modes = Array.from({ length: n }, (_, i) => ttEdit.modes[i] || 'off'); ttEdit.untils = Array.from({ length: n }, (_, i) => ttEdit.untils[i] || '12:00'); ttEdit.n = n;
  }
  tatilRenderDays();
}
function tatilMode(i, m) { ttEdit.modes[i] = m; tatilRenderDays(); }
function tatilUntil(i, v) { if (/^\d{2}:\d{2}$/.test(v)) { ttEdit.untils[i] = v; tatilAuto(); } }
function tatilBuild() {   // formdan kayıt (Firestore'a undefined gitmesin: until yalnız yarım günde)
  const labels = tatilLabels(ttEdit.n, ttEdit.arefe);
  const days = Array.from({ length: ttEdit.n }, (_, i) => Object.assign({ date: tatilAddDays(ttEdit.first, i), label: labels[i], mode: ttEdit.modes[i] }, ttEdit.modes[i] === 'half' ? { until: ttEdit.untils[i] } : {}));
  return { id: ttEdit.id || 'T' + Date.now().toString(36), name: ttEdit.name || 'Tatil', days, show: ttEdit.show, msg: '' };
}
function tatilRenderDays() {
  const h = tatilBuild(), M = [['off', 'Yok'], ['half', 'Yarım'], ['open', 'Var']];
  $tt('tt-days').innerHTML = h.days.map((x, i) => `<div class="tt-day"><div class="tt-dl"><b>${esc(tatilDM(x.date))} ${DAYS_SHORT[new Date(x.date + 'T12:00').getDay()]}</b>${x.label ? `<small>${esc(x.label)}</small>` : ''}</div>
    <div class="seg tt-seg" role="group" aria-label="${esc(tatilDM(x.date))} teslimat">${M.map(([m, t]) => `<button type="button" class="${x.mode === m ? 'on' : ''}" aria-pressed="${x.mode === m}" onclick="tatilMode(${i},'${m}')">${t}</button>`).join('')}</div>
    ${x.mode === 'half' ? `<label class="tt-until">Bu saate kadar verilen sipariş aynı gün teslim<input type="time" value="${esc(x.until)}" onchange="tatilUntil(${i},this.value)"></label>` : ''}</div>`).join('');
  tatilAuto();
}
function tatilAuto(force) {   // metin elle değiştirilmediyse (ya da "yeniden oluştur") baştan yazılır; önizleme güncellenir
  if (force) ttEdit.msgEdited = false;
  const h = tatilBuild();
  if (!ttEdit.msgEdited) $tt('tt-text').value = tatilMsg(h);
  tatilPreview();
}
function tatilTextInput() { ttEdit.msgEdited = true; tatilPreview(); }
function tatilPreview() {
  const h = tatilBuild(), sum = tatilSummary(h);
  $tt('tt-prev').innerHTML = sum ? `<p class="tt-pv-bar"><i class="fa-regular fa-calendar" aria-hidden="true"></i><span><b>${esc(h.name)}:</b> ${esc(sum)}</span></p><p class="tt-pv-msg">${esc($tt('tt-text').value)}</p>
    <div class="tt-pv-days">${tatilSorted(h).map(x => `<span class="tt-pd tt-pd-${x.mode}"><small>${DAYS_SHORT[new Date(x.date + 'T12:00').getDay()]}</small><b>${esc(tatilDM(x.date))}</b><em>${x.mode === 'off' ? 'Teslimat yok' : x.mode === 'half' ? 'Yarım gün' : 'Teslimat var'}</em></span>`).join('')}</div>`
    : '<p class="tt-empty">Teslimatı olmayan ya da yarım gün seçin; sitede o zaman duyurulur.</p>';
}
async function tatilWrite(change) {   // sunucudaki güncel listeye uygular (öbür telefonun değişikliği kaybolmaz); girişsizse yalnız telefona
  const sortF = l => l.slice().sort((a, b) => (tatilSorted(a)[0] || {}).date < (tatilSorted(b)[0] || {}).date ? -1 : 1);
  if (!tatilUser()) { setTatil(sortF(change(tatilFresh(getTatil())))); return false; }
  const list = await firebase.firestore().runTransaction(async tx => {
    const s = await tx.get(tatilDb()), next = sortF(change(tatilFresh(s.exists ? s.data().list : [])));
    tx.set(tatilDb(), { list: next, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    return next;
  });
  setTatil(list); return true;
}
async function tatilSave(ev) {
  ev.preventDefault(); tatilFormInput();
  const h = tatilBuild(); h.msg = $tt('tt-text').value.trim().slice(0, 600);
  if (!ttEdit.name) { tatilNote('Tatilin adını yazın (örn. Ramazan Bayramı).', 'err'); return $tt('tt-name').focus(); }
  if (!tatilClosed(h).length) return tatilNote('En az bir günü “Yok” ya da “Yarım” seçin.', 'err');
  if (!h.msg) h.msg = tatilMsg(h);
  const btn = $tt('tt-save'); btn.disabled = true;
  try {
    const online = await tatilWrite(l => l.filter(x => x.id !== h.id).concat(h));
    tatilShow('main'); renderTatilList(); applyFilters();
    tatilNote(online ? 'Kaydedildi, sitede yayınlandı ✓' : 'Telefona kaydedildi. Sitede duyurmak için bulut hesabına giriş yapın.', online ? 'ok' : 'err');
  } catch (e) { tatilNote('Kaydedilemedi (internet bağlantısını kontrol edin): ' + e.message, 'err'); }
  btn.disabled = false;
}
async function tatilDelete(id) {
  const h = getTatil().find(x => x.id === id); if (!h || !confirm(`${h.name} silinsin mi? Sitedeki duyuru da kalkar.`)) return;
  try { await tatilWrite(l => l.filter(x => x.id !== id)); renderTatilList(); applyFilters(); tatilNote('Silindi.'); }
  catch (e) { tatilNote('Silinemedi: ' + e.message, 'err'); }
}

// ---------- Müşterilere WhatsApp duyurusu (telefonu kayıtlı, son 3 ayda alım/sipariş yapan ya da elle eklenen cariler) ----------
let ttAnn = null, ttAudience = [];
function tatilAudience() {
  const phones = getPhones(), since = tatilAddDays(getTodayString(), -90), seen = {}, tel = {};
  sales.forEach(s => { const n = (s.customer || '').trim(); if (n && s.date >= since) seen[fk(n)] = seen[fk(n)] || n; });
  orders.forEach(o => { const n = (o.customer || o.business || '').trim(); if (!n) return; if (o.phone) tel[fk(n)] = o.phone; if (o.date >= since) seen[fk(n)] = seen[fk(n)] || n; });
  Object.values(getCust()).forEach(c => { if (c.name && ((c.days || []).length || c.added)) seen[fk(c.name)] = seen[fk(c.name)] || c.name; });
  return Object.entries(seen).map(([key, name]) => ({ key, name, tel: waPhone(phones[key]) || waPhone(tel[key]) }))
    .filter(x => x.tel && custType(x.name) !== 'tedarikci').sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}
function tatilWaText(h, name) {   // pazarcıya işletme/site adı yok
  const mk = isMarket(name), biz = mk ? '' : getBiz();
  return [biz ? '*' + biz + '*' : '', `Merhaba ${name},`, h.msg || tatilMsg(h), mk ? '' : 'Sipariş: ' + SITE_URL + '/siparis'].filter(Boolean).join('\n\n');
}
const tatilSent = id => { try { return JSON.parse(localStorage.getItem('tp_tatil_sent_' + id) || '{}') || {}; } catch (e) { return {}; } };
function openTatilAnnounce(id) {
  ttAnn = id;
  if (document.getElementById('tatil-modal').style.display !== 'flex') { tatilNote(''); openModal('tatil-modal'); }
  tatilShow('ann'); renderTatilAnnounce();
}
function renderTatilAnnounce() {
  const h = getTatil().find(x => x.id === ttAnn); if (!h) return tatilShow('main');
  const sent = tatilSent(h.id); ttAudience = tatilAudience();
  const next = ttAudience.findIndex(x => !sent[x.key]);
  $tt('tt-ann-title').textContent = h.name + ' duyurusu';
  $tt('tt-ann-text').textContent = h.msg || tatilMsg(h);
  $tt('tt-ann-sum').textContent = ttAudience.length ? `${ttAudience.filter(x => sent[x.key]).length} / ${ttAudience.length} gönderildi` : '';
  $tt('tt-ann-list').innerHTML = ttAudience.map((x, i) => `<div class="due-row${i === next ? ' me-next' : ''}"><div><b>${esc(x.name)}${custChip(x.name)}</b></div>
    <button type="button" class="or-btn ${sent[x.key] ? '' : 'or-btn-wa'}" onclick="sendTatil(${i})">${sent[x.key] ? '✓ Tekrar' : '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Gönder'}</button></div>`).join('')
    || '<p class="tt-empty">Telefonu kayıtlı, son 3 ayda alım yapan müşteri yok.</p>';
}
function sendTatil(i) {
  const h = getTatil().find(x => x.id === ttAnn), x = ttAudience[i]; if (!h || !x) return;
  openWhatsApp(x.tel, tatilWaText(h, x.name));
  const sent = tatilSent(h.id); sent[x.key] = 1;
  try { localStorage.setItem('tp_tatil_sent_' + h.id, JSON.stringify(sent)); } catch (e) {}
  renderTatilAnnounce(); renderTodayCard(orders.filter(orderOpen));
}
async function tatilCopy() {   // WhatsApp durumu / toplu yayın listesi için
  const h = getTatil().find(x => x.id === ttAnn); if (!h) return;
  try { await navigator.clipboard.writeText(h.msg || tatilMsg(h)); tatilNote('Metin kopyalandı ✓', 'ok'); } catch (e) { tatilNote('Kopyalanamadı; metni basılı tutup kopyalayın.', 'err'); }
}

// ---------- "Bugün yapılacaklar" satırları ----------
function tatilAlerts(today = getTodayString()) {
  const out = [], t1 = tatilDay(today), t2 = tatilDay(tatilAddDays(today, 1));
  if (t1 && t1.mode === 'off') out.push({ icon: 'fa-calendar-xmark', text: `Bugün teslimat yok: ${t1.name}`, go: 'openHolidays()' });
  if (t2 && t2.mode === 'off') out.push({ icon: 'fa-calendar-xmark', text: `Yarın teslimat yok: ${t2.name}`, go: 'openHolidays()' });
  else if (t2 && t2.mode === 'half') out.push({ icon: 'fa-calendar-day', text: `Yarın yarım gün (${t2.name}): saat ${saatEki(t2.until || '12:00')} kadar verilen sipariş aynı gün`, go: 'openHolidays()' });
  getTatil().forEach(h => {   // duyuru zamanı: sitede görünmeye başladı, tatil henüz başlamadı
    const c = tatilClosed(h); if (!c.length || today < tatilAddDays(c[0].date, -(Number(h.show) || 7)) || today >= c[0].date) return;
    const sent = tatilSent(h.id), left = tatilAudience().filter(x => !sent[x.key]).length;
    if (left) out.push({ icon: 'fa-bullhorn', text: `${h.name} duyurusunu müşterilere gönderin`, n: left, go: `openTatilAnnounce('${esc(h.id)}')` });
  });
  return out;
}
