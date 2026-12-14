const YH_DEFAULT_CATALOG = {"categories":[{"id":"yesillikler","name":"Yeşillikler"}],"products":[{"id":"kivircik-marul","category_id":"yesillikler","name":"Kıvırcık Marul","description":"Salata, dürüm ve sandviç hazırlığı için toptan kıvırcık marul.","unit":"1 poşet · 10 adet","image":"/img/arsiv/kivircik-akdeniz.webp","active":1,"is_new":0}],"campaigns":[]};
// Firebase sürümü: sunucu yok, sayfalar tarayıcıda ve yayın öncesi bu şablonlardan üretilir.
const WHATSAPP_NUMBER = '905535758560';
const contactMessage = 'Merhaba, Yeşil Hat Antalya’dan kıvırcık marul tedariki için fiyat ve teslimat bilgisi almak istiyorum.';
function whatsapp(env, message) {
  const n = (env && env.WHATSAPP_NUMBER) || WHATSAPP_NUMBER;
  return /^90\d{10}$/.test(n) ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(message) : null;
}
const districts = ['Aksu', 'Kepez', 'Konyaaltı', 'Muratpaşa', 'Korkuteli', 'Döşemealtı'];
const PHONE = '0553 575 85 60', TEL = 'tel:+905535758560';
const deliveryRule = 'Saat 16.00’ya kadar verilen siparişler aynı gün akşam, sonrakiler ertesi gün akşam teslim edilir. Cumartesi teslimat yoktur; cumartesi siparişleri pazar akşamı teslim edilir.';
// Sık sorulan sorular: sayfada ve Google işaretlemesinde (FAQPage) aynı metin
const FAQ = [
  ['Kıvırcık marul nasıl paketleniyor?', 'Bir poşette 10 adet kıvırcık marul bulunur.'],
  ['Hangi ilçelere teslimat yapıyorsunuz?', 'Antalya’da Aksu, Kepez, Konyaaltı ve Muratpaşa’ya teslimat yapıyoruz. Korkuteli ve Döşemealtı’na sevkiyat günü ayrıca bildirilir.'],
  ['Siparişim ne zaman gelir?', deliveryRule],
  ['Düzenli sipariş verebilir miyim?', 'Haftalık ihtiyacınızı ve sipariş sıklığınızı not olarak yazabilirsiniz. Tedarik planını birlikte görüşelim.'],
  ['Güncel fiyatı nasıl öğrenirim?', 'Bugünün fiyatı ürünlerin üzerinde ve <a href="/siparis">sipariş ekranında</a> yazar; her gün güncellenir.'],
  ['WhatsApp sohbeti açılmazsa ne yapabilirim?', '<a href="/iletisim">İletişim sayfasını açın.</a> Buradan uygulamayı seçebilir, hazır mesajı kopyalayabilir ya da ' + PHONE + ' numarasını arayabilirsiniz.'],
];
const faqLd = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) })}</script>`;
const businessTypes = ['Dönerci', 'Kebapçı', 'Kafe', 'Restoran', 'Kantin', 'Fast food işletmesi', 'Yemek şirketi', 'Otel', 'Diğer işletme'];

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

const option = (value, label, current) => `<option value="${escapeHtml(value)}"${value === current ? ' selected' : ''}>${escapeHtml(label)}</option>`;
const options = (items, current) => items.map(value => option(value, value, current)).join('');
const checked = value => value ? ' checked' : '';

const icons = {
  chat: '<path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L4 20l1.1-3.5A8.5 8.5 0 1 1 20 11.5Z"/><path d="M9 8.5c0 3 2 5 5 5l1-1.2M9 8.5l1.2 1.2"/>',
  box: '<path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9m-4-14.25 8 3.5"/>',
  pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  basket: '<path d="m4 10 2 9h12l2-9H4Zm3 0 3-5m7 5-3-5m-4 8v3m4-3v3"/>',
  leaf: '<path d="M5 19c7 0 13-5 14-14C10 6 5 12 5 19Zm0 0 7-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4m6-4v4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  share: '<path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M8 11H6v9h12v-9h-2"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  vdots: '<circle cx="12" cy="5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="19" r="1.3"/>',
  addsq: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8m-4-4h8"/>',
  install: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8m-4-4v4m0-12v5m0 0-2.5-2.5M12 13l2.5-2.5"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const brand = `<a class="brand" href="/" aria-label="Yeşil Hat Antalya ana sayfa"><img src="/img/logo-144.webp" width="48" height="48" alt=""><span>Yeşil Hat <small>ANTALYA</small></span></a>`;

// Google için yerel işletme bilgisi (arama sonuçlarında ad, telefon, hizmet bölgesi)
const localBusiness = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'LocalBusiness', name: 'Yeşil Hat Antalya',
  description: 'Antalya’daki işletmelere 10’lu poşetlerle toptan kıvırcık ve düz marul tedariki.', url: 'https://yesilhatantalya.com.tr', telephone: '+905535758560',
  image: 'https://yesilhatantalya.com.tr/img/sef.webp', logo: 'https://yesilhatantalya.com.tr/img/logo.webp',
  '@id': 'https://yesilhatantalya.com.tr/#isletme', address: { '@type': 'PostalAddress', addressLocality: 'Antalya', addressCountry: 'TR' },
  areaServed: districts.map(n => ({ '@type': 'City', name: n + ', Antalya' })),
  sameAs: ['https://www.instagram.com/yesilhatantalya/', 'https://www.tiktok.com/@yesilhatantalya'] })}</script>`;

