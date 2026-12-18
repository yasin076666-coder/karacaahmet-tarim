// ================= KARTLAR & CARİ EKSTRE =================
let expMethod = 'cash', editingCard = null, cardPayId = null, stmtCtx = null, stmtRowsCur = [];
const partyNames = { customer: [], supplier: [] }, partyBal = { customer: [], supplier: [] };
const STMT_L = { customer: ['Satış', 'Tahsilat', 'Kalan Alacak'], supplier: ['Alış', 'Ödeme', 'Toplam Borç'], card: ['Harcama', 'Ödeme', 'Kart Borcu'] };

function cardName(id) { const c = cards.find(x => x.id === id); return c ? c.name : 'Silinmiş kart'; }
function cardCharges(id, future) {
  const t = getTodayString();
  return round2(expenses.filter(e => e.method === 'card' && e.cardId === id)
    .reduce((a, e) => a + expEntries(e).filter(x => future ? x.date > t : x.date <= t).reduce((b, x) => b + x.amount, 0), 0));
}
function cardBal(id) {
  return round2(cardCharges(id, false) - cardPays.filter(p => p.cardId === id).reduce((a, p) => a + p.amount, 0));
}
function nextDue(c) {
  const t = new Date(), t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const mk = (y, m) => new Date(y, m, Math.min(c.dueDay, new Date(y, m + 1, 0).getDate()));
  let d = mk(t.getFullYear(), t.getMonth());
  if (d < t0) d = mk(t.getFullYear(), t.getMonth() + 1);
  return { date: d, days: Math.round((d - t0) / 86400000) };
}
function setExpMethod(m) {
  expMethod = m;
  document.getElementById('exp-card-wrap').classList.toggle('hidden', m !== 'card');
  ['cash', 'bank', 'card'].forEach(k => {
    const b = document.getElementById('exp-m-' + k), on = k === m;
    b.classList.toggle('bg-white', on); b.classList.toggle('shadow-sm', on);
    b.classList.toggle('text-slate-900', on); b.classList.toggle('text-slate-600', !on);
  });
}
function fillCardSelect(sel) {
  const el = document.getElementById('expense-card');
  el.innerHTML = cards.length ? cards.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')
    : '<option value="">Kart yok - "+ Kart" ile ekleyin</option>';
  if (sel) el.value = sel;
}
function openCardModal(id) {
  editingCard = id || null;
  const c = cards.find(x => x.id === id);
  document.getElementById('card-name').value = c ? c.name : '';
  document.getElementById('card-due').value = c ? c.dueDay : '';
  document.getElementById('card-cut').value = c && c.cutDay ? c.cutDay : '';
  document.getElementById('card-limit').value = c && c.limit ? c.limit : '';
  document.getElementById('card-minpct').value = c && c.minPct ? c.minPct : '';
  document.getElementById('card-fee').value = c && c.feeMonth ? c.feeMonth : '';
  document.getElementById('card-modal-title').textContent = c ? 'Kartı Düzenle' : 'Yeni Kart Ekle';
  document.getElementById('card-modal').style.display = 'flex';
}
function saveCard() {
  const name = document.getElementById('card-name').value.trim();
  const due = Math.round(parseFloat(document.getElementById('card-due').value));
  if (!name) return alert('Kart adını girin.');
  if (!(due >= 1 && due <= 31)) return alert('Son ödeme gününü 1-31 arası girin.');
  const cut = Math.round(num(document.getElementById('card-cut').value)), lim = round2(num(document.getElementById('card-limit').value));
  if (cut && !(cut >= 1 && cut <= 31)) return alert('Hesap kesim gününü 1-31 arası girin.');
  const mp = round2(num(document.getElementById('card-minpct').value)), fee = Math.round(num(document.getElementById('card-fee').value));
  if (mp && !(mp > 0 && mp <= 100)) return alert('Asgari ödeme oranını 1-100 arası girin.');
  const extra = c => { if (cut) c.cutDay = cut; else delete c.cutDay; if (lim > 0) c.limit = lim; else delete c.limit; if (mp) c.minPct = mp; else delete c.minPct; if (fee) c.feeMonth = fee; else delete c.feeMonth; };
  const cur = document.getElementById('expense-card').value;
  let id = editingCard;
  if (id) { const c = cards.find(x => x.id === id); c.name = name; c.dueDay = due; extra(c); fillCardSelect(cur); }
  else { id = newId('C'); const c = { id, name, dueDay: due }; extra(c); cards.push(c); fillCardSelect(id); }
  saveAll(); closeModal('card-modal'); applyFilters();
}
function deleteCard(id) {
  if (expenses.some(e => e.cardId === id) || cardPays.some(p => p.cardId === id)) return alert('Hareketi olan kart silinemez.');
  if (!confirm('Kart silinsin mi?')) return;
  cards = cards.filter(c => c.id !== id); saveAll(); applyFilters();
}
let cardRefund = false, cardPayEdit = null;
function openCardPay(id, refund, edit) {   // edit: düzenlenen ödeme kaydı (ekstreden)
  cardPayId = id; cardRefund = !!refund; cardPayEdit = edit ? edit.id : null;
  document.getElementById('cp-title').textContent = edit ? (refund ? 'Kart İadesini Düzenle' : 'Kart Ödemesini Düzenle') : refund ? 'Karta İade Ekle' : 'Kart Borcu Öde';
  document.getElementById('cp-refund-info').style.display = refund ? '' : 'none';
  document.querySelectorAll('.cp-payonly').forEach(x => { x.style.display = refund ? 'none' : ''; });
  document.getElementById('cp-name').textContent = cardName(id);
  document.getElementById('cp-debt').textContent = formatMoney(cardBal(id));
  const c = cards.find(x => x.id === id), sd = cardStmtDebt(c);
  document.getElementById('cp-stmt-row').style.display = sd === null ? 'none' : 'flex';
  if (sd !== null) document.getElementById('cp-stmt').textContent = formatMoney(sd);
  document.getElementById('cp-amount').value = edit ? edit.amount : '';   // hazır tutar yazılmaz: borç rakamı sanılıp ödenen tutar nota yazılıyordu (düğmeler doldurur)
  document.getElementById('cp-note').value = edit ? edit.note : ''; document.getElementById('cp-bank').checked = !!edit && edit.via === 'banka';
  if (edit) document.getElementById('cp-all').style.display = 'none';   // düzenlerken borç bu ödemeyle hesaplı: hazır tutarlar yanlış olurdu
  const q = (t, fn) => `<button type="button" onclick="${fn}" class="px-2 py-1 rounded-lg bg-violet-50 text-violet-800 font-semibold">${t}</button>`;
  document.getElementById('cp-quick').innerHTML = edit ? '' : (sd !== null && sd > 0.005 ? q('Ekstre borcu', "cpFill('stmt')") + q('Asgari', "cpFill('min')") : '') + q('Not: Asgari ödendi', "cpNote('Asgari ödendi')") + q('Not: Tamamı kapatıldı', "cpNote('Tamamı kapatıldı')");
  document.getElementById('cp-date').value = edit ? edit.date : getTodayString();
  document.getElementById('cardpay-modal').style.display = 'flex';
  document.getElementById('cp-amount').focus();
}
function saveCardPay() {
  const amt = parseFloat(document.getElementById('cp-amount').value);
  if (!(amt > 0)) return alert('Geçerli bir tutar girin.');
  const rec = { id: cardPayEdit || newId('CP'), cardId: cardPayId, date: validDate(document.getElementById('cp-date').value), amount: round2(amt), note: document.getElementById('cp-note').value.trim(), ...(cardRefund ? { refund: 1 } : document.getElementById('cp-bank').checked ? { via: 'banka' } : {}) };
  if (cardPayEdit) cardPays = cardPays.map(p => p.id === cardPayEdit ? rec : p); else cardPays.push(rec);
  saveAll(); closeModal('cardpay-modal'); applyFilters();
}

