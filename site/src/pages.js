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
<link rel="icon" href="/img/favicon.png"><link rel="stylesheet" href="/style.css?v=__V__">
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="apple-mobile-web-app-title" content="Yeşil Hat">
${admin ? '<meta name="robots" content="noindex">' : ''}
${path ? `<link rel="canonical" href="https://yesilhatantalya.com.tr${path}">` : ''}${ld}
${path ? `<meta property="og:type" content="website"><meta property="og:site_name" content="Yeşil Hat Antalya"><meta property="og:locale" content="tr_TR"><meta property="og:url" content="https://yesilhatantalya.com.tr${path}"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${description}"><meta property="og:image" content="https://yesilhatantalya.com.tr/img/paylasim.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : ''}
${storefront ? '<link rel="preconnect" href="https://firestore.googleapis.com" crossorigin><script src="/site.js?v=__V__" defer></script>' : ''}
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
    ${orderId ? '' : siteFooter()}<script src="/site.js?v=__V__" defer></script>`, orderId ? {} : { path: '/iletisim', description: 'Yeşil Hat Antalya iletişim: telefon ve WhatsApp 0553 575 85 60. Antalya’da işletmelere toptan kıvırcık marul; teslimat bölgeleri ve saatleri.', ld: localBusiness });
}