function page(title, content, { admin = false, storefront = false, path = '', bodyClass = '', description = 'Yeşil Hat Antalya, Antalya’daki işletmelere toptan kıvırcık marul tedarik eder. Ürünleri inceleyin, sipariş talebinizi oluşturun ve WhatsApp’tan iletişime geçin.', ld = '' } = {}) {
  return `<!doctype html>
<html lang="tr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#10291d"><meta name="description" content="${description}">
<title>${escapeHtml(title)}</title>
<link rel="icon" href="/img/favicon.png"><link rel="stylesheet" href="/style.css?v=a66220f1">
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="apple-mobile-web-app-title" content="Yeşil Hat">
${admin ? '<meta name="robots" content="noindex">' : ''}
${path ? `<link rel="canonical" href="https://yesilhatantalya.com.tr${path}">` : ''}${ld}
${path ? `<meta property="og:type" content="website"><meta property="og:site_name" content="Yeşil Hat Antalya"><meta property="og:locale" content="tr_TR"><meta property="og:url" content="https://yesilhatantalya.com.tr${path}"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${description}"><meta property="og:image" content="https://yesilhatantalya.com.tr/img/paylasim.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : ''}
${storefront ? '<link rel="preconnect" href="https://firestore.googleapis.com" crossorigin><script src="/site.js?v=a66220f1" defer></script>' : ''}
</head><body${bodyClass ? ` class="${bodyClass}"` : ''}>${content}</body></html>`;
}

// Günlük fiyat: "150 ₺ (adet 15 ₺)". Adet sayısı birimden okunur ("1 poşet · 10 adet").
const tl = n => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
// Ana ekrana ekle kartı (cloud.js doldurur: Android'de "Ekle" düğmesi, iPhone'da Paylaş → Ana Ekrana Ekle tarifi; yüklüyse ya da kapatıldıysa gizli)
const installHint = `<aside class="install-hint" id="install-hint" hidden><img src="/apple-touch-icon.png" width="44" height="44" alt=""><div><b>Yeşil Hat’ı ana ekranınıza ekleyin</b><p data-ih-how></p><a class="ih-guide" href="/uygulama">Adım adım göster ›</a></div><button type="button" class="ih-add" data-ih-add hidden>Ekle</button><button type="button" class="ih-close" data-ih-close aria-label="Kapat">${icon('close')}</button></aside>`;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;   // ana ekrandan açıldı (yalnız tarayıcıda çağrılır)
const DAYS_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];   // getDay() sırası (siparis.js, cloud.js da kullanır)
const todayStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// ---------- Bayram ve özel gün tatilleri: defterdeki "Tatil günleri" penceresi site/tatil belgesine yazar, cloud.js okur ----------
// Gün: { date: 'YYYY-MM-DD', label: 'Arefe', mode: 'off' (teslimat yok) | 'half' (yarım gün: until saatine kadar verilen sipariş aynı gün) | 'open' }
// Aynı teslim günü kuralı defterde public/js/holidays.js (tatilDay) ve orders.js (deliveryDay) içinde.
let TATIL = [];
const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const noon = k => new Date(k + 'T12:00:00');
const dayMonth = d => d.getDate() + ' ' + MONTHS_TR[d.getMonth()];
const dayLong = d => dayMonth(d) + ' ' + DAYS_TR[d.getDay()];   // "11 Mart Perşembe"
function tatilDay(k) { for (const h of TATIL) for (const x of h.days || []) if (x.date === k) return Object.assign({ name: h.name }, x); return null; }
// İlk teslimat günü: 16.00'dan (yarım günde o günün saatinden) sonra ertesi gün; cumartesi ve tatil günleri atlanır.
// Tatilde "yarım" ya da "var" işaretlenen cumartesi teslimat günüdür. why: kaymaya yol açan tatilin adı.
function deliveryFrom(now) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), t = tatilDay(ymd(d));
  if (now.toTimeString().slice(0, 5) >= ((t && t.mode === 'half' && t.until) || '16:00')) d.setDate(d.getDate() + 1);
  let why = '';
  for (let i = 0; i < 60; i++) {
    const x = tatilDay(ymd(d));
    if (x ? x.mode !== 'off' : d.getDay() !== 6) return { day: d, why, half: !!x && x.mode === 'half' };
    if (x) why = x.name;
    d.setDate(d.getDate() + 1);
  }
  return { day: d, why, half: false };
}
// "12:00" → "12.00’ye" (saatin okunuşuna göre yönelme eki: on ikiye, on altıya, on üçe, otuza)
const SAAT_EK = ['a', 'e', 'ye', 'e', 'e', 'e', 'ya', 'ye', 'e', 'a'], SAAT_EK10 = ['a', 'a', 'ye', 'a', 'a', 'ye'];
function saatEki(hm) {
  const [h, m] = String(hm).split(':'), n = Number(m) || Number(h);
  return h + '.' + m + '’' + (n % 10 || !n ? SAAT_EK[n % 10] : SAAT_EK10[n / 10]);
}
const tatilSorted = h => (h.days || []).slice().sort((a, b) => a.date < b.date ? -1 : 1);
// Duyuru sitede ilk kapalı/yarım günden "show" gün önce başlar, son kapalı/yarım günün sonunda biter
function tatilActive(today) {
  return TATIL.filter(h => {
    const c = tatilSorted(h).filter(x => x.mode !== 'open'); if (!c.length) return false;
    const start = noon(c[0].date); start.setDate(start.getDate() - (Number(h.show) || 7));
    return today >= ymd(start) && today <= c[c.length - 1].date;
  });
}
// Kısa özet: "8 Mart yarım gün, 9–10 Mart teslimat yok"
function tatilSummary(h) {
  const days = tatilSorted(h), out = days.filter(x => x.mode === 'half').map(x => dayMonth(noon(x.date)) + ' yarım gün'), groups = [];
  for (const x of days.filter(y => y.mode === 'off')) {
    const g = groups[groups.length - 1], d = noon(x.date);
    if (g && (d - g.to) / 864e5 < 1.5) g.to = d; else groups.push({ from: d, to: d });
  }
  const range = g => +g.from === +g.to ? dayMonth(g.from) : g.from.getMonth() === g.to.getMonth() ? g.from.getDate() + '–' + dayMonth(g.to) : dayMonth(g.from) + '–' + dayMonth(g.to);
  if (groups.length) out.push(groups.map(range).join(', ') + ' teslimat yok');
  return out.join(', ');
}
function tatilStrip(h) {
  return `<ol class="td-strip">${tatilSorted(h).map(x => { const d = noon(x.date);
    return `<li class="td td-${escapeHtml(x.mode)}"><small>${DAYS_TR[d.getDay()]}</small><b>${dayMonth(d)}</b>${x.label ? `<span>${escapeHtml(x.label)}</span>` : ''}<em>${x.mode === 'off' ? 'Teslimat yok' : x.mode === 'half' ? 'Yarım gün' : 'Teslimat var'}</em>${x.mode === 'half' && x.until ? `<small>Sipariş ${escapeHtml(saatEki(x.until))} kadar</small>` : ''}</li>`; }).join('')}</ol>`;
}
// Sayfanın üstündeki ince şerit; dokununca duyuru metni ve gün gün durum açılır
const tatilBanner = h => `<details class="tatil"><summary><span class="tatil-in">${icon('cal')}<span class="tatil-t"><b>${escapeHtml(h.name)}:</b> ${escapeHtml(tatilSummary(h))}</span><span class="tatil-more">Ayrıntı</span></span></summary>
  <div class="tatil-body">${h.msg ? `<p>${escapeHtml(h.msg)}</p>` : ''}${tatilStrip(h)}</div></details>`;
// "Bugün tükendi" (defterden işaretlenir): ürün görünür ama sipariş alınmaz; ertesi gün kendiliğinden satışa döner
const soldOut = p => !!p.soldOut && p.soldOut === todayStr();
const OUT_TAG = '<span class="tag out-tag">Bugün tükendi</span>';
function priceBlock(product) {
  const price = Number(product.price);
  if (!(price > 0)) return '';
  const per = Number((String(product.unit || '').match(/(\d+)\s*adet/i) || [])[1]);
  const d = String(product.priceDate || ''), today = todayStr();
  const label = !d ? 'Güncel fiyat' : d === today ? 'Bugünün fiyatı' : d.slice(8, 10) + '.' + d.slice(5, 7) + ' fiyatı';
  return `<p class="price" data-price><small>${label}</small><strong>${tl(price)}</strong>${per > 1 ? ` <span>(adet ${tl(Math.round(price / per * 100) / 100)})</span>` : ''}</p>`;
}

function renderProduct(product) {
  return `<article class="product-card" data-product="${escapeHtml(product.id)}" data-category="${escapeHtml(product.category_id)}" data-new="${product.is_new ? 'yes' : 'no'}" data-price="${Number(product.price) > 0 ? Number(product.price) : 0}">
    <div class="product-image">${product.image ? `<img ${imgSrc(product.image)} alt="${escapeHtml(product.name)}" loading="lazy" width="600" height="400">` : icon('leaf')}${product.is_new ? '<span class="tag">Yeni ürün</span>' : ''}</div>
    <div class="product-body"><p class="product-category">${escapeHtml(product.category)}</p>
    <h3 data-name>${escapeHtml(product.name)}</h3><p class="muted">${escapeHtml(product.description)}</p>
    <div class="unit" data-unit>${icon('box')}<span>${escapeHtml(product.unit)}</span></div>${priceBlock(product)}
    <div class="product-actions"><div class="stepper">
    <button type="button" data-less aria-label="${escapeHtml(product.name)} ekleme miktarını azalt">−</button>
    <input type="number" min="1" max="500" step="1" inputmode="numeric" value="1" data-amount aria-label="${escapeHtml(product.name)} ekleme miktarı">
    <button type="button" data-more aria-label="${escapeHtml(product.name)} ekleme miktarını artır">+</button></div>
    <button class="button" type="button" data-add>${icon('basket')} Sepete ekle</button></div>
    <a class="cart-shortcut" href="#siparis" data-added hidden></a></div>
  </article>`;
}

// Sipariş formu: ana sayfa ve /siparis ekranında ortak (siparis.js aynı alanları kullanır)
function orderForm() {
  return `<form id="order-form" class="order-card" method="post" action="/siparis">
      <div class="panel-title"><p class="eyebrow">Sipariş paneli</p>${icon('basket')}</div><h2>Siparişiniz</h2><p class="cart-count" id="form-count"></p>
      <div id="order-lines" class="empty"><p class="muted">Sepetiniz boş.</p><a href="#urunler">Ürün seçin</a></div>
      <label class="hp" aria-hidden="true">Web sitesi<input name="website" tabindex="-1" autocomplete="off"></label>
      <fieldset id="order-details" hidden disabled><legend>İşletme bilgileri</legend>
        <div class="saved-info" id="saved-info" hidden><div><strong id="saved-name"></strong><small id="saved-meta"></small></div><button class="subtle" type="button" id="edit-info">Düzenle</button></div>
        <div class="form-grid" id="info-fields">
          <label>İşletme adı<input name="business" required maxlength="100" autocomplete="organization"></label>
          <label>Yetkili adı<input name="contact" required maxlength="80" autocomplete="name"></label>
          <label>İletişim telefonu<input name="phone" type="tel" required maxlength="30" autocomplete="tel"></label>
          <label>İşletme türü<select name="businessType" required>${option('', 'Seçin', '')}${options(businessTypes)}</select></label>
          <label>İlçe<select name="district" required>${option('', 'Seçin', '')}${options([...districts, 'Diğer ilçe'])}</select></label>
          <label id="other-label" hidden>İlçe adı<input name="otherDistrict" disabled maxlength="65" autocomplete="address-level2"></label>
        </div>
        <p class="delivery-hint" id="delivery-hint" role="status" hidden></p>
        <label>Teslimat veya sipariş notu <small>(isteğe bağlı)</small><textarea name="note" rows="2" maxlength="300" placeholder="Örn. hafta içi sabah teslimat"></textarea></label>
        <label class="check wk-toggle"><input type="checkbox" id="weekly-on"> Her hafta tekrarlansın</label>
        <fieldset class="wk-days" id="wk-days" hidden disabled><legend>Hangi günler?</legend>
          <div class="wk-chips">${[[1, 'Pzt', 'Pazartesi'], [2, 'Sal', 'Salı'], [3, 'Çar', 'Çarşamba'], [4, 'Per', 'Perşembe'], [5, 'Cum', 'Cuma'], [0, 'Paz', 'Pazar']].map(([v, s, l]) => `<label><input type="checkbox" name="weekly" value="${v}" aria-label="${l}"><span aria-hidden="true">${s}</span></label>`).join('')}</div>
          <p class="wk-err" id="wk-err" role="alert" hidden>En az bir gün seçin.</p>
          <p class="muted fine">Seçtiğiniz günlerde aynı siparişi hazırlarız (cumartesi teslimat yok). Değişiklik ya da iptal için WhatsApp’tan yazmanız yeterli.</p>
        </fieldset>
        <p class="muted fine">İletişim bilgileriniz siparişinizi almak ve teslim etmek için kaydedilir; sonraki siparişiniz için yalnızca bu telefonda hatırlanır. <a href="/kvkk" target="_blank">KVKK Aydınlatma Metni</a></p>
        <input type="hidden" name="key" id="order-key">
        <input type="hidden" name="source" id="order-source">
        <p class="wk-err" id="price-note" role="alert" hidden></p>
        <button class="button wide" type="submit" id="send-order">${icon('chat')} <span>Siparişi gönder</span></button>
        <p class="muted fine center">Gönderince talep kodunuz ve WhatsApp onay mesajınız hazırlanır.</p>
      </fieldset>
    </form>`;
}

// /siparis (4B, açık premium): öne çıkan ürün hazır poşet seçenekleriyle, diğerleri sade satırlar
const qtyStepper = name => `<div class="stepper"><button type="button" data-less aria-label="${escapeHtml(name)} azalt">−</button><input type="number" min="1" max="500" step="1" inputmode="numeric" value="1" data-amount aria-label="${escapeHtml(name)} miktarı"><button type="button" data-more aria-label="${escapeHtml(name)} artır">+</button></div>`;
const productAttrs = p => `data-product="${escapeHtml(p.id)}" data-category="${escapeHtml(p.category_id)}" data-new="${p.is_new ? 'yes' : 'no'}" data-price="${Number(p.price) > 0 ? Number(p.price) : 0}"${soldOut(p) ? ' data-out="1"' : ''}`;
// Defterden yüklenen fotoğraf ayrı belgede durur ("foto:<ürün>:<sürüm>" → site/foto-<ürün>, katalog küçük kalsın):
// şeffaf yer tutucu basılır, fotoğrafı cloud.js yhPhotos koyar
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const imgSrc = src => /^foto:/.test(src) ? `src="${BLANK}" data-foto="${escapeHtml(src)}"` : `src="${escapeHtml(src)}"`;
// Arşiv fotoğrafının sayfaya göre küçük kopyası (scripts/kucuk-gorseller.py): k = liste kutusu, g = geniş kart. Kopya yoksa asıl görsel yüklenir.
// Ana sayfa galerisi: asıl fotoğrafın (941 px) yanında 600 px kopyası (o/); telefon küçüğünü, büyük ekran asılını seçer.
// wide: telefonda kart yatay (1.6), dikey fotoğrafın yalnız ortası görünür; oraya yatay kopya (g/, 3:2) iner
const galImg = (name, alt, sizes, wide) => (wide ? `<picture><source media="(max-width: 700px)" srcset="/img/arsiv/g/${name}.webp">` : '')
  + `<img src="/img/arsiv/${name}.webp" srcset="/img/arsiv/o/${name}.webp 600w, /img/arsiv/${name}.webp 941w" sizes="${sizes}" alt="${alt}" width="941" height="1672" loading="lazy">` + (wide ? '</picture>' : '');
const sized = (src, dir) => {
  const small = /^\/img\/arsiv\/[\w-]+\.webp$/.test(src) ? src.replace('/img/arsiv/', `/img/arsiv/${dir}/`) : src;
  return imgSrc(small) + (small !== src ? ` onerror="this.onerror=null;this.src='${escapeHtml(src)}'"` : '');
};
function renderFeatured(p) {
  const per = Number((String(p.unit || '').match(/(\d+)\s*adet/i) || [])[1]), off = soldOut(p) ? ' disabled' : '';
  return `<article class="feat" ${productAttrs(p)}>
    <div class="feat-img">${p.image ? `<img ${sized(p.image, 'g')} alt="${escapeHtml(p.name)}" width="600" height="400">` : icon('leaf')}${off ? OUT_TAG : ''}</div>
    <div class="feat-body">
      <div class="feat-title"><h2 data-name>${escapeHtml(p.name)}</h2>${Number(p.price) > 0 ? `<strong>${tl(Number(p.price))}</strong>` : ''}</div>
      <p class="feat-unit" data-unit><span>${escapeHtml(p.unit)}</span>${Number(p.price) > 0 && per > 1 ? ` · adet ${tl(Math.round(p.price / per * 100) / 100)}` : ''}</p>
      ${Number(p.price) > 0 && p.priceDate ? `<p class="feat-date">Fiyat güncelleme tarihi: ${escapeHtml(String(p.priceDate).split('-').reverse().join('.'))}</p>` : ''}
      <div class="feat-hidden">${priceBlock(p)}</div>
      <div class="feat-rule"></div>
      <div class="feat-lbl"><span>Poşet sayısı</span><button type="button" class="link" data-custom${off}>Başka miktar</button></div>
      <div class="presets">${[1, 2, 3, 5, 10].map(n => `<button type="button" data-preset="${n}" aria-label="${n} poşet"${off}>${n}</button>`).join('')}</div>
      <div class="feat-custom" hidden>${qtyStepper(p.name)}<button class="oi-add" type="button" data-add>Ekle</button></div>
      <p class="feat-sum" data-sum>${off ? 'Bugün tükendi' : 'Poşet sayısını seçin'}</p>
      <a class="cart-shortcut" href="#siparis" data-added hidden></a>
    </div>
  </article>`;
}
function renderOrderItem(p) {
  return `<article class="order-item" ${productAttrs(p)}>
    <div class="oi-img">${p.image ? `<img ${sized(p.image, 'k')} alt="" loading="lazy" width="96" height="96">` : icon('leaf')}</div>
    <div class="oi-body"><h3><span data-name>${escapeHtml(p.name)}</span></h3>
      <p class="oi-meta" data-unit><span>${escapeHtml(p.unit)}</span>${Number(p.price) > 0 ? ' · ' + tl(Number(p.price)) : ''}${p.is_new ? ' · <em>Yeni</em>' : ''}</p>
      <div class="feat-hidden">${priceBlock(p)}</div></div>
    <div class="oi-act">${qtyStepper(p.name)}${soldOut(p) ? '<button class="oi-add" type="button" data-add disabled>Tükendi</button>' : `<button class="oi-add" type="button" data-add>${icon('plus')} Ekle</button>`}</div>
    <a class="cart-shortcut" href="#siparis" data-added hidden></a>
  </article>`;
}
// Poşet hesaplayıcı: günlük porsiyon → haftalık poşet önerisi (siparis.js hesaplar)
// PORSIYON_ADET: bir marulun kaç porsiyon/dürüme yettiği (tahmini; işletme bilgisine göre değiştirilir)
const PORSIYON_ADET = 12;
function needCalc(p) {
  return `<details class="need-calc" data-need="${escapeHtml(p.id)}" data-per-head="${PORSIYON_ADET}"><summary>Ne kadar sipariş vermeliyim?</summary>
    <label>Günde kaç dürüm ya da porsiyon çıkarıyorsunuz?<input type="number" min="1" max="5000" inputmode="numeric" placeholder="Örn. 120" data-need-in></label>
    <p data-need-out aria-live="polite">Sayıyı yazın, haftalık poşet ihtiyacınızı hesaplayalım.</p>
    <button type="button" class="oi-add" data-need-add hidden></button></details>`;
}
function renderOrderPage({ products, chat, featured, campaigns = [] }) {
  const feat = products.find(p => p.id === featured) || products[0];
  const rest = products.filter(p => p !== feat);
  return page('Sipariş ver | Yeşil Hat Antalya', `
<header class="op-top"><div class="op-wrap op-bar"><a class="op-brand" href="/" aria-label="Yeşil Hat Antalya ana sayfa"><img src="/img/logo-144.webp" width="36" height="36" alt=""><span>Yeşil Hat<small>ANTALYA</small></span></a>
  <span class="op-when">${icon('box')} <span data-when>Bugün akşam teslim</span></span></div></header>
<main id="icerik" class="order-app op-wrap" data-page="siparis">
  <h1 id="urunler">Kaç poşet <em>istersiniz?</em></h1>
  <p class="op-sub"><span data-cutoff-now>Bugünün fiyatları</span> <button type="button" class="link" data-rules>Teslimat saatleri</button> · <a class="link" href="/siparislerim">Siparişlerim</a></p>
  <div class="op-rules" id="cutoff-note" hidden>Saat 16.00’ya kadar verilen siparişler aynı gün akşam, sonrakiler ertesi gün akşam teslim edilir. Cumartesi teslimat yoktur; cumartesi siparişleri pazar akşamı teslim edilir. Döşemealtı ve Korkuteli’ye sevkiyat günü ayrıca bildirilir.</div>
  <div id="katalog">${campaigns.length ? `<div class="op-camps">${campaigns.map(c => `<p class="op-camp"><b>${escapeHtml(c.title)}</b>${c.description ? ` <span>${escapeHtml(c.description)}</span>` : ''}</p>`).join('')}</div>` : ''}
  ${feat ? renderFeatured(feat) : ''}
  ${feat && !soldOut(feat) ? needCalc(feat) : ''}
  ${rest.length ? `<h2 class="op-sec">Diğer ürünler</h2><div class="order-list">${rest.map(renderOrderItem).join('')}</div>` : ''}
  <p id="no-products" class="muted" role="status"${products.length ? ' hidden' : ''}>Şu anda ürün bulunmuyor.</p></div>
  <div hidden><button type="button" data-filter="all" aria-pressed="true">Tümü</button></div>
  <noscript><p>Ürün ve miktar bilgilerinizi <a href="${escapeHtml(chat || '/iletisim')}">WhatsApp’tan</a> iletebilirsiniz.</p></noscript>
  <section class="order-section oa-panel" id="siparis">${orderForm()}</section>
</main>
<a class="checkout-bar" href="#siparis" data-cart-link hidden><span class="cb-text"><span class="cb-total">Sepet</span><small data-cb-sub></small></span><span class="cb-count" id="cart-count" hidden></span><b data-cb-go>Devam et</b></a>
<div class="visually-hidden" aria-live="polite" id="cart-status"></div>
<footer class="oa-foot"><div class="op-wrap"><span><a href="/siparislerim">Siparişlerim</a> · <a href="/uygulama">Uygulamayı yükle</a> · <a href="/kvkk">KVKK</a> · Sorunuz mu var? <a href="${escapeHtml(chat || '/iletisim')}" target="_blank" rel="noopener noreferrer">WhatsApp’tan yazın</a> · <a href="${TEL}">${PHONE}</a></span></div></footer>
`, { storefront: true, path: '/siparis', bodyClass: 'op-page op-fill', description: 'Yeşil Hat Antalya sipariş ekranı: ürünü ve poşet sayısını seçin, bugünün fiyatını görün, siparişinizi gönderin. 16.00’ya kadar verilen sipariş aynı gün akşam teslim edilir.' });
}

// /siparislerim: bu telefondan verilen siparişler ve durumları (liste telefonda tutulur, durum Firestore'dan okunur)
function renderMyOrders({ chat }) {
  return page('Siparişlerim | Yeşil Hat Antalya', `
<header class="op-top"><div class="op-wrap op-bar"><a class="op-brand" href="/" aria-label="Yeşil Hat Antalya ana sayfa"><img src="/img/logo-144.webp" width="36" height="36" alt=""><span>Yeşil Hat<small>ANTALYA</small></span></a>
  <a class="op-mine" href="/siparis">Sipariş ver</a></div></header>
<main id="icerik" class="order-app op-wrap" data-page="siparislerim">
  <h1>Sipariş<em>lerim</em></h1>
  <p class="op-sub">Bu telefondan verdiğiniz siparişler. Durum, biz güncelledikçe değişir.</p>
  <div id="my-orders" class="my-orders" aria-live="polite"><p class="muted">Yükleniyor…</p></div>
  ${installHint}
</main>
<footer class="oa-foot"><div class="op-wrap"><span><a href="/uygulama">Uygulamayı yükle</a> · <a href="/kvkk">KVKK</a> · Sorunuz mu var? <a href="${escapeHtml(chat || '/iletisim')}" target="_blank" rel="noopener noreferrer">WhatsApp’tan yazın</a> · <a href="${TEL}">${PHONE}</a></span></div></footer>
`, { storefront: true, admin: true, bodyClass: 'op-page op-fill', description: 'Bu telefondan verdiğiniz Yeşil Hat Antalya siparişleri ve durumları.' });
}

// /kvkk: kişisel verilerin korunması aydınlatma metni
function renderKvkk() {
  return page('KVKK Aydınlatma Metni | Yeşil Hat Antalya', `
<header class="op-top"><div class="op-wrap op-bar"><a class="op-brand" href="/" aria-label="Yeşil Hat Antalya ana sayfa"><img src="/img/logo-144.webp" width="36" height="36" alt=""><span>Yeşil Hat<small>ANTALYA</small></span></a>
  <a class="op-mine" href="/siparis">Sipariş ver</a></div></header>
<main id="icerik" class="order-app op-wrap legal">
  <h1>KVKK Aydınlatma Metni</h1>
  <p>6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) uyarınca, veri sorumlusu sıfatıyla <b>Yeşil Hat Antalya</b> olarak kişisel verilerinizi aşağıda açıklanan şekilde işliyoruz.</p>
  <h2>İşlenen veriler</h2>
  <p>Sipariş formunda verdiğiniz işletme adı ve türü, yetkili adı, iletişim telefonu, ilçe, sipariş notu; sipariş ettiğiniz ürünler, miktarlar, sipariş tarihi ve saati. Sitenin hangi kaynaktan açıldığı (örneğin broşür, kartvizit) de siparişe eklenir.</p>
  <h2>İşleme amaçları ve hukuki sebep</h2>
  <p>Verileriniz siparişinizi almak, hazırlamak ve teslim etmek, sizinle WhatsApp veya telefonla iletişim kurmak, sipariş ve cari hesap kayıtlarını tutmak amacıyla işlenir. Hukuki sebep; bir sözleşmenin kurulması ve ifası (KVKK m. 5/2-c), hukuki yükümlülüklerimizin yerine getirilmesi (m. 5/2-ç) ve meşru menfaatimizdir (m. 5/2-f).</p>
  <h2>Aktarım</h2>
  <p>Veriler, sipariş sisteminin barındırıldığı Google Firebase hizmetinin Avrupa’daki sunucularında saklanır. Bu nedenle verileriniz yurt dışına aktarılmış olur (KVKK m. 9). Siparişinizi WhatsApp üzerinden onayladığımızda mesajlaşma hizmeti olarak WhatsApp kullanılır. Verileriniz bunlar dışında üçüncü kişilerle paylaşılmaz, satılmaz.</p>
  <h2>Telefonunuzda tutulan bilgiler</h2>
  <p>Sonraki siparişlerinizi kolaylaştırmak için işletme bilgileriniz, son sepetiniz ve verdiğiniz siparişlerin listesi yalnızca sizin telefonunuzun tarayıcısında saklanır. Tarayıcı verilerini silerek bunları kaldırabilirsiniz.</p>
  <h2>Uygulama olarak kullanım</h2>
  <p>Siteyi ana ekrana ekleyip uygulama olarak açtığınızda, kaç cihazda kullanıldığını görebilmek için cihaz türü (iPhone, Android, Windows, Mac) ile ilk ve son açılış tarihi, kimliğinizle ilişkilendirilmeyen rastgele bir numarayla kaydedilir. Bu şekilde verilen siparişe “Uygulama (iPhone)” gibi bir kaynak bilgisi eklenir.</p>
  <h2>Saklama süresi</h2>
  <p>Sipariş ve cari hesap kayıtları, ilgili mevzuatın öngördüğü süreler boyunca saklanır; süre dolduğunda silinir veya anonim hale getirilir.</p>
  <h2>Haklarınız</h2>
  <p>KVKK m. 11 uyarınca kişisel verilerinizin işlenip işlenmediğini öğrenme, bilgi talep etme, düzeltilmesini veya silinmesini isteme, işlemeye itiraz etme ve zarara uğramanız hâlinde tazminat talep etme haklarına sahipsiniz. Başvurularınızı WhatsApp veya telefon ile <a href="${TEL}"><b>${PHONE}</b></a> numarasına iletebilirsiniz.</p>
  <p class="muted fine">Son güncelleme: Aralık 2026</p>