function renderExtras(fExp, fSal, fPur) {
  const q = document.getElementById('filter-search').value.trim().toLowerCase();
  const ent = [];
  expenses.forEach(e => {
    if (q && !(e.category.toLowerCase().includes(q) || (e.desc || '').toLowerCase().includes(q))) return;
    expEntries(e).forEach(x => { if (dateFilterPass(x.date)) ent.push({ e, amount: x.amount }); });
  });
  const expTotal = ent.reduce((a, x) => a + x.amount, 0);
  // Net kâr tek yerde: taksitli giderler + kesinti (tahsilat tarihine göre) + hediye maliyeti (satış tarihine göre)
  const disc = round2(sales.flatMap(discountsOf).filter(x => dateFilterPass(x.date)).reduce((a, x) => a + x.amount, 0));
  const gifts = round2(fSal.reduce((a, s) => a + giftCost(s), 0));
  const sTot = fSal.reduce((a, x) => a + x.total, 0), net = round2(sTot - fPur.reduce((a, x) => a + x.total, 0) - expTotal - disc - gifts);
  document.getElementById('stat-expenses').textContent = formatMoney(expTotal);
  document.getElementById('stat-expenses').parentElement.classList.toggle('ds-z', !expTotal);
  document.getElementById('stat-discounts').textContent = formatMoney(disc);
  document.getElementById('stat-gifts').textContent = formatMoney(gifts);
  document.getElementById('ds-disc').hidden = !disc; document.getElementById('ds-gift').hidden = !gifts; // sıfırsa satır gizli
  document.getElementById('stat-net-profit').textContent = (net >= 0 ? '+' : '−') + formatMoney(Math.abs(net));
  document.getElementById('ds-net').classList.toggle('neg', net < 0);
  document.getElementById('ds-margin').textContent = sTot > 0 ? `Kâr marjı %${net < 0 ? '−' : ''}${Math.abs(Math.round(net / sTot * 100))}` : '';
  document.getElementById('stat-card-debt').textContent = formatMoney(cards.reduce((a, c) => a + Math.max(0, cardBal(c.id)), 0));
  renderCardsSum();
  const alerts = cardAlerts();
  document.getElementById('cards-list').innerHTML = cards.length ? cards.slice().sort((a, b) => nextDue(a).days - nextDue(b).days).map((c, i) => {
    const bal = cardBal(c.id), fut = cardCharges(c.id, true), nd = nextDue(c), sd = cardStmtDebt(c), cid = esc(c.id);
    const my = alerts.filter(x => x.c === c), late = my.find(x => x.k === 'late'), soon = my.find(x => x.k === 'due');
    const u = round2(Math.max(0, bal) + fut), pct = c.limit ? Math.min(100, Math.max(0, u / c.limit * 100)) : 0;
    const kv = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
    const cats = cardCats(c.id), months = instMonths(c.id);
    return `<div class="kc${late ? ' kc-late' : soon ? ' kc-soon' : ''}">
      <div class="kc-face kc-c${i % 4}">
        <div class="kc-row"><b class="kc-name">${esc(c.name)}</b><span class="kc-chip">${nd.days === 0 ? 'Bugün son gün' : formatDate(toDateStr(nd.date)) + ' · ' + nd.days + ' gün'}</span></div>
        <div class="kc-debt"><small>Güncel borç</small><strong>${formatMoney(bal)}</strong></div>
        ${c.limit ? `<div class="kc-bar"><i class="${pct > 90 ? 'kc-bar-hot' : ''}" style="width:${pct.toFixed(1)}%"></i></div>
        <div class="kc-lim">Limit ${formatMoney(c.limit)} · kalan <b>${formatMoney(round2(c.limit - u))}</b></div>` : ''}
      </div>
      ${my.map(x => `<div class="kc-alert kc-a-${x.k}"><i class="fa-solid ${x.k === 'late' ? 'fa-circle-exclamation' : x.k === 'fee' ? 'fa-receipt' : 'fa-bell'}"></i>${esc((t => t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1))(x.text.slice(c.name.length + 2)))}</div>`).join('')}
      <div class="kc-kv">${sd !== null ? kv('Kesilen ekstre', formatMoney(sd)) + kv('Bu dönem', formatMoney(round2(Math.max(0, bal) - sd))) : kv('Son ödeme', 'Ayın ' + c.dueDay + '. günü')}${kv('Bekleyen taksit', formatMoney(fut))}</div>
      ${months.length ? `<div class="kc-line"><span>Taksitler</span>${months.slice(0, 3).map(m => `${m.label.split(' ')[0]} <b>${formatMoney(m.amount)}</b>`).join(' · ')}</div>` : ''}
      ${cats.length ? `<div class="kc-line"><span>Bu ay</span>${cats.slice(0, 3).map(x => `${esc(x.cat)} <b>${formatMoney(x.amount)}</b>`).join(' · ')}</div>` : ''}
      <div class="kc-acts">
        <button type="button" class="kc-btn kc-pay" onclick="openCardPay('${cid}')">Öde</button>
        <button type="button" class="kc-btn" onclick="cardExpense('${cid}')">+ Harcama</button>
        <button type="button" class="kc-btn" onclick="openStatement('card','${cid}')">Ekstre</button>
        <details class="kc-more"><summary class="kc-btn" aria-label="Diğer işlemler"><i class="fa-solid fa-ellipsis"></i></summary>
          <div class="kc-menu">
            <button type="button" onclick="this.closest('details').open=false;cardCompare('${cid}')"><i class="fa-solid fa-scale-balanced"></i> Bankayla karşılaştır</button>
            <button type="button" onclick="this.closest('details').open=false;openCardPay('${cid}',1)"><i class="fa-solid fa-rotate-left"></i> İade ekle</button>
            <button type="button" onclick="this.closest('details').open=false;openCardModal('${cid}')"><i class="fa-regular fa-pen-to-square"></i> Kartı düzenle</button>
            <button type="button" class="kc-del" onclick="this.closest('details').open=false;deleteCard('${cid}')"><i class="fa-regular fa-trash-can"></i> Kartı sil</button>
          </div></details>
      </div></div>`;
  }).join('') : '<div class="kc-empty"><i class="fa-regular fa-credit-card"></i><b>Henüz kart yok</b><span>"Kart ekle" ile kredi kartınızı ekleyin; ödeme günü yaklaşınca uyarı verir.</span></div>';

  // Cari satırı: ad, en eski açık kaydın yaşı, pazar/sipariş günleri, şube sayısı, bakiye
  const crRow = (kind, x, i) => {
    const bal = round2(x.tot - x.paid), open = bal > 0.005, info = custInfo(x.name), meta = [];
    meta.push(open && x.old ? `${ageBadge(daysSince(x.old))}<span>bekliyor</span>` : `<span>${bal < -0.005 ? 'Fazla ödeme' : 'Hesap kapalı'}</span>`);
    if (kind === 'customer' && (info.days || []).length) meta.push(`<span>${info.days.map(d => DAYS_SHORT[d]).join(', ')} ${info.type === 'pazarci' ? 'pazarı' : 'sipariş'}</span>`);
    if (kind === 'customer' && (info.branches || []).length) meta.push(`<span>${info.branches.length} şube</span>`);
    return `<button type="button" class="cr-row${open ? '' : ' cr-zero'}" data-n="${esc(foldTr(x.name))}" onclick="openStatement('${kind}',${i})"><span class="cr-main"><b>${esc(x.name)}</b><small>${meta.join('')}</small></span><span class="cr-amt">${formatMoney(bal)}</span><i class="fa-solid fa-chevron-right cr-chev" aria-hidden="true"></i></button>`;
  };
  const agg = (list, key, kind) => {
    const m = {};
    list.forEach(r => {
      const k = r[key].trim().toLowerCase(); const o = m[k] || (m[k] = { name: r[key].trim(), tot: 0, paid: 0, old: '' });
      o.tot += r.total; o.paid += r.paid || 0;
      if (r.total - (r.paid || 0) > 0.005 && (!o.old || r.date < o.old)) o.old = r.date; // en eski ödenmemiş kayıt
    });
    const arr = Object.values(m).sort((a, b) => (b.tot - b.paid) - (a.tot - a.paid));
    partyNames[kind] = arr.map(x => x.name); partyBal[kind] = arr.map(x => x.tot - x.paid);
    // Liste bakiyeye göre sıralı: tahsilattan/eşitlemeden sonra açık ekstre başka cariye kaymasın
    if (stmtCtx && stmtCtx.kind === kind && stmtCtx.name) { const j = partyNames[kind].findIndex(n => fk(n) === fk(stmtCtx.name)); if (j >= 0) stmtCtx.ref = j; }
    return arr.map((x, i) => ({ html: crRow(kind, x, i), bal: x.tot - x.paid, name: x.name, late: x.tot - x.paid > 0.005 && x.old && daysSince(x.old) > RISK_DAYS }));
  };
  // Liste: borçlular üstte, "Borcu olmayanlar" ayracı, altta toplam
  const listHtml = (rows, label) => {
    if (!rows.length) return '';
    const h = rows.map(r => r.html), z = rows.findIndex(r => r.bal <= 0.005);
    if (z > 0) h.splice(z, 0, '<div class="cr-div">Borcu olmayanlar</div>');
    const tot = round2(rows.reduce((a, r) => a + r.bal, 0));
    return h.join('') + `<div class="cr-total"><span>${label}</span><b>${formatMoney(tot)}</b></div>`;
  };
  const empty = t => `<p class="cr-empty">${t}</p>`;
  // Müşteriler türe göre: Pazarcılar, Yemek şirketleri, Diğer (türü işaretli ya da "Cari ekle"yle eklenmiş, satışı olmayanlar da listelenir)
  const ct = getCust(), extra = Object.keys(ct).filter(k => (ct[k].type || ct[k].added) && ct[k].type !== 'tedarikci' && !sales.some(s => fk(s.customer) === k)).map(k => ({ customer: ct[k].name, total: 0, paid: 0, date: '' }));
  const custRows = agg(sales.concat(extra), 'customer', 'customer');
  const part = t => custRows.filter(r => { const ty = custType(r.name); return (ty === 'tedarikci' ? '' : ty) === t; });
  document.getElementById('all-markets').innerHTML = listHtml(part('pazarci'), 'Toplam alacak') || empty('Henüz pazarcı yok. “Cari ekle”den türünü “Pazarcı” seçin ya da müşterinin ekstresinden değiştirin.');
  document.getElementById('all-caterers').innerHTML = listHtml(part('yemek'), 'Toplam alacak') || empty('Henüz yemek şirketi yok. “Cari ekle”den türünü “Yemek şirketi” seçin ya da müşterinin ekstresinden değiştirin.');
  document.getElementById('all-customers').innerHTML = listHtml(part(''), 'Toplam alacak') || empty('Henüz müşteri yok. Satış girince ya da “Cari ekle”yle burada görünür.');
  renderTrash();
  // "Cari ekle"yle eklenen, henüz alışı olmayan tedarikçiler de listelenir
  const supExtra = Object.keys(ct).filter(k => ct[k].type === 'tedarikci' && !purchases.some(x => fk(x.supplier) === k)).map(k => ({ supplier: ct[k].name, total: 0, paid: 0, date: '' }));
  const supRows = agg(purchases.concat(supExtra), 'supplier', 'supplier');
  document.getElementById('all-suppliers').innerHTML = listHtml(supRows, 'Toplam borç') || empty('Henüz tedarikçi yok. Alış girince ya da “Cari ekle”den türünü “Tedarikçi” seçince burada görünür.');
  // Üstte özet: tüm zamanlar açık alacak ve borç
  const openC = custRows.filter(r => r.bal > 0.005), openS = supRows.filter(r => r.bal > 0.005), lateN = openC.filter(r => r.late).length;
  document.getElementById('cr-rec').textContent = formatMoney(round2(openC.reduce((a, r) => a + r.bal, 0)));
  document.getElementById('cr-rec-n').innerHTML = openC.length ? `${openC.length} açık hesap` + (lateN ? `<em>${lateN} hesap ${RISK_DAYS} günü geçti</em>` : '') : 'Açık hesap yok';
  document.getElementById('cr-debt').textContent = formatMoney(round2(openS.reduce((a, r) => a + r.bal, 0)));
  document.getElementById('cr-debt-n').textContent = openS.length ? `${openS.length} açık hesap` : 'Borç yok';
  crApply();

  const cats = {};
  ent.forEach(x => { cats[x.e.category] = (cats[x.e.category] || 0) + x.amount; });
  const cash = ent.filter(x => x.e.method === 'cash').reduce((a, x) => a + x.amount, 0), bank = ent.filter(x => x.e.method === 'bank').reduce((a, x) => a + x.amount, 0), card = expTotal - cash - bank;
  // Gider dağılımı: büyükten küçüğe kategori, pay çubuğu; altta nakit/banka/kart
  const keys = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
  const pay = (l, ic, v) => v > 0.005 ? `<span><i class="fa-solid ${ic}" aria-hidden="true"></i>${l} <b>${formatMoney(v)}</b></span>` : '';
  document.getElementById('exp-dist').hidden = !keys.length;
  document.getElementById('exp-dist-sub').textContent = periodLabel();
  document.getElementById('exp-dist-total').textContent = formatMoney(expTotal);
  document.getElementById('expense-category-badges').innerHTML = keys.map(k => {
    const pc = expTotal > 0 ? cats[k] / expTotal * 100 : 0;
    return `<div class="ed-row"><span class="ed-l">${esc(k)}</span><span class="ed-v"><b>${formatMoney(cats[k])}</b><small>%${Math.round(pc)}</small></span><span class="ed-bar" aria-hidden="true"><i style="width:${pc.toFixed(1)}%"></i></span></div>`;
  }).join('') + `<div class="ed-pay">${pay('Nakit', 'fa-money-bill-wave', cash)}${pay('Banka', 'fa-building-columns', bank)}${pay('Kart', 'fa-credit-card', card)}</div>`;
}
const _render = render;
render = function (a, b, c) { _render(a, b, c); renderExtras(c, a, b); renderCash(); renderTables(); };

