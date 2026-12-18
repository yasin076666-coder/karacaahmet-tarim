function normMove(x) {
  return { id: safeId(x.id, 'M'), date: validDate(x.date), amount: num(x.amount), note: String(x.note || ''), ...(x.via === 'banka' ? { via: 'banka' } : {}) };
}
// ================= VERİ NORMALLEŞTİRME =================
// Ürün adı: "marul" tek başına yazılırsa "Düz marul" sayılır (eski kayıtlar, yazım, ses)
const prodName = x => { const n = String(x || ''); return n.trim().toLocaleLowerCase('tr-TR') === 'marul' ? 'Düz marul' : n; };
function normItems(items) {
  return (Array.isArray(items) ? items : []).filter(it => it && typeof it === 'object').map(it => ({
    prod: prodName(it.prod),
    qty: num(it.qty),
    unit: String(it.unit || 'kg'),
    price: num(it.price),
    total: num(it.total),
    ...(it.gift ? { gift: true, cost: num(it.cost) } : {})   // hediye: müşteriye borç yazılmaz, maliyeti gider
  }));
}

function normSale(s) {
  const items = normItems(s.items);
  return {
    id: safeId(s.id, 'S'),
    date: validDate(s.date),
    customer: String(s.customer || ''),
    items,
    total: num(s.total),
    paid: Math.max(0, num(s.paid)),
    ...(s.branch ? { branch: String(s.branch).slice(0, 60) } : {})   // restoran şubesi (isteğe bağlı)
  };
}

function normPurchase(p) {
  const items = normItems(p.items);
  return {
    id: safeId(p.id, 'P'),
    date: validDate(p.date),
    supplier: String(p.supplier || ''),
    items,
    total: num(p.total),
    paid: Math.max(0, num(p.paid))
  };
}

function normExpense(e) {
  return {
    id: safeId(e.id, 'E'),
    date: validDate(e.date),
    category: String(e.category || 'Diğer'),
    amount: num(e.amount),
    desc: String(e.desc || '')
  };
}

// Ev ve birikim giderleri: kasadan/bankadan düşer, işin kârından düşmez (özette ayrı satır)
const HOME_CATS = new Set(['Ev kirası', 'Site aidatı', 'Eminevim']);
const isHome = e => HOME_CATS.has(e.category);

function normList(arr, fn) {
  return (Array.isArray(arr) ? arr : []).filter(x => x && typeof x === 'object').map(fn);
}

// Tek dosya paketi: yedek verileri HTML içine gömülüdür.
// Cihazda kayıt varsa üzerine yazılmaz; yalnızca ilgili yerel kayıt boş/yoksa gömülü yedek kullanılır.
const EMBEDDED_BACKUP = {}; // gerçek veriler artık yalnızca cihazda ve Firestore'da
const EMBEDDED_KEY_MAP = {
  tp_sales: 'sales',
  tp_purchases: 'purchases',
  tp_expenses: 'expenses',
  tp_cards: 'cards',
  tp_cardpay: 'cardPays',
  tp_cash: 'cashMoves'
};
function safeLoad(key) {
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) return JSON.parse(saved || '[]');
    const field = EMBEDDED_KEY_MAP[key];
    const embedded = field ? EMBEDDED_BACKUP[field] : [];
    return Array.isArray(embedded) ? embedded : [];
  } catch (e) {
    const field = EMBEDDED_KEY_MAP[key];
    return field && Array.isArray(EMBEDDED_BACKUP[field]) ? EMBEDDED_BACKUP[field] : [];
  }
}