</main>
${siteFooter()}`, { path: '/kvkk', bodyClass: 'op-page', description: 'Yeşil Hat Antalya KVKK aydınlatma metni: sipariş formunda alınan kişisel veriler, işleme amaçları, saklama süresi ve haklarınız.' });
}

// Teslimat haritası: gerçek ilçe sınırları (scripts/teslimat-haritasi.py, OpenStreetMap verisi)
const deliveryMap = `<figure class="dmap"><img src="/img/teslimat-haritasi.svg" width="360" height="317" loading="lazy" decoding="async" alt="Teslimat bölgeleri haritası: Konyaaltı, Muratpaşa, Kepez ve Aksu’ya her gün; Döşemealtı ve Korkuteli’ye sevkiyat günüyle teslimat.">
  <figcaption><span class="dm-key"><i class="dm-near"></i>Her gün teslimat</span><span class="dm-key"><i class="dm-far"></i>Sevkiyat günüyle</span>
  <small>İlçe sınırları yaklaşıktır. Harita verisi © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> katkıcıları.</small></figcaption></figure>`;

function renderStorefront({ categories, products, campaigns, canManage, chat }) {
  return page('Yeşil Hat Antalya | İşletmelere Toptan Tedarik', `
<a class="skip" href="#icerik">İçeriğe geç</a>
<header id="baslangic" class="site-header"><div class="wrap topbar">
  ${brand}
  <nav aria-label="Ana menü"><a href="#urunler">Ürünler</a><a href="#teslimat">Teslimat</a><a href="/siparis">Sipariş</a></nav>
  <a class="button header-chat" href="${escapeHtml(chat || '/iletisim')}" target="_blank" rel="noopener noreferrer">${icon('chat')} WhatsApp</a>
</div></header>
<main id="icerik" data-page="home">
  <section class="hero"><div class="wrap hero-grid">
    <div class="hero-content"><p class="eyebrow">${icon('pin')} Antalya · Toptan tedarik</p>
      <h1>Mutfağınıza<br><em>kıvırcık marul.</em></h1>
      <p>Antalya’daki profesyonel mutfaklara 10’lu poşetlerle kıvırcık marul tedarik ediyoruz.</p>
      <div class="hero-actions"><a class="button primary" href="/siparis">${icon('basket')} Sipariş oluştur</a><a class="button outline" href="${escapeHtml(chat || '/iletisim')}" target="_blank" rel="noopener noreferrer">${icon('chat')} WhatsApp’tan yaz</a></div>
      <a class="hero-help" href="/iletisim">Sohbet açılmıyor mu?</a>
    </div>
    <figure class="hero-image"><picture>${['avif', 'webp'].map(t => `<source media="(max-width: 750px)" type="image/${t}" srcset="/img/sef-tel-744.${t} 744w, /img/sef-tel.${t} 872w" sizes="100vw">`).join('')}<img src="/img/sef.webp" width="872" height="1550" alt="Profesyonel mutfakta şefin elinde taze kıvırcık marul" fetchpriority="high"></picture></figure>
  </div></section>

  <div class="facts"><div class="wrap facts-grid">
    <div>${icon('box')}<span><strong>Poşetli tedarik</strong><small>1 poşette 10 adet kıvırcık marul</small></span></div>
    <div>${icon('pin')}<span><strong>Antalya içi teslimat</strong><small>6 ilçeye planlı teslimat</small></span></div>
    <div>${icon('chat')}<span><strong>Doğrudan iletişim</strong><small>Fiyat ve teslimat için WhatsApp</small></span></div>
  </div></div>

  <div id="katalog">${campaigns.length ? `<section class="campaigns wrap" aria-labelledby="campaign-title"><h2 id="campaign-title">Kampanyalar</h2><div class="campaign-grid">${campaigns.map(c => `<article><h3>${escapeHtml(c.title)}</h3><p>${escapeHtml(c.description)}</p></article>`).join('')}</div></section>` : ''}

  <section class="showcase section" id="urunler"><div class="wrap">
    <div class="section-head"><div><h2>Ürünlerimiz</h2><p class="muted">Bugünün fiyatlarıyla. Siparişi birkaç dokunuşla verin.</p></div></div>
    <div class="showcase-grid">${products.map(p => `<article class="show-card${soldOut(p) ? ' out' : ''}" data-show="${escapeHtml(p.id)}"><div class="show-img">${p.image ? `<img ${sized(p.image, 'g')} alt="${escapeHtml(p.name)}" loading="lazy" width="600" height="400">` : icon('leaf')}${soldOut(p) ? OUT_TAG : p.is_new ? '<span class="tag">Yeni</span>' : ''}</div>
      <div class="show-body"><h3>${escapeHtml(p.name)}</h3><p class="muted">${escapeHtml(p.unit)}</p>${priceBlock(p)}<a class="button primary" href="/siparis">${icon('basket')} Sipariş ver</a></div></article>`).join('')}</div>
  </div></section></div>

  <section class="steps-band section"><div class="wrap">
    <div class="section-head"><div><h2>Nasıl sipariş verilir?</h2></div></div>
    <ol class="how-steps">
      <li><span>1</span><h3>Poşet sayısını seçin</h3><p>Sipariş ekranında ürünü ve miktarı seçin; tutar anında görünür.</p></li>
      <li><span>2</span><h3>Bilgilerinizi bir kez yazın</h3><p>İşletme adı, telefon ve ilçe. Sonraki siparişlerde hatırlanır.</p></li>
      <li><span>3</span><h3>Onayı WhatsApp’tan alın</h3><p>Siparişiniz bize anında düşer; teslimat gününü WhatsApp’tan onaylarız.</p></li>
    </ol>
    <a class="button primary wide-mobile" href="/siparis">${icon('basket')} Sipariş ekranını aç</a>
    <p class="steps-app"><a href="/uygulama">Telefonunuza uygulama olarak ekleyin ›</a></p>
  </div></section>

  <section class="kitchens wrap"><div class="section-head"><div><h2>Servise hazırlık</h2><p class="muted">Antalya’daki profesyonel mutfakların her gün kullandığı yeşillik.</p></div></div>
    <div class="kitchen-grid">
      <article>${galImg('kivircik-doner', 'Döner tezgâhında taze kıvırcık marul', '(max-width: 900px) 50vw, 300px')}<div><h3>Döner ve kebap</h3><p>Dürüm ve tabak servisi için günlük poşet ihtiyacınız.</p></div></article>
      <article>${galImg('duz-marul-sarma', 'Marul yaprağında tavuk servisi', '(max-width: 900px) 50vw, 300px')}<div><h3>Restoranlar</h3><p>Salata, sarma ve garnitür için taze yeşillik.</p></div></article>
      <article>${galImg('kivircik-kafe', 'Kafe sandviç tezgâhında kıvırcık marul', '(max-width: 900px) 50vw, 300px')}<div><h3>Kafe ve kantin</h3><p>Sandviç ve salata hazırlığına haftalık plan.</p></div></article>
      <article>${galImg('duz-marul-burger', 'Burgerde düz marul', '(max-width: 900px) 50vw, 300px')}<div><h3>Fast food</h3><p>Burger ve wrap için çıtır, temiz yapraklar.</p></div></article>
    </div></section>

  <section class="origin section"><div class="wrap">
    <div class="section-head"><div><h2>Tarladan mutfağa</h2><p class="muted">Tarladan poşete, poşetten mutfağınıza.</p></div></div>
    <div class="origin-grid">
      <figure>${galImg('duz-marul-tarla', 'Gün doğumunda marul tarlası, arkada Toroslar', '33vw', 1)}<figcaption><b>Tarlada</b>Taze toplanır, özenle ayıklanır.</figcaption></figure>
      <figure>${galImg('kivircik-poset', 'Poşetlenmiş kıvırcık marul', '33vw', 1)}<figcaption><b>Poşette</b>10’lu poşetlerle, temiz ve sayılı.</figcaption></figure>
      <figure>${galImg('kivircik-mal-kabul', 'Mutfakta mal kabul, yeşil kasa', '33vw', 1)}<figcaption><b>Mutfağınızda</b>16.00’ya kadar verilen sipariş aynı gün akşam.</figcaption></figure>
    </div>
  </div></section>

  <section class="delivery section" id="teslimat"><div class="wrap delivery-grid">
    <div><p class="eyebrow">${icon('pin')} Antalya</p><h2>Teslimat bölgeleri</h2><p>${deliveryRule} <a href="/teslimat-bolgeleri">Teslimat bölgeleri ›</a></p></div>
    ${deliveryMap}
    <div class="routes"><div><h3>Teslimat yapılan ilçeler</h3><ul>${districts.slice(0, 4).map(d => `<li>${d}</li>`).join('')}</ul></div>
    <div><h3>Sevkiyat günü bildirilir</h3><ul>${districts.slice(4).map(d => `<li>${d}</li>`).join('')}</ul></div></div>
  </div></section>

  <section class="section help"><div class="wrap delivery-grid">
    <div><h2>Sık sorulan sorular</h2><p>Yeşil Hat Antalya olarak üreticilerden temin ettiğimiz kıvırcık marulu işletmelere ulaştırıyoruz.</p></div>
    <div>
      ${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n      ')}
    </div>
  </div></section>
  <section class="cta-band"><div class="wrap cta-row"><div><h2>Mutfağınız için bugün sipariş verin</h2><p>16.00’ya kadar verilen sipariş bugün akşam teslim.</p></div><a class="button primary" href="/siparis">${icon('basket')} Sipariş ver</a></div></section>
</main>
<div class="mobile-actions"><a class="button outline" href="${escapeHtml(chat || '/iletisim')}" target="_blank" rel="noopener noreferrer">${icon('chat')} WhatsApp</a><a class="button primary" href="/siparis">${icon('basket')} <span>Sipariş ver</span></a></div>
<div class="visually-hidden" aria-live="polite" id="cart-status"></div>
${siteFooter(canManage)}
`, { storefront: true, path: '/', ld: localBusiness + faqLd });
}

// Alt bilgi: açık telefon, hizmet bölgesi, çalışma düzeni (Google işletmenin gerçek olduğunu buradan da anlar)
function siteFooter(canManage = false) {
  return `<footer><div class="wrap footer-row">${brand}<div class="footer-info">
  <p><b>Telefon / WhatsApp:</b> <a href="${TEL}">${PHONE}</a></p>
  <p><b>Hizmet bölgesi:</b> Antalya · ${districts.join(', ')}</p>
  <p><b>Sipariş:</b> her gün site ve WhatsApp’tan · <b>Teslimat:</b> akşam, cumartesi hariç</p></div>
  <div class="footer-links"><a href="/iletisim">İletişim</a><a href="/uygulama">Uygulamayı yükle</a><a href="/teslimat-bolgeleri">Teslimat bölgeleri</a><a href="/donerciler-icin-kivircik-marul">Dönerciler için</a><a href="/restoran-kafe-toptan-marul">Restoran ve kafeler</a><a href="https://www.instagram.com/yesilhatantalya/" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@yesilhatantalya" target="_blank" rel="noopener">TikTok</a><a href="/kvkk">KVKK</a>${canManage ? '<a href="/yonetim">Yönetim alanı</a>' : ''}</div></div></footer>`;
}
// Bilgi sayfası (KVKK düzeninde): başlık, metin, sipariş/iletişim kutusu, alt bilgi
function infoPage(path, title, description, body) {
  return page(title + ' | Yeşil Hat Antalya', `
<header class="op-top"><div class="op-wrap op-bar"><a class="op-brand" href="/" aria-label="Yeşil Hat Antalya ana sayfa"><img src="/img/logo-144.webp" width="36" height="36" alt=""><span>Yeşil Hat<small>ANTALYA</small></span></a>
  <a class="op-mine" href="/siparis">Sipariş ver</a></div></header>
<main id="icerik" class="order-app op-wrap legal">${body}
  <div class="info-cta"><a class="button primary" href="/siparis">${icon('basket')} Sipariş oluştur</a><a class="button outline" href="${escapeHtml(whatsapp(null, contactMessage))}" target="_blank" rel="noopener noreferrer">${icon('chat')} WhatsApp’tan yaz</a></div>
  <p class="muted">Telefon: <a href="${TEL}">${PHONE}</a></p>
</main>
${siteFooter()}`, { path, description, ld: localBusiness, bodyClass: 'op-page' });
}
const deliveryList = () => `<ul>${districts.slice(0, 4).map(d => `<li><b>${d}</b>: 16.00’ya kadar verilen sipariş aynı gün akşam, sonrası ertesi gün akşam.</li>`).join('')}${districts.slice(4).map(d => `<li><b>${d}</b>: sevkiyat günü siparişte bildirilir.</li>`).join('')}</ul>`;
function renderDeliveryAreas() {
  return infoPage('/teslimat-bolgeleri', 'Antalya Toptan Marul Teslimat Bölgeleri', 'Yeşil Hat Antalya’nın toptan kıvırcık marul teslimat yaptığı ilçeler: Aksu, Kepez, Konyaaltı, Muratpaşa, Korkuteli, Döşemealtı. Teslimat saatleri ve kuralları.', `
  <h1>Antalya’da toptan marul teslimat bölgeleri</h1>
  <p>Yeşil Hat Antalya, kıvırcık marulu 10’lu poşetlerle işletmenizin kapısına getirir. Teslimat yaptığımız ilçeler ve teslimat zamanları:</p>
  ${deliveryList()}
  <h2>Teslimat zamanı</h2><p>${deliveryRule}</p>
  <h2>Siparişi nasıl veririm?</h2><p><a href="/siparis">Sipariş ekranında</a> ürünü ve poşet sayısını seçip işletme bilgilerinizi yazmanız yeterli; siparişi WhatsApp’tan onaylarız. Düzenli siparişlerde haftalık planı birlikte yaparız.</p>
  ${deliveryMap}`);
}
function renderDonerPage() {
  return infoPage('/donerciler-icin-kivircik-marul', 'Dönerciler için Toptan Kıvırcık Marul', 'Antalya’daki dönerci ve kebapçılara 10’lu poşetlerle toptan kıvırcık marul. 16.00’ya kadar verilen sipariş aynı gün akşam teslim.', `
  <h1>Dönerciler için toptan kıvırcık marul</h1>
  <p>Dürüm, tabak ve porsiyon servisinde kıvırcık marul her gün tükenir. Yeşil Hat Antalya, Antalya’daki dönerci ve kebapçılara kıvırcık marulu <b>10’lu poşetlerle</b>, sayılı ve temiz olarak ulaştırır.</p>
  <h2>Neden poşet poşet?</h2><p>Poşetteki adet sabit olduğu için günlük ihtiyacınızı kolay hesaplarsınız; tezgâhta tartı ve ayıklama derdi azalır.</p>
  <h2>Günlük ve düzenli sipariş</h2><p>Gün içinde ihtiyaç çıkarsa saat 16.00’ya kadar verdiğiniz sipariş aynı gün akşam gelir. Her gün ya da haftanın belirli günleri sipariş veriyorsanız planı birlikte yapar, hatırlatırız.</p>
  <h2>Fiyat</h2><p>Bugünün poşet fiyatı <a href="/siparis">sipariş ekranında</a> yazar ve her gün güncellenir.</p>
  <h2>Teslimat yaptığımız ilçeler</h2>${deliveryList()}`);
}
function renderRestaurantPage() {
  return infoPage('/restoran-kafe-toptan-marul', 'Restoran ve Kafeler için Toptan Marul', 'Antalya’daki restoran, kafe, kantin ve fast food işletmelerine toptan kıvırcık marul tedariki. Poşetle teslim, günlük fiyat, düzenli sipariş.', `
  <h1>Restoran ve kafeler için toptan marul</h1>
  <p>Salata, sarma, garnitür, sandviç ve burger hazırlığı için taze yeşillik. Yeşil Hat Antalya; restoran, kafe, kantin, otel ve fast food işletmelerine kıvırcık marulu 10’lu poşetlerle teslim eder.</p>
  <h2>Kimler için?</h2><ul><li><b>Restoranlar:</b> salata, sarma ve garnitür</li><li><b>Kafe ve kantinler:</b> sandviç ve salata hazırlığı</li><li><b>Fast food:</b> burger ve wrap</li><li><b>Yemek şirketleri ve oteller:</b> toplu ve düzenli alım</li></ul>
  <h2>Nasıl çalışıyoruz?</h2><p>${deliveryRule} Haftalık ihtiyacınızı yazarsanız düzenli tedarik planı çıkarırız.</p>
  <h2>Fiyat</h2><p>Güncel poşet fiyatı <a href="/siparis">sipariş ekranında</a> yazar.</p>
  <h2>Teslimat yaptığımız ilçeler</h2>${deliveryList()}`);
}