function stmtAllRows(kind, ref) {
  const rows = [];
  if (kind === 'card') {
    expenses.filter(e => e.method === 'card' && e.cardId === ref).forEach(e => {
      const en = expEntries(e);
      en.forEach((x, k) => { if (x.date <= getTodayString()) rows.push({ date: x.date, desc: e.category + (e.desc ? ' - ' + e.desc : '') + (en.length > 1 ? ` (${k + 1}/${en.length}. taksit)` : ''), inc: x.amount, dec: 0 }); });
    });
    cardPays.filter(p => p.cardId === ref).forEach(p => rows.push({ date: p.date, desc: (p.refund ? 'İade' : 'Kart ödemesi') + (p.note ? ' (' + p.note + ')' : '') + (p.via === 'banka' ? ' · banka' : ''), inc: 0, dec: p.amount, del: ['cp', p.id] }));
  } else {
    const isC = kind === 'customer', key = (partyNames[kind][ref] || '').toLowerCase();
    (isC ? sales : purchases).filter(r => (isC ? r.customer : r.supplier).trim().toLowerCase() === key).forEach(r => {
      rows.push({ date: r.date, desc: (r.branch ? r.branch + ' şubesi: ' : '') + r.items.map(itemLabel).join(', '), items: r.items, branch: r.branch, inc: r.total, dec: 0, paid: r.paid || 0, rem: Math.max(0, round2(r.total - (r.paid || 0))), st: (r.paid || 0) >= r.total - 0.005 ? 'paid' : (r.paid || 0) > 0.005 ? 'part' : 'open' });
      r.payments.forEach(p => rows.push(p.kind === 'kesinti'
        ? { date: p.date, desc: p.note || 'Kesinti', label: 'Kesinti', inc: 0, dec: p.amount, del: [kind, r.id, p.id] }
        : { date: p.date, desc: (isC ? 'Tahsilat' : 'Ödeme') + (p.note ? ' (' + p.note + ')' : ''), inc: 0, dec: p.amount, del: [kind, r.id, p.id] }));
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || ((b.inc > 0) - (a.inc > 0)));
}
function openStatement(kind, ref) {
  stmtCtx = { kind, ref, name: kind === 'card' ? '' : partyNames[kind][ref] || '' };   // name: liste yeniden sıralanınca ref'i bulmak için
  stmtFilter = 'all';
  document.getElementById('stmt-biz').value = getBiz();
  document.getElementById('stmt-contact').style.display = kind === 'customer' ? 'flex' : 'none';
  document.getElementById('stmt-cust-wrap').style.display = kind === 'customer' ? 'grid' : 'none';
  document.getElementById('stmt-sup-edit').style.display = kind === 'supplier' ? 'flex' : 'none';
  document.getElementById('stmt-bulk').style.display = kind === 'card' ? 'none' : '';
  stmtBulkDone = '';
  if (kind === 'customer') { document.getElementById('stmt-phone').value = getPhones()[fk(partyNames.customer[ref] || '')] || ''; renderStmtCust(); }
  document.getElementById('stmt-start').value = '';
  document.getElementById('stmt-end').value = '';
  renderStatement();
  document.getElementById('stmt-modal').style.display = 'flex';
}
function stmtData() {
  // Bulut verisi yüklenirken cari ekstre henüz seçili olmayabilir.
  // Boş bağlamda destructuring hatası yerine çağırana güvenli sonuç ver.
  if (!stmtCtx || !stmtCtx.kind || !STMT_L[stmtCtx.kind]) return null;
  const { kind, ref } = stmtCtx, L = STMT_L[kind];
  const st = document.getElementById('stmt-start').value, en = document.getElementById('stmt-end').value;
  const all = stmtAllRows(kind, ref);
  let bal = round2(all.filter(r => st && r.date < st).reduce((a, r) => a + r.inc - r.dec, 0));
  const opening = bal;
  const rows = all.filter(r => (!st || r.date >= st) && (!en || r.date <= en)).map(r => { bal = round2(bal + r.inc - r.dec); return { ...r, bal }; });
  const title = kind === 'card' ? cardName(ref) : (partyNames[kind][ref] || '');
  const base = { L, title, rows, opening, st, en, closing: bal, inc: round2(rows.reduce((a, r) => a + r.inc, 0)), dec: round2(rows.reduce((a, r) => a + r.dec, 0)), flabel: '', filtered: false };
  if (stmtFilter === 'all' || kind === 'card') return base;
  // Fatura bazlı görünüm: tahsil edilmiş / edilmemiş (kısmi ödemeler "edilmemiş" sayılır)
  const cu = kind === 'customer';
  const fr = all.filter(r => r.inc > 0 && r.st && (!st || r.date >= st) && (!en || r.date <= en) && (stmtFilter === 'open' ? r.st !== 'paid' : r.st === 'paid'))
    .map(r => ({ ...r, dec: 0, bal: r.rem }));
  return { ...base, rows: fr, filtered: true,
    flabel: stmtFilter === 'open' ? (cu ? 'Tahsil Edilmemiş' : 'Ödenmemiş') : (cu ? 'Tahsil Edilmiş' : 'Ödenmiş'),
    inc: round2(fr.reduce((a, r) => a + r.inc, 0)), dec: round2(fr.reduce((a, r) => a + r.paid, 0)), closing: round2(fr.reduce((a, r) => a + r.rem, 0)) };
}
// ===== PDF ekstre: tuvale çiz -> JPEG -> sayfa başına tek görselli PDF =====
function pdfFromJpegs(jpgs, w, h) {
  const PW = 595.28, PH = 841.89, enc = new TextEncoder(), parts = [], offs = [];
  let len = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; push(n + ' 0 obj\n' + body + '\nendobj\n'); };
  const N = 2 + 3 * jpgs.length;
  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + jpgs.map((_, i) => (3 + 3 * i) + ' 0 R').join(' ') + '] /Count ' + jpgs.length + ' >>');
  jpgs.forEach((jpg, i) => {
    const pg = 3 + 3 * i, ct = pg + 1, im = pg + 2, cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`);
    obj(ct, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
    offs[im] = len;
    push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    push(jpg);
    push('\nendstream\nendobj\n');
  });
  const xr = len;
  let x = `xref\n0 ${N + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= N; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${N + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  const out = new Uint8Array(len); let p = 0;
  parts.forEach(b => { out.set(b, p); p += b.length; });
  return new Blob([out], { type: 'application/pdf' });
}

function buildStatementPdf() {
  if (!stmtCtx || !stmtCtx.kind || !STMT_L[stmtCtx.kind]) { alert('Önce bir cari veya kart ekstresi açın.'); return; }
  const d = stmtData(); if (!d) { alert('Ekstre verisi hazır değil. Lütfen ekstreyi yeniden açın.'); return; }
  const biz = stmtBiz(), today = formatDate(getTodayString()), bal = d.closing;
  const kindLabel = { customer: 'MÜŞTERİ', supplier: 'TEDARİKÇİ', card: 'KART' }[stmtCtx.kind];
  const rng0 = (d.st || d.en) ? `${d.st ? formatDate(d.st) : '...'} - ${d.en ? formatDate(d.en) : '...'}` : 'Tüm zamanlar';
  const rng = rng0 + (d.flabel ? ' · ' + d.flabel : '');
  const sd = x => { const [y, m, dd] = x.split('-'); return `${dd}.${m}.${y.slice(2)}`; };
  const W = 1240, H = 1754, M = 60, pages = [];
  const FF = '-apple-system, "Helvetica Neue", Arial, sans-serif', F = (w, sz) => `${w} ${sz}px ${FF}`;
  const dateX = M, descX = M + 150, amtR = W - M - 230, balR = W - M, descMax = amtR - 200 - descX;
  let c, g, y;
  const rr = (x, yy, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); if (g.roundRect) g.roundRect(x, yy, w, h, r); else g.rect(x, yy, w, h); g.fill(); };
  const tx = (s, x, yy, font, col, al) => { g.font = font; g.fillStyle = col; g.textAlign = al || 'left'; g.fillText(s, x, yy); };
  const wrap = (str, firstW, maxW) => {
    const lines = []; let line = '', w = firstW;
    String(str).split(/\s+/).forEach(word => {
      const t = line ? line + ' ' + word : word;
      if (!line || g.measureText(t).width <= w) line = t; else { lines.push(line); line = word; w = maxW; }
    });
    lines.push(line); return lines;
  };
  const newPage = () => { c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); pages.push(c); y = M; };
  const head = () => {
    const f = F('bold', 15);
    tx('TARİH', dateX, y + 24, f, '#94a3b8'); tx('AÇIKLAMA', descX, y + 24, f, '#94a3b8');
    tx('TUTAR', amtR, y + 24, f, '#94a3b8', 'right'); tx(d.filtered ? 'KALAN' : 'BAKİYE', balR, y + 24, f, '#94a3b8', 'right');
    y += 38; g.fillStyle = '#cbd5e1'; g.fillRect(M, y, W - 2 * M, 2); y += 6;
  };

  newPage();
  // Başlık bandı + logo
  rr(M, y, W - 2 * M, 150, 26, '#0f172a');
  rr(M + 24, y + 14, 300, 122, 20, '#fff');
  const li = document.getElementById('app-logo');
  if (li && li.naturalWidth) {
    const sc = Math.min(276 / li.naturalWidth, 98 / li.naturalHeight), lw = li.naturalWidth * sc, lh = li.naturalHeight * sc;
    g.drawImage(li, M + 24 + 150 - lw / 2, y + 14 + 61 - lh / 2, lw, lh);
  }
  if (biz) {
    tx(biz, M + 360, y + 70, F('bold', 34), '#fff');
    tx('CARİ HESAP EKSTRESİ', M + 360, y + 108, F('bold', 18), '#6ee7b7');
  } else tx('CARİ HESAP EKSTRESİ', M + 360, y + 86, F('bold', 24), '#6ee7b7');
  tx('Tarih: ' + today, W - M - 30, y + 70, F('normal', 20), '#cbd5e1', 'right');
  tx('Dönem: ' + rng, W - M - 30, y + 106, F('normal', 20), '#cbd5e1', 'right');
  y += 150 + 36;
  // Hesap
  tx(kindLabel, M, y + 16, F('bold', 16), '#94a3b8'); y += 52;
  g.font = F('bold', 36);
  wrap(d.title, W - 2 * M, W - 2 * M).forEach(l => { tx(l, M, y, F('bold', 36), '#0f172a'); y += 46; });
  y += 20;
  // Özet kutuları
  const bw = (W - 2 * M - 40) / 3, boxes = [
    ['Toplam ' + d.L[0], formatMoney(d.inc), '#f1f5f9', '#64748b', '#0f172a'],
    ['Toplam ' + d.L[1], formatMoney(d.dec), '#ecfdf5', '#059669', '#047857'],
    [d.L[2], formatMoney(bal), '#0f172a', '#94a3b8', bal > 0.005 ? '#fcd34d' : '#6ee7b7']];
  boxes.forEach((b, i) => {
    const x = M + i * (bw + 20);
    rr(x, y, bw, 120, 20, b[2]); tx(b[0], x + 24, y + 42, F('normal', 18), b[3]); tx(b[1], x + 24, y + 90, F('bold', 32), b[4]);
  });
  y += 120 + 44;
  head();
  // Satırlar
  const rows = d.st && !d.filtered ? [{ opening: true }].concat(d.rows) : d.rows;
  rows.forEach((r, i) => {
    g.font = F('normal', 22);
    let lines, pill = '', pw = 0;
    if (r.opening) lines = ['Devir bakiye'];
    else { pill = r.label || (r.inc ? d.L[0] : d.L[1]); g.font = F('bold', 15); pw = g.measureText(pill).width + 22; g.font = F('normal', 22); lines = wrap(r.desc, descMax - pw - 10, descMax); }
    let its = null;
    if (r.items && r.items.length) {
      const iw = descMax - 170; let first = true;
      its = r.items.map(it => {
        const ls = wrap(it.gift ? `${it.prod}  ${it.qty} ${it.unit} (hediye)` : `${it.prod}  ${it.qty} ${it.unit} × ${formatMoney(it.price)}`, first ? iw - pw - 10 : iw, iw);
        first = false; return { ls, total: it.total || round2(it.qty * it.price) };
      });
      lines = its.flatMap(x => x.ls);
    }
    const sl = r.opening ? null : stLine(r);
    const rh = lines.length * 30 + (sl ? 30 : 0) + 22;
    if (y + rh > H - 140) { newPage(); head(); }
    if (i % 2) { g.fillStyle = '#f8fafc'; g.fillRect(M, y, W - 2 * M, rh); }
    const by = y + 29;
    tx(sd(r.opening ? d.st : r.date), dateX, by, F('normal', 22), '#64748b');
    if (pill) { rr(descX, y + 8, pw, 28, 8, r.inc ? '#e2e8f0' : '#d1fae5'); tx(pill, descX + 11, by - 3, F('bold', 15), r.inc ? '#334155' : '#047857'); }
    if (its) {
      let ln = 0;
      its.forEach(x => {
        x.ls.forEach((l, k) => tx(l, (ln + k) ? descX : descX + pw + 10, by + (ln + k) * 30, F('normal', 22), '#1e293b'));
        tx(formatMoney(x.total), descX + descMax, by + ln * 30, F('bold', 21), '#475569', 'right');
        ln += x.ls.length;
      });
    } else lines.forEach((l, k) => tx(l, k ? descX : descX + (pill ? pw + 10 : 0), by + k * 30, F(r.opening ? 'italic' : 'normal', 22), '#1e293b'));
    if (sl) tx(sl.txt, descX, by + lines.length * 30, F('bold', 20), sl.hex);
    if (!r.opening) tx(r.inc ? formatMoney(r.inc) : '-' + formatMoney(r.dec), amtR, by, F('bold', 22), r.inc ? '#0f172a' : '#059669', 'right');
    tx(formatMoney(r.opening ? d.opening : r.bal), balR, by, F('bold', 22), '#334155', 'right');
    g.fillStyle = '#e2e8f0'; g.fillRect(M, y + rh - 1, W - 2 * M, 1);
    y += rh;
  });
  if (!rows.length) { tx('Bu aralıkta hareket yok.', W / 2, y + 60, F('normal', 22), '#94a3b8', 'center'); y += 100; }
  // Toplam + imza
  if (y > H - 420) newPage();
  y += 16; g.fillStyle = '#0f172a'; g.fillRect(M, y, W - 2 * M, 3); y += 48;
  tx(d.L[2] + (bal < -0.005 ? ' (fazla ödeme / avans)' : ''), M, y, F('bold', 26), '#0f172a');
  tx(formatMoney(bal), balR, y, F('bold', 30), '#0f172a', 'right'); y += 50;
  tx('Bu ekstre ' + today + ' tarihinde ' + (biz ? biz + ' tarafından ' : '') + 'düzenlenmiştir.', M, y, F('normal', 17), '#94a3b8'); y += 150;
  [[M + 40, 'Düzenleyen'], [W - M - 400, 'Mutabakat / İmza']].forEach(([x, l]) => {
    g.fillStyle = '#94a3b8'; g.fillRect(x, y, 360, 2); tx(l, x + 180, y + 30, F('normal', 18), '#64748b', 'center');
  });
  pages.forEach((p, i) => {
    const q = p.getContext('2d'); q.font = F('normal', 16); q.fillStyle = '#94a3b8'; q.textAlign = 'right';
    q.fillText(`Sayfa ${i + 1} / ${pages.length}`, W - M, H - 40);
  });
  const jpgs = pages.map(p => Uint8Array.from(atob(p.toDataURL('image/jpeg', 0.92).split(',')[1]), ch => ch.charCodeAt(0)));
  return pdfFromJpegs(jpgs, W, H);
}
function sharePdf() {
  let blob;
  try { blob = buildStatementPdf(); } catch (e) { return alert('PDF oluşturulamadı.'); }
  const d = stmtData(); if (!d || !blob) return;
  const nm = d.title.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'cari';
  const name = `ekstre_${nm}_${getTodayString()}.pdf`;
  const file = new File([blob], name, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: d.title + ' - Cari Ekstre' }).catch(() => {});
  } else {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
let stmtFilter = 'all';
function setStmtFilter(f) { stmtFilter = f; renderStatement(); }
function updateFilterUi() {
  if (!stmtCtx) return;
  const card = stmtCtx.kind === 'card', cu = stmtCtx.kind === 'customer';
  document.getElementById('stmt-filter').classList.toggle('hidden', card);
  const lab = { all: 'Tümü', open: cu ? 'Tahsil Edilmemiş' : 'Ödenmemiş', paid: cu ? 'Tahsil Edilmiş' : 'Ödenmiş' };
  ['all', 'open', 'paid'].forEach(k => {
    const b = document.getElementById('sf-' + k); b.textContent = lab[k];
    b.className = 'py-1.5 rounded-lg ' + (k === stmtFilter ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600');
  });
}
function stLine(r) {
  if (!r.st || !stmtCtx) return null;
  const cu = stmtCtx.kind === 'customer';
  const t = { paid: cu ? 'Tahsil edildi' : 'Ödendi', part: cu ? 'Kısmi tahsilat' : 'Kısmi ödeme', open: cu ? 'Tahsil edilmedi' : 'Ödenmedi' }[r.st];
  const c = { paid: ['#059669', 'text-emerald-600'], part: ['#d97706', 'text-amber-600'], open: ['#e11d48', 'text-rose-600'] }[r.st];
  return { txt: r.st === 'paid' ? '✓ ' + t : r.st === 'part' ? `◐ ${t}: ${formatMoney(r.paid)} · Kalan: ${formatMoney(r.rem)}` : '○ ' + t, hex: c[0], cls: c[1] };
}
function itemsHtml(items) {
  return '<div class="mt-1 space-y-0.5">' + items.map(i => `<div class="flex justify-between gap-2"><span>${esc(i.prod)} <span class="text-slate-400">${esc(i.qty)} ${esc(i.unit)} ${i.gift ? '· hediye' : '× ' + formatMoney(i.price)}</span></span><span class="font-semibold text-slate-600 whitespace-nowrap">${formatMoney(i.total || round2(i.qty * i.price))}</span></div>`).join('') + '</div>';
}
const ageBadge = n => `<span class="cr-age${n > 30 ? ' cr-age-hi' : n > 14 ? ' cr-age-mid' : ''}">${n} gün</span>`;
function getPhones() { try { return JSON.parse(localStorage.getItem('tp_phones') || '{}') || {}; } catch (e) { return {}; } }
// Telefonu kaydeder ve ayarları buluta gönderir (saveCust eşitlemeyi tetikler)
function setPhone(name, tel) {
  const p = getPhones(); if (tel) p[fk(name)] = tel; else delete p[fk(name)];
  try { localStorage.setItem('tp_phones', JSON.stringify(p)); } catch (e) {}
  saveCust(getCust());
}
// Kayıtlı numaraya WhatsApp mesajı açar. Numara yoksa pencerede sorar (cariye kaydedilir) ya da WhatsApp'ta kişi seçtirir.
// done: mesaj WhatsApp'ta açılınca çağrılır (gönderildi işareti, erteleme). branch: şubenin numarası önce, yoksa firmanınki; sorulan numara şubeye kaydedilir
let waNext = null;
function waTo(name, text, done, branch = '') {
  const tel = waPhone(custTel(name, branch));
  if (tel) { openWhatsApp(tel, text); if (done) done(); return; }
  waNext = { name, text, done, branch };
  document.getElementById('wa-name').textContent = name + (branch ? ` · ${branch} şubesi` : '');
  document.getElementById('wa-note').textContent = `Numara bu ${branch ? 'şubeye' : 'cariye'} kaydedilir; sonraki mesajlar doğrudan gider.`;
  document.getElementById('wa-tel').value = '';
  document.getElementById('wa-err').hidden = true;
  openModal('wa-modal');
  document.getElementById('wa-tel').focus();   // dokunuşun içinde: iPhone'da klavye hemen açılır
}
function waSend(pick) {
  const w = waNext; if (!w) return;
  const v = document.getElementById('wa-tel').value.trim(), tel = pick ? '' : waPhone(v);
  if (!pick && !tel) { document.getElementById('wa-err').hidden = false; return; }
  if (tel) w.branch ? setBranchPhone(w.name, w.branch, v) : setPhone(w.name, v);
  waNext = null; closeModal('wa-modal');
  openWhatsApp(tel, w.text);   // numarasızsa WhatsApp kişi seçtirir
  if (w.done) w.done();
}
function savePhone() {
  const name = stmtCtx && partyNames.customer[stmtCtx.ref]; if (!name) return;
  const p = getPhones(), v = document.getElementById('stmt-phone').value.trim();
  if (v) p[fk(name)] = v; else delete p[fk(name)];
  try { localStorage.setItem('tp_phones', JSON.stringify(p)); } catch (e) {}
}
function remindWhatsApp() {
  const name = stmtCtx && partyNames.customer[stmtCtx.ref], num = waPhone(document.getElementById('stmt-phone').value);
  if (!name) return;
  if (!num) return alert('Geçerli bir cep telefonu girin (örn. 0532 123 45 67).');
  // Ekstre filtrelerinden bağımsız, tüm zamanların kalan bakiyesi
  const bal = round2(sales.filter(s => fk(s.customer) === fk(name)).reduce((a, s) => a + s.total - (s.paid || 0), 0));
  // Metin kullanıcının belirlediği gibi (onaysız değiştirmeyin); işletme adı yok
  const msg = `Merhaba ${name}, ${formatDate(getTodayString())} itibarıyla güncel bakiyeniz ${bal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺'dir.\n\nİyi çalışmalar dileriz.`;
  openWhatsApp(num, msg);
}
// ---------- Müşteri türleri (pazarcı, yemek şirketi), borç limiti, özel fiyatlar ----------
// tp_cust = { 'ad küçük harf': { name, type: 'pazarci'|'yemek'|'', limit, prices: { 'ürün küçük harf': fiyat }, days: [pazar günleri, 0=Pazar] } }; ayarlarla iki telefona eşitlenir.
// Pazarcılar yalnızca defterde: onlara giden mesajlarda işletme/site bilgisi yazılmaz.
const DAYS_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
// Pazartesiden başlayan gün düğmeleri; fn(gün) tıklanınca çağrılır
const dayChips = (days, fn) => [1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="dy${days.includes(d) ? ' on' : ''}" aria-pressed="${days.includes(d)}" onclick="${fn}(${d})">${DAYS_SHORT[d]}</button>`).join('');
const CUST_TYPES = { pazarci: 'Pazarcı', yemek: 'Yemek şirketi', tedarikci: 'Tedarikçi' };
function getCust() {
  try { const c = JSON.parse(localStorage.getItem('tp_cust') || 'null'); if (c && typeof c === 'object') return c; } catch (e) {}
  const c = {};   // ilk açılış: eski pazarcı işaretlerini taşı
  try { Object.entries(JSON.parse(localStorage.getItem('tp_markets') || '{}')).forEach(([k, n]) => { c[k] = { name: n, type: 'pazarci' }; }); } catch (e) {}
  return c;
}
const marketsOf = c => Object.fromEntries(Object.entries(c).filter(([, v]) => v.type === 'pazarci').map(([k, v]) => [k, v.name]));
function saveCust(c) { try { localStorage.setItem('tp_cust', JSON.stringify(c)); localStorage.setItem('tp_markets', JSON.stringify(marketsOf(c))); } catch (e) {} }
function getMarkets() { return marketsOf(getCust()); }
const custInfo = name => (name && getCust()[fk(name)]) || {};
const custType = name => custInfo(name).type || '';
function isMarket(name) { return custType(name) === 'pazarci'; }
function setCustInfo(name, patch) {
  const c = getCust(), k = fk(name), v = Object.assign({}, c[k], { name: name.trim() }, patch);
  if (!v.type) delete v.type; if (!(v.limit > 0)) delete v.limit; if (v.prices && !Object.keys(v.prices).length) delete v.prices; if (v.days && !v.days.length) delete v.days; if (v.branches && !v.branches.length) delete v.branches;
  const bp = {}; Object.keys(v.bphones || {}).forEach(b => { if (v.bphones[b] && (v.branches || []).some(x => fk(x) === b)) bp[b] = v.bphones[b]; });   // kaldırılan şubenin telefonu da gider
  if (Object.keys(bp).length) v.bphones = bp; else delete v.bphones;
  if (Object.keys(v).length > 1) c[k] = v; else delete c[k];
  saveCust(c);
}
// Şube telefonu: custInfo.bphones = { 'şube küçük harf': tel } (ayarlarla eşitlenir). Şubenin satış/sipariş mesajları oraya, yoksa firmanın numarasına;
// ekstre, hatırlatma, ay sonu, davet ve duyuru firmanın numarasına.
const branchPhone = (name, branch) => (branch && (custInfo(name).bphones || {})[fk(branch)]) || '';
const custTel = (name, branch) => branchPhone(name, branch) || getPhones()[fk(name)] || '';
function setBranchPhone(name, branch, tel) { setCustInfo(name, { bphones: Object.assign({}, custInfo(name).bphones, { [fk(branch)]: tel }) }); }
// Numara bir şubeye kayıtlıysa { name: firma, branch }: siteden şube sorumlusu sipariş verince firma ve şube kendiliğinden seçilir
function branchByPhone(tel) {
  tel = waPhone(tel); if (!tel) return null;
  for (const c of Object.values(getCust())) {
    const k = Object.keys(c.bphones || {}).find(b => waPhone(c.bphones[b]) === tel), b = k && (c.branches || []).find(x => fk(x) === k);
    if (b && c.name) return { name: c.name, branch: b };
  }
  return null;
}
function setCustType(name, type) { setCustInfo(name, { type }); applyFilters(); }
const custChip = name => { const t = custType(name); return t ? ` <span class="ct ct-${t}">${CUST_TYPES[t]}</span>` : ''; };
// Yeni cari penceresi: tür, ad, telefon, pazar günleri, şubeler, borç limiti
// name verilirse o cari düzenlenir (ad değişince satışlar da yeni ada geçer)
let ncType = '', ncDays = [], ncEdit = '';
function openCustModal(type = '', name = '') {
  const i = name ? custInfo(name) : {}, val = (id, v) => { document.getElementById(id).value = v; };
  ncEdit = name || ''; ncType = name ? i.type || (type === 'tedarikci' ? type : '') : type; ncDays = (i.days || []).slice();
  val('nc-name', name || ''); val('nc-phone', name ? getPhones()[fk(name)] || '' : ''); document.getElementById('nc-brs').innerHTML = (i.branches || []).map(b => ncBrRow(b, (i.bphones || {})[fk(b)])).join(''); val('nc-limit', i.limit > 0 ? i.limit : '');
  document.getElementById('nc-title').textContent = name ? 'Cariyi düzenle' : 'Yeni cari';
  document.getElementById('nc-del').classList.toggle('hidden', !name);
  renderCustModal(); openModal('cust-modal');
  // Gecikmeli odak, kullanıcı bu arada başka kutuya geçtiyse onu çalmasın ve pencereyi kaydırmasın (Kaydet dokunuşu boşa gidiyordu)
  setTimeout(() => { const f = document.getElementById('cust-form'); if (!f.contains(document.activeElement)) document.getElementById('nc-name').focus({ preventScroll: true }); }, 50);
}
// Şube satırı: ad, telefon (isteğe bağlı), kaldır
const ncBrRow = (b = '', t = '') => `<div class="nc-br"><input class="nc-bn" maxlength="60" autocomplete="off" placeholder="Şube adı" aria-label="Şube adı" value="${esc(b)}"><input class="nc-bt" type="tel" inputmode="tel" placeholder="Şube telefonu" aria-label="Şube telefonu (isteğe bağlı)" value="${esc(t || '')}"><button type="button" aria-label="Şubeyi kaldır" onclick="this.parentNode.remove()">×</button></div>`;
function ncAddBranch() { const el = document.getElementById('nc-brs'); el.insertAdjacentHTML('beforeend', ncBrRow()); el.lastElementChild.querySelector('input').focus(); }
function setNewCustType(t) { ncType = t; renderCustModal(); }
function toggleNewCustDay(d) { const i = ncDays.indexOf(d); if (i < 0) ncDays.push(d); else ncDays.splice(i, 1); renderCustModal(); }
function renderCustModal() {
  document.querySelectorAll('#nc-types [data-t]').forEach(b => { const on = b.dataset.t === ncType; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.getElementById('nc-days-wrap').classList.toggle('hidden', ncType === 'tedarikci');
  document.getElementById('nc-days-lbl').textContent = daysLabel(ncType);
  ['nc-br-wrap', 'nc-lim-wrap'].forEach(id => { document.getElementById(id).style.display = ncType === 'tedarikci' ? 'none' : ''; });   // .sc-f, .hidden'ı ezer
  document.getElementById('nc-days').innerHTML = dayChips(ncDays, 'toggleNewCustDay');
}
function saveCustModal(e) {
  e.preventDefault();
  const name = document.getElementById('nc-name').value.trim(), tel = document.getElementById('nc-phone').value.trim();
  if (!name) return;
  if (tel && !waPhone(tel)) return alert('Geçerli bir cep telefonu girin (örn. 0532 123 45 67).');
  const rows = [...document.querySelectorAll('#nc-brs .nc-br')].map(r => [r.querySelector('.nc-bn').value.trim(), r.querySelector('.nc-bt').value.trim()]).filter(r => r[0]);
  const badBr = rows.find(r => r[1] && !waPhone(r[1])); if (badBr) return alert(`${badBr[0]} şubesi için geçerli bir cep telefonu girin (örn. 0532 123 45 67).`);
  if (ncEdit && name !== ncEdit) {
    if (fk(name) !== fk(ncEdit) && (custInfo(name).name || sales.some(s => fk(s.customer) === fk(name)) || purchases.some(x => fk(x.supplier) === fk(name))) && !confirm(`"${name}" adında bir cari zaten var. İki cari birleştirilsin mi?`)) return;
    renameCust(ncEdit, name);
  }
  if (tel || ncEdit) setPhone(name, tel);   // düzenlemede boş bırakılırsa telefon silinir
  const old = custInfo(name), branches = ncEdit ? [] : (old.branches || []).slice(), bphones = ncEdit ? {} : Object.assign({}, old.bphones);   // düzenlemede liste yazıldığı gibi
  rows.forEach(([b, t]) => { if (!branches.some(x => fk(x) === fk(b))) branches.push(b); if (t) bphones[fk(b)] = t; });
  const lim = round2(num(document.getElementById('nc-limit').value));
  setCustInfo(name, { type: ncType, added: old.added || getTodayString(), branches, bphones, days: ncType !== 'tedarikci' ? ncDays.slice().sort() : [], limit: lim });
  closeModal('cust-modal'); applyFilters();
  if (ncEdit) reopenStatement(name, ncType === 'tedarikci' ? 'supplier' : 'customer');
}
// Carinin adını değiştirir: satışlar, siparişler, müşteri bilgisi ve telefon yeni ada geçer (aynı ad varsa birleşir)
function renameCust(from, to) {
  const a = fk(from), b = fk(to);
  sales.forEach(s => { if (fk(s.customer) === a) s.customer = to; });
  orders.forEach(o => { if (fk(o.customer || '') === a) o.customer = to; });
  purchases.forEach(x => { if (fk(x.supplier) === a) x.supplier = to; });
  const c = getCust(); if (c[a] || c[b]) { const v = Object.assign({}, c[a], c[b], { name: to }); delete c[a]; c[b] = v; saveCust(c); }
  const p = getPhones(); if (a !== b && p[a]) { if (!p[b]) p[b] = p[a]; delete p[a]; try { localStorage.setItem('tp_phones', JSON.stringify(p)); } catch (e) {} }
  saveAll();
}
// Cariyi sil: satışı yoksa listeden tamamen kalkar; satışı varsa yalnız bilgileri (tür, telefon, günler) silinir
function deleteCustModal() {
  const n = ncEdit; if (!n) return;
  const has = sales.some(s => fk(s.customer) === fk(n)) || purchases.some(x => fk(x.supplier) === fk(n));
  if (!confirm(has ? `${n} carisinin kayıtları olduğu için kayıtlar kalır; tür, telefon, pazar günleri, şubeler ve özel fiyatlar silinsin mi?` : `${n} carisi silinsin mi?`)) return;
  const c = getCust(); delete c[fk(n)]; saveCust(c); setPhone(n, '');
  closeModal('cust-modal'); closeModal('stmt-modal'); applyFilters();
}
function reopenStatement(name, kind = 'customer') {
  if (document.getElementById('stmt-modal').style.display !== 'flex') return;
  const i = partyNames[kind].findIndex(x => fk(x) === fk(name));
  if (i >= 0) openStatement(kind, i); else closeModal('stmt-modal');
}
// Ekstre penceresi: tür, borç limiti, özel fiyatlar
const stmtName = () => stmtCtx && partyNames.customer[stmtCtx.ref];
function stmtSetType(t) { const n = stmtName(); if (n) { setCustType(n, t); renderStmtCust(); } }
const stmtBiz = () => stmtCtx && stmtCtx.kind === 'customer' && isMarket(stmtName()) ? '' : getBiz();
function stmtToggleDay(d) {
  const n = stmtName(); if (!n) return; const ds = new Set(custInfo(n).days || []);
  ds.has(d) ? ds.delete(d) : ds.add(d); setCustInfo(n, { days: [...ds].sort() }); renderStmtCust(); renderDueCustomers();
}
function stmtSetLimit(v) { const n = stmtName(); if (n) { setCustInfo(n, { limit: round2(num(v)) }); applyFilters(); } }
function renderStmtCust() {
  const n = stmtName(); if (!n) return; const i = custInfo(n);
  document.getElementById('stmt-type').value = i.type || '';
  document.getElementById('stmt-limit').value = i.limit > 0 ? i.limit : '';
  const pr = i.prices || {}, days = i.days || [];
  const bp = i.bphones || {};
  document.getElementById('stmt-branches').innerHTML = (i.branches || []).map(b => `<span class="sp">${esc(b)}${bp[fk(b)] ? ` <small>${esc(bp[fk(b)])}</small>` : ''}<button type="button" aria-label="${esc(b)} şubesini kaldır" onclick="stmtDelBranch('${esc(b)}')">×</button></span>`).join('') || '<span class="text-slate-400">Şube yok.</span>';
  document.getElementById('stmt-days-lbl').textContent = daysLabel(i.type);
  document.getElementById('stmt-days').innerHTML = dayChips(days, 'stmtToggleDay');
  document.getElementById('stmt-prices').innerHTML = Object.keys(pr).map(k => `<span class="sp">${esc(k)} ${formatMoney(pr[k])}<button type="button" aria-label="${esc(k)} özel fiyatını kaldır" onclick="stmtDelPrice('${esc(k)}')">×</button></span>`).join('') || '<span class="text-slate-400">Özel fiyat yok; son satış fiyatı önerilir.</span>';
}
function stmtAddPrice() {
  const n = stmtName(), p = document.getElementById('stmt-pprod'), v = document.getElementById('stmt-pval');
  if (!n || !p.value.trim() || !(num(v.value) > 0)) return alert('Ürün adını ve fiyatı yazın.');
  setCustInfo(n, { prices: Object.assign({}, custInfo(n).prices, { [fk(prodName(p.value))]: round2(num(v.value)) }) });
  p.value = ''; v.value = ''; renderStmtCust();
}
// Şube ekler; aynı şube telefonla yeniden eklenirse telefonu güncellenir
function stmtAddBranch() {
  const n = stmtName(), el = document.getElementById('stmt-bname'), te = document.getElementById('stmt-btel'), b = el.value.trim(), t = te.value.trim(); if (!n || !b) return;
  if (t && !waPhone(t)) return alert('Geçerli bir cep telefonu girin (örn. 0532 123 45 67).');
  const i = custInfo(n), bs = i.branches || [];
  setCustInfo(n, { branches: bs.some(x => fk(x) === fk(b)) ? bs : bs.concat(b), ...(t ? { bphones: Object.assign({}, i.bphones, { [fk(b)]: t }) } : {}) });
  el.value = ''; te.value = ''; renderStmtCust(); renderStatement();
}
function stmtDelBranch(b) { const n = stmtName(); if (n) { setCustInfo(n, { branches: (custInfo(n).branches || []).filter(x => x !== b) }); renderStmtCust(); } }
const branchOf = r => r.branch ? ` (${r.branch} şubesi)` : '';
function stmtDelPrice(k) { const n = stmtName(); if (!n) return; const pr = Object.assign({}, custInfo(n).prices); delete pr[k]; setCustInfo(n, { prices: pr }); renderStmtCust(); }
// Satış formunda önerilecek fiyat: müşterinin özel fiyatı → o müşteriye son satış fiyatı → aynı gruba (pazarcı / diğer) son satış fiyatı → genel son satış fiyatı
function custPrice(cust, prod) {
  prod = prodName(prod);
  const sp = (custInfo(cust).prices || {})[fk(prod)]; if (sp > 0) return sp;
  if (!isMarket(cust)) { const dp = dayPrice(prod); if (dp > 0) return dp; }   // sabah girilen günün fiyatı
  if (cust) { const own = lastPrice(prod, sales.filter(x => fk(x.customer) === fk(cust))); if (own) return own; }
  const m = getMarkets(), grp = !!m[fk(cust || '')];
  return lastPrice(prod, sales.filter(x => !!m[fk(x.customer || '')] === grp)) || lastPrice(prod, sales);
}
// Borç riski: toplam açık borç, en eski ödenmemiş satışın yaşı, limit aşımı
function custRisk(name) {
  if (!name) return null;
  const open = sales.filter(x => fk(x.customer) === fk(name) && x.total - (x.paid || 0) > 0.005);
  if (!open.length) return null;
  const bal = round2(open.reduce((t, x) => t + x.total - (x.paid || 0), 0)), days = Math.max(...open.map(x => daysSince(x.date))), lim = custInfo(name).limit || 0;
  const over = lim > 0 && bal > lim, late = days > RISK_DAYS;
  return over || late ? { bal, days, lim, over, late } : null;
}
const RISK_DAYS = 30;
const riskText = r => `⚠ Açık borç ${formatMoney(r.bal)}` + (r.late ? ` · en eskisi ${r.days} gün` : '') + (r.over ? ` · limit ${formatMoney(r.lim)} aşıldı` : '');

// Satış mesajı: diğer müşterilere "Siparişiniz teslim edildi" (teslimText); pazarcıya satış fişi: kalemler, bu satış, ödenen, önceki ve toplam bakiye
function marketSaleText(s) {
  if (!isMarket(s.customer)) return teslimText(s);
  const lines = s.items.map(i => `• ${i.prod} ${i.qty} ${i.unit}` + (i.gift ? ' (hediye)' : ` × ${formatMoney(i.price)} = ${formatMoney(i.total || round2(i.qty * i.price))}`));
  const total = round2(sales.filter(x => fk(x.customer) === fk(s.customer)).reduce((a, x) => a + Math.max(0, x.total - (x.paid || 0)), 0));
  const rem = round2(Math.max(0, s.total - (s.paid || 0))), prev = round2(total - rem);
  const out = [`🧾 *Satış fişi* · ${formatDate(s.date)}`, `Merhaba ${s.customer}${branchOf(s)},`, '', ...lines, '────────────', `Bu satış: ${formatMoney(s.total)}`];
  if (s.paid > 0) out.push(`Ödenen: ${formatMoney(s.paid)}`);
  if (total > 0) { if (prev > 0) out.push(`Önceki bakiye: ${formatMoney(prev)}`); out.push(`*Toplam bakiye: ${formatMoney(total)}*`); }
  out.push('', 'Teşekkür ederiz.');   // pazarcıya site/işletme adı yok
  return out.join('\n');
}
function sendMarketWhatsApp(id) {
  const s = sales.find(x => x.id === id); if (!s) return;
  const o = orders.find(x => x.saleId === id), ot = o && waPhone(o.phone), saved = custTel(s.customer, s.branch);   // şubeli satışta önce şubenin numarası
  if (ot && !waPhone(saved)) {   // siparişten gelen satış: numara siparişte yazılı (kayıtlı sabit hat varsa üzerine yazılmaz)
    if (!saved) s.branch ? setBranchPhone(s.customer, s.branch, o.phone) : setPhone(s.customer, o.phone);
    return openWhatsApp(ot, marketSaleText(s));
  }
  waTo(s.customer, marketSaleText(s), null, s.branch);
}
// Satış kaydedilince altta çıkan öneri: dokununca WhatsApp hazır mesajla açılır
function offerMarketWhatsApp(id) {
  const s = sales.find(x => x.id === id); if (!s) return;
  let t = document.getElementById('market-wa');
  if (!t) { t = document.createElement('div'); t.id = 'market-wa'; t.className = 'mk-offer'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = `<span><b>${esc(s.customer)}</b><small>${CUST_TYPES[custType(s.customer)] || 'Müşteri'}: ${isMarket(s.customer) ? 'satış fişini' : 'teslim mesajını'} gönderin</small></span>
    <button type="button" class="mk-send" onclick="sendMarketWhatsApp('${s.id}');this.parentNode.classList.remove('show')"><i class="fa-brands fa-whatsapp"></i> Gönder</button>
    <button type="button" class="mk-x" aria-label="Kapat" onclick="this.parentNode.classList.remove('show')">×</button>`;
  t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 20000);
}

// ---------- Çöp kutusu ----------
const TRASH_LISTS = () => ({ sales, purchases, expenses, cashMoves, wastes, orders });
// ===== Cari sekmesi: bölüm (Müşteri/Pazarcı/Yemek/Tedarikçi) ve arama =====
let crSeg = 'customer';
const CR_SEGS = { customer: 'all-customers', pazarci: 'all-markets', yemek: 'all-caterers', supplier: 'all-suppliers' };
function crSetSeg(s) { crSeg = s; crApply(); }
function crAdd() { openCustModal({ customer: '', pazarci: 'pazarci', yemek: 'yemek', supplier: 'tedarikci' }[crSeg]); }
// Arama tüm bölümlere uygulanır; bölüm düğmelerindeki sayı eşleşenleri gösterir
function crApply() {
  const inp = document.getElementById('cr-q'); if (!inp) return;
  const q = foldTr(inp.value.trim()); let none = false;
  Object.entries(CR_SEGS).forEach(([sg, id]) => {
    const el = document.getElementById(id), rows = [...el.querySelectorAll('.cr-row')];
    rows.forEach(r => { r.hidden = !!q && !r.dataset.n.includes(q); });
    const vis = rows.filter(r => !r.hidden);
    el.querySelectorAll('.cr-div').forEach(d => { d.hidden = !vis.some(r => r.classList.contains('cr-zero')) || !vis.some(r => !r.classList.contains('cr-zero')); });
    el.querySelectorAll('.cr-total').forEach(t => { t.hidden = !!q; });
    el.hidden = sg !== crSeg;
    if (sg === crSeg) none = !!q && rows.length > 0 && !vis.length;
    const b = document.querySelector(`.cr-seg [data-seg="${sg}"]`);
    b.classList.toggle('on', sg === crSeg); b.setAttribute('aria-selected', String(sg === crSeg));
    b.querySelector('b').textContent = vis.length;
  });
  document.getElementById('cr-none').hidden = !none;
}
function renderTrash() {
  const el = document.getElementById('trash-list'); if (!el) return;
  el.innerHTML = trash.map(t => `<div class="tr-row"><div><b>${esc(t.label)}</b><small>${formatDate(t.at)} silindi · ${Math.max(0, TRASH_DAYS - daysSince(t.at))} gün sonra kalıcı silinir</small></div>
    <button type="button" class="or-btn" onclick="restoreTrash('${esc(t.id)}')">Geri al</button></div>`).join('') || '<p class="pn-empty">Çöp kutusu boş.</p>';
  const btn = document.getElementById('trash-empty'); if (btn) btn.classList.toggle('hidden', !trash.length);
}
function emptyTrash() {
  if (!trash.length || !confirm(`Çöp kutusundaki ${trash.length} kayıt kalıcı olarak silinsin mi? Bu işlem geri alınamaz.`)) return;
  trash = []; saveAll(); renderTrash();
}
function restoreTrash(id) {
  const t = trash.find(x => x.id === id); if (!t) return;
  if (t.kind === 'payment') {
    const [k, pid] = t.parent.split('/'), rec = (k === 'sales' ? sales : purchases).find(x => x.id === pid);
    if (!rec) return alert('Bu ödemenin ait olduğu kayıt artık yok; önce o kaydı geri alın.');
    if (!rec.payments.some(p => p.id === t.rec.id)) { rec.payments.push(t.rec); rec.paid = sumPay(rec.payments); }
  } else {
    const L = TRASH_LISTS(), list = L[t.kind]; if (!list) return;
    const norm = { sales: normSale, purchases: normPurchase, expenses: normExpense, wastes: normWaste, orders: normOrder }[t.kind];
    if (!list.some(x => x.id === t.rec.id)) {
      const rec = norm ? norm(t.rec) : t.rec;
      if (t.kind === 'sales') sales.unshift(rec); else if (t.kind === 'purchases') purchases.unshift(rec); else if (t.kind === 'expenses') expenses.unshift(rec);
      else if (t.kind === 'cashMoves') cashMoves.unshift(rec); else if (t.kind === 'wastes') wastes.unshift(rec); else if (t.kind === 'orders') orders.unshift(rec);
    }
  }
  trash = trash.filter(x => x.id !== id);
  saveAll(); applyFilters();
}

function getBiz() { try { return localStorage.getItem('tp_biz') || ''; } catch (e) { return ''; } }
function saveBiz() {
  try { localStorage.setItem('tp_biz', document.getElementById('stmt-biz').value.trim()); } catch (e) {}
  renderStatement();
}
function renderStatement() {
  // Bulut verisi yüklenirken cari ekstre seçili olmayabilir.
  // stmtData() stmtCtx içindeki kind/ref alanlarını açtığı için null durumda hata verir.
  if (!stmtCtx || !stmtCtx.kind || !STMT_L[stmtCtx.kind]) {
    stmtRowsCur = [];
    return;
  }
  const d = stmtData();
  if (!d) { stmtRowsCur = []; return; }
  stmtRowsCur = d.rows;
  updateFilterUi(); renderStmtBulk();
  const biz = stmtBiz(), today = formatDate(getTodayString()), bal = d.closing;
  const kindLabel = { customer: 'Müşteri', supplier: 'Tedarikçi', card: 'Kart' }[stmtCtx.kind];
  const rng0 = (d.st || d.en) ? `${d.st ? formatDate(d.st) : '...'} - ${d.en ? formatDate(d.en) : '...'}` : 'Tüm zamanlar';
  const rng = rng0 + (d.flabel ? ' · ' + d.flabel : '');
  const sd = x => { const [y, m, dd] = x.split('-'); return `${dd}.${m}.${y.slice(2)}`; };
  const hs = document.getElementById('app-logo');
  const logo = hs ? `<img src="${hs.src}" alt="" class="h-14 bg-white rounded-lg px-1.5 py-0.5 shrink-0">` : '';
  const note = bal < -0.005 ? ' (fazla ödeme / avans)' : '';
  document.getElementById('stmt-title').textContent = 'Cari Ekstre';
  document.getElementById('stmt-body').innerHTML = `
  <div class="rounded-2xl border border-slate-200 overflow-hidden">
    <div class="bg-slate-900 text-white p-4 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">${logo}
        <div class="min-w-0">${biz ? `<div class="font-bold text-sm break-words">${esc(biz)}</div>` : ''}
          <div class="text-[10px] tracking-widest text-emerald-300">CARİ HESAP EKSTRESİ</div></div></div>
      <div class="text-right text-[10px] text-slate-300 shrink-0"><div>Tarih: ${today}</div><div>Dönem: ${rng}</div></div>
    </div>
    <div class="px-4 py-3 bg-slate-50 border-b border-slate-100">
      <div class="text-[10px] uppercase font-bold text-slate-400">${kindLabel}</div>
      <div class="font-bold text-slate-800 break-words">${esc(d.title)}</div>
    </div>
    <div class="grid grid-cols-3 gap-2 p-3">
      <div class="rounded-xl bg-slate-50 p-2"><div class="text-[10px] text-slate-400">Toplam ${d.L[0]}</div><div class="text-xs font-bold text-slate-800">${formatMoney(d.inc)}</div></div>
      <div class="rounded-xl bg-emerald-50 p-2"><div class="text-[10px] text-emerald-600">Toplam ${d.L[1]}</div><div class="text-xs font-bold text-emerald-700">${formatMoney(d.dec)}</div></div>
      <div class="rounded-xl bg-slate-900 p-2"><div class="text-[10px] text-slate-400">${d.L[2]}</div><div class="text-xs font-bold ${bal > 0.005 ? 'text-amber-300' : 'text-emerald-300'}">${formatMoney(bal)}</div></div>
    </div>
    <div class="px-3 pb-3 overflow-x-auto">
      <table class="w-full text-[11px] border-collapse">
        <thead><tr class="text-[10px] uppercase text-slate-400 border-b border-slate-300 text-left">
          <th class="py-1.5 pr-1 w-[52px]">Tarih</th><th class="py-1.5 pr-1">Açıklama</th><th class="py-1.5 pr-1 text-right">Tutar</th><th class="py-1.5 text-right">${d.filtered ? 'Kalan' : 'Bakiye'}</th><th class="no-print w-5"></th></tr></thead>
        <tbody>
          ${d.st && !d.filtered ? `<tr class="bg-slate-50 text-slate-500"><td class="py-1.5 pr-1">${sd(d.st)}</td><td class="pr-1 italic" colspan="2">Devir bakiye</td><td class="text-right font-semibold">${formatMoney(d.opening)}</td><td class="no-print"></td></tr>` : ''}
          ${d.rows.map((r, i) => `<tr class="border-b border-slate-100 align-top ${i % 2 ? 'bg-slate-50/60' : ''}">
            <td class="py-1.5 pr-1 text-slate-500 whitespace-nowrap">${sd(r.date)}</td>
            <td class="py-1.5 pr-1 break-words"><span class="inline-block text-[9px] font-bold px-1.5 py-0.5 rounded mr-1 ${r.inc ? 'bg-slate-200 text-slate-700' : r.label ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}">${r.label || (r.inc ? d.L[0] : d.L[1])}</span>${r.branch ? `<span class="text-[10px] font-bold text-slate-600">${esc(r.branch)} şubesi</span>` : ''}${r.items && r.items.length ? itemsHtml(r.items) : esc(r.desc)}${(x => x ? `<div class="text-[10px] font-semibold mt-0.5 ${x.cls}">${esc(x.txt)}</div>` : '')(stLine(r))}${r.del && r.del[0] === 'cp' ? `<button type="button" onclick="editStmtPay(${i})" class="no-print block mt-1 px-2 py-1 rounded-lg bg-violet-50 text-violet-800 text-[11px] font-semibold">Düzenle</button>` : ''}</td>
            <td class="py-1.5 pr-1 text-right font-bold whitespace-nowrap ${r.inc ? 'text-slate-800' : 'text-emerald-600'}">${r.inc ? formatMoney(r.inc) : '-' + formatMoney(r.dec)}</td>
            <td class="py-1.5 text-right font-semibold whitespace-nowrap text-slate-700">${formatMoney(r.bal)}</td>
            <td class="no-print">${r.del ? `<button onclick="delStmtPay(${i})" class="text-slate-300 hover:text-rose-500 px-1">×</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="py-6 text-center text-slate-400">Bu aralıkta hareket yok.</td></tr>'}
        </tbody>
        <tfoot><tr class="font-bold text-xs border-t-2 border-slate-800"><td colspan="2" class="py-2">${d.L[2]}${note}</td><td></td><td class="py-2 text-right">${formatMoney(bal)}</td><td class="no-print"></td></tr></tfoot>
      </table>
    </div>
    ${stmtCtx.kind === 'card' ? (fr => fr.length ? `<div class="px-3 pb-3"><div class="text-[11px] font-bold text-slate-700 mb-1">Gelecek taksitler · ${formatMoney(round2(fr.reduce((a, r) => a + r.amount, 0)))}</div>${fr.map(r => `<div class="flex justify-between gap-2 text-[11px] border-b border-slate-100 py-1"><span class="text-slate-500 whitespace-nowrap">${formatDate(r.date)}</span><span class="flex-1 min-w-0 break-words">${esc(r.desc)}</span><b class="whitespace-nowrap">${formatMoney(r.amount)}</b></div>`).join('')}</div>` : '')(futureInstRows(stmtCtx.ref)) : ''}
    <div class="px-4 pb-3 text-[10px] text-slate-400">Bu ekstre ${today} tarihinde ${biz ? esc(biz) + ' tarafından ' : ''}düzenlenmiştir.</div>
    <div class="print-only px-4 pb-6"><div class="grid grid-cols-2 gap-10 pt-12 text-[10px] text-slate-500 text-center"><div class="border-t border-slate-400 pt-1">Düzenleyen</div><div class="border-t border-slate-400 pt-1">Mutabakat / İmza</div></div></div>
  </div>`;
}
function editStmtPay(i) {   // kart ödemesi: ekstre kapanır (pencere altında kalırdı), ödeme penceresi kayıtla açılır
  const r = stmtRowsCur[i], p = r && r.del && r.del[0] === 'cp' && cardPays.find(x => x.id === r.del[1]);
  if (!p) return;
  closeModal('stmt-modal'); openCardPay(p.cardId, p.refund, p);
}
function delStmtPay(i) {
  const r = stmtRowsCur[i];
  if (!r || !r.del || !confirm('Bu ödeme/tahsilat hareketi silinsin mi?')) return;
  if (r.del[0] === 'cp') cardPays = cardPays.filter(p => p.id !== r.del[1]);
  else {
    const rec = (r.del[0] === 'customer' ? sales : purchases).find(x => x.id === r.del[1]);
    if (rec) { const pay = rec.payments.find(p => p.id === r.del[2]); if (pay) toTrash('payment', pay, `${r.del[0] === 'customer' ? 'Tahsilat' : 'Ödeme'} · ${rec.customer || rec.supplier} · ${formatMoney(pay.amount)}`, (r.del[0] === 'customer' ? 'sales/' : 'purchases/') + rec.id);
      rec.payments = rec.payments.filter(p => p.id !== r.del[2]); rec.paid = sumPay(rec.payments); }
  }
  saveAll(); applyFilters(); renderStatement();
}
function shareStatement() {
  if (!stmtCtx || !stmtCtx.kind || !STMT_L[stmtCtx.kind]) { alert('Önce bir cari veya kart ekstresi açın.'); return; }
  const d = stmtData(); if (!d) { alert('Ekstre verisi hazır değil. Lütfen ekstreyi yeniden açın.'); return; }
  const biz = stmtBiz();
  const rng0 = (d.st || d.en) ? `${d.st ? formatDate(d.st) : '...'} - ${d.en ? formatDate(d.en) : '...'}` : 'Tüm zamanlar';
  const rng = rng0 + (d.flabel ? ' · ' + d.flabel : '');
  const txt = `${biz ? biz + '\n' : ''}CARİ HESAP EKSTRESİ\n${d.title}\nDönem: ${rng}\nTarih: ${formatDate(getTodayString())}\n\n`
    + d.rows.map(r => `${formatDate(r.date)} | ${r.items && r.items.length ? d.L[0] : r.desc} | ${r.inc ? formatMoney(r.inc) : '-' + formatMoney(r.dec)} | ${d.filtered ? 'Kalan' : 'Bakiye'}: ${formatMoney(r.bal)}` + (r.items && r.items.length ? '\n' + r.items.map(i => `   - ${i.prod}: ${i.qty} ${i.unit} × ${formatMoney(i.price)} = ${formatMoney(i.total || round2(i.qty * i.price))}`).join('\n') : '') + (stLine(r) ? '\n   ' + stLine(r).txt : '')).join('\n')
    + `\n\nToplam ${d.L[0]}: ${formatMoney(d.inc)}\nToplam ${d.L[1]}: ${formatMoney(d.dec)}\n${d.L[2]}: ${formatMoney(d.closing)}`;
  if (navigator.share) navigator.share({ text: txt }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => alert('Ekstre kopyalandı.'), () => alert('Kopyalanamadı.'));
  else alert(txt);
}
// ================= TAKSİT =================
// Kartlı giderin aylık taksit dökümü (ilk taksit alış ayında, her ay aynı günde)
function expEntries(e) {
  if (e.method !== 'card' || !(e.inst > 1)) return [{ date: e.date, amount: e.amount }];
  const [y, m, d] = e.date.split('-').map(Number), base = round2(e.amount / e.inst), out = [];
  for (let k = 0; k < e.inst; k++) {
    const last = new Date(y, m + k, 0).getDate();
    out.push({
      date: toDateStr(new Date(y, m - 1 + k, Math.min(d, last))),
      amount: k === e.inst - 1 ? round2(e.amount - base * (e.inst - 1)) : base
    });
  }
  return out;
}
function updInstPreview() {
  const n = Math.min(36, Math.max(1, Math.round(parseFloat(document.getElementById('expense-inst').value)) || 1));
  const a = parseFloat(document.getElementById('expense-amount').value) || 0;
  document.getElementById('inst-preview').textContent = n > 1 && a > 0 ? `${n} ay × ${formatMoney(a / n)}` : '';
}
document.getElementById('expense-amount').addEventListener('input', updInstPreview);

const daysLabel = t => t === 'pazarci' ? 'Pazar günleri' : 'Düzenli sipariş günleri';

// ===== Toplu tahsilat / ödeme: ekstrede özet kart, ayrı pencerede tutar + dağılım önizlemesi (en eski açık kayıttan başlar) =====
let bulkVia = 'nakit', stmtBulkDone = '';
const bulkKind = () => stmtCtx && (stmtCtx.kind === 'customer' || stmtCtx.kind === 'supplier') ? stmtCtx.kind : '';
const bulkName = () => partyNames[bulkKind()][stmtCtx.ref] || '';
const openDebt = open => round2(open.reduce((a, r) => a + r.total - (r.paid || 0), 0));
// Tutarından fazla tahsilat/ödeme yazılmış kayıtlar (ör. iki faturanın parası tek faturaya girilmiş)
function overpaidRecs(kind, name) {
  const c = kind === 'customer';
  return (c ? sales : purchases).filter(r => fk(c ? r.customer : r.supplier) === fk(name) && (r.paid || 0) > r.total + 0.005);
}
function renderStmtBulk() {
  const el = document.getElementById('stmt-bulk'), kind = bulkKind();
  if (!kind) { el.innerHTML = ''; return; }
  const c = kind === 'customer', name = bulkName(), open = openRecs(kind, name), debt = openDebt(open), w = c ? 'satış' : 'alış', t = c ? 'tahsilat' : 'ödeme';
  const over = open.length ? round2(overpaidRecs(kind, name).reduce((a, r) => a + r.paid - r.total, 0)) : 0;
  el.innerHTML = (stmtBulkDone ? `<p class="sb-done" role="status"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ${esc(stmtBulkDone)}</p>` : '')
    + (over > 0.005 ? `<div class="sb-warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div><b>Fazla ${t}: ${formatMoney(over)}</b><span>Bir ${w}a tutarından fazla ${t} yazılmış, bu yüzden diğer ${w}lar açık görünüyor.</span><button type="button" onclick="stmtMoveOver()">Fazlasını açık ${w}lara aktar</button></div></div>` : '')
    + (over > 0.005 ? '' : `<div class="sb-card${open.length ? '' : ' sb-ok'}"><div class="sb-top"><span class="pn-ic ${open.length ? 'pn-ic-o' : 'pn-ic-g'}"><i class="fa-solid fa-${open.length ? (c ? 'hand-holding-dollar' : 'money-bill-transfer') : 'check'}" aria-hidden="true"></i></span>`
    + (open.length
      ? `<div class="sb-tt"><small>Açık ${c ? 'alacak' : 'borç'}</small><b>${formatMoney(debt)}</b><span>${open.length} açık ${w} · en eskisi ${esc(dayTitle(open[0].date).replace(/^(Bugün|Dün)$/, x => x.toLocaleLowerCase('tr')))}</span></div></div>
        <button type="button" id="stmt-bulk-btn" class="pn-btn pn-btn-main sb-go" onclick="openBulkPay()"><i class="fa-solid fa-coins" aria-hidden="true"></i> Toplu ${c ? 'tahsilat al' : 'ödeme yap'}</button></div>`
      : `<div class="sb-tt"><small>Açık ${c ? 'alacak' : 'borç'} yok</small><b>Tüm ${w}lar ${c ? 'tahsil edildi' : 'ödendi'}</b></div></div></div>`));
}
function openBulkPay() {
  const kind = bulkKind(); if (!kind) return;
  const c = kind === 'customer';
  document.getElementById('bp-title').textContent = c ? 'Toplu tahsilat' : 'Toplu ödeme';
  document.getElementById('bp-name').textContent = bulkName();
  document.getElementById('bp-amt-l').textContent = c ? 'Alınan tutar' : 'Ödenen tutar';
  document.getElementById('bp-amt').value = '';
  document.getElementById('bp-date').value = getTodayString();
  setBulkVia('nakit'); bulkPreview();
  openModal('bulk-modal');
  document.getElementById('bp-amt').focus();   // dokunuşun içinde: iPhone klavyeyi hemen açar
}
function setBulkVia(v) {
  bulkVia = v;
  document.querySelectorAll('#bp-via button').forEach(b => { const on = b.dataset.via === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
function bulkFill(v) { document.getElementById('bp-amt').value = v; bulkPreview(); }
// Yazılan tutar hangi kaydı kapatır: eskiden yeniye (payFifo ile aynı sıra)
function bulkPreview() {
  const kind = bulkKind(); if (!kind) return;
  const c = kind === 'customer', open = openRecs(kind, bulkName()), debt = openDebt(open), w = c ? 'satış' : 'alış';
  const amt = round2(num(document.getElementById('bp-amt').value)), pay = Math.min(Math.max(amt, 0), debt);
  document.getElementById('bp-debt-l').textContent = 'Açık ' + (c ? 'alacak' : 'borç');
  document.getElementById('bp-debt').textContent = formatMoney(debt);
  document.getElementById('bp-debt-n').textContent = `${open.length} açık ${w}`;
  const r0 = open.length ? round2(open[0].total - (open[0].paid || 0)) : 0;
  document.getElementById('bp-quick').innerHTML = open.length ? `<button type="button" onclick="bulkFill(${debt})"><small>Tamamı</small><b>${formatMoney(debt)}</b></button>`
    + (open.length > 1 ? `<button type="button" onclick="bulkFill(${r0})"><small>En eski ${w}</small><b>${formatMoney(r0)}</b></button>` : '') : '';
  let left = pay;
  document.getElementById('bp-plan').innerHTML = open.map(r => {
    const rem = round2(r.total - (r.paid || 0)), p = round2(Math.min(left, rem)), st = !(amt > 0) ? '' : p >= rem - 0.005 ? 'done' : p > 0.005 ? 'part' : 'none';
    left = round2(left - p);
    return `<li class="bp-r${st ? ' bp-' + st : ''}"><div class="bp-rt"><b>${esc(dayTitle(r.date))}${r.branch ? ' · ' + esc(r.branch) : ''}</b><small>${esc(r.items.map(i => i.prod).join(', '))}</small></div>`
      + `<div class="bp-rv"><b>${formatMoney(rem)}</b>${st ? `<em>${st === 'done' ? '<i class="fa-solid fa-check" aria-hidden="true"></i> Kapanır' : st === 'part' ? formatMoney(p) + ' işlenir' : 'Açık kalır'}</em>` : ''}${st === 'part' ? `<small>kalan ${formatMoney(round2(rem - p))}</small>` : ''}</div></li>`;
  }).join('');
  const over = document.getElementById('bp-over'); over.hidden = !(amt > debt + 0.005);
  over.textContent = `Fazla ${formatMoney(round2(amt - debt))} işlenmez: başka açık ${w} yok.`;
  const save = document.getElementById('bp-save'); save.disabled = !(pay > 0);
  save.textContent = pay > 0 ? `${formatMoney(pay)} ${c ? 'tahsilatı' : 'ödemeyi'} kaydet` : 'Önce tutarı yazın';
}
function saveBulkPay() {
  const kind = bulkKind(); if (!kind) return;
  const c = kind === 'customer', open = openRecs(kind, bulkName()), pay = Math.min(round2(num(document.getElementById('bp-amt').value)), openDebt(open));
  if (!(pay > 0)) { document.getElementById('bp-amt').focus(); return; }
  const date = validDate(document.getElementById('bp-date').value), w = c ? 'tahsilat' : 'ödeme', bank = bulkVia === 'banka', before = open.map(r => r.paid || 0);
  payFifo(open, pay, p => ({ id: newId('PY'), date, amount: p, note: 'Toplu ' + w, ...(bank ? { via: 'banka' } : {}) }));
  const n = open.filter((r, i) => (r.paid || 0) !== before[i]).length;
  stmtBulkDone = `${formatMoney(pay)} ${w}${bank ? ' (banka)' : ''} ${n} ${c ? 'satışa' : 'alışa'} işlendi.`;
  saveAll(); applyFilters(); closeModal('bulk-modal'); renderStatement();
}
// Fazla yazılmış tahsilatı/ödemeyi aynı carinin açık kayıtlarına taşır (tarih ve nakit/banka aynı kalır, kasa değişmez)
function stmtMoveOver() {
  const kind = bulkKind(); if (!kind) return;
  const c = kind === 'customer', name = bulkName(), over = overpaidRecs(kind, name);
  const ex0 = Math.min(round2(over.reduce((a, r) => a + r.paid - r.total, 0)), openDebt(openRecs(kind, name)));
  if (!(ex0 > 0.005) || !confirm(`Fazla ${formatMoney(ex0)} ${c ? 'tahsilat' : 'ödeme'}, açık ${c ? 'satışlara' : 'alışlara'} en eskiden başlayarak aktarılsın mı? Tarihler ve kasa değişmez.`)) return;
  let moved = 0;
  over.forEach(r => {
    let ex = round2(r.paid - r.total);
    for (let i = r.payments.length - 1; i >= 0 && ex > 0.005; i--) {
      const p = r.payments[i]; if (p.kind === 'kesinti' || !(p.amount > 0)) continue;
      const m = payFifo(openRecs(kind, name), Math.min(ex, p.amount), x => ({ id: newId('PY'), date: p.date, amount: x, note: p.note, ...(p.via ? { via: p.via } : {}) }));
      if (!(m > 0)) break;
      p.amount = round2(p.amount - m); ex = round2(ex - m); moved = round2(moved + m);
      if (p.amount <= 0.005) r.payments.splice(i, 1);
    }
    r.paid = sumPay(r.payments);
  });
  if (!(moved > 0)) return;   // yalnız kesinti fazlası: taşınacak tahsilat yok
  stmtBulkDone = `Fazla ${formatMoney(moved)} açık ${c ? 'satışlara' : 'alışlara'} aktarıldı.`;
  saveAll(); applyFilters(); renderStatement();
}

// ===== Ay sonu ekstreleri: açık bakiyesi olan müşterilere sırayla WhatsApp =====
const meKey = () => 'tp_monthend_' + getTodayString().slice(0, 7);
function monthEndList() {
  const m = {};
  sales.forEach(s => { const rem = round2(s.total - (s.paid || 0)); if (rem <= 0.005 || !s.customer.trim() || custType(s.customer) === 'tedarikci') return; const k = fk(s.customer); (m[k] = m[k] || { key: k, name: s.customer.trim(), bal: 0, open: [] }).open.push(s); m[k].bal = round2(m[k].bal + rem); });
  return Object.values(m).sort((a, b) => b.bal - a.bal);
}
function monthEndText(x) {
  const biz = isMarket(x.name) ? '' : getBiz(), ay = new Date(getTodayString() + 'T12:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  return (biz ? biz + '\n' : '') + `Sayın ${x.name},\n${ay} sonu itibarıyla açık hesabınız:\n\n`
    + x.open.slice().sort((a, b) => a.date.localeCompare(b.date)).map(r => `${formatDate(r.date)}${branchOf(r)} · ${formatMoney(r.total)}` + (r.paid > 0.005 ? ` (kalan ${formatMoney(round2(r.total - r.paid))})` : '')).join('\n')
    + `\n\nToplam: ${formatMoney(x.bal)}\nTeşekkür ederiz. 🌿`;
}
let meList = [];
function renderMonthEnd() {
  let sent = {}; try { sent = JSON.parse(localStorage.getItem(meKey()) || '{}'); } catch (e) {}
  meList = monthEndList();
  const next = meList.findIndex(x => !sent[x.key]), done = meList.filter(x => sent[x.key]).length;
  document.getElementById('monthend-sum').textContent = meList.length ? `${done} / ${meList.length} gönderildi · toplam ${formatMoney(round2(meList.reduce((a, x) => a + x.bal, 0)))}` : '';
  document.getElementById('monthend-list').innerHTML = meList.map((x, i) => `<div class="due-row${i === next ? ' me-next' : ''}"><div><b>${esc(x.name)}${custChip(x.name)}</b><small>${x.open.length} açık kayıt · ${formatMoney(x.bal)}${waPhone(getPhones()[x.key]) ? '' : ' · telefon yok'}</small></div>
    <button type="button" class="or-btn ${sent[x.key] ? '' : 'or-btn-wa'}" onclick="sendMonthEnd(${i})">${sent[x.key] ? '✓ Tekrar' : '<i class="fa-brands fa-whatsapp"></i> Gönder'}</button></div>`).join('') || '<p class="text-slate-400">Açık bakiyesi olan müşteri yok.</p>';
}
function openMonthEnd() { renderMonthEnd(); openModal('monthend-modal'); }
function sendMonthEnd(i) {
  const x = meList[i]; if (!x) return;
  waTo(x.name, monthEndText(x), () => {
    let sent = {}; try { sent = JSON.parse(localStorage.getItem(meKey()) || '{}'); } catch (e) {}
    sent[x.key] = 1; try { localStorage.setItem(meKey(), JSON.stringify(sent)); } catch (e) {}
    renderMonthEnd();
  });
}

// ===== Bugünün fiyatları: sabah bir kez girilir, yeni satışlarda önerilir (iki telefonda eşitlenir) =====
function getDayPrices() { try { const d = JSON.parse(localStorage.getItem('tp_dayp') || 'null'); if (d && typeof d === 'object') return d; } catch (e) {} return {}; }
function saveDayPrices(d) { try { localStorage.setItem('tp_dayp', JSON.stringify(d)); } catch (e) {} }
// shortcut: fiyat ürün adına göre (birimden bağımsız); aynı ürün farklı birimlerle satılıyorsa birime göre anahtar gerekir
function dayPrice(prod) { const d = getDayPrices(), k = fk(prodName(prod)); return d.date === getTodayString() && d.prices && d.prices[k] ? d.prices[k].price : 0; }
function openDayPrices() {
  const d = getDayPrices(), cur = d.date === getTodayString() ? d.prices || {} : {}, since = new Date(); since.setDate(since.getDate() - 45);
  const m = new Map(), from = toDateStr(since);
  sales.filter(s => s.date >= from && !isMarket(s.customer)).sort((a, b) => b.date.localeCompare(a.date))
    .forEach(s => s.items.forEach(i => { const n = prodName(i.prod).trim(), k = fk(n); if (!i.gift && k && !m.has(k)) m.set(k, { name: n, unit: i.unit, last: i.price }); }));
  Object.entries(cur).forEach(([k, v]) => { if (!m.has(k)) m.set(k, { name: v.name, unit: v.unit, last: 0 }); });
  document.getElementById('dayp-list').innerHTML = [...m].map(([k, v]) => `<label class="dp-row"><span><b>${esc(v.name)}</b><small>${esc(v.unit || '')}${v.last ? ' · son ' + formatMoney(v.last) : ''}</small></span>
    <input type="number" min="0" step="any" inputmode="decimal" data-k="${esc(k)}" data-n="${esc(v.name)}" data-u="${esc(v.unit || '')}" value="${cur[k] ? cur[k].price : ''}" placeholder="${v.last || 'Fiyat'}"> ₺</label>`).join('') || '<p class="text-slate-400">Son 45 günde satış yok.</p>';
  document.getElementById('dayp-site').checked = false;
  openModal('dayp-modal');
}
async function saveDayPricesForm(e) {
  e.preventDefault();
  const prices = {};
  document.querySelectorAll('#dayp-list input[data-k]').forEach(el => { const v = round2(num(el.value)); if (v > 0) prices[el.dataset.k] = { name: el.dataset.n, unit: el.dataset.u, price: v }; });
  saveDayPrices({ date: getTodayString(), prices });
  closeModal('dayp-modal'); applyFilters();
  if (document.getElementById('dayp-site').checked && Object.keys(prices).length) alert(await dayPricesToSite(prices));
}
// Sitedeki aynı adlı ürünlere yazar; satış "adet", site poşet (10 adet) ise poşet fiyatına çevrilir
async function dayPricesToSite(prices) {
  if (!(window.firebase && firebase.apps.length && firebase.auth().currentUser)) return 'Site fiyatı için önce ⚙️ Ayarlar’dan bulut hesabına giriş yapın.';
  try {
    const snap = await siteDb().get({ source: 'server' });
    siteCat = Object.assign({}, SITE_DEFAULT, snap.exists ? snap.data() : {}); siteCat.products = (siteCat.products || []).map(p => Object.assign({}, p));
    let n = 0;
    siteCat.products.forEach(p => { const x = prices[fk(p.name)]; if (!x) return; const per = sitePer(p.unit); p.price = fk(x.unit) === 'adet' && per > 1 ? round2(x.price * per) : x.price; n++; });
    if (!n) return 'Fiyatlar kaydedildi. Sitede aynı adlı ürün bulunamadı; site fiyatı değişmedi.';
    return await sitePublish() ? `Fiyatlar kaydedildi, sitede ${n} ürünün fiyatı güncellendi ✓` : 'Fiyatlar kaydedildi ama siteye yazılamadı: ' + document.getElementById('site-msg').textContent;
  } catch (err) { return 'Fiyatlar kaydedildi ama site okunamadı: ' + err.message; }
}

// ===== Kart: hesap kesim, taksit takvimi, özet =====
// Son hesap kesim tarihi (bugün ya da önce)
function lastCut(c) {
  const t = new Date(getTodayString() + 'T12:00'), mk = (y, m) => new Date(y, m, Math.min(c.cutDay, new Date(y, m + 1, 0).getDate()), 12);
  let d = mk(t.getFullYear(), t.getMonth()); if (d > t) d = mk(t.getFullYear(), t.getMonth() - 1);
  return toDateStr(d);
}
// Kesilen ekstreden ödenmemiş kalan (kesim günü yoksa null): kesime kadarki harcama − tüm ödemeler
function cardStmtDebt(c) {
  if (!c || !c.cutDay) return null;
  const cut = lastCut(c), ch = expenses.filter(e => e.method === 'card' && e.cardId === c.id).reduce((a, e) => a + expEntries(e).filter(x => x.date <= cut).reduce((b, x) => b + x.amount, 0), 0);
  return round2(Math.max(0, ch - cardPays.filter(p => p.cardId === c.id).reduce((a, p) => a + p.amount, 0)));
}
// Gelecek ayların taksitleri: [{label:'Ocak 2027', amount}]
function instMonths(id) {
  const t = getTodayString(), m = {};
  expenses.filter(e => e.method === 'card' && e.cardId === id).forEach(e => expEntries(e).filter(x => x.date > t).forEach(x => { const k = x.date.slice(0, 7); m[k] = round2((m[k] || 0) + x.amount); }));
  return Object.keys(m).sort().map(k => ({ key: k, label: MONTHS_TR[+k.slice(5) - 1] + ' ' + k.slice(0, 4), amount: m[k] }));
}
function futureInstRows(id) {
  const t = getTodayString(), rows = [];
  expenses.filter(e => e.method === 'card' && e.cardId === id).forEach(e => { const en = expEntries(e); en.forEach((x, k) => { if (x.date > t) rows.push({ date: x.date, desc: e.category + (e.desc ? ' - ' + e.desc : '') + ` (${k + 1}/${en.length}. taksit)`, amount: x.amount }); }); });
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}
function renderCardsSum() {
  const el = document.getElementById('cards-sum'); if (!el) return;
  el.classList.toggle('hidden', !cards.length); if (!cards.length) return;
  const debt = round2(cards.reduce((a, c) => a + Math.max(0, cardBal(c.id)), 0)), fut = round2(cards.reduce((a, c) => a + cardCharges(c.id, true), 0));
  const near = cards.filter(c => cardDueAmt(c) > 0.005).map(c => ({ c, nd: nextDue(c) })).sort((a, b) => a.nd.days - b.nd.days)[0];
  el.innerHTML = `<div class="ks-main"><small>Toplam güncel borç</small><strong>${formatMoney(debt)}</strong></div>
    <div class="ks-sub"><div><small>Bekleyen taksit</small><b>${formatMoney(fut)}</b></div>
    <div><small>En yakın ödeme</small><b>${near ? formatDate(toDateStr(near.nd.date)) : '—'}</b>${near ? `<em>${esc(near.c.name)}</em>` : ''}</div></div>`;
}
// Asgari ödeme: karta yazılan oran; yoksa limit 50.000 ₺ altı %20, üstü %40 (bankanın ekstresindeki tutar esastır)
const minRate = c => c.minPct ? c.minPct / 100 : c.limit >= 50000 ? 0.4 : 0.2;
function cpFill(k) {
  const c = cards.find(x => x.id === cardPayId), sd = cardStmtDebt(c) || 0, el = document.getElementById('cp-amount');
  el.value = k === 'all' ? Math.max(0, cardBal(cardPayId)) : k === 'stmt' ? sd : round2(sd * minRate(c));
  cpNote(k === 'min' ? 'Asgari ödendi' : k === 'all' ? 'Tamamı kapatıldı' : 'Ekstre borcu ödendi');
}
function cpNote(t) { document.getElementById('cp-note').value = t; }
// Kart menüsü dışına dokununca kapanır
document.addEventListener('click', e => document.querySelectorAll('.kc-more[open],.rc-more[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
function cardExpense(id) { openModal('expense-modal'); setExpMethod('card'); fillCardSelect(id); }

// Son ödeme günü geçmiş ve o dönemin ekstresi tam ödenmemişse gecikmiş tutar.
// Kesim günü yoksa kesim, son ödeme gününden 10 gün önce sayılır (bankaların çoğunda böyle).
function cardLate(c) {
  const t = getTodayString(), td = new Date(t + 'T12:00'), mk = (y, m, d) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()), 12);
  let due = mk(td.getFullYear(), td.getMonth(), c.dueDay); if (toDateStr(due) >= t) due = mk(td.getFullYear(), td.getMonth() - 1, c.dueDay);
  let cut;
  if (c.cutDay) { cut = mk(due.getFullYear(), due.getMonth(), c.cutDay); if (cut >= due) cut = mk(due.getFullYear(), due.getMonth() - 1, c.cutDay); }
  else { cut = new Date(due); cut.setDate(cut.getDate() - 10); }
  const cs = toDateStr(cut), ch = expenses.filter(e => e.method === 'card' && e.cardId === c.id).reduce((a, e) => a + expEntries(e).filter(x => x.date <= cs).reduce((b, x) => b + x.amount, 0), 0);
  return { amount: round2(Math.max(0, ch - cardPays.filter(p => p.cardId === c.id).reduce((a, p) => a + p.amount, 0))), due: toDateStr(due) };
}
// Ödenecek tutar: kesilen ekstre (kesim günü varsa) ya da güncel borç
function cardDueAmt(c) { const sd = cardStmtDebt(c); return sd === null ? Math.max(0, cardBal(c.id)) : sd; }
// Kart uyarıları (ana ekran, kart sekmesi): gecikmiş ödeme, yaklaşan ödeme (3 gün), yıllık aidat ayı
function cardAlerts() {
  const m = new Date(getTodayString() + 'T12:00').getMonth() + 1, out = [];
  cards.forEach(c => {
    const late = cardLate(c), nd = nextDue(c), amt = cardDueAmt(c);
    if (late.amount > 0.005) out.push({ c, k: 'late', text: `${c.name}: ödeme günü geçti, ${formatMoney(late.amount)} ödenmemiş` });
    else if (amt > 0.005 && nd.days <= 3) out.push({ c, k: 'due', text: `${c.name}: ${nd.days === 0 ? 'bugün son ödeme günü' : 'son ödemeye ' + nd.days + ' gün'} (${formatMoney(amt)})` });
    if (c.feeMonth === m) out.push({ c, k: 'fee', text: `${c.name}: bu ay yıllık kart aidatı ayı` });
  });
  return out;
}
// Bu ayki kart harcamaları türe göre: [{cat, amount}]
function cardCats(id) {
  const t = getTodayString(), mo = t.slice(0, 7), m = {};
  expenses.filter(e => e.method === 'card' && e.cardId === id).forEach(e => expEntries(e).forEach(x => { if (x.date.slice(0, 7) === mo && x.date <= t) m[e.category] = round2((m[e.category] || 0) + x.amount); }));
  return Object.entries(m).map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount);
}
// Bankanın ekstresindeki tutarla defteri karşılaştır
function cardCompare(id) {
  const c = cards.find(x => x.id === id), mine = cardDueAmt(c), lbl = c.cutDay ? 'kesilen ekstre' : 'güncel borç';
  const v = prompt(`${c.name}\nBankanın ekstresindeki borç tutarını yazın (₺):\n(Defterde ${lbl}: ${formatMoney(mine)})`); if (v === null) return;
  // 1.250,50 / 1250,5 / 1.250 / 1250.5 hepsi okunur (noktadan sonra tam 3 hane binlik sayılır)
  const w = String(v).trim(), bank = num(w.includes(',') ? w.replace(/\./g, '').replace(',', '.') : /\.\d{3}$/.test(w) ? w.replace(/\./g, '') : w); if (!(bank >= 0) || String(v).trim() === '') return alert('Geçerli bir tutar yazın.');
  const diff = round2(bank - mine);
  alert(Math.abs(diff) < 0.01 ? `Tutarlar aynı ✓\nBanka ve defter: ${formatMoney(bank)}`
    : `Banka: ${formatMoney(bank)}\nDefter: ${formatMoney(mine)}\nFark: ${formatMoney(Math.abs(diff))}\n\n` + (diff > 0 ? 'Bankada daha fazla borç var: defterde yazılmamış bir harcama, faiz ya da ücret olabilir. "+ Harcama" ile ekleyin.' : 'Defterde daha fazla borç var: yazılmamış bir ödeme ya da iade olabilir. "Öde" ya da "İade" ile ekleyin.'));
}
