// ================= KASA (NAKİT + BANKA) =================
let cashSign = 1;
// Nakit girişleri: müşteri tahsilatları + kasa girişleri.
// Nakit çıkışlar: tedarikçi ödemeleri, nakit giderler, kart borcu ödemeleri, kasa çıkışları.
// bank: banka/IBAN hareketi (ödemede via:'banka', giderde method:'bank', kasa hareketinde via:'banka'); ayrı toplanır.
function cashRows() {
  const t = getTodayString(), r = [];
  sales.forEach(s => s.payments.filter(p => p.kind !== 'kesinti').forEach(p => r.push({ date: p.date, g: 'tah', label: 'Tahsilat: ' + s.customer, amount: p.amount, bank: p.via === 'banka' })));
  purchases.forEach(x => x.payments.forEach(p => r.push({ date: p.date, g: 'alis', label: 'Ödeme: ' + x.supplier, amount: -p.amount, bank: p.via === 'banka' })));
  expenses.filter(e => e.method !== 'card').forEach(e => r.push({ date: e.date, g: 'gider', label: 'Gider: ' + e.category + (e.desc ? ' - ' + e.desc : ''), amount: -e.amount, bank: e.method === 'bank' }));
  cardPays.filter(p => !p.refund).forEach(p => r.push({ date: p.date, g: 'kart', label: 'Kart ödemesi: ' + cardName(p.cardId), amount: -p.amount, bank: p.via === 'banka' }));
  cashMoves.forEach(m => r.push({ date: m.date, g: m.amount >= 0 ? 'giris' : 'cikis', label: m.note || (m.amount >= 0 ? 'Kasa girişi' : 'Kasa çıkışı'), amount: m.amount, del: m.id, bank: m.via === 'banka' }));
  return r.filter(x => x.date <= t).sort((a, b) => b.date.localeCompare(a.date));
}
function renderCash() {
  const all = cashRows(), rows = all.filter(x => !x.bank), total = round2(rows.reduce((a, x) => a + x.amount, 0));
  document.getElementById('cash-bank').textContent = 'Bankada: ' + formatMoney(bankTotal(all));
  const el = document.getElementById('cash-total');
  el.textContent = formatMoney(total);
  el.className = 'text-[40px] leading-tight font-semibold tracking-tight ' + (total < 0 ? 'text-rose-300' : 'text-white');
  document.getElementById('cash-hint').textContent = !cashMoves.length ? 'Başlangıç nakdini "+ Giriş" ile ekle.' : (total < 0 ? 'Kasa eksiye düştü, giriş eksik olabilir.' : '');
  const G = [['tah', '+ Müşteri tahsilatları'], ['giris', '+ Kasa girişleri'], ['alis', '− Tedarikçi ödemeleri'], ['gider', '− Nakit giderler'], ['kart', '− Kart borcu ödemeleri'], ['cikis', '− Kasa çıkışları']];
  const sum = g => round2(rows.filter(x => x.g === g).reduce((a, x) => a + x.amount, 0));
  document.getElementById('cash-detail').innerHTML =
    '<div class="space-y-1">' + G.map(([g, l]) => `<div class="flex justify-between text-slate-300"><span>${l}</span><span class="font-semibold">${formatMoney(Math.abs(sum(g)))}</span></div>`).join('') + '</div>' +
    '<div class="pt-2 border-t border-slate-700 space-y-1">' + (all.slice(0, 30).map(x => `<div class="flex justify-between gap-2"><div class="min-w-0"><span class="text-[10px] text-slate-400">${formatDate(x.date)}</span> <span class="text-slate-300 break-words">${x.bank ? 'Banka: ' : ''}${esc(x.label)}</span></div><div class="shrink-0 flex gap-1"><span class="font-bold ${x.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${x.amount >= 0 ? '+' : '-'}${formatMoney(Math.abs(x.amount))}</span>${x.del ? `<button onclick="delCash('${esc(x.del)}')" class="text-slate-500 px-1">×</button>` : ''}</div></div>`).join('') || '<span class="text-slate-500">Henüz hareket yok.</span>') + '</div>' +
    (all.length > 30 ? '<p class="text-[10px] text-slate-500">Son 30 hareket gösteriliyor.</p>' : '');
}
function openCashModal(sign) {
  cashSign = sign;
  document.getElementById('cash-modal-title').textContent = sign > 0 ? '💵 Kasaya Para Girişi' : '💸 Kasadan Para Çıkışı';
  document.getElementById('cash-amount').value = '';
  document.getElementById('cash-note').value = '';
  document.getElementById('cash-bank-cb').checked = false;
  document.getElementById('cash-date').value = getTodayString();
  document.getElementById('cash-modal').style.display = 'flex';
}
function saveCash() {
  const amt = parseFloat(document.getElementById('cash-amount').value);
  if (!(amt > 0)) return alert('Geçerli bir tutar girin.');
  cashMoves.unshift({ id: newId('M'), date: validDate(document.getElementById('cash-date').value), amount: cashSign * round2(amt), note: document.getElementById('cash-note').value.trim(), ...(document.getElementById('cash-bank-cb').checked ? { via: 'banka' } : {}) });
  saveAll(); closeModal('cash-modal'); applyFilters();
}
function delCash(id) {
  if (!confirm('Bu kasa hareketi silinsin mi?')) return;
  const m = cashMoves.find(x => x.id === id); if (m) toTrash('cashMoves', m, `Kasa · ${m.note || 'hareket'} · ${formatMoney(m.amount)}`);
  cashMoves = cashMoves.filter(m => m.id !== id); saveAll(); applyFilters();
}
// Çevrimdışı kullanım için Service Worker (sw.js aynı klasörde olmalı)
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
}
// ================= ARŞİVLEME =================
document.getElementById('archive-date').value = (new Date().getFullYear() - 1) + '-12-31';
async function archiveRecords() {
  const cut = document.getElementById('archive-date').value;
  if (!cut || cut > getTodayString()) return alert('Bugüne kadar bir tarih seçin.');
  // Sadece borcu kalmamış ve tüm ödemeleri seçilen tarihe kadar yapılmış kayıtlar
  const settled = r => r.date <= cut && (r.paid || 0) >= r.total - 0.005 && r.payments.every(p => p.date <= cut);
  const aS = sales.filter(settled), aP = purchases.filter(settled);
  const aE = expenses.filter(e => e.method !== 'card' && e.date <= cut);
  if (!aS.length && !aP.length && !aE.length) return alert('Bu tarihe kadar arşivlenecek kayıt yok.');
  // Kasadaki nakit değişmesin diye çıkarılan kayıtların net nakit etkisi "Devir" olarak yazılır
  const pv = (r, b) => cashPay(r.payments.filter(p => (p.via === 'banka') === b));
  const netOf = b => round2(aS.reduce((a, r) => a + pv(r, b), 0) - aP.reduce((a, r) => a + pv(r, b), 0) - aE.filter(e => (e.method === 'bank') === b).reduce((a, e) => a + e.amount, 0));
  const net = netOf(false), netB = netOf(true);
  if (!confirm(`${formatDate(cut)} tarihine kadar ${aS.length} satış, ${aP.length} alış ve ${aE.length} nakit gider arşivlenecek. Kasaya "Devir" olarak ${formatMoney(net)}${netB ? ', bankaya ' + formatMoney(netB) : ''} yazılacak. Önce tam yedek indirilecek. Devam edilsin mi?`)) return;
  await exportData();
  if (!confirm('Yedek dosyası indi mi? İndiyse "Tamam"a basın; kayıtlar programdan çıkarılacak.')) return;
  sales = sales.filter(r => !aS.includes(r));
  purchases = purchases.filter(r => !aP.includes(r));
  expenses = expenses.filter(e => !aE.includes(e));
  // Taksit planlı düzenli ödemenin arşivlenen ödemeleri "önceden ödenen"e eklenir: ilerleme geri düşmesin
  regs.filter(r => r.total).forEach(r => { const a = round2(aE.filter(e => regOf(r, e)).reduce((s, e) => s + e.amount, 0)); if (a) r.before = round2((r.before || 0) + a); });
  if (net !== 0) cashMoves.unshift({ id: newId('M'), date: cut, amount: net, note: `Devir (${formatDate(cut)} öncesi arşivlendi)` });
  if (netB !== 0) cashMoves.unshift({ id: newId('M'), date: cut, amount: netB, note: `Banka devir (${formatDate(cut)} öncesi arşivlendi)`, via: 'banka' });
  saveAll(); applyFilters();
  alert(`Arşivlendi: ${aS.length} satış, ${aP.length} alış, ${aE.length} gider. Yedek dosyanı sakla.`);
}

