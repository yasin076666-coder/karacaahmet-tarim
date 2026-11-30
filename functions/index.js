// Siteden yeni sipariş gelince defter sahibinin telefonlarına bildirim gönderir (uygulama kapalıyken de).
// Telefonlar bildirim aboneliğini users/{uid}/push/{id} belgesine yazar (uygulamadaki "Bildirimleri aç").
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const webpush = require('web-push');

admin.initializeApp();
const VAPID_PUBLIC = 'BMbLSB0rsQxZ_mY-T63V7TWaNRLeNXTdyOqQ_dJsry73MJiDIzh27WHpLSKFMJQ4Ap26r-p_VUuABM_NzrYZ0qw'; // public/js/orders.js ile aynı
const VAPID_PRIVATE = defineSecret('VAPID_PRIVATE');

// "3 poşet Kıvırcık Marul, 1 bağ Maydanoz · Kepez"
function orderText(o) {
  const lines = (Array.isArray(o.lines) ? o.lines : []).map(l => `${l.qty} × ${l.prod}`).join(', ');
  return { title: 'Yeni sipariş: ' + (o.business || 'Yeşil Hat sitesi'), body: lines + (o.district ? ' · ' + o.district : '') };
}

// Bütün aboneliklere gönder; artık geçersiz olanları (telefon izni kaldırdı, uygulama silindi) temizle.
async function sendToAll(subsRef, payload, send) {
  const snap = await subsRef.get();
  const res = await Promise.allSettled(snap.docs.map(d => send(d.data().sub, JSON.stringify(payload))));
  await Promise.all(res.map((r, i) => r.status === 'rejected' && [404, 410].includes(r.reason && r.reason.statusCode) ? snap.docs[i].ref.delete() : null));
  return res.map(r => r.status === 'fulfilled' ? 'ok' : 'hata ' + (r.reason && (r.reason.statusCode || r.reason.message)));
}

exports.notifyNewOrder = onDocumentCreated(
  { document: 'users/{uid}/orders/{orderId}', region: 'europe-west1', secrets: [VAPID_PRIVATE] },
  async event => {
    if (!event.data) return;
    const o = event.data.data().data || {};
    // Yalnız bugünün yeni siparişi: eski kayıtlar buluta yeniden yüklenirse (yedekten dönüş) bildirim yağmaz
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
    if (o.state !== 'yeni' || o.date !== today) return;
    webpush.setVapidDetails('https://yesilhat-antalya.web.app', VAPID_PUBLIC, VAPID_PRIVATE.value());
    const out = await sendToAll(admin.firestore().collection('users').doc(event.params.uid).collection('push'),
      { ...orderText(o), url: '/#siparis' }, (sub, body) => webpush.sendNotification(sub, body, { TTL: 86400, urgency: 'high' }));
    console.log('Sipariş bildirimi', event.params.orderId, out.join(', ') || 'abone yok');
  });

exports._test = { orderText, sendToAll };
