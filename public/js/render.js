// ================= FİLTRELER =================
// Dönem düğmeleri (ana ekran ve Tablolar): seçili olan "on"; tarih aralığı seçiliyse "Aralık"
function highlightFilterBtn() {
  const custom = !!(document.getElementById('filter-start').value || document.getElementById('filter-end').value);
  document.querySelectorAll('.seg [data-mode]').forEach(b => { const on = !custom && b.dataset.mode === currentFilterMode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  document.getElementById('btn-range').classList.toggle('on', custom);
}

function setQuickDate(mode) {
  currentFilterMode = mode;
  document.getElementById('filter-start').value = '';
  document.getElementById('filter-end').value = '';
  toggleRange(false);
  applyFilters();
}

function toggleRange(open) {
  const r = document.getElementById('date-range'); r.hidden = !(open ?? r.hidden);
  document.getElementById('btn-range').setAttribute('aria-expanded', String(!r.hidden));
}

function onCustomDateChange() { applyFilters(); }

function resetFilters() {
  document.getElementById('filter-search').value = '';
  setQuickDate('all');
}

// Haftayı Pazartesi'den Pazar'a hesapla (yerel saat)
function getWeekRange() {
  const now = new Date();
  const dayIdx = (now.getDay() + 6) % 7; // Pzt=0 ... Paz=6
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayIdx);
  const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayIdx + 6);
  return { start: toDateStr(monday), end: toDateStr(sunday) };
}

function dateFilterPass(dateStr) {
  const start = document.getElementById('filter-start').value;
  const end = document.getElementById('filter-end').value;
  if (start && dateStr < start) return false;
  if (end && dateStr > end) return false;

  if (!start && !end) {
    if (currentFilterMode === 'today') return dateStr === getTodayString();
    if (currentFilterMode === 'week') {
      const w = getWeekRange();
      return dateStr >= w.start && dateStr <= w.end;
    }
    if (currentFilterMode === 'month') {
      return dateStr.slice(0, 7) === getTodayString().slice(0, 7);
    }
  }
  return true;
}

function byDateDesc(a, b) { return b.date.localeCompare(a.date); }

function applyFilters() {
  const q = document.getElementById('filter-search').value.trim().toLowerCase();

  const fSales = [...sales].sort(byDateDesc).filter(s => {
    if (!dateFilterPass(s.date)) return false;
    if (q) {
      const matchCust = (s.customer + ' ' + (s.branch || '')).toLowerCase().includes(q);
      const matchItem = s.items.some(it => it.prod.toLowerCase().includes(q));
      if (!matchCust && !matchItem) return false;
    }
    return true;
  });

  const fPurchases = [...purchases].sort(byDateDesc).filter(p => {
    if (!dateFilterPass(p.date)) return false;
    if (q) {
      const matchSupp = p.supplier.toLowerCase().includes(q);
      const matchItem = p.items.some(it => it.prod.toLowerCase().includes(q));
      if (!matchSupp && !matchItem) return false;
    }
    return true;
  });

  const fExpenses = [...expenses].sort(byDateDesc).filter(e => {
    if (!expEntries(e).some(x => dateFilterPass(x.date))) return false;
    if (q) {
      const matchCat = e.category.toLowerCase().includes(q);
      const matchDesc = (e.desc || '').toLowerCase().includes(q);
      if (!matchCat && !matchDesc) return false;
    }
    return true;
  });

  render(fSales, fPurchases, fExpenses);
}

