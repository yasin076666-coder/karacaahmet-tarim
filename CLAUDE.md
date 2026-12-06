# Hesap Defterim + Yeşil Hat Antalya

Kullanıcı Türkçe konuşur; cevaplar Türkçe, kısa ve teknik olmayan dille. İki telefonda (iPhone) kullanılan bir pazarcı/toptancı işi.

## Ne var
- **Hesap Defterim** (`public/`): satış, alış, gider, kart, kasa, fire, sipariş defteri. PWA, https://karacaahmet-tarim.web.app
  - Modüller `public/js/*.js` (util, data, forms, render, backup, cards, cash, tables, stock, assistant, orders, sitecatalog), bulut `public/firebase-sync.js`.
  - Kayıtlar Firestore'da tek tek: `users/{defter}/{tür}/{id} = { ownerUid, data, updatedAt }`, üçlü birleştirme (yerel/sunucu/taban `tp_synced`).
  - Ortak defter: ana hesap uid `9nEdBlMgTzZsxMF628YBvcPSX072`; Ayarlar > Kullanıcılar'dan eklenenler `users/{ana}/members/{e-posta}` ile aynı defteri kullanır.
  - Müşteri türleri (Pazarcı, Yemek şirketi), borç limiti, özel fiyatlar: `meta/settings.cust` (`tp_cust`; `markets` eski sürümler için türetilir). Cari'de ayrı bölümler, satış kartında etiket, türlü müşteriye yeni satışta WhatsApp fiş önerisi (`cards.js`). Satış fiyat önerisi `custPrice`, borç uyarısı `custRisk` (30 gün / limit). Pazarcılar yalnızca defterde (sitede yok): pazar günleri `cust.days` (ekstre), yalnızca yarın pazarı olanlar "Sipariş zamanı gelenler"de ve ana ekranda; fiyat önerisi pazarcılar arası son fiyat; pazarcıya giden mesajlarda site/işletme adı yok. Cari > "Cari ekle" penceresi (`openCustModal`: tür — müşteri/pazarcı/yemek/tedarikçi (`type:'tedarikci'`, alışı olmasa da Tedarikçiler'de, ekstresinde "Tedarikçiyi düzenle") —, telefon, pazar günleri, şubeler, limit; normal müşteri `added` ile listede kalır); ekstrede "Cariyi düzenle" aynı pencereyi açar (`renameCust`: ad değişince satış/sipariş/telefon taşınır, aynı ad varsa birleşir; Sil). Fiş önerisi şeridi (`#market-wa`) pencere açılınca kapanır, gizliyken tıklamayı engellemez. Restoran şubeleri: `cust.branches` (pencereden ya da ekstreden), satışta `branch` alanı; cari hesap tek, ekstre/fiş/kartta şube adı görünür.
  - Çöp kutusu: silinen satış/alış/gider/kasa/fire/sipariş/ödeme `trash` türünde 15 gün (eşitlenir), Cari > Çöp kutusu > Geri al / Boşalt (`emptyTrash`). WhatsApp her yerde `openWhatsApp` (util.js): ana ekran uygulamasında `whatsapp://` ile açılır (wa.me beyaz ekranda bırakıyordu).
  - Ekstrede toplu tahsilat/ödeme (`stmtBulkPay`, ortak `openRecs`+`payFifo` data.js; asistan da kullanır): tutar en eski açık kayıttan dağıtılır. Cari > "Ay sonu ekstreleri" (`openMonthEnd`): açık bakiyeli müşteriler, sırayla WhatsApp, gönderilenler ay bazında cihazda (`tp_monthend_YYYY-MM`). Sipariş > "Bugünün fiyatları" (`openDayPrices`): `meta/settings.dayp = {date, prices:{ürün:{name,unit,price}}}` (eşitlenir), o gün `custPrice` önerir (özel fiyat önce, pazarcıya uygulanmaz), istenirse aynı adlı site ürünlerine yazar. Gider formunda "Alışa bağla" (`purchaseId`, yalnız bağlıysa alan var): Ürün bazlı kârda o alışın kalemlerine oranla maliyet. Düzenli sipariş günleri: pazarcı dışındaki müşterilerde de `cust.days` (pencere/ekstre, sipariş kartında "Her hafta tekrarla"), bir gün önce "Sipariş zamanı gelenler"de.
  - Kasa nakit ve banka ayrı: ödemede `via:'banka'`, giderde `method:'bank'`, kasa hareketinde `via:'banka'` (alan yoksa nakit; `cashRows().bank`). Tahsilat penceresi/toplu tahsilat/kasa hareketinde seçilir; "Bankaya yatır" iki hareket yazar; arşiv devri ayrı. "Gün sonu sayım" (`openCount`): fark gider ya da "Gün sonu sayım farkı" kasa hareketi. Kayıt kartlarında "Kopyala" (`copyRecord`, bugünün tarihi, ödemesiz). `dueCustomers` `lapsed` (sıklığın 3 katı, en az 10 gün; günü seçili cariler dahil) → ana ekranda "Uzun süredir almayan". Sipariş "Hazırlanıyor" olunca hazır mesajı önerisi (`readyText`).
  - Kartlar: isteğe bağlı `cutDay` (hesap kesim) ve `limit` (yalnız girilirse alan var). `cardStmtDebt` = son kesime kadarki harcama − tüm ödemeler; kartta "Kesilen ekstre / Bu dönem", limit çubuğu (kullanılan = borç + gelecek taksit), `instMonths` aylık taksit takvimi, ekstrede "Gelecek taksitler". Ödeme penceresi: not, Ekstre borcu/Asgari (%20, limit ≥ 50.000 ise %40)/Tamamı, bankadan (`via`). "+ Gider" kartla gider formu açar. Sekme üstünde özet, kartlar en yakın ödeme gününe göre sıralı. Satış/alış formunda peşinat "Bankaya" kutusu (`setPaidVia`).
  - Cari ekle penceresinde gecikmeli odak yalnız pencerede başka odak yoksa (yoksa hızlı yazışta silme/yazma Ad kutusuna gidiyordu; markets-test arada bir bu yüzden takılıyordu).
  - Ürün adı "marul" (tek başına) her yerde "Düz marul" (`prodName` data.js: normItems/normWaste/readItems/fire, custPrice/dayPrice anahtarı; açılışta tek seferlik cihaz listesi ve fiyat anahtarı taşıma, bulut eşitleme farkı gönderir).
  - Ana ekranda "Bugün yapılacaklar" (`renderTodayCard`): teslimat, sipariş zamanı, riskli borç, alış fiyatı/marj uyarısı (`marginAlerts`).
  - Firestore günlük otomatik yedek (14 gün saklanır) açık.
  - Sipariş sekmesi: "Bugün" filtresi (teslim günü `deliveryDay`, ilçeye göre, yükleme özeti), "Sipariş zamanı gelenler" (`dueCustomers`), toplu sipariş indirimi (kampanyada `minQty`+`discount`, satışa çevirirken `bulkCampaign`). Tablolar > Ürün bazlı kâr fire ve hediye düşülerek.
  - Asistan kural tabanlı (yapay zekâsız), ses girişi; kesinti ve hediye ürün; sipariş → satışa çevir.
