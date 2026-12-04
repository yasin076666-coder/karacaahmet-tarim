// ================= YEDEKLEME =================
function updateBackupBanner() {
  const banner = document.getElementById('backup-banner');
  if (!banner) return;
  const hasData = sales.length + purchases.length + expenses.length > 0;
  let last = 0;
  try { last = Number(localStorage.getItem('tp_last_backup') || 0); } catch (e) {}
  const days = last ? (Date.now() - last) / 86400000 : Infinity;
  // Bulut eşitlemesi çalışıyorsa veriler zaten iki telefonda ve bulutta: uyarı gereksiz
  if (hasData && days >= 7 && !window.__ktCloudOk) {
    document.getElementById('backup-banner-text').textContent =
      last ? `Son yedek ${Math.floor(days)} gün önce alındı. Verilerinizi korumak için yedek alın.`
           : 'Henüz yedek almadınız. Tarayıcı verisi silinirse kayıtlar kaybolabilir.';
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

function exportData() {
  const backup = { version: 2, exportedAt: new Date().toISOString(), sales, purchases, expenses, cards, cardPays, cashMoves, wastes, orders, trash, biz: getBiz(), phones: getPhones(), markets: getMarkets(), cust: getCust() };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dl = document.createElement('a');
  dl.href = url;
  dl.download = `ticaret_tam_yedek_${getTodayString()}.json`;
  document.body.appendChild(dl);
  dl.click();
  document.body.removeChild(dl);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  try { localStorage.setItem('tp_last_backup', String(Date.now())); } catch (e) {}
  updateBackupBanner();
}

function importData(event) {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const imported = JSON.parse(e.target.result);
      if (imported && (imported.sales || imported.purchases || imported.expenses)) {
        if (!confirm('Mevcut tüm veriler yedekteki verilerle DEĞİŞTİRİLECEK. Devam edilsin mi?')) return;
        sales = normList(imported.sales, normSale);
        purchases = normList(imported.purchases, normPurchase);
        expenses = normList(imported.expenses, normExpense);
        cards = normList(imported.cards, normCard);
        cardPays = normList(imported.cardPays, normCardPay);
        cashMoves = normList(imported.cashMoves, normMove);
        wastes = normList(imported.wastes, normWaste);
        orders = normList(imported.orders, normOrder);
        try {
          if (typeof imported.biz === 'string') localStorage.setItem('tp_biz', imported.biz);
          if (imported.phones && typeof imported.phones === 'object') localStorage.setItem('tp_phones', JSON.stringify(imported.phones));
          if (imported.markets && typeof imported.markets === 'object') localStorage.setItem('tp_markets', JSON.stringify(imported.markets));
          if (imported.cust && typeof imported.cust === 'object') localStorage.setItem('tp_cust', JSON.stringify(imported.cust));
        } catch (e) {}
        saveAll();
        applyFilters();
        renderOrders();
        alert('Yedek başarıyla yüklendi!');
      } else {
        alert('Bilinmeyen yedek dosyası formatı.');
      }
    } catch (err) {
      alert('Dosya okunurken bir hata oluştu.');
    } finally {
      input.value = ''; // aynı dosya tekrar seçilebilsin
    }
  };
  reader.readAsText(file);
}