// ---------- /uygulama: siteyi ana ekrana ekleme rehberi ----------
// Çizimler gerçek ekran görüntüsü değil: ekranın sade taslağı, dokunulacak yer halkayla işaretli (cloud.js initGuide sekmeleri açar)
const APP_ICON = '<img src="/img/app-192.png" width="40" height="40" alt="" loading="lazy" decoding="async">';
const ugKey = name => `<span class="ug-k">${icon(name)}</span>`;   // metindeki düğme simgesi
const mkPage = '<span class="mk-page"><i></i><i></i><i class="s"></i></span>';
const mkPhone = (inner, cls = '') => `<div class="mk mk-phone${cls}" aria-hidden="true"><div class="mk-scr">${inner}</div></div>`;
const mkHome = mkPhone(`<span class="mk-home">${'<i></i>'.repeat(6)}<span class="mk-app mk-hit">${APP_ICON}<small>Yeşil Hat</small></span><i></i></span>`);
const mkDialog = (title, btns, cls = '') => `<span class="mk-dlg${cls}"><b>${title}</b><span class="mk-dlg-app">${APP_ICON}<span>Yeşil Hat<small>yesilhatantalya.com.tr</small></span></span><span class="mk-dlg-btns">${btns}</span></span>`;
const GUIDE = {
  ios: { title: 'iPhone ve iPad', sub: 'Safari', steps: [
    ['Alttaki ' + ugKey('dots') + ' düğmesine dokunun.', 'Eski iOS sürümlerinde bu düğme yoktur: alttaki ' + ugKey('share') + ' Paylaş düğmesine dokunup 3. adıma geçin.',
      mkPhone(mkPage + `<span class="mk-bbar"><span class="mk-btn">‹</span><span class="mk-url">yesilhatantalya.com.tr</span><span class="mk-btn mk-hit">${icon('dots')}</span></span>`)],
    ['Açılan menüde <b>Paylaş</b>’a dokunun.', '',
      mkPhone(mkPage + `<span class="mk-menu mk-menu-b"><span class="mk-hit">${icon('share')}Paylaş</span><i></i><i></i><i></i></span>`, ' mk-dim')],
    ['Listeyi yukarı kaydırın, <b>Ana Ekrana Ekle</b>’yi seçin.', '',
      mkPhone(`<span class="mk-sheet"><span class="mk-apps">${'<i></i>'.repeat(4)}</span><i></i><span class="mk-hit">${icon('addsq')}Ana Ekrana Ekle</span><i></i></span>`, ' mk-dim')],
    ['<b>Web Uygulaması Olarak Aç</b> açık kalsın, sağ üstteki <b>Ekle</b>’ye dokunun.', '',
      mkPhone(`<span class="mk-add"><span class="mk-add-top"><small>Vazgeç</small><b>Ana Ekrana Ekle</b><span class="mk-hit">Ekle</span></span><span class="mk-dlg-app">${APP_ICON}<span>Yeşil Hat<small>yesilhatantalya.com.tr</small></span></span><span class="mk-tog">Web Uygulaması Olarak Aç<i></i></span></span>`)],
    ['Ana ekranınızda <b>Yeşil Hat</b> simgesi belirir. Sipariş için ona dokunmanız yeterli.', '', mkHome],
  ], note: 'iPhone’da Chrome kullanıyorsanız: adres çubuğundaki ' + ugKey('share') + ' Paylaş düğmesine dokunun, ardından <b>Ana Ekrana Ekle</b>.' },
  android: { title: 'Android', sub: 'Chrome', steps: [
    ['Sağ üstteki ' + ugKey('vdots') + ' menüsüne dokunun.', '',
      mkPhone(`<span class="mk-tbar"><span class="mk-url">yesilhatantalya.com.tr</span><span class="mk-btn mk-tab">1</span><span class="mk-btn mk-hit">${icon('vdots')}</span></span>` + mkPage)],
    ['<b>Uygulamayı yükle</b>’yi seçin.', 'Bazı telefonlarda bu seçeneğin adı <b>Ana ekrana ekle</b>’dir.',
      mkPhone(`<span class="mk-tbar"><span class="mk-url">yesilhatantalya.com.tr</span></span><span class="mk-menu mk-menu-t"><i></i><i></i><span class="mk-hit">${icon('install')}Uygulamayı yükle</span><i></i></span>`, ' mk-dim')],
    ['Açılan pencerede <b>Yükle</b>’ye dokunun.', '',
      mkPhone(mkDialog('Uygulama yüklensin mi?', '<small>İptal</small><span class="mk-hit">Yükle</span>'), ' mk-dim')],
    ['Simge ana ekranınıza ve uygulama listenize eklenir.', '', mkHome],
  ], note: 'Samsung İnternet’te: alttaki menü düğmesi → <b>Sayfayı ekle</b> → <b>Ana ekran</b>.' },
  pc: { title: 'Bilgisayar', sub: 'Windows ve Mac · Chrome, Edge', steps: [
    ['Adres çubuğunun sağındaki ' + ugKey('install') + ' yükle simgesine tıklayın.', '',
      `<div class="mk mk-pc" aria-hidden="true"><div class="mk-scr"><span class="mk-tabs"><i></i><span>Yeşil Hat Antalya</span></span><span class="mk-addr"><span class="mk-url">yesilhatantalya.com.tr</span><span class="mk-btn mk-hit">${icon('install')}</span><span class="mk-btn">${icon('vdots')}</span></span>${mkPage}</div></div>`],
    ['Açılan pencerede <b>Yükle</b>’ye tıklayın.', '',
      `<div class="mk mk-pc mk-dim" aria-hidden="true"><div class="mk-scr">${mkDialog('Uygulama yüklensin mi?', '<span class="mk-hit">Yükle</span><small>İptal</small>', ' mk-dlg-pc')}</div></div>`],
    ['Yeşil Hat kendi penceresinde açılır; masaüstünüzde ve Başlat menüsünde simgesi olur.', '',
      `<div class="mk mk-pc" aria-hidden="true"><div class="mk-scr mk-desk"><span class="mk-app mk-hit">${APP_ICON}<small>Yeşil Hat</small></span><span class="mk-task"><i></i><i></i>${APP_ICON}<i></i></span></div></div>`],
  ], note: 'Simge görünmüyorsa tarayıcı menüsünde <b>Uygulama olarak yükle</b> seçeneğini arayın. Mac’te Safari kullanıyorsanız: <b>Dosya</b> menüsü → <b>Dock’a Ekle</b>.' },
};
function renderInstallGuide() {
  const tab = (id, ic, label) => `<button type="button" role="tab" id="ugt-${id}" aria-controls="ug-${id}" aria-selected="false" data-ug-tab="${id}">${icon(ic)}${label}</button>`;
  const panel = id => { const g = GUIDE[id];
    return `<section class="ug-panel" id="ug-${id}" role="tabpanel" aria-labelledby="ugt-${id}"><h2>${g.title} <small>${g.sub}</small></h2>
    <ol class="ug-steps">${g.steps.map(([t, more, mock]) => `<li><div class="ug-txt"><p>${t}</p>${more ? `<p class="ug-more">${more}</p>` : ''}</div>${mock}</li>`).join('')}</ol>
    <p class="ug-note">${g.note}</p>${id === 'pc' ? `<div class="ug-qr"><img src="/img/qr-uygulama.svg" width="132" height="132" alt="Yükleme rehberinin karekodu" loading="lazy"><p><b>Telefona yüklemek için</b> telefonunuzun kamerasıyla bu karekodu okutun; bu sayfa telefonda açılır.</p></div>` : ''}</section>`; };
  return page('Uygulamayı Yükleyin: iPhone, Android, Bilgisayar | Yeşil Hat Antalya', `
<header class="op-top"><div class="op-wrap op-bar"><a class="op-brand" href="/" aria-label="Yeşil Hat Antalya ana sayfa"><img src="/img/logo-144.webp" width="36" height="36" alt=""><span>Yeşil Hat<small>ANTALYA</small></span></a>
  <a class="op-mine" href="/siparis">Sipariş ver</a></div></header>
<main id="icerik" class="order-app op-wrap ug" data-page="uygulama">
  <h1>Uygulamayı <em>yükleyin</em></h1>
  <p class="op-sub">App Store ya da Play Store gerekmez, ücretsizdir. Bir dakikada ana ekranınıza eklenir; sipariş ekranı tek dokunuşla açılır.</p>
  <div id="ug-state" class="ug-state" aria-live="polite" hidden>
    <div data-ug="now" hidden><p><b>Bu cihazda tek dokunuşla yükleyebilirsiniz.</b></p><button type="button" class="button primary" data-ug-now>${icon('install')} Şimdi yükle</button></div>
    <div data-ug="done" class="ug-done" hidden>${icon('check')}<p><b>Uygulama bu cihazda yüklü.</b> Ana ekranınızdaki Yeşil Hat simgesinden açabilirsiniz.</p></div>
    <div data-ug="inapp" class="ug-warn" hidden><p><b>Instagram ya da TikTok içinden yüklenemez.</b> Sağ üstteki menüden “Tarayıcıda aç”ı seçin ya da bağlantıyı kopyalayıp Safari veya Chrome’a yapıştırın.</p>
      <div class="ug-row"><button type="button" class="button outline" data-ug-copy>Bağlantıyı kopyala</button><a class="button outline" data-ug-chrome hidden href="intent://yesilhatantalya.com.tr/uygulama#Intent;scheme=https;package=com.android.chrome;end">Chrome’da aç</a></div>
      <p class="ug-copied" data-ug-copied role="status"></p></div>
  </div>
  <div class="ug-tabs" role="tablist" aria-label="Cihazınızı seçin" hidden>${tab('ios', 'phone', 'iPhone')}${tab('android', 'phone', 'Android')}${tab('pc', 'install', 'Bilgisayar')}</div>
  ${panel('ios')}${panel('android')}${panel('pc')}
  <section class="ug-after"><h2>Yükledikten sonra</h2>
    <ul><li>Simgeye dokununca doğrudan sipariş ekranı açılır.</li><li>İşletme bilgileriniz ve son sepetiniz hatırlanır; tekrar sipariş birkaç saniye sürer.</li><li><a href="/siparislerim">Siparişlerim</a>’de siparişinizin durumunu görürsünüz.</li></ul>
    <p class="ug-more">iPhone’da ana ekrandan açılan uygulama Safari’den ayrı çalışır: işletme bilgilerinizi ilk siparişte bir kez daha yazmanız gerekir.</p></section>
  <section class="ug-faq"><h2>Sık sorulanlar</h2>
    <details><summary>Ücretli mi?</summary><p>Hayır, ücretsizdir. Mağazadan indirme ya da üyelik yoktur.</p></details>
    <details><summary>Telefonumda yer kaplar mı?</summary><p>Neredeyse hiç. Mağaza uygulaması gibi kurulmaz; site, ana ekranınızda kendi simgesiyle açılır.</p></details>
    <details><summary>Nasıl kaldırırım?</summary><p>Simgeye basılı tutun: iPhone’da <b>Uygulamayı Sil</b>, Android’de <b>Kaldır</b>’ı seçin. Bilgisayarda uygulamanın menüsünden kaldırabilirsiniz.</p></details>
  </section>
  <div class="info-cta"><a class="button primary" href="/siparis">${icon('basket')} Sipariş oluştur</a><a class="button outline" href="${escapeHtml(whatsapp(null, contactMessage))}" target="_blank" rel="noopener noreferrer">${icon('chat')} WhatsApp’tan yaz</a></div>
</main>
${siteFooter()}`, { storefront: true, path: '/uygulama', bodyClass: 'op-page', description: 'Yeşil Hat Antalya sipariş ekranını telefonunuza ya da bilgisayarınıza uygulama gibi ekleyin: iPhone, Android ve bilgisayar için resimli, adım adım anlatım. Mağaza gerekmez, ücretsiz.' });
}