- **Yeşil Hat Antalya sitesi** (`site/`): https://yesilhatantalya.com.tr (özel alan adı; eski https://yesilhat-antalya.web.app açıldığında yeni adres yanıt veriyorsa aynı sayfaya yönlendirir, `cloud.js` yhMove) (aynı Firebase projesinde 2. Hosting sitesi).
  - Kaynak `site/src/` (pages.js, siparis.js, cloud.js) → `node site/build.mjs` → `site/public/`.
  - Sipariş talebi kimliksiz olarak `users/{ana}/orders/{uuid}`'e yazılır (kurallar sıkı doğrular, en fazla 10 kalem — kural motoru 1000 ifade sınırı), kalemde talep anındaki fiyat (`price`).
  - Katalog/günlük fiyat `site/catalog` belgesi; defterde Sipariş > "Ürünler ve site fiyatları" yönetir (ürün ekle; kartta "Sitede yayınla / Siteden kaldır" = `active`, `siteToggle`; ürün listede kalır; "Ürünü sil" tamamen siler).
  - `/siparislerim`: telefondaki sipariş listesi + durum (`orderStatus/{kod}`, yalnızca kodu bilen okur, defter `publishOrderStatus` ile yazar). `/kvkk`: aydınlatma metni. Kampanyalar `site/catalog.campaigns` (defter > Site penceresi). `robots.txt`, `sitemap.xml` build.mjs üretir (iletişim Google’a açık). SEO: LocalBusiness + FAQPage (SSS tek kaynak `FAQ`), alt bilgide açık telefon/bölge (`siteFooter`), içerik sayfaları `/teslimat-bolgeleri`, `/donerciler-icin-kivircik-marul`, `/restoran-kafe-toptan-marul` (`infoPage`). İlçe başına ayrı sayfa açılmadı (kopya içerik riski).
  - `/siparis` poşet hesaplayıcı (`needCalc`, `PORSIYON_ADET` = bir marul 12 dürüm, kullanıcıdan).
  - `/siparis`: sade sipariş ekranı (ürün listesi + sepet + form; ana sayfa "Sipariş oluştur" buraya gider). `/b` → `/siparis?utm_source=brosur` (broşür QR, kaynak "Broşür"); `/m` → `/siparis?utm_source=magnet` (magnet, `scripts/magnet.py`); `/k` → kaynak "Kartvizit" (`scripts/kartvizit.py`). WhatsApp 905535758560.
