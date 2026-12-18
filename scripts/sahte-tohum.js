// Sahte test verisi (gerçek müşteri verisi yok): yedek/ olmayan ortamda tohum olarak.  node scripts/sahte-tohum.js > /tmp/tohum.json
// orders/markets/features testleri bununla tam geçer; ui/assistant/stock/gift testleri gerçek veriye göre yazılmış, birkaç kontrolü düşer.
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const P = { 'Kıvırcık': ['adet', 50], 'Düz marul': ['adet', 30], 'Maydanoz': ['bağ', 15], 'Roka': ['bağ', 20] };
const custs = ['Ali Usta Döner', 'Kor ateş', 'Mavi Kebap', 'Lezzet Sofrası', 'Deniz Büfe', 'Yıldız Lokanta'];
let id = 1; const sales = [];
for (let i = 0; i < 60; i++) {
  const c = custs[i % custs.length], prods = Object.keys(P).filter((_, j) => (i + j) % 3 !== 0).slice(0, 2);
  const items = prods.map(p => { const qty = 10 + (i % 4) * 5, price = P[p][1]; return { prod: p, qty, unit: P[p][0], price, total: qty * price }; });
  const total = items.reduce((t, x) => t + x.total, 0), paid = i % 4 === 0 ? 0 : i % 4 === 1 ? Math.round(total / 2) : total;
  sales.push({ id: 'S' + String(id++).padStart(6, '0'), date: day(Math.floor(i * 1.5)), customer: c, items, total, paid });
}
const purchases = [0, 7, 14, 21, 28].map((n, i) => { const items = [{ prod: 'Kıvırcık', qty: 200, unit: 'adet', price: 25, total: 5000 }, { prod: 'Maydanoz', qty: 100, unit: 'bağ', price: 6, total: 600 }]; return { id: 'P' + String(i + 1).padStart(6, '0'), date: day(n), supplier: 'Hal Tedarik', items, total: 5600, paid: i ? 5600 : 0 }; });
const expenses = [1, 8, 15].map((n, i) => ({ id: 'E' + String(i + 1).padStart(6, '0'), date: day(n), category: 'Yakıt', amount: 1500, note: 'Mazot' }));
const out = { tp_sales: sales, tp_purchases: purchases, tp_expenses: expenses, tp_cards: [], tp_cardpay: [], tp_cash: [] };
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, JSON.stringify(v)]))));
