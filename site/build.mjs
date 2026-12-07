// Yeşil Hat sitesini üretir: node site/build.mjs  →  site/public/{index.html, siparis.html, iletisim.html, site.js}
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto';
const dir = new URL('.', import.meta.url).pathname;
const read = f => fs.readFileSync(dir + 'src/' + f, 'utf8');
// Firestore'da site/catalog yoksa (veya okunamazsa) gösterilen katalog. Görsel canlıdakiyle aynı: katalog gelince ikinci fotoğraf inmesin
const defaultCatalog = {
  categories: [{ id: 'yesillikler', name: 'Yeşillikler' }],
  products: [{ id: 'kivircik-marul', category_id: 'yesillikler', name: 'Kıvırcık Marul', description: 'Salata, dürüm ve sandviç hazırlığı için toptan kıvırcık marul.', unit: '1 poşet · 10 adet', image: '/img/arsiv/kivircik-akdeniz.webp', active: 1, is_new: 0 }],
  campaigns: [],
};
const bundle = `const YH_DEFAULT_CATALOG = ${JSON.stringify(defaultCatalog)};\n${read('pages.js')}\n${read('siparis.js')}\n${read('cloud.js')}\n`;
const v = crypto.createHash('sha1').update(bundle + fs.readFileSync(dir + 'public/style.css')).digest('hex').slice(0, 8);
// Sayfaları sunucuda üretmek için pages.js'i tarayıcısız çalıştır
const ctx = { URLSearchParams }; vm.createContext(ctx);
vm.runInContext(read('pages.js') + '\nthis.api = { renderStorefront, renderOrderPage, renderMyOrders, renderKvkk, contactPage, whatsapp, contactMessage, renderDeliveryAreas, renderDonerPage, renderRestaurantPage, renderNotFound };', ctx);
const { renderStorefront, renderOrderPage, renderMyOrders, renderKvkk, contactPage, whatsapp, contactMessage, renderDeliveryAreas, renderDonerPage, renderRestaurantPage, renderNotFound } = ctx.api;
const cats = new Map(defaultCatalog.categories.map(c => [c.id, c.name]));
const home = renderStorefront({ categories: defaultCatalog.categories, products: defaultCatalog.products.map(p => ({ ...p, category: cats.get(p.category_id) })),
  campaigns: [], canManage: false, chat: whatsapp(null, contactMessage) });
const out = (f, s) => fs.writeFileSync(dir + 'public/' + f, s.replaceAll('__V__', v));
out('index.html', home);
out('siparislerim.html', renderMyOrders({ chat: whatsapp(null, contactMessage) }));
out('kvkk.html', renderKvkk());
out('teslimat-bolgeleri.html', renderDeliveryAreas());
out('donerciler-icin-kivircik-marul.html', renderDonerPage());
out('restoran-kafe-toptan-marul.html', renderRestaurantPage());
out('404.html', renderNotFound());   // Firebase bulunamayan adreste bunu gösterir
// Google: arama motoru dosyaları
const SITE = 'https://yesilhatantalya.com.tr';
fs.writeFileSync(dir + 'public/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(dir + 'public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  ['/', '/siparis', '/iletisim', '/teslimat-bolgeleri', '/donerciler-icin-kivircik-marul', '/restoran-kafe-toptan-marul', '/kvkk'].map(u => `  <url><loc>${SITE}${u}</loc></url>`).join('\n') + '\n</urlset>\n');
out('siparis.html', renderOrderPage({ categories: defaultCatalog.categories, products: defaultCatalog.products.map(p => ({ ...p, category: cats.get(p.category_id) })), chat: whatsapp(null, contactMessage) })); out('iletisim.html', contactPage(null, contactMessage)); out('site.js', bundle);
console.log('site üretildi, sürüm', v);