function renderMessage(title, message, href = '/', label = 'Siteye dön') {
  return page(title + ' | Yeşil Hat Antalya', `
    <header class="site-header"><div class="wrap topbar">${brand}</div></header>
    <main class="section wrap admin"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>
    <a class="button" href="${escapeHtml(href)}" target="_top">${escapeHtml(label)}</a></main>`);
}

function renderNotFound() {
  return page('Sayfa bulunamadı | Yeşil Hat Antalya', `
<header class="op-top"><div class="op-wrap op-bar"><a class="op-brand" href="/" aria-label="Yeşil Hat Antalya ana sayfa"><img src="/img/logo-144.webp" width="36" height="36" alt=""><span>Yeşil Hat<small>ANTALYA</small></span></a>
  <a class="op-mine" href="/siparis">Sipariş ver</a></div></header>
<main id="icerik" class="order-app op-wrap legal">
  <h1>Sayfa bulunamadı</h1>
  <p>Aradığınız sayfa taşınmış ya da adres yanlış yazılmış olabilir.</p>
  <div class="info-cta"><a class="button primary" href="/siparis">${icon('basket')} Sipariş oluştur</a><a class="button outline" href="/">Ana sayfaya dön</a></div>
</main>
${siteFooter()}`, { admin: true, bodyClass: 'op-page' });
}

function contactPage(env, message, orderId = '') {
  const destination = whatsapp(env, message);
  if (!destination) return renderMessage('İletişim', 'WhatsApp iletişimi şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin.');
  const params = new URLSearchParams({ phone: (env && env.WHATSAPP_NUMBER) || WHATSAPP_NUMBER, text: message }).toString();
  const heading = orderId ? 'Talebiniz kaydedildi.' : 'İletişim';
  return page(heading + ' | Yeşil Hat Antalya', `
    <header class="site-header"><div class="wrap topbar">${brand}<a href="/" class="button outline">Ana sayfa</a></div></header>
    <main class="contact-main"><article class="contact-card" data-saved="${escapeHtml(orderId)}">
      <div class="contact-symbol">${icon(orderId ? 'basket' : 'chat')}</div>
      <h1>${heading}</h1>
      <p>${orderId ? 'Sipariş özeti hazır. Fiyat ve teslimat gününü görüşmek için mesajı WhatsApp’ta gönderin.' : 'Kıvırcık marulun güncel fiyatını ve işletmenize uygun teslimat gününü sorun.'}</p>
      ${orderId ? `<p class="receipt-code">Talep kodu <strong>${escapeHtml(orderId)}</strong></p><a class="receipt-mine" href="/siparislerim">Siparişlerim: durumunu takip edin ›</a>${installHint}` : ''}
      <a class="button wide" href="${escapeHtml(destination)}" target="_blank" rel="noopener noreferrer">${icon('chat')} WhatsApp sohbetini aç</a>
      <details class="contact-alternatives"><summary>Sohbet açılmadı mı?</summary>
        <p>Telefonda uygulamayı, bilgisayarda WhatsApp Web’i seçebilirsiniz. Instagram veya TikTok içindeyseniz sayfayı telefonunuzun tarayıcısında açmayı deneyin.</p>
        <div><a href="whatsapp://send?${escapeHtml(params)}">Uygulamada aç</a> <a href="https://web.whatsapp.com/send?${escapeHtml(params)}" target="_blank" rel="noopener noreferrer">WhatsApp Web’de aç</a></div>
      </details>
      <label>Hazır mesaj<textarea id="contact-text" rows="${orderId ? '8' : '3'}" readonly>${escapeHtml(message)}</textarea></label>
      <button class="subtle" type="button" id="copy-text">Mesajı kopyala</button><span id="copy-status" role="status"></span>
    </article>${orderId ? '' : `<section class="contact-info"><h2>Yeşil Hat Antalya</h2>
      <p><b>Telefon / WhatsApp:</b> <a href="${TEL}">${PHONE}</a></p>
      <p><b>Hizmet bölgesi:</b> Antalya · ${districts.join(', ')} (<a href="/teslimat-bolgeleri">teslimat bölgeleri</a>)</p>
      <p><b>Teslimat:</b> ${deliveryRule}</p>
      <p><a href="https://www.instagram.com/yesilhatantalya/" target="_blank" rel="noopener">Instagram</a> · <a href="https://www.tiktok.com/@yesilhatantalya" target="_blank" rel="noopener">TikTok</a></p></section>`}</main>
    ${orderId ? '' : siteFooter()}<script src="/site.js?v=a66220f1" defer></script>`, orderId ? {} : { path: '/iletisim', description: 'Yeşil Hat Antalya iletişim: telefon ve WhatsApp 0553 575 85 60. Antalya’da işletmelere toptan kıvırcık marul; teslimat bölgeleri ve saatleri.', ld: localBusiness });
}

// Sipariş paneli (orijinal sitedeki kod; Firebase sürümünde başlatma fonksiyonuna sarıldı)
function initOrderForm() {
const form = document.querySelector('#order-form');
const orderDetails = document.querySelector('#order-details');
const orderLines = document.querySelector('#order-lines');
const sendButton = document.querySelector('#send-order');
const priceNote = document.querySelector('#price-note');
const liveStatus = document.querySelector('#cart-status');
const orderKey = document.querySelector('#order-key');
const sourceInput = document.querySelector('#order-source');
const cartCount = document.querySelector('#cart-count');
const formCount = document.querySelector('#form-count');
const filters = [...document.querySelectorAll('[data-filter]')];
let cards, products;
function readCards() {   // ürünler sayfadaki kartlardan okunur; canlı katalog gelince yeniden (cloud.js swapCatalog)
  cards = [...document.querySelectorAll('[data-product]')];
  products = new Map(cards.map(card => [card.dataset.product, {
    name: card.querySelector('[data-name]').textContent,
    unit: card.querySelector('[data-unit] span').textContent,
    price: Number(card.dataset.price) || 0,  // talep anındaki paket fiyatı (siparişe kaydedilir)
    out: card.dataset.out === '1',           // bugün tükendi: sepete girmez
  }]));
}
readCards();
const maxTypes = 10;  // firestore.rules ile aynı
const maxQuantity = 500;
const cart = new Map();
const orderPage = !!document.querySelector('[data-page="siparis"]');   // /siparis ekranı
const INFO_KEY = 'yeşil-hat-isletme', LAST_KEY = 'yeşil-hat-son-sepet';   // yalnız bu telefonda (localStorage)
const INFO_FIELDS = ['business', 'contact', 'phone', 'businessType', 'district', 'otherDistrict'];
const load = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const unitName = id => (products.get(id).unit.match(/^\s*1\s+([^\s·]+)/) || [, 'paket'])[1];   // "1 poşet · 10 adet" → poşet
// Bugünün fiyatıyla tahmini tutar (fiyatı olmayan ürün varsa gösterilmez)
function estimate() {
  const items = [...cart];
  return items.length && items.every(([id]) => products.get(id).price > 0) ? items.reduce((t, [id, n]) => t + n * products.get(id).price, 0) : 0;
}

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

let landed = ''; try { landed = sessionStorage.getItem(SRC_KEY) || ''; } catch (e) {}   // rememberSource (cloud.js) girişte yazar
sourceInput.value = landed || (isStandalone() ? 'Uygulama (' + APP_NAME[appPlatform()] + ')' : '');  // ana ekrana eklenen siteden açıldı: hangi cihazda (en çok 20 harf)

try {
  const state = JSON.parse(sessionStorage.getItem('yeşil-hat-sepet') || '[]');
  for (const [id, count] of state) {
    if (products.has(id) && !products.get(id).out && Number.isInteger(count) && count > 0 && count <= maxQuantity && cart.size < maxTypes) {
      cart.set(id, count);
    }
  }
} catch {
  // The current page still works when browser storage is unavailable.
}

function closeReview() { orderKey.value = ''; }
function setCount(id, count) {   // sepet miktarını doğrudan ayarla (0 = çıkar)
  if (count <= 0 || products.get(id).out) cart.delete(id);
  else if (cart.has(id) || cart.size < maxTypes) cart.set(id, Math.min(maxQuantity, count));
  else { liveStatus.textContent = 'Bir talepte en fazla ' + maxTypes + ' ürün çeşidi seçebilirsiniz.'; return; }
  closeReview(); renderCart();
}

function updateCounts() {
  cartCount.hidden = cart.size === 0;
  cartCount.textContent = cart.size;
  const total = [...cart.values()].reduce((sum, count) => sum + count, 0);
  const sum = estimate();
  formCount.textContent = cart.size ? cart.size + ' ürün çeşidi · ' + total + ' paket' + (sum ? ' · ' + tl(sum) : '') : '';
  const cbar = document.querySelector('[data-cart-link]');
  if (cbar) cbar.hidden = cart.size === 0;   // sepet boşken alttaki çubuk görünmez
  const bar = document.querySelector('[data-cart-link] .cb-total');   // alttaki sabit çubuk
  if (bar) {
    bar.textContent = cart.size ? (sum ? tl(sum) : total + ' paket') : 'Sepet';
    document.querySelector('[data-cb-sub]').textContent = cart.size ? total + ' paket · ' + deliveryWhen() : '';
    document.querySelector('[data-cb-go]').textContent = quickSend() ? 'Siparişi gönder' : 'Devam et';
  }
  for (const card of cards) {
    const id = card.dataset.product, count = cart.get(id) || 0, product = products.get(id);
    const button = card.querySelector('[data-add]');
    const shortcut = card.querySelector('[data-added]');
    card.classList.toggle('in-cart', count > 0);
    if (count) card.querySelector('[data-amount]').value = count;   // sepetteyken kart −/+ sepeti değiştirir
    const presets = [...card.querySelectorAll('[data-preset]')];   // öne çıkan ürün: hazır poşet düğmeleri
    if (presets.length) {
      presets.forEach(b => b.classList.toggle('on', Number(b.dataset.preset) === count));
      if (count && !presets.some(b => Number(b.dataset.preset) === count)) card.querySelector('.feat-custom').hidden = false;
      const per = Number((product.unit.match(/(\d+)\s*adet/i) || [])[1]);
      card.querySelector('[data-sum]').innerHTML = count ? '<span>' + count + ' ' + unitName(id) + (per > 1 ? ' · ' + count * per + ' adet' : '') + '</span>' + (product.price > 0 ? '<b>' + tl(count * product.price) + '</b>' : '') : product.out ? 'Bugün tükendi' : 'Poşet sayısını seçin';
    }
    button.hidden = count > 0;
    shortcut.hidden = !count;
    shortcut.textContent = orderPage ? 'Sepette ' + count + ' ' + unitName(id) + (product.price > 0 ? ' · ' + tl(count * product.price) : '')
      : count + ' ' + unitName(id) + (product.price > 0 ? ' · ' + tl(count * product.price) : '') + ' sepette · Siparişi tamamla ›';
    button.setAttribute('aria-label', product.name + (product.out ? ' bugün tükendi' : ' ekle' + (count ? ', sepette ' + count + ' paket' : '')));
  }
  try {
    sessionStorage.setItem('yeşil-hat-sepet', JSON.stringify([...cart]));
  } catch {}
}

function renderCart() {
  const rows = [...cart].map(([id, count]) => {
    const product = products.get(id);
    const row = make('div', '', 'cart-line');
    const description = make('div');
    description.append(make('strong', product.name), make('small', product.unit + (product.price > 0 ? ' · ' + tl(product.price) : ''), 'muted'));
    const stepper = make('div', '', 'stepper');
    const less = make('button', count > 1 ? '−' : '×'); less.type = 'button';
    less.setAttribute('aria-label', count > 1 ? product.name + ' miktarını azalt' : product.name + ' ürününü kaldır');
    const quantity = make('input');
    quantity.type = 'number'; quantity.inputMode = 'numeric'; quantity.name = 'qty:' + id;
    quantity.min = '1'; quantity.max = maxQuantity; quantity.step = '1'; quantity.required = true; quantity.value = count;
    quantity.setAttribute('aria-label', product.name + ' paket miktarı');
    const more = make('button', '+'); more.type = 'button'; more.setAttribute('aria-label', product.name + ' miktarını artır');
    less.addEventListener('click', () => { setCount(id, count - 1); liveStatus.textContent = count > 1 ? product.name + ': ' + (count - 1) + ' paket' : product.name + ' sepetten kaldırıldı.'; });
    more.addEventListener('click', () => { setCount(id, count + 1); liveStatus.textContent = product.name + ': ' + (count + 1) + ' paket'; });
    quantity.addEventListener('change', () => { if (quantity.validity.valid) setCount(id, quantity.valueAsNumber); else quantity.reportValidity(); });
    stepper.append(less, quantity, more);
    const price = make('span', product.price > 0 ? tl(count * product.price) : '', 'line-total');
    row.append(description, stepper, price);
    return row;
  });

  if (rows.length) {
    const sum = estimate();
    if (sum) { const t = make('div', '', 'cart-total'); t.append(make('span', 'Tahmini tutar'), make('strong', tl(sum)), make('small', 'Bugünün fiyatıyla; kesin tutar teslimatta.', 'muted')); rows.push(t); }
  } else {
    const last = (load(LAST_KEY) || []).filter(([id, n]) => products.has(id) && !products.get(id).out && Number.isInteger(n) && n > 0 && n <= maxQuantity).slice(0, maxTypes);
    if (last.length) {   // geçen siparişi tek dokunuşla tekrarla
      const again = make('button', '', 'button wide repeat');
      again.type = 'button';
      again.append(make('span', 'Geçen siparişi tekrarla'), make('small', last.map(([id, n]) => n + ' ' + unitName(id) + ' ' + products.get(id).name).join(', ')));
      again.addEventListener('click', () => { for (const [id, n] of last) cart.set(id, n); renderCart(); liveStatus.textContent = 'Geçen sipariş sepete eklendi.'; form.querySelector('#send-order').scrollIntoView({ block: 'center' }); });
      rows.push(again);
    }
    const browse = make('a', 'Ürün seçin');
    browse.href = '#urunler';
    rows.push(make('p', 'Sepetiniz boş.', 'muted'), browse);
  }
  orderLines.textContent = '';   // replaceChildren: iOS 14 öncesinde yok
  orderLines.append(...rows);
  orderLines.classList.toggle('empty', cart.size === 0);
  updateCounts();
  orderDetails.hidden = cart.size === 0;
  orderDetails.disabled = cart.size === 0;
}

function bindCards() {
for (const card of cards) {
  const input = card.querySelector('[data-amount]');
  function changeAmount(delta) {
    input.setCustomValidity('');
    const id = card.dataset.product;
    if (cart.has(id)) return setCount(id, cart.get(id) + delta);   // sepetteyse doğrudan sepeti değiştir
    input.value = Math.min(maxQuantity, Math.max(1, (input.valueAsNumber || 0) + delta));
  }
  card.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => { setCount(card.dataset.product, Number(b.dataset.preset)); liveStatus.textContent = products.get(card.dataset.product).name + ': ' + b.dataset.preset + ' poşet'; }));
  if (card.querySelector('[data-custom]')) card.querySelector('[data-custom]').addEventListener('click', () => { const c = card.querySelector('.feat-custom'); c.hidden = false; c.querySelector('input').focus(); });
  card.querySelector('[data-less]').addEventListener('click', () => changeAmount(-1));
  card.querySelector('[data-more]').addEventListener('click', () => changeAmount(1));
  input.addEventListener('input', () => input.setCustomValidity(''));
  input.addEventListener('change', () => { const id = card.dataset.product; if (cart.has(id) && Number.isInteger(input.valueAsNumber)) setCount(id, input.valueAsNumber); });
  card.querySelector('[data-add]').addEventListener('click', () => {
    const id = card.dataset.product;
    const count = cart.get(id) || 0;
    input.setCustomValidity('');
    const amount = input.valueAsNumber;
    if (!Number.isInteger(amount) || amount < 1 || count + amount > maxQuantity) {
      input.setCustomValidity('Bir ürün için toplam 1 ile 500 paket arasında seçim yapabilirsiniz.');
      input.reportValidity();
      return;
    }
    if (!count && cart.size >= maxTypes) {
      input.setCustomValidity('Bir talepte en fazla 10 ürün çeşidi seçebilirsiniz.');
      input.reportValidity();
      return;
    }
    cart.set(id, count + amount);
    closeReview();
    renderCart();
    input.value = count + amount;
    liveStatus.textContent = products.get(id).name + ' sepete eklendi. Toplam ' + (count + amount) + ' paket.';
  });
}
}
bindCards();