// ================= ÇİZİM =================
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
// Gün başlığı: Bugün, Dün, "23 Ekim Cuma" (başka yılsa yıl da yazılır)
function dayTitle(d) {
  const t = getTodayString(), y = new Date(); y.setDate(y.getDate() - 1);
  if (d === t) return 'Bugün';
  if (d === toDateStr(y)) return 'Dün';
  const dt = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]}${d.slice(0, 4) === t.slice(0, 4) ? '' : ' ' + d.slice(0, 4)} ${WEEKDAYS[dt.getDay()]}`;
}
// Kayıtlar güne göre: başlıkta gün, kayıt sayısı ve günün toplamı
function dayGroups(list, noun, card) {
  const t = {}; let day = null;
  list.forEach(r => { const o = t[r.date] || (t[r.date] = { n: 0, s: 0 }); o.n++; o.s += r.total ?? r.amount; });
  return list.map(r => (r.date !== day ? `<h3 class="rc-day"><span>${dayTitle(day = r.date)}</span><small>${t[r.date].n} ${noun}</small><b>${formatMoney(t[r.date].s)}</b></h3>` : '') + card(r)).join('');
}
// Kayıt kartındaki "⋯" menüsü
function recMenu(kind, id, payLabel) {
  const b = (fn, ic, t, cls = '') => `<button type="button"${cls} onclick="this.closest('details').open=false;${fn}('${kind}','${id}')"><i class="${ic}" aria-hidden="true"></i>${t}</button>`;
  return `<details class="rc-more"><summary aria-label="Diğer işlemler"><i class="fa-solid fa-ellipsis" aria-hidden="true"></i></summary><div class="rc-menu">`
    + b('editRecord', 'fa-regular fa-pen-to-square', 'Düzenle') + (payLabel ? b('openPaymentModal', 'fa-solid fa-coins', payLabel) : '')
    + (kind === 'sale' ? `<button type="button" onclick="this.closest('details').open=false;sendMarketWhatsApp('${id}')"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i>Teslim mesajı gönder</button>` : '')
    + b('copyRecord', 'fa-regular fa-copy', 'Bugüne kopyala') + b('deleteRecord', 'fa-regular fa-trash-can', 'Sil', ' class="rc-del"') + '</div></details>';
}
// Satış/alış kartı: cari ve tutar (dokununca düzenle), altta durum ve menü; açık kayıtta ödeme düğmesi
function recCard(kind, r, name, items) {
  const rem = round2(Math.max(0, r.total - (r.paid || 0))), paid = r.paid || 0, id = esc(r.id), sale = kind === 'sale';
  const st = rem > 0 ? `<span class="rc-st ${sale ? 'rc-st-rec' : 'rc-st-debt'}">${sale ? 'Kalan' : 'Borç'} <b>${formatMoney(rem)}</b></span>${paid > 0 ? `<small class="rc-paid">${formatMoney(paid)} ${sale ? 'alındı' : 'ödendi'}</small>` : ''}`
    : paid > r.total + 0.005 ? `<span class="rc-st rc-st-warn">${formatMoney(paid - r.total)} fazla ${sale ? 'alındı' : 'ödendi'}</span>`
    : `<span class="rc-st rc-st-ok"><i class="fa-solid fa-circle-check" aria-hidden="true"></i>${sale ? 'Tahsil edildi' : 'Ödendi'}</span>`;
  const main = () => `<button type="button" class="rc-main" onclick="editRecord('${kind}','${id}')"><span class="rc-top"><span class="rc-name">${name}</span><b class="rc-amt">${formatMoney(r.total)}</b></span><span class="rc-sub">${items}</span></button>`;
  if (rem <= 0) return `<article class="rc">${main()}<div class="rc-foot rc-done"><span class="rc-state">${st}</span>${recMenu(kind, id, sale ? 'Tahsilatı düzenle' : 'Ödemeyi düzenle')}</div></article>`;
  return `<article class="rc">${main()}<div class="rc-foot"><span class="rc-state">${st}</span>${recMenu(kind, id)}<button type="button" class="rc-pay" onclick="openPaymentModal('${kind}','${id}')"><i class="fa-solid fa-plus" aria-hidden="true"></i>${sale ? 'Tahsilat' : 'Ödeme'}</button></div></article>`;
}

function render(fSales, fPurchases, fExpenses) {
  let totalSales = 0, totalPurchases = 0;
  let totalReceivable = 0, totalDebt = 0;

  fSales.forEach(s => {
    totalSales += s.total;
    const rem = Math.max(0, s.total - (s.paid || 0));
    totalReceivable += rem; // kayıt bazında, fazla tahsilat diğer kayıtları eksiltmez
  });

  fPurchases.forEach(p => {
    totalPurchases += p.total;
    const rem = Math.max(0, p.total - (p.paid || 0));
    totalDebt += rem;
  });

  highlightFilterBtn();
  const custom = document.getElementById('filter-start').value || document.getElementById('filter-end').value;
  document.getElementById('filter-reset').classList.toggle('hidden', !custom && !document.getElementById('filter-search').value.trim());
  document.getElementById('ds-period').textContent = periodLabel();
  document.getElementById('stat-sales').textContent = formatMoney(totalSales);
  document.getElementById('stat-purchases').textContent = formatMoney(totalPurchases);
  document.getElementById('stat-purchases').parentElement.classList.toggle('ds-z', !totalPurchases); // sıfırda eksi işareti yok
  // Giderler, kesinti, hediye ve net kâr renderExtras'ta (taksitli giderlerle birlikte) yazılır
  document.getElementById('stat-receivables').textContent = formatMoney(totalReceivable);
  document.getElementById('stat-debts').textContent = formatMoney(totalDebt);

  document.getElementById('count-sales').textContent = fSales.length;
  document.getElementById('count-purchases').textContent = fPurchases.length;
  document.getElementById('count-expenses').textContent = fExpenses.length;

  const list = (id, rows, html) => { document.getElementById(id + '-list').innerHTML = rows.length ? html() : ''; document.getElementById(id + '-empty').classList.toggle('hidden', rows.length > 0); };
  list('sales', fSales, () => dayGroups(fSales, 'satış', s => recCard('sale', s,
    esc(s.customer) + (s.branch ? ` <small>· ${esc(s.branch)}</small>` : '') + custChip(s.customer), s.items.map(it => esc(itemLabel(it))).join(', '))));
  list('purchases', fPurchases, () => dayGroups(fPurchases, 'alış', p => recCard('purchase', p,
    esc(p.supplier), p.items.map(it => `${esc(it.prod)} (${esc(it.qty)} ${esc(it.unit)} × ${esc(it.price)}₺)`).join(', '))));
  list('expenses', fExpenses, () => dayGroups(fExpenses, 'gider', e => {
    const eid = esc(e.id), en = e.inst > 1 ? expEntries(e) : null;
    const tag = e.method === 'card' ? `<span class="rc-tag rc-tag-card"><i class="fa-regular fa-credit-card" aria-hidden="true"></i>${esc(cardName(e.cardId))}</span>` : e.method === 'bank' ? '<span class="rc-tag"><i class="fa-solid fa-building-columns" aria-hidden="true"></i>Banka</span>' : '';
    return `<article class="rc rc-line"><button type="button" class="rc-main" onclick="editRecord('expense','${eid}')"><span class="rc-top"><span class="rc-name">${esc(e.category)}${tag}</span><b class="rc-amt">${formatMoney(e.amount)}</b></span>`
      + (e.desc ? `<span class="rc-sub">${esc(e.desc)}</span>` : '')
      + (en ? `<span class="rc-inst">${e.inst} taksit, aylık ${formatMoney(en[0].amount)}, ${en.filter(x => x.date <= getTodayString()).length}/${e.inst} işlendi</span>` : '')
      + `</button>${recMenu('expense', eid)}</article>`;
  }));
}

// ================= BİÇİMLENDİRME =================
function formatMoney(amount) {
  return '₺' + Number(amount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = String(dateStr).split('-');
  return `${esc(day)}.${esc(month)}.${esc(year)}`;
}
