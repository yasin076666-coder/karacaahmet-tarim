// ================= DÜZENLİ ÖDEMELER (Gider sekmesi) =================
// Kira, aidat, taksit gibi her ay ödenen tutarlar. Gider kendiliğinden yazılmaz: "Öde" gider formunu dolu açar, kullanıcı kaydeder
// (ödenmeyen para kasadan çıkmış görünmez, iki telefon aynı ödemeyi iki kez yazmaz). O ay kategorisinde gider varsa ödendi sayılır.
let regEdit = null;

// Bu düzenli ödemeye sayılan gider: aynı kategoride ve açıklamasında ödemenin adı geçen ("Öde" böyle yazar);
// ev/birikim kategorisini yalnız bu ödeme kullanıyorsa açıklama aranmaz (elle girilen Eminevim taksiti de sayılır)
function regOf(r, e) {
  return e.category === r.cat && (fk(e.desc).includes(fk(r.name)) || (HOME_CATS.has(r.cat) && !regs.some(x => x.id !== r.id && x.cat === r.cat)));
}
// Bu ayki durum: ödenen, kalan, son ödeme tarihi; due = son gün (gün yazılmadıysa ay sonu), d = bugün ayın kaçı
function regMonth(r, today = getTodayString()) {
  const m = today.slice(0, 7), hits = expenses.filter(e => e.date.slice(0, 7) === m && regOf(r, e));
  const paid = round2(hits.reduce((a, e) => a + e.amount, 0)), last = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
  return { paid, left: round2(Math.max(0, r.amount - paid)), on: hits.map(e => e.date).sort().pop() || '', due: Math.min(r.day || last, last), d: +today.slice(8, 10), mon: MONTHS[+m.slice(5, 7) - 1] };
}
// Taksit planı: uygulamadan önce ödenen + uygulamadaki tüm ödemeleri
function regPlan(r) {
  const paid = round2((r.before || 0) + expenses.filter(e => regOf(r, e)).reduce((a, e) => a + e.amount, 0)), left = round2(Math.max(0, r.total - paid));
  return { paid, left, pct: Math.min(100, paid / r.total * 100), n: r.amount > 0 ? Math.ceil(left / r.amount - 1e-9) : 0 };
}
function regStatus(r, s) {
  if (s.left <= 0.005) return `Ödendi · ${formatDate(s.on)}`;
  if (s.paid > 0.005) return `${formatMoney(s.paid)} ödendi · kalan ${formatMoney(s.left)}`;
  if (!r.day) return 'Bu ay ödenmedi';
  if (s.d > s.due) return `Gecikti · son gün ${s.due} ${s.mon}`;
  return s.d === s.due ? 'Bugün son gün' : `Son gün ${s.due} ${s.mon} · ${s.due - s.d} gün kaldı`;
}
function renderRegs() {
  const box = document.getElementById('rg-list'); if (!box) return;
  const t = getTodayString(); let tot = 0, left = 0;
  box.innerHTML = regs.length ? regs.map(r => {
    const s = regMonth(r, t), done = s.left <= 0.005, late = !done && r.day && s.d > s.due, id = esc(r.id);
    tot += r.amount; left += s.left;
    let plan = '';
    if (r.total) {
      const p = regPlan(r);
      plan = `<div class="rg-pb"><div class="rg-bar" role="progressbar" aria-label="${esc(r.name)} ödenen" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p.pct)}"><i style="width:${p.pct.toFixed(1)}%"></i></div>`
        + `<div class="rg-pl"><span>Ödenen <b>${formatMoney(p.paid)}</b></span><span>%${Math.round(p.pct)}</span><span>Kalan <b>${formatMoney(p.left)}</b></span></div>`
        + `<small>${p.left > 0.005 ? `${p.n} taksit kaldı` : 'Tamamı ödendi'}${r.fee ? ` · organizasyon ücreti ${formatMoney(r.fee)} ödendi` : ''}</small></div>`;
    }
    return `<div class="rg-row${done ? ' rg-done' : late ? ' rg-late' : ''}"><button type="button" class="rg-main" onclick="openReg('${id}')"><span class="rg-t"><b>${esc(r.name)}</b><small>${esc(regStatus(r, s))}</small></span><b class="rg-amt">${formatMoney(r.amount)}</b></button>`
      + (done ? '<span class="rg-ok" role="img" aria-label="Bu ay ödendi"><i class="fa-solid fa-check" aria-hidden="true"></i></span>' : `<button type="button" class="pn-btn pn-btn-main rg-pay" onclick="payReg('${id}')">Öde</button>`)
      + plan + '</div>';
  }).join('') : '<p class="pn-empty">Kira, aidat, taksit gibi her ay ödediğiniz tutarları ekleyin; her ay ödenip ödenmediği burada görünür.</p><button type="button" class="pn-btn pn-btn-main rg-first" onclick="openReg()"><i class="fa-solid fa-plus" aria-hidden="true"></i>Düzenli ödeme ekle</button>';
  const mon = MONTHS[+t.slice(5, 7) - 1];
  document.getElementById('rg-sub').textContent = !regs.length ? 'Her ay ödenen kira, aidat, taksit' : left > 0.005 ? `${mon} · ${formatMoney(tot)} · kalan ${formatMoney(left)}` : `${mon} · hepsi ödendi`;
}
// "Öde": gider formu bu ödemeyle dolu açılır (kalan tutar, kategori, ad, ödeme şekli); kullanıcı tarihi/tutarı düzeltip kaydeder
function payReg(id) {
  const r = regs.find(x => x.id === id); if (!r) return;
  const s = regMonth(r), sel = document.getElementById('expense-category');
  openModal('expense-modal');
  setModalTexts('expense', r.name + ' ödemesi', 'Ödemeyi kaydet');
  if (![...sel.options].some(o => o.value === r.cat)) sel.add(new Option(r.cat, r.cat));
  sel.value = r.cat;
  document.getElementById('expense-amount').value = s.left > 0.005 ? s.left : r.amount;
  document.getElementById('expense-desc').value = r.name;
  setExpMethod(r.method);
}
function openReg(id) {
  const r = regs.find(x => x.id === id) || null, $ = k => document.getElementById('rg-' + k);
  regEdit = r ? r.id : null;
  $('cat').innerHTML = document.getElementById('expense-category').innerHTML;   // gider formuyla aynı kategoriler
  if (r && ![...$('cat').options].some(o => o.value === r.cat)) $('cat').add(new Option(r.cat, r.cat));
  $('mtitle').textContent = r ? r.name : 'Düzenli ödeme ekle';
  $('name').value = r ? r.name : ''; $('amount').value = r ? r.amount : ''; $('day').value = r && r.day || '';
  $('cat').value = r ? r.cat : 'Diğer'; $('method').value = r ? r.method : 'cash';
  ['total', 'before', 'fee'].forEach(k => { $(k).value = r && r[k] || ''; });
  $('plan').open = !!(r && (r.total || r.before || r.fee));
  $('del').classList.toggle('hidden', !r);
  openModal('reg-modal');
  if (!r) $('name').focus();
}
function saveReg(ev) {
  ev.preventDefault();
  const $ = k => document.getElementById('rg-' + k), v = k => round2(num($(k).value)), name = $('name').value.trim();
  if (!name) return alert('Ödemenin adını yazın.');
  if (!(v('amount') > 0)) return alert('Aylık tutarı yazın.');
  if (v('total') && v('before') > v('total')) return alert('Bugüne kadar ödenen, toplam tutardan büyük olamaz.');
  if (regs.some(x => x.id !== regEdit && fk(x.name) === fk(name))) return alert('Bu adla bir düzenli ödeme zaten var.');
  const r = normReg({ id: regEdit || newId('R'), name, amount: v('amount'), cat: $('cat').value, method: $('method').value, day: v('day'), total: v('total'), before: v('before'), fee: v('fee') });
  if (regEdit) regs = regs.map(x => x.id === regEdit ? r : x); else regs.push(r);
  saveAll(); closeModal('reg-modal'); applyFilters();
}
function deleteReg() {
  if (!regEdit || !confirm('Bu düzenli ödeme silinsin mi? Girilmiş giderler silinmez.')) return;
  regs = regs.filter(x => x.id !== regEdit); saveAll(); closeModal('reg-modal'); applyFilters();
}
// Bugün yapılacaklar: ödenmemiş düzenli ödeme son günden 2 gün önce başlar (gün yazılmadıysa ay sonuna 2 gün kala)
function regAlerts(today = getTodayString()) {
  return regs.map(r => ({ r, s: regMonth(r, today) })).filter(({ s }) => s.left > 0.005 && s.d >= s.due - 2)
    .map(({ r, s }) => ({ late: s.d > s.due, text: `${r.name} ${formatMoney(s.left)} · ${s.d > s.due ? `gecikti (son gün ${s.due} ${s.mon})` : s.d === s.due ? 'bugün son gün' : r.day ? `son gün ${s.due} ${s.mon}` : 'bu ay ödenmedi'}` }));
}