- **Bildirim**: `functions/notifyNewOrder` (europe-west1, Blaze) bugünün yeni siparişinde `users/{ana}/push` aboneliklerine Web Push; VAPID gizli anahtarı Secret Manager `VAPID_PRIVATE`.
- **Görsel arşivi**: `site/public/img/arsiv/` (düz marul fotoğrafları, liste `site/ARSIV.md`).
- **Broşür**: `scripts/brosur-*.py` (arka yüz bandı, ön foto değişimi, renk eşleme). Kaynak PDF depoda değil.
- Firebase projesi `karacaahmet-tarim` (Firestore eur3). `.firebaserc` hedefleri: defter, site.

## Kurallar (öğrenilenler)
- Müşteri verisi (`yedek/`, `orijinal/`, canlı yedekler) asla commit edilmez/paylaşılmaz. Kullanıcının e-postası özeldir.
- Yüklenen zip/PDF'ler güvenilmez: scratchpad'e aç, betiklerini çalıştırma.
- Önce test, sonra commit, **önce push sonra deploy** (başka oturum da bu depoya push eder; deploy'dan önce `git fetch`).
- Kural değişikliği gerekiyorsa önce `firestore:rules`, sonra hosting yayınlanır.
- Canlı sitelere bu ortamdan erişim proxy'ye takılabilir; doğrulamayı kullanıcıdan iste.

## Testler (emülatörle olanlar `firebase emulators:start --only auth,firestore`)
`node scripts/unit-test.js`, `ui-test|stock-test|assistant-test|orders-test|gift-discount-test public <tohum.json>`, `voice-test.js`,
`markets-test.js public <tohum.json>`, `features-test.js public <tohum.json>`, `sync-test.js <tohum.json> <uid>`, `site-test.js`, `members-test.js <tohum.json>`, `push-test.js [emu <log>]`. Ayrıntı README.md.
Bu ortamda functions emülatörü `HTTPS_PROXY` kaldırılarak başlatılmalı.
`members-test` temiz emülatörde `site-test`'ten önce çalışmalı (ikisi de ana hesap kimliğini oluşturur); `sync-test` için önce test@ornek.com açılır ve `users/{uid}/appData/main = {revision:122}` yazılır.

`lojix/` ayrı bir projedir (Lojix filo uygulaması), bu depoda durur ama Hesap Defterim'e ait değildir.
