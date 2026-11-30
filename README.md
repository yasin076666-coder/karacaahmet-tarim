# Hesap Defterim

Al-sat, masraf ve cari hesap uygulaması. Firebase Hosting + Firestore.

## Yapı
- `public/index.html` — sayfa iskeleti
- `public/js/` — uygulama kodu (yükleme sırası önemli: util → data → forms → render → backup → cards → cash → tables)
- `public/firebase-sync.js` — bulut eşitleme
- `src/app.css` — Tailwind girdisi; `public/css/app.css` buradan üretilir

## Siparişler (Yeşil Hat Antalya sitesi)
`public/js/orders.js` + `public/css/orders.css`. Sitenin WhatsApp'a gönderdiği sipariş mesajı "Sipariş" sekmesinde yapıştırılır;
talep kodu kayıt kimliği olur (aynı sipariş iki kez eklenmez). Müşteri önce telefondan, sonra isimden eşleşir.
"Satışa çevir" satış formunu doldurur (poşet → adet, son satış fiyatı); kaydedilince sipariş "Teslim edildi" olur ve satışa bağlanır.
Bulutta `users/{uid}/orders/{talepKodu}` olarak eşitlenir — `firestore.rules` güncellendi, yayınlarken kurallar da gitmeli.

## Komutlar
```bash
npm install
npm run build:css   # CSS'i üret
npm run deploy      # CSS'i üret ve yayınla
```

## Veri yapısı
Her kayıt ayrı Firestore belgesi: `users/{uid}/{sales|purchases|expenses|cards|cardPays|cashMoves|wastes}/{kayıtId}`,
işletme bilgisi `users/{uid}/meta/settings`. Eski tek belge `users/{uid}/appData/main` salt okunur yedek olarak durur.

## Testler
```bash
npx firebase-tools emulators:start --only auth,firestore   # ayrı terminalde
node scripts/unit-test.js                                 # yardımcı fonksiyonlar + 22 asistan cümlesi
node scripts/ui-test.js public <tohum.json>               # son fiyat, grafik, internetsiz açılış
node scripts/stock-test.js public <tohum.json>            # fire ve otomatik birim
node scripts/assistant-test.js public <tohum.json>        # asistan: form doldurma, tahsilat, raporlar
node scripts/orders-test.js public <tohum.json>           # siteden gelen siparişler
node scripts/gift-discount-test.js public <tohum.json>    # kesinti ve hediye
node scripts/sync-test.js <tohum.json> <emülatör-uid>     # iki telefonlu eşitleme + arayüz testi
node scripts/site-test.js                                 # Yeşil Hat sitesi: sipariş → defter, kurallar (emülatör açıkken)
node scripts/members-test.js <tohum.json>                 # ortak defter kullanıcıları (emülatör açıkken)
node scripts/push-test.js [emu <emülatör-log>]            # telefon bildirimi (functions emülatörüyle)
```
`scripts/migrate.py` eski tek belgeyi kayıt başına belgelere taşır ve doğrular (`--emulator`, `--dry-run`).

## Yeşil Hat Antalya sitesi (`site/`)

https://yesilhat-antalya.web.app — aynı Firebase projesinde ikinci Hosting sitesi.

- Kaynak `site/src/` (pages.js şablonlar, siparis.js sepet/form, cloud.js Firestore). `node site/build.mjs` → `site/public/` içine index.html, iletisim.html, site.js üretir.
- Sipariş talebi doğrudan defterin `orders` koleksiyonuna yazılır (Sipariş sekmesinde görünür), ardından WhatsApp mesajı gösterilir. Kayıt olmazsa müşteri mesajı WhatsApp'tan gönderir; defterde "yapıştır" ile eklenir.
- Katalog Firestore `site/catalog` belgesinden okunur; yoksa build.mjs içindeki varsayılan katalog görünür.
- Yayın: `firebase deploy --only hosting:site` (defter: `hosting:defter`).

## Telefon bildirimi (`functions/`)

Siteden bugünün tarihli yeni sipariş gelince `notifyNewOrder` (Cloud Functions, europe-west1) defter sahibinin kayıtlı telefonlarına Web Push gönderir.
Telefonlar uygulamada **Sipariş → Bildirimleri aç** ile `users/{uid}/push` altına kaydolur (iPhone'da uygulama ana ekrana eklenmiş olmalı).
VAPID gizli anahtarı Secret Manager'da: `firebase functions:secrets:set VAPID_PRIVATE`. Açık anahtar `functions/index.js` ve `public/js/orders.js` içinde.
Yayın: `firebase deploy --only functions` (Blaze plan gerekir).

## Ortak defter kullanıcıları

Ana hesap (uid `9nEdBlMgTzZsxMF628YBvcPSX072`) ⚙️ Ayarlar → **Kullanıcılar**'dan ad + e-posta ile kullanıcı ekler/çıkarır.
Kişinin hesabı rastgele parolayla açılır ve parola belirleme e-postası gider; kişi kendi e-postasıyla girince ana hesabın defterini (users/{ana}/…) kullanır.
Kayıt: `users/{ana}/members/{e-posta}` = { email, name, uid, addedAt }. Kurallar: belgedeki uid girişle eşleşmeli ya da e-posta doğrulanmış olmalı.
Çıkarılan kullanıcının telefonundaki ortak defter kopyası silinir.