// ================= ÖDEME GEÇMİŞİ & KART VERİSİ =================
function normPay(arr, fallbackDate, paid) {
  let p = (Array.isArray(arr) ? arr : []).filter(x => x && typeof x === 'object').map(x => ({
    id: safeId(x.id, 'PY'), date: validDate(x.date), amount: num(x.amount), note: String(x.note || ''),
    ...(x.kind === 'kesinti' ? { kind: 'kesinti' } : {}),   // kesinti: borçtan düşer, kasaya girmez
    ...(x.via === 'banka' ? { via: 'banka' } : {})          // banka/IBAN (yoksa nakit)
  }));
  if (!p.length && paid > 0) p = [{ id: newId('PY'), date: fallbackDate, amount: round2(paid), note: 'Peşinat' }];
  return p;
}
function sumPay(p) { return round2(p.reduce((a, x) => a + x.amount, 0)); }
// Kasaya giren kısım (kesintiler hariç)
function cashPay(p) { return round2(p.reduce((a, x) => a + (x.kind === 'kesinti' ? 0 : x.amount), 0)); }
function discountsOf(r) { return (r.payments || []).filter(x => x.kind === 'kesinti'); }
function giftCost(r) { return round2((r.items || []).reduce((a, i) => a + (i.gift ? i.cost || 0 : 0), 0)); }
const itemLabel = i => i.gift ? `${i.prod} (${i.qty} ${i.unit}, hediye)` : `${i.prod} (${i.qty} ${i.unit} × ${i.price}₺)`;
function withPay(fn) {
  return function (x) {
    const r = fn(x);
    r.payments = normPay(x.payments, r.date, r.paid);
    r.paid = sumPay(r.payments);
    return r;
  };
}
normSale = withPay(normSale);
normPurchase = withPay(normPurchase);
const _normExpense = normExpense;
normExpense = function (e) {
  const r = _normExpense(e);
  r.method = e.method === 'card' || e.method === 'bank' ? e.method : 'cash';
  r.cardId = r.method === 'card' ? String(e.cardId || '').replace(/[^\w-]/g, '') : '';
  r.inst = r.method === 'card' ? Math.min(36, Math.max(1, Math.round(num(e.inst)) || 1)) : 1;
  if (e.purchaseId) r.purchaseId = String(e.purchaseId).replace(/[^\w-]/g, '');   // yalnız bağlıysa (eski kayıtlar değişmesin)
  return r;
};
function normCard(c) {
  const r = { id: safeId(c.id, 'C'), name: String(c.name || 'Kart'), dueDay: Math.min(31, Math.max(1, Math.round(num(c.dueDay)) || 1)) };
  if (num(c.cutDay) >= 1) r.cutDay = Math.min(31, Math.round(num(c.cutDay)));   // hesap kesim günü (isteğe bağlı)
  if (num(c.limit) > 0) r.limit = round2(num(c.limit));
  if (num(c.minPct) > 0) r.minPct = Math.min(100, round2(num(c.minPct)));   // karta özel asgari ödeme oranı (%)
  if (num(c.feeMonth) >= 1) r.feeMonth = Math.min(12, Math.round(num(c.feeMonth)));   // yıllık aidat ayı
  return r;
}
function normCardPay(x) {
  return { id: safeId(x.id, 'CP'), cardId: String(x.cardId || '').replace(/[^\w-]/g, ''), date: validDate(x.date), amount: num(x.amount), note: String(x.note || ''), ...(x.via === 'banka' ? { via: 'banka' } : {}), ...(x.refund ? { refund: 1 } : {}) };
}
// Fire: qty stoktan düşen miktar (sayımda fazla çıkarsa eksi olabilir)
function normWaste(x) {
  return { id: safeId(x.id, 'W'), date: validDate(x.date), prod: prodName(x.prod).trim(), unit: String(x.unit || 'kg'), qty: num(x.qty), note: String(x.note || '') };
}
// Toplam ödenen tutarı hedefe getir (fark, tarihli bir hareket olarak yazılır)
function setPaidTo(rec, target, date, note) {
  const diff = round2(target - sumPay(rec.payments));
  if (diff !== 0) rec.payments.push({ id: newId('PY'), date: validDate(date), amount: diff, note: note || 'Düzeltme' });
  rec.paid = sumPay(rec.payments);
}
let cards = normList(safeLoad('tp_cards'), normCard);
let cardPays = normList(safeLoad('tp_cardpay'), normCardPay);
let cashMoves = normList(safeLoad('tp_cash'), normMove);
let wastes = normList(safeLoad('tp_wastes'), normWaste); // fire ve sayım düzeltmeleri
// Düzenli ödeme (kira, aidat, taksit): o ay kategorisinde gider girilince ödendi sayılır (cards.js regOf).
// İsteğe bağlı taksit planı: total = borç/finansman tutarı, before = uygulamadan önce ödenen, fee = ödenmiş organizasyon ücreti (bilgi)
function normReg(x) {
  const r = { id: safeId(x.id, 'R'), name: String(x.name || '').trim().slice(0, 40) || 'Düzenli ödeme', cat: String(x.cat || 'Diğer'), amount: round2(Math.max(0, num(x.amount))), method: x.method === 'bank' || x.method === 'card' ? x.method : 'cash' };
  if (num(x.day) >= 1) r.day = Math.min(31, Math.round(num(x.day)));
  ['total', 'before', 'fee'].forEach(k => { if (num(x[k]) > 0) r[k] = round2(num(x[k])); });
  return r;
}
let regs = normList(safeLoad('tp_regs'), normReg);
let orders = []; // Yeşil Hat sipariş talepleri (js/orders.js doldurur)
// Çöp kutusu: silinen kayıtların kopyası 15 gün tutulur, geri alınabilir (iki telefona eşitlenir)
const TRASH_DAYS = 15;
function normTrash(x) {
  return { id: safeId(x.id, 'T'), at: validDate(x.at), kind: String(x.kind || ''), label: String(x.label || ''), rec: x.rec && typeof x.rec === 'object' ? x.rec : {}, parent: String(x.parent || '') };
}
let trash = normList(safeLoad('tp_trash'), normTrash).filter(t => daysSince(t.at) <= TRASH_DAYS);
// Silinen kaydın kopyasını çöp kutusuna koy (kayıt silinmeden hemen önce çağrılır; saveAll ile kaydedilir)
function toTrash(kind, rec, label, parent = '') {
  trash.unshift(normTrash({ id: newId('T'), at: getTodayString(), kind, label, rec: JSON.parse(JSON.stringify(rec)), parent }));
}