const catalogSearch = document.querySelector('#catalog-search');
let category = 'all';
function filterProducts() {
  const term = (catalogSearch && catalogSearch.value || '').trim().toLocaleLowerCase('tr');
  for (const card of cards) {
    const matches = category === 'all' || category === card.dataset.category || (category === 'new' && card.dataset.new === 'yes');
    card.hidden = !(matches && products.get(card.dataset.product).name.toLocaleLowerCase('tr').includes(term));
  }
  document.querySelector('#no-products').hidden = cards.some(card => !card.hidden);
}
if (catalogSearch) catalogSearch.addEventListener('input', filterProducts);
for (const filter of filters) {
  filter.addEventListener('click', () => {
    category = filter.dataset.filter;
    for (const button of filters) button.setAttribute('aria-pressed', String(button === filter));
    filterProducts();
  });
}

// 16.00 kuralı, cumartesi ve tatil günleri: deliveryFrom (pages.js; defterdeki deliveryDay ile aynı kural)
function deliveryDate() { return deliveryFrom(new Date()).day; }
// "bugün akşam", "yarın akşam", "pazartesi akşamı"; tatil yüzünden kaydıysa tarihle ("11 Mart Perşembe akşamı", short: "11 Mart akşamı")
function deliveryWhen(short) {
  const now = new Date(), r = deliveryFrom(now), day = r.day, eve = r.half ? '' : ' akşam';
  const diff = Math.round((new Date(day.toDateString()) - new Date(now.toDateString())) / 864e5);
  if (r.why || diff > 6) return (short ? dayMonth(day) : dayLong(day)) + (r.half ? '' : ' akşamı');
  return diff === 0 ? 'bugün' + eve : diff === 1 ? 'yarın' + eve : DAYS_TR[day.getDay()].toLocaleLowerCase('tr') + (r.half ? '' : ' akşamı');
}
const holidayNote = () => { const why = deliveryFrom(new Date()).why; return why ? ' (' + why + ' nedeniyle)' : ''; };
const cutoffNow = document.querySelector('[data-cutoff-now]');
const whenEl = document.querySelector('[data-when]');
function syncWhen() {
  if (cutoffNow) { cutoffNow.textContent = 'Şimdi verirseniz ' + deliveryWhen() + ' teslim' + holidayNote() + '.'; cutoffNow.hidden = false; }
  if (whenEl) { const w = deliveryWhen(true); whenEl.textContent = w[0].toLocaleUpperCase('tr') + w.slice(1) + ' teslim'; }
}
syncWhen();
const districtInput = form.elements.namedItem('district');
const otherDistrict = form.elements.namedItem('otherDistrict');
const phone = form.elements.namedItem('phone');
// Talep kodu (UUID v4). crypto.randomUUID iOS 15.4 / Chrome 92 öncesinde yok: aynı biçim getRandomValues ile
function newOrderId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;   // sürüm 4, RFC 4122 varyantı
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}
const FAR_DISTRICT = { Korkuteli: 'Korkuteli’ye', Döşemealtı: 'Döşemealtı’na' };   // sevkiyat günlü ilçeler (ek ilçeye göre değişir)
function syncDistrict() {
  const other = districtInput.value === 'Diğer ilçe';
  document.querySelector('#other-label').hidden = !other;
  const hint = document.querySelector('#delivery-hint');
  hint.hidden = !districtInput.value;
  hint.textContent = other ? 'Bu ilçe için teslimat uygunluğunu WhatsApp’ta görüşelim.'
    : FAR_DISTRICT[districtInput.value] ? FAR_DISTRICT[districtInput.value] + ' sevkiyat gününü size ayrıca bildireceğiz.'
    : 'Şimdi verirseniz ' + deliveryWhen() + ' teslim edilir' + holidayNote() + '.';
  otherDistrict.required = other;
  otherDistrict.disabled = !other;
}
districtInput.addEventListener('change', syncDistrict);
// Haftalık düzenli sipariş: açılınca teslim gününü önerir; kapalıyken günler gönderilmez (fieldset disabled)
const weeklyOn = document.querySelector('#weekly-on'), wkDays = document.querySelector('#wk-days'), wkErr = document.querySelector('#wk-err');
weeklyOn.addEventListener('change', () => {
  wkDays.hidden = wkDays.disabled = !weeklyOn.checked;
  wkErr.hidden = true;
  const first = wkDays.querySelector('input[value="' + deliveryDate().getDay() + '"]');
  if (weeklyOn.checked && !wkDays.querySelector('input:checked') && first) first.checked = true;
});
wkDays.addEventListener('change', () => { wkErr.hidden = true; });
form.addEventListener('input', event => {
  if (event.target === phone) phone.setCustomValidity('');
});

// Kayıtlı işletme bilgileri: form yerine kısa özet, "Düzenle" ile açılır
function quickSend() { const el = document.querySelector('#saved-info'); return !!(el && !el.hidden && cart.size); }
const savedInfo = document.querySelector('#saved-info'), infoFields = document.querySelector('#info-fields');
function showSaved(on) {
  savedInfo.hidden = !on; infoFields.hidden = on;
  if (on) {
    const v = k => form.elements.namedItem(k).value;
    document.querySelector('#saved-name').textContent = v('business');
    document.querySelector('#saved-meta').textContent = [v('contact'), v('phone'), v('district') === 'Diğer ilçe' ? v('otherDistrict') : v('district')].filter(Boolean).join(' · ');
  }
}
{
  const info = load(INFO_KEY);
  if (info && typeof info === 'object') {
    for (const k of INFO_FIELDS) if (typeof info[k] === 'string') form.elements.namedItem(k).value = info[k].slice(0, 100);
    syncDistrict();
    showSaved(INFO_FIELDS.slice(0, 5).every(k => form.elements.namedItem(k).value));
  }
}
document.querySelector('#edit-info').addEventListener('click', () => { showSaved(false); form.elements.namedItem('business').focus(); });

// Tek adım: doğrula → talebi Hesap Defterim'e kaydet → onay sayfasında WhatsApp mesajı
function sendOrder(message) {
    const values = new FormData(form), read = key => (values.get(key) || '').trim();
    const digits = read('phone').replace(/\D/g, '');
    try {   // sonraki sipariş için yalnızca bu telefonda hatırla
      localStorage.setItem(INFO_KEY, JSON.stringify(Object.fromEntries(INFO_FIELDS.map(k => [k, read(k)]))));
      localStorage.setItem(LAST_KEY, JSON.stringify([...cart]));
    } catch {}
    window.yhSubmitOrder({
      id: orderKey.value,
      business: read('business'), btype: read('businessType'), contact: read('contact'),
      phone: '+' + (digits.length === 10 ? '90' + digits : /^0\d{10}$/.test(digits) ? '9' + digits : digits),
      district: read('district') === 'Diğer ilçe' ? read('otherDistrict') : read('district'),
      note: read('note'), source: sourceInput.value,
      weekly: values.getAll('weekly').map(Number),
      lines: [...cart].map(([id, count]) => ({ prod: products.get(id).name, qty: count, unit: products.get(id).unit, price: products.get(id).price })),
      cart: [...cart],   // yalnızca bu telefondaki "Siparişlerim" listesi için (Firestore'a gitmez)
    }, message);
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!cart.size || form.getAttribute('aria-busy') === 'true') return;
  if (form.elements.namedItem('website').value) return;   // bot tuzağı: insanlar bu gizli alanı görmez, otomatik doldurucular doldurur
  const values = new FormData(form);
  const read = key => values.get(key).trim();
  const phoneValue = read('phone');
  const digits = phoneValue.replace(/\D/g, '');
  const validPhone = /^(?:90|0)?\d{10}$/.test(digits) || (/^\+[\d\s().-]+$/.test(phoneValue) && /^\d{8,15}$/.test(digits));
  if (!validPhone || !/^\+?[\d\s().-]+$/.test(phoneValue)) {
    showSaved(false);
    phone.setCustomValidity('Geçerli bir iletişim telefonu girin.');
    phone.reportValidity();
    return;
  }
  const weekly = values.getAll('weekly').map(Number);   // sayfadaki sırayla: pazartesiden pazara
  if (weeklyOn.checked && !weekly.length) { wkErr.hidden = false; wkDays.querySelector('input').focus(); return; }
  // Sayfa uzun süre açık kaldıysa fiyat yeniden alınır (cloud.js); değiştiyse müşteri yeni tutarı görüp yeniden gönderir
  const was = [...cart].map(([id]) => ({ id, name: products.get(id).name, price: products.get(id).price }));
  priceNote.hidden = true;
  form.setAttribute('aria-busy', 'true');
  sendButton.querySelector('span').textContent = 'Talep kaydediliyor…';
  if (window.yhFreshPrices) await window.yhFreshPrices(4000);
  const changed = was.filter(w => !cart.has(w.id) || products.get(w.id).price !== w.price);   // beklerken açılıştaki katalog da gelmiş olabilir
  if (changed.length) {
    form.removeAttribute('aria-busy');
    sendButton.querySelector('span').textContent = 'Siparişi gönder';
    priceNote.textContent = 'Fiyat güncellendi: ' + changed.map(w => w.name + (cart.has(w.id) ? ' ' + tl(products.get(w.id).price) + (w.price > 0 ? ' (önceki ' + tl(w.price) + ')' : '') : ' sepetten çıktı')).join(', ') + '. Tutarı kontrol edip siparişi yeniden gönderin.';
    priceNote.hidden = false;
    priceNote.scrollIntoView({ block: 'center' });
    return;
  }
  orderKey.value = newOrderId();
  const district = read('district') === 'Diğer ilçe' ? read('otherDistrict') : read('district');
  const lines = [...cart].map(([id, count]) => {
    const product = products.get(id);
    return count + ' × ' + product.name + ' (' + product.unit + ')';
  });
  const message = [
    'Merhaba, Yeşil Hat Antalya için sipariş talebim var.',
    'Talep kodu: ' + orderKey.value,
    '',
    ...lines,
    '',
    'İşletme: ' + read('business') + ' (' + read('businessType') + ')',
    'Yetkili: ' + read('contact'),
    'İletişim telefonu: +' + (digits.length === 10 ? '90' + digits : /^0\d{10}$/.test(digits) ? '9' + digits : digits),
    'İlçe: ' + district,
  ];
  const sum = estimate();
  if (sum) message.push('Tahmini tutar: ' + sum.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺ (bugünün fiyatıyla)');
  if (sourceInput.value) message.push('Kaynak: ' + sourceInput.value);
  if (read('note')) message.push('Not: ' + read('note'));
  if (weekly.length) message.push('Düzenli sipariş: her hafta ' + weekly.map(d => DAYS_TR[d]).join(', '));
  sendOrder(message.join('\n'));
});
// Gizli (kayıtlı bilgi) alan geçersizse formu açıp hatayı göster
form.addEventListener('invalid', () => showSaved(false), true);