const bankTotal = rows => round2(rows.filter(x => x.bank).reduce((a, x) => a + x.amount, 0));
const cashTotal = () => round2(cashRows().filter(x => !x.bank).reduce((a, x) => a + x.amount, 0));
// Nakdi bankaya yatırma: nakitten çıkış + bankaya giriş (pencere: tutar, tarih, kasa/banka önizlemesi)
function bankDeposit() {
  document.getElementById('bd-amt').value = '';
  document.getElementById('bd-date').value = getTodayString();
  bankPreview(); openModal('bank-modal');
  document.getElementById('bd-amt').focus();   // dokunuşun içinde: iPhone'da klavye hemen açılır
}
function bankPreview() {
  const cash = cashTotal(), bank = bankTotal(cashRows()), amt = round2(num(document.getElementById('bd-amt').value)), on = amt > 0;
  const row = (t, now, sign, cls) => `<li class="bp-r ${on ? cls : ''}"><div class="bp-rt"><b>${t}</b>${on ? `<small>şimdi ${formatMoney(now)}</small>` : ''}</div>`
    + `<div class="bp-rv"><b>${formatMoney(on ? round2(now + sign * amt) : now)}</b>${on ? `<em>${sign > 0 ? '+' : '−'} ${formatMoney(amt)}</em>` : ''}</div></li>`;
  document.getElementById('bd-plan-l').textContent = on ? 'Yatırınca' : 'Şu an';
  document.getElementById('bd-plan').innerHTML = row('Kasada nakit', cash, -1, '') + row('Bankada', bank, 1, 'bp-in');
  document.getElementById('bd-quick').innerHTML = cash > 0 ? `<button type="button" onclick="bankFill(${cash})"><small>Kasadaki tamamı</small><b>${formatMoney(cash)}</b></button>` : '';
  const over = document.getElementById('bd-over');
  over.hidden = !(amt > cash + 0.005);
  over.textContent = `Kasada ${formatMoney(cash)} nakit görünüyor; bu tutarla kasa eksiye düşer.`;
  const b = document.getElementById('bd-save');
  b.disabled = !on; b.textContent = on ? formatMoney(amt) + ' bankaya yatır' : 'Önce tutarı yazın';
}
function bankFill(v) { document.getElementById('bd-amt').value = v; bankPreview(); }
function saveBankDeposit() {
  const amt = round2(num(document.getElementById('bd-amt').value)); if (!(amt > 0)) return;
  const d = validDate(document.getElementById('bd-date').value);
  cashMoves.unshift({ id: newId('M'), date: d, amount: -amt, note: 'Bankaya yatırıldı' }, { id: newId('M'), date: d, amount: amt, note: 'Nakitten yatırıldı', via: 'banka' });
  saveAll(); closeModal('bank-modal'); applyFilters();
}
// ===== Gün sonu sayım: beklenen nakit ile sayılan karşılaştırılır, fark gider ya da kasa farkı olarak kapatılır =====
function openCount() { document.getElementById('count-real').value = ''; renderCount(); openModal('count-modal'); }
function renderCount() {
  const exp = cashTotal(), v = document.getElementById('count-real').value, real = round2(num(v)), diff = round2(real - exp);
  document.getElementById('count-expected').textContent = formatMoney(exp);
  const el = document.getElementById('count-diff'), act = document.getElementById('count-actions');
  if (v === '') { el.textContent = ''; act.innerHTML = ''; return; }
  const b = (fn, t, cls) => `<button type="button" onclick="${fn}" class="py-2.5 rounded-xl font-bold ${cls}">${t}</button>`;
  if (Math.abs(diff) < 0.005) { el.innerHTML = '<span class="text-emerald-700">✓ Kasa tuttu.</span>'; act.innerHTML = b("closeModal('count-modal')", 'Tamam', 'nc-save'); return; }
  el.innerHTML = diff < 0 ? `<span class="text-rose-700">${formatMoney(-diff)} eksik</span> <span class="text-slate-500 font-normal">— yazılmayan bir masraf ya da ödeme olabilir.</span>`
    : `<span class="text-amber-700">${formatMoney(diff)} fazla</span> <span class="text-slate-500 font-normal">— yazılmayan bir tahsilat olabilir.</span>`;
  act.innerHTML = (diff < 0 ? b(`countExpense(${-diff})`, 'Unutulan gider olarak ekle', 'nc-save') : '')
    + b(`countFix(${diff})`, 'Kasa farkı olarak kapat', 'bg-slate-100 text-slate-800');
}
function countExpense(amt) {
  closeModal('count-modal'); openModal('expense-modal');
  document.getElementById('expense-amount').value = round2(amt);
  document.getElementById('expense-desc').value = 'Gün sonu sayımında fark edildi';
}
function countFix(diff) {
  cashMoves.unshift({ id: newId('M'), date: getTodayString(), amount: round2(diff), note: 'Gün sonu sayım farkı' });
  saveAll(); closeModal('count-modal'); applyFilters();
}