// ================= DURUM =================
let sales = normList(safeLoad('tp_sales'), normSale);
let purchases = normList(safeLoad('tp_purchases'), normPurchase);
let expenses = normList(safeLoad('tp_expenses'), normExpense);

let activePaymentContext = null; // { type: 'sale' | 'purchase', id }
let payMode = 'add';             // 'add' | 'set'
let currentFilterMode = 'all';
const editing = { sale: null, purchase: null, expense: null };
const UNITS = ['kg', 'kasa', 'adet', 'çuval', 'bağ'];

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('sale-date').value = getTodayString();
  document.getElementById('purchase-date').value = getTodayString();
  document.getElementById('expense-date').value = getTodayString();
  setQuickDate('today');
  document.getElementById('stmt-biz').value = getBiz();   // Ayarlar > İşletme adı
  updateBackupBanner();
  // Tarayıcıdan verilerin silinmemesini iste (desteklenirse)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
});

// Bütün listeleri cihaza yazar (yazılamazsa hata fırlatır)
function writeLists() {
  Object.entries({ tp_sales: sales, tp_purchases: purchases, tp_expenses: expenses, tp_cards: cards, tp_cardpay: cardPays, tp_cash: cashMoves, tp_wastes: wastes, tp_orders: orders, tp_trash: trash, tp_regs: regs })
    .forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
}
function saveAll() {
  try {
    writeLists();
  } catch (e) {
    alert('Veriler cihaza kaydedilemedi (depolama dolu veya kapalı olabilir). Lütfen hemen yedek alın.');
  }
  updateBackupBanner();
}

// Cariye ait açık (kalanı olan) satış/alışlar, eskiden yeniye
function openRecs(kind, party) {
  const c = kind === 'customer', key = c ? 'customer' : 'supplier';
  return (c ? sales : purchases).filter(r => fk(r[key]) === fk(party) && r.total - (r.paid || 0) > 0.005).sort((a, b) => a.date.localeCompare(b.date));
}
// Tutarı açık kayıtlara eskiden yeniye dağıtır; işlenen tutarı döndürür
function payFifo(open, total, mk) {
  let left = round2(total);
  open.forEach(r => { if (left <= 0.005) return; const p = round2(Math.min(left, r.total - (r.paid || 0))); if (p <= 0) return; r.payments.push(mk(p)); r.paid = sumPay(r.payments); left = round2(left - p); });
  return round2(total - left);
}

// Tek seferlik: "marul" → "Düz marul" (cihazdaki listeler, özel fiyat ve günün fiyatı anahtarları; bulut eşitleme farkı gönderir)
(function () {
  try {
    if (['tp_sales', 'tp_purchases', 'tp_wastes'].some(k => /"prod":"\s*marul\s*"/i.test(localStorage.getItem(k) || ''))) writeLists();
    const c = JSON.parse(localStorage.getItem('tp_cust') || 'null'); let ch = false;
    if (c) Object.values(c).forEach(v => { if (v && v.prices && v.prices.marul !== undefined) { if (v.prices['düz marul'] === undefined) v.prices['düz marul'] = v.prices.marul; delete v.prices.marul; ch = true; } });
    if (ch) localStorage.setItem('tp_cust', JSON.stringify(c));
    const d = JSON.parse(localStorage.getItem('tp_dayp') || 'null');
    if (d && d.prices && d.prices.marul) { if (!d.prices['düz marul']) d.prices['düz marul'] = Object.assign({}, d.prices.marul, { name: 'Düz marul' }); delete d.prices.marul; localStorage.setItem('tp_dayp', JSON.stringify(d)); }
  } catch (e) {}
})();