renderCart();
syncDistrict();
// Alttaki çubuk: bilgiler kayıtlıysa doğrudan gönderir, değilse forma götürür
if (document.querySelector('[data-cart-link]')) document.querySelector('[data-cart-link]').addEventListener('click', event => {
  if (quickSend()) { event.preventDefault(); form.requestSubmit ? form.requestSubmit(sendButton) : sendButton.click(); }   // requestSubmit: iOS 16 öncesinde yok
});
if (document.querySelector('[data-rules]')) document.querySelector('[data-rules]').addEventListener('click', () => { const n = document.querySelector('#cutoff-note'); n.hidden = !n.hidden; });
// /siparis: form ekrandayken alttaki "Siparişi tamamla" çubuğu gizlenir (gönder düğmesinin üstüne binmesin)
if (orderPage && 'IntersectionObserver' in window) {
  const bar = document.querySelector('.checkout-bar');
  new IntersectionObserver(([e]) => bar.classList.toggle('at-form', e.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe(form.querySelector('#order-details'));
}

// Poşet hesaplayıcı: günlük porsiyon × 7 ÷ (marul başına porsiyon) ÷ poşetteki adet
function bindNeed() {
const need = document.querySelector('[data-need]');
if (need) {
  const id = need.dataset.need, inp = need.querySelector('[data-need-in]'), out = need.querySelector('[data-need-out]'), add = need.querySelector('[data-need-add]');
  const per = Number(((products.get(id) && products.get(id).unit.match(/(\d+)\s*adet/i)) || [])[1]) || 10, perHead = Number(need.dataset.perHead) || 12;
  let n = 0;
  inp.addEventListener('input', () => {
    const daily = Math.min(5000, Math.max(0, Number(inp.value) || 0));
    n = daily ? Math.max(1, Math.ceil(daily * 7 / perHead / per)) : 0;
    out.textContent = n ? `Haftada yaklaşık ${n} ${unitName(id)} (günde ~${Math.ceil(daily / perHead)} adet marul). Teslimat sıklığınıza göre bölebilirsiniz.` : 'Sayıyı yazın, haftalık poşet ihtiyacınızı hesaplayalım.';
    add.hidden = !n; add.textContent = `Sepete ${n} ${unitName(id)} ekle`;
  });
  add.addEventListener('click', () => { if (n) { setCount(id, n); liveStatus.textContent = products.get(id).name + ': ' + n + ' ' + unitName(id); } });
}
}
bindNeed();
// Canlı katalog ürün bölümünü yeniledi: kartları yeniden bağla, sepet aynen kalır (katalogdan çıkan ürün düşer), fiyatlar güncellenir
// Tatil bilgisi geldi ya da değişti (cloud.js showTatil): teslim günü yazıları yeniden
window.yhWhenChanged = () => { syncWhen(); syncDistrict(); updateCounts(); };
window.yhProductsChanged = () => {
  readCards(); bindCards(); bindNeed();
  for (const id of [...cart.keys()]) if (!products.has(id) || products.get(id).out) cart.delete(id);   // katalogdan çıkan ya da bugün tükenen düşer
  renderCart();
};

window.addEventListener('pageshow', () => {
  form.removeAttribute('aria-busy');
  sendButton.querySelector('span').textContent = 'Siparişi gönder';
  try {
    if (orderKey.value && sessionStorage.getItem('yeşil-hat-son-talep') === orderKey.value) {
      cart.clear();
      closeReview();
      renderCart();
    }
  } catch {}
});
}

// Firebase sürümü: katalog Firestore'dan okunur, sipariş talebi doğrudan Hesap Defterim'e yazılır.
// Sunucu yok: sayfalar pages.js şablonlarından tarayıcıda üretilir (yayın öncesi de hazır HTML olarak üretilir).
const YH = {
  project: 'karacaahmet-tarim',
  key: 'AIzaSyANOVIiEtQ4B34K1evdVpae6c5Q9wkXegk',  // Firebase web anahtarı (gizli değil; erişimi firestore.rules belirler)
  owner: '9nEdBlMgTzZsxMF628YBvcPSX072',           // siparişlerin düştüğü Hesap Defterim hesabı
  base: window.YH_FIRESTORE || 'https://firestore.googleapis.com',
};
const YH_DOCS = `/v1/projects/${YH.project}/databases/(default)/documents`;

// Firestore REST değer biçimi
function fsEnc(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsEnc) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fsEnc(x)])) } };
}
function fsDec(v) {
  const [t, x] = Object.entries(v)[0];
  if (t === 'mapValue') return Object.fromEntries(Object.entries(x.fields || {}).map(([k, y]) => [k, fsDec(y)]));
  if (t === 'arrayValue') return (x.values || []).map(fsDec);
  if (t === 'integerValue') return Number(x);
  if (t === 'nullValue') return null;
  return x;
}

