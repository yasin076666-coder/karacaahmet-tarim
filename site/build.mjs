// Yeşil Hat sitesini üretir: node site/build.mjs  →  site/public/{index.html, siparis.html, iletisim.html, site.js}
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto';
const dir = new URL('.', import.meta.url).pathname;
const read = f => fs.readFileSync(dir + 'src/' + f, 'utf8');
// Firestore'da site/catalog yoksa (veya okunamazsa) gösterilen katalog
const defaultCatalog = {
  categories: [{ id: 'yesillikler', name: 'Yeşillikler' }],
  products: [{ id: 'kivircik-marul', category_id: 'yesillikler', name: 'Kıvırcık Marul', description: 'Salata, dürüm ve sandviç hazırlığı için toptan kıvırcık marul.', unit: '1 poşet · 10 adet', image: '/img/marul.webp', active: 1, is_new: 0 }],
  campaigns: [],
};
const bundle = `const YH_DEFAULT_CATALOG = ${JSON.stringify(defaultCatalog)};\n${read('pages.js')}\n${read('siparis.js')}\n${read('cloud.js')}\n`;
const v = crypto.createHash('sha1').update(bundle + fs.readFileSync(dir + 'public/style.css')).digest('hex').slice(0, 8);
// Sayfaları sunucuda üretmek için pages.js'i tarayıcısız çalıştır
const ctx = { URLSearchParams }; vm.createContext(ctx);
vm.runInContext(read('pages.js') + '\nthis.api = { renderStorefront, renderOrderPage, contactPage, whatsapp, contactMessage };', ctx);
const { renderStorefront, renderOrderPage, contactPage, whatsapp, contactMessage } = ctx.api;
const cats = new Map(defaultCatalog.categories.map(c => [c.id, c.name]));
const home = renderStorefront({ categories: defaultCatalog.categories, products: defaultCatalog.products.map(p => ({ ...p, category: cats.get(p.category_id) })),
  campaigns: [], canManage: false, chat: whatsapp(null, contactMessage) });
const out = (f, s) => fs.writeFileSync(dir + 'public/' + f, s.replaceAll('__V__', v));
out('index.html', home);
out('siparis.html', renderOrderPage({ categories: defaultCatalog.categories, products: defaultCatalog.products.map(p => ({ ...p, category: cats.get(p.category_id) })), chat: whatsapp(null, contactMessage) })); out('iletisim.html', contactPage(null, contactMessage)); out('site.js', bundle);
console.log('site üretildi, sürüm', v);