// Katalog: site/catalog belgesi (herkes okur, yalnız defter sahibi yazar). Gelmezse yayındaki hazır katalog kalır.
// Sayfa beklemez (form hemen çalışır), bu yüzden yavaş internette de 8 sn'ye kadar beklenir.
async function loadCatalog(ms = 8000) {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    const res = await fetch(`${YH.base}${YH_DOCS}/site/catalog?key=${YH.key}`, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok) return null;
    const f = (await res.json()).fields || {};
    return { categories: f.categories ? fsDec(f.categories) : [], products: f.products ? fsDec(f.products) : [], campaigns: f.campaigns ? fsDec(f.campaigns) : [], priceDate: f.priceDate ? fsDec(f.priceDate) : '' };
  } catch (e) { return null; }
}
// Şablonun beklediği biçim: etkin ürünler (katalog sırasıyla), kategori adı eklenmiş
function storefrontData(c) {
  const cats = new Map(c.categories.map(x => [x.id, x.name]));
  const products = c.products.filter(p => p.active !== false && p.active !== 0 && cats.has(p.category_id))
    .map(p => ({ ...p, category: cats.get(p.category_id), priceDate: c.priceDate }));
  const featured = (products.find(p => p.featured) || products[0] || {}).id;   // öne çıkan: işaretli ya da katalogdaki ilk etkin ürün
  return { featured, categories: [...c.categories].sort((a, b) => a.name.localeCompare(b.name, 'tr')), products,
    campaigns: c.campaigns.filter(x => x.active !== false && x.active !== 0), canManage: false, chat: whatsapp(null, contactMessage) };
}
// Telefonda son katalog: bugün alındıysa olduğu gibi; daha eskiyse fiyatsız ve kampanyasız (eski fiyat/kampanya görünmesin)
const CAT_KEY = 'yeşil-hat-katalog';
const localDay = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
function cachedCatalog() {
  try {
    const c = JSON.parse(localStorage.getItem(CAT_KEY) || 'null');
    if (!c || !c.catalog || !Array.isArray(c.catalog.products) || !Array.isArray(c.catalog.categories)) return null;
    return c.day === localDay() ? c.catalog : { ...c.catalog, campaigns: [], products: c.catalog.products.map(p => ({ ...p, price: 0 })) };
  } catch (e) { return null; }
}
// Ayrı belgedeki ürün fotoğrafları (site/foto-<ürün>): yalnız sayfada gösterilen ürünlerinki, sayfa açıkken bir kez indirilir
// shortcut: fotoğraf telefonda saklanmaz, her ziyarette iner; fotoğraflı ürün çoğalırsa localStorage'a al
const photos = {};
function yhPhotos() {
  for (const el of document.querySelectorAll('img[data-foto]')) {
    const ref = el.dataset.foto;
    photos[ref] = photos[ref] || fetch(`${YH.base}${YH_DOCS}/site/foto-${encodeURIComponent(ref.split(':')[1])}?key=${YH.key}`)
      .then(r => r.ok ? r.json() : null).then(d => (d && d.fields && d.fields.data && d.fields.data.stringValue) || '', () => '');
    photos[ref].then(src => { if (/^data:image\//.test(src)) el.src = src; });
  }
}
// Yalnız ürün bölümünü (#katalog) yeniler: form, sepet, yazılanlar yerinde kalır; açık miktar kutusu, hesaplayıcı,
// odak ve kaydırma konumu korunur. Sipariş formu varsa kartlar yeniden bağlanır (siparis.js yhProductsChanged).
function swapCatalog(html) {
  const now = document.querySelector('#katalog'), next = new DOMParser().parseFromString(html, 'text/html').querySelector('#katalog');
  if (!now || !next) { showPage(html); return yhPhotos(); }
  const key = el => el.dataset.need ? 'need' : 'product';   // ürün kartı (data-product) ya da hesaplayıcı (data-need)
  const keep = [...now.querySelectorAll('[data-product], [data-need]')].map(el => {
    const field = el.querySelector('[data-amount], [data-need-in]'), custom = el.querySelector('.feat-custom');
    return { k: key(el), id: el.dataset[key(el)], value: field && field.value, focused: !!field && field === document.activeElement, open: el.open, custom: !!custom && !custom.hidden };
  });
  // Ekrandaki ilk ürün kartı ya da katalogun altındaki ilk öğe yerinde kalsın (iPhone Safari kaydırmayı kendisi sabitlemez;
  // sabitleyen tarayıcıda kayma 0 ölçülür). Sayfanın en üstündeyken sabitlenmez: yeni kampanya bandı görünsün.
  const after = []; for (let el = now.nextElementSibling; el; el = el.nextElementSibling) after.push(el);
  const cardId = el => el.dataset.product || el.dataset.show;
  const anchor = window.scrollY > 0 && [...now.querySelectorAll('[data-product], [data-show]'), ...after].find(el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0; });
  const anchorTop = anchor ? anchor.getBoundingClientRect().top : 0;
  now.replaceWith(next);
  for (const k of keep) {
    const n = [...next.querySelectorAll('[data-' + k.k + ']')].find(x => x.dataset[k.k] === k.id); if (!n) continue;
    const field = n.querySelector('[data-amount], [data-need-in]');
    if (field && k.value != null) field.value = k.value;
    if (k.open) n.open = true;
    if (k.custom && n.querySelector('.feat-custom')) n.querySelector('.feat-custom').hidden = false;
    if (field && k.focused) field.focus({ preventScroll: true });
  }
  const again = anchor && (cardId(anchor) ? [...next.querySelectorAll('[data-product], [data-show]')].find(x => cardId(x) === cardId(anchor)) : anchor);
  const shift = again ? again.getBoundingClientRect().top - anchorTop : 0;
  if (Math.abs(shift) > 1) {
    const root = document.documentElement, smooth = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto'; window.scrollBy(0, shift); root.style.scrollBehavior = smooth;
  }
  yhPhotos();
  if (window.yhProductsChanged) {
    window.yhProductsChanged();
    const needIn = next.querySelector('[data-need-in]');
    if (needIn && needIn.value) needIn.dispatchEvent(new Event('input'));   // hesaplayıcı sonucunu yeniden yaz
  }
}
function showPage(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  document.title = doc.title;
  document.body.className = doc.body.className;
  document.body.innerHTML = doc.body.innerHTML;
}

// Sipariş: yalnız yeni belge olarak eklenir (var olanın üzerine yazılamaz). Kural tarafı alanları ve uzunlukları doğrular.
async function saveOrder(order) {
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const time = new Date().toTimeString().slice(0, 5);   // 16.00 kuralı: aynı gün / ertesi gün teslimat
  const data = { id: order.id, date: today, time, business: order.business, btype: order.btype, contact: order.contact, phone: order.phone,
    district: order.district, source: order.source, note: order.note, lines: order.lines, state: 'yeni', saleId: '', customer: '' };
  if (order.weekly && order.weekly.length) data.weekly = order.weekly;   // haftalık düzenli sipariş günleri (0 = pazar)
  const name = `projects/${YH.project}/databases/(default)/documents/users/${YH.owner}/orders/${order.id}`;
  const body = JSON.stringify({ writes: [{
    update: { name, fields: { ownerUid: fsEnc(YH.owner), data: fsEnc(data) } },
    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
    currentDocument: { exists: false },
  }] });
  // Bağlantı takılırsa müşteri beklemesin: ağ hatası, zaman aşımı ya da sunucu hatasında bir kez daha denenir.
  // Talep kodu aynı ve exists:false: ilk deneme ulaştıysa ikincisi "zaten var" döner, çift kayıt olmaz.
  let r = await commitOnce(body).catch(() => null);
  if (!r || r.status >= 500) r = await commitOnce(body);
  if (r.ok) return 'saved';
  if (r.status === 409 || /ALREADY_EXISTS|FAILED_PRECONDITION/.test(JSON.stringify(r.err))) return 'exists'; // aynı talep kodu: zaten kayıtlı
  throw new Error((r.err.error && r.err.error.message) || 'HTTP ' + r.status);
}
async function commitOnce(body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);   // en çok 10 sn
  try {
    const res = await fetch(`${YH.base}${YH_DOCS}:commit?key=${YH.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: ctl.signal });
    return { ok: res.ok, status: res.status, err: res.ok ? {} : await res.json().catch(() => ({})) };
  } finally { clearTimeout(t); }
}
// ---------- Siparişlerim: liste bu telefonda, durum orderStatus/{kod} belgesinden (yalnızca kodu bilen okur) ----------
const MY_KEY = 'yeşil-hat-siparislerim';
const myOrders = () => { try { const l = JSON.parse(localStorage.getItem(MY_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
function rememberOrder(o) {
  const now = new Date(), total = o.lines.every(l => l.price > 0) ? o.lines.reduce((t, l) => t + l.qty * l.price, 0) : 0;
  const entry = { id: o.id, at: now.toISOString(), business: o.business, lines: o.lines.map(({ prod, qty, unit }) => ({ prod, qty, unit })), cart: o.cart || [], total, weekly: o.weekly || [] };
  try { localStorage.setItem(MY_KEY, JSON.stringify([entry, ...myOrders().filter(x => x.id !== o.id)].slice(0, 30))); } catch (e) {}
}
async function orderState(id) {
  try {
    const res = await fetch(`${YH.base}${YH_DOCS}/orderStatus/${id}?key=${YH.key}`, { cache: 'no-store' });
    if (!res.ok) return 'yeni';
    return fsDec((await res.json()).fields.state) || 'yeni';
  } catch (e) { return ''; }
}
const STATE_TR = { yeni: 'Alındı', hazir: 'Hazırlanıyor', yolda: 'Yolda', teslim: 'Teslim edildi', iptal: 'İptal edildi', '': 'Durum alınamadı' };
async function renderMine() {
  const box = document.querySelector('#my-orders'), list = myOrders();
  if (!list.length) { box.innerHTML = '<div class="mo-card"><p class="muted">Bu telefondan henüz sipariş verilmedi.</p><a class="button primary" href="/siparis">Sipariş ver</a></div>'; return; }
  const states = await Promise.all(list.map(o => orderState(o.id)));
  box.innerHTML = list.map((o, i) => {
    const d = new Date(o.at), when = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' · ' + d.toTimeString().slice(0, 5);
    const lines = o.lines.map(l => `${l.qty} ${escapeHtml((String(l.unit).match(/^\s*1\s+([^\s·]+)/) || [, '×'])[1])} ${escapeHtml(l.prod)}`).join(', ');
    return `<article class="mo-card"><div class="mo-top"><b>${escapeHtml(when)}</b><span class="mo-state s-${states[i] || 'x'}">${STATE_TR[states[i]] || STATE_TR.yeni}</span></div>
      <p class="mo-lines">${lines}</p>${o.weekly && o.weekly.length ? `<p class="mo-weekly">Her hafta: ${o.weekly.map(d => DAYS_TR[d]).join(', ')}</p>` : ''}<div class="mo-foot"><strong>${o.total ? tl(o.total) : ''}</strong>${o.cart.length ? `<button type="button" class="mo-again" data-again="${i}">Tekrar sipariş ver</button>` : ''}</div></article>`;
  }).join('');
  box.querySelectorAll('[data-again]').forEach(b => b.addEventListener('click', () => {
    try { sessionStorage.setItem('yeşil-hat-sepet', JSON.stringify(list[Number(b.dataset.again)].cart)); } catch (e) {}
    location.href = '/siparis';
  }));
}

window.yhSubmitOrder = async (order, message) => {
  let saved = true;
  try { await saveOrder(order); } catch (e) { saved = false; console.error('Sipariş kaydedilemedi:', e.message); }
  if (saved) rememberOrder(order);
  // Kayıt başarısız olsa da müşteri WhatsApp mesajıyla talebini iletebilir (defterde "yapıştır" ile eklenir)
  showPage(contactPage(null, message, saved ? order.id : ''));
  if (!saved) document.querySelector('.contact-card h1').textContent = 'Talebinizi WhatsApp’tan iletin';
  if (!saved) document.querySelector('.contact-card > p').textContent = 'Talebiniz şu anda kaydedilemedi. Lütfen aşağıdaki mesajı WhatsApp’tan gönderin; siparişiniz bize ulaşır.';
  initContact();
  window.scrollTo(0, 0);
};

// İletişim / onay sayfası: kopyala düğmesi ve sepet temizliği (orijinal iletisim.js)
function initContact() {
  const code = document.querySelector('[data-saved]').dataset.saved;
  if (code) { try { sessionStorage.removeItem('yeşil-hat-sepet'); sessionStorage.setItem('yeşil-hat-son-talep', code); } catch (e) {} }
  document.querySelector('#copy-text').addEventListener('click', async () => {
    const field = document.querySelector('#contact-text'), status = document.querySelector('#copy-status');
    try { await navigator.clipboard.writeText(field.value); status.textContent = 'Mesaj kopyalandı.'; }
    catch (e) { field.focus(); field.select(); status.textContent = 'Mesaj seçildi. Kopyala seçeneğine dokunun.'; }
  });
  initInstallHint();
}

// ---------- Ana ekrana ekle (onay sayfası ve Siparişlerim'deki kart) ----------
const IH_KEY = 'yeşil-hat-ekle-kapali';
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const appPlatform = () => isIOS ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : /Windows/.test(navigator.userAgent) ? 'windows' : /Macintosh/.test(navigator.userAgent) ? 'mac' : 'other';
const APP_NAME = { ios: 'iPhone', android: 'Android', windows: 'Windows', mac: 'Mac', other: 'Diğer' };   // siparişte kaynak: "Uygulama (iPhone)"
const inAppBrowser = () => /FBAN|FBAV|Instagram|TikTok|musical_ly|Line\//.test(navigator.userAgent);   // uygulama içi tarayıcı ana ekrana ekleyemez
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; initInstallHint(); initGuide(); });   // Chrome/Android: kendi kartımızda sorulur
window.addEventListener('appinstalled', () => { const box = document.querySelector('#install-hint'); if (box) box.hidden = true; initGuide(true); });
function initInstallHint() {
  const box = document.querySelector('#install-hint'); if (!box) return;
  let closed = false; try { closed = !!localStorage.getItem(IH_KEY); } catch (e) {}
  box.hidden = closed || isStandalone() || inAppBrowser() || !(installEvent || isIOS);
  if (box.hidden) return;
  box.querySelector('[data-ih-how]').textContent = installEvent ? 'Sonraki siparişte uygulama gibi tek dokunuşla açılır.'
    : 'Paylaş düğmesine dokunup “Ana Ekrana Ekle”yi seçin; sonraki siparişte uygulama gibi açılır.';
  const add = box.querySelector('[data-ih-add]');
  add.hidden = !installEvent;
  add.onclick = () => { const ev = installEvent; installEvent = null; box.hidden = true; if (ev) ev.prompt(); };   // istek bir kez sorulabilir
  box.querySelector('[data-ih-close]').onclick = () => { box.hidden = true; try { localStorage.setItem(IH_KEY, '1'); } catch (e) {} };
}
// Ana ekran uygulamasında wa.me boş sayfada kalıyor (defterdeki openWhatsApp ile aynı çözüm): doğrudan WhatsApp uygulaması
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="https://wa.me/"]');
  if (!a || !isStandalone()) return;
  const u = new URL(a.href), text = u.searchParams.get('text');
  e.preventDefault();
  location.href = 'whatsapp://send?phone=' + u.pathname.slice(1) + (text ? '&text=' + encodeURIComponent(text) : '');
});

// Eski adres (web.app / firebaseapp.com) → yesilhatantalya.com.tr, aynı sayfa ve parametrelerle (eski karekodlar da yeni adrese gider).
// Yeni adres yanıt vermiyorsa (alan adı/sertifika henüz hazır değilse) yönlendirmez; site eski adreste çalışmaya devam eder.
const YH_DOMAIN = 'https://yesilhatantalya.com.tr';
function yhMoveTarget(loc) {
  return /(^|\.)yesilhat-antalya\.(web\.app|firebaseapp\.com)$/.test(loc.hostname) ? YH_DOMAIN + loc.pathname + loc.search + loc.hash : null;
}
(function yhMove() {
  const to = yhMoveTarget(location); if (!to) return;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 3000);
  fetch(YH_DOMAIN + '/img/favicon.png', { mode: 'no-cors', cache: 'no-store', signal: ctl.signal })
    .then(() => { clearTimeout(t); location.replace(to); }, () => clearTimeout(t));
})();

// Ziyaretçinin nereden geldiği, girdiği ilk sayfada bulunur ve sekme kapanana kadar saklanır:
// Instagram'dan ana sayfaya gelip oradan sipariş sayfasına geçende de kaynak kaybolmaz.
// Karekodlar: /b → ?utm_source=brosur (broşür), /m → magnet, /k → kartvizit.
const SRC_KEY = 'yeşil-hat-kaynak';
(function rememberSource() {
  const SRC = { instagram: 'Instagram', tiktok: 'TikTok', brosur: 'Broşür', magnet: 'Magnet', kartvizit: 'Kartvizit' };
  const utm = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase();
  let ref = ''; try { ref = new URL(document.referrer).hostname; } catch (e) {}
  const s = SRC.hasOwnProperty(utm) ? SRC[utm] : /(^|\.)instagram\.com$/.test(ref) ? 'Instagram' : /(^|\.)tiktok\.com$/.test(ref) ? 'TikTok'
    : /(^|\.)google\.[a-z.]+$|googlequicksearchbox/.test(ref) ? 'Google' : '';
  if (s) try { sessionStorage.setItem(SRC_KEY, s); } catch (e) {}
})();

// ---------- Tatil duyurusu (site/tatil, defterdeki "Tatil günleri"): üstte ince şerit, sipariş ekranında teslim günü tatili atlar ----------
const TATIL_KEY = 'yeşil-hat-tatil';
function showTatil(list) {
  TATIL = Array.isArray(list) ? list : [];
  document.querySelectorAll('details.tatil').forEach(el => el.remove());
  const head = document.querySelector('.op-top, .site-header'), html = tatilActive(localDay()).map(tatilBanner).join('');
  if (head && html) head.insertAdjacentHTML('afterend', html);
  if (window.yhWhenChanged) window.yhWhenChanged();
}
async function loadTatil() {
  let cached = null; try { cached = JSON.parse(localStorage.getItem(TATIL_KEY) || 'null'); } catch (e) {}
  if (Array.isArray(cached)) showTatil(cached);   // beklemeden, son bilinenle
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(`${YH.base}${YH_DOCS}/site/tatil?key=${YH.key}`, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok && res.status !== 404) return;
    const f = res.ok ? (await res.json()).fields || {} : {}, list = f.list ? fsDec(f.list) : [];
    try { localStorage.setItem(TATIL_KEY, JSON.stringify(list)); } catch (e) {}
    if (JSON.stringify(list) !== JSON.stringify(cached)) showTatil(list);
  } catch (e) {}
}

// ---------- Uygulama sayımı: ana ekrandan açılan cihaz günde bir kez bildirir ----------
// Yalnız rastgele bir cihaz numarası, cihaz türü ve ilk/son açılış zamanı (sunucu saati); kişi bilgisi yok. Defter > Site penceresi sayar.
const APP_KEY = 'yeşil-hat-cihaz';
async function pingInstall() {
  if (!isStandalone() || yhMoveTarget(location)) return;
  let st; try { st = JSON.parse(localStorage.getItem(APP_KEY) || '{}') || {}; } catch (e) { return; }   // depolama yoksa sayılmaz
  if (st.day === localDay()) return;
  if (!/^[a-z0-9]{20}$/.test(st.id || '')) st = { id: Array.from(crypto.getRandomValues(new Uint8Array(20)), x => (x % 36).toString(36)).join('') };
  const name = `projects/${YH.project}/databases/(default)/documents/users/${YH.owner}/installs/${st.id}`, now = { setToServerValue: 'REQUEST_TIME' };
  const make = { update: { name, fields: { p: fsEnc(appPlatform()) } }, updateTransforms: [Object.assign({ fieldPath: 'first' }, now), Object.assign({ fieldPath: 'last' }, now)], currentDocument: { exists: false } };
  const touch = { transform: { document: name, fieldTransforms: [Object.assign({ fieldPath: 'last' }, now)] }, currentDocument: { exists: true } };
  const send = w => commitOnce(JSON.stringify({ writes: [w] }));
  try {
    let r = await send(st.made ? touch : make);
    if (!r.ok && r.status < 500) r = await send(st.made ? make : touch);   // kayıt silinmişse yeniden ekle; zaten varsa yalnız son açılış
    if (r.ok) { st.made = 1; st.day = localDay(); localStorage.setItem(APP_KEY, JSON.stringify(st)); }
  } catch (e) {}
}

// ---------- /uygulama: yükleme rehberi (sekmeler, "Şimdi yükle", uygulama içi tarayıcı uyarısı, yüklü durumu) ----------
function initGuide(installed) {
  const box = document.querySelector('#ug-state'); if (!box) return;
  const tabs = [...document.querySelectorAll('[data-ug-tab]')];
  if (tabs.length && !initGuide.tabs) {
    initGuide.tabs = true;
    const pick = id => tabs.forEach(t => { const on = t.dataset.ugTab === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; document.getElementById('ug-' + t.dataset.ugTab).hidden = !on; });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t.dataset.ugTab));
      t.addEventListener('keydown', e => { const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (k) { const n = tabs[(i + k + tabs.length) % tabs.length]; pick(n.dataset.ugTab); n.focus(); } });
    });
    document.querySelector('.ug-tabs').hidden = false;
    pick(isIOS ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'pc');
  }
  const show = name => { for (const el of box.children) el.hidden = el.dataset.ug !== name; box.hidden = !name; };
  if (installed || isStandalone()) return show('done');
  if (inAppBrowser()) {
    show('inapp');
    const intent = box.querySelector('[data-ug-chrome]'); if (intent) intent.hidden = !/Android/.test(navigator.userAgent);
    const copy = box.querySelector('[data-ug-copy]');
    if (copy && !copy.onclick) copy.onclick = async () => {
      const url = location.origin + '/uygulama', st = box.querySelector('[data-ug-copied]');
      try { await navigator.clipboard.writeText(url); st.textContent = 'Bağlantı kopyalandı. Safari ya da Chrome’u açıp adres çubuğuna yapıştırın.'; }
      catch (e) { st.textContent = url; }
    };
    return;
  }
  if (installEvent) {
    show('now');
    box.querySelector('[data-ug-now]').onclick = () => { const ev = installEvent; installEvent = null; show(''); if (ev) ev.prompt(); };
    return;
  }
  show('');
}

// Zayıf çekimde/çevrimdışı anında açılış (sw.js). Eski adreste kaydedilmez: oradan yeni adrese yönlendirilir.
if ('serviceWorker' in navigator && window.isSecureContext && !yhMoveTarget(location)) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
// Canlı katalog ekrandakinden farklıysa ürün bölümü yenilenir (değiştiyse true). Sayfa uzun süre açık kalınca (geceden kalan
// sekme) eski fiyatla sipariş gitmesin: sayfaya dönünce ve gönderirken (siparis.js) 5 dakikadan eski fiyat yeniden alınır.
let catRender = null, catShown = '', catAt = 0;
async function freshCatalog(ms) {
  const live = await loadCatalog(ms);
  if (!live) return false;
  catAt = Date.now();
  try { localStorage.setItem(CAT_KEY, JSON.stringify({ day: localDay(), catalog: live })); } catch (e) {}
  if (JSON.stringify(live) === catShown || !document.querySelector('#katalog')) return false;   // onay sayfasına geçildiyse sayfaya dokunma
  catShown = JSON.stringify(live);
  swapCatalog(catRender(storefrontData(live)));
  return true;
}
window.yhFreshPrices = ms => catRender && Date.now() - catAt > 5 * 60000 ? freshCatalog(ms) : Promise.resolve(false);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') window.yhFreshPrices(); });
(async function boot() {
  loadTatil(); pingInstall();
  if (document.querySelector('#copy-text')) return initContact();
  if (document.querySelector('[data-page="uygulama"]')) return initGuide();
  if (document.querySelector('[data-page="siparislerim"]')) { initInstallHint(); return renderMine(); }
  const home = document.querySelector('[data-page="home"]');
  if (!document.querySelector('#order-form') && !home) return;
  catRender = document.querySelector('[data-page="siparis"]') ? renderOrderPage : renderStorefront;   // /siparis ya da ana sayfa
  catShown = JSON.stringify({ ...YH_DEFAULT_CATALOG, priceDate: '' });   // hazır sayfadaki katalog
  const cached = cachedCatalog();
  if (cached && JSON.stringify(cached) !== catShown) { swapCatalog(catRender(storefrontData(cached))); catShown = JSON.stringify(cached); }   // beklemeden
  if (document.querySelector('#order-form')) initOrderForm();   // form hemen çalışır; canlı katalog arkadan gelir
  freshCatalog();
})();

