# Broşür arka yüzü: alt bant yeniden çizilir (siteye giden QR, sipariş adımları, ilçeler, iletişim). Ön yüz aynen kalır.
# Kullanım: python3 scripts/brosur-arka.py <eski.pdf> <yeni.pdf> <geçici-katman.pdf> <yazı-tipi-klasörü>  (reportlab, segno, pypdf; Open Sans + Noto Serif TTF)
import sys, glob, segno
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader, PdfWriter

SRC, OUT, OVL, FD = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
for name, f in [('OS', 'OpenSans_400Regular'), ('OS6', 'OpenSans_600SemiBold'), ('OS7', 'OpenSans_700Bold'), ('OS8', 'OpenSans_800ExtraBold'),
                ('NS7', 'NotoSerif_700Bold'), ('NSI', 'NotoSerif_400Regular_Italic')]:
    pdfmetrics.registerFont(TTFont(name, glob.glob(f'{FD}/*/{f}.ttf')[0]))

W, H = 459.213, 634.961
T = 19.843          # kesim çizgisi (A5) sayfa kenarından 7 mm içeride
B = 8.504           # 3 mm taşma payı
X0, X1, Y0 = T, W - T, T
DARK = (0.81, 0.18, 0.93, 0.80)   # broşürdeki koyu yeşil (resimden ölçüldü)
LIGHT = (0.58, 0.34, 0.98, 0.38)  # alttaki açık yeşil şerit
GOLD = (0.08, 0.18, 0.62, 0.02)   # "Tarladan Mutfağa" sarısı
LIME = (0.16, 0.00, 0.55, 0.00)   # sitedeki açık yeşil vurgu
WHITE, BLACK = (0, 0, 0, 0), (0, 0, 0, 1)
URL = 'https://yesilhat-antalya.web.app/b'

c = canvas.Canvas(OVL, pagesize=(W, H), initialFontName='OS')
fill = lambda col: c.setFillColorCMYK(*col)

# Bant: üstü dalgalı, sayfanın taşma payına kadar
TOP = 262
p = c.beginPath()
p.moveTo(X0 - B, Y0 - B); p.lineTo(X0 - B, TOP - 18)
p.curveTo(110, TOP + 10, 250, TOP - 30, X1 + B, TOP + 4)
p.lineTo(X1 + B, Y0 - B); p.close()
fill(DARK); c.drawPath(p, stroke=0, fill=1)
# dalganın üstünde ince altın çizgi
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(1.6)
q = c.beginPath(); q.moveTo(X0 - B, TOP - 18); q.curveTo(110, TOP + 10, 250, TOP - 30, X1 + B, TOP + 4); c.drawPath(q, stroke=1, fill=0)
# alt iletişim şeridi
fill(LIGHT); c.rect(X0 - B, Y0 - B, X1 - X0 + 2 * B, 40 + B, stroke=0, fill=1)

L = X0 + 20
fill(WHITE); c.setFont('NS7', 21); c.drawString(L, 220, '1 POŞET = 10 ADET')
fill(GOLD); c.setFont('NSI', 15); c.drawString(L, 199, 'Tarladan Mutfağa')

fill(LIME); c.setFont('OS8', 10.5); c.drawString(L, 172, 'NASIL SİPARİŞ VERİLİR?')
steps = ['Yandaki QR kodu okutun', 'Poşet sayısını seçin, bilgilerinizi yazın', 'Talebi gönderin, WhatsApp’tan onaylayalım']
for i, t in enumerate(steps):
    y = 153 - i * 17
    fill(LIME); c.circle(L + 6, y + 3.2, 6.2, stroke=0, fill=1)
    fill(DARK); c.setFont('OS8', 8); c.drawCentredString(L + 6, y + 0.4, str(i + 1))
    fill(WHITE); c.setFont('OS6', 9.2); c.drawString(L + 17, y, t)

fill(LIME); c.setFont('OS8', 8); c.drawString(L, 92, 'TESLİMAT İLÇELERİ')
fill(WHITE); c.setFont('OS6', 8.6)
c.drawString(L, 80, 'Aksu · Kepez · Konyaaltı · Muratpaşa')
c.drawString(L, 68, 'Korkuteli · Döşemealtı')

# iletişim şeridi
fill(WHITE); c.setFont('OS8', 10.5); c.drawString(L, Y0 + 15, 'WhatsApp / Telefon: 0553 575 85 60')
c.setFont('OS6', 8.4); c.drawRightString(X1 - 20, Y0 + 15.5, 'Instagram · TikTok: @yesilhatantalya')

# QR kutusu (siteye gider: /b → kaynak "Broşür")
bx, bw, by, bh = X1 - 20 - 124, 124, 64, 176
fill(WHITE); c.roundRect(bx, by, bw, bh, 9, stroke=0, fill=1)
fill(DARK); c.setFont('OS8', 9.6); c.drawCentredString(bx + bw / 2, by + bh - 17, 'SİPARİŞ VERMEK İÇİN')
c.drawCentredString(bx + bw / 2, by + bh - 29, 'OKUTUN')
qr = segno.make(URL, error='m', boost_error=False)
mat = list(qr.matrix); n = len(mat); size = 98; m = size / n
qx, qy = bx + (bw - size) / 2, by + 38
fill(BLACK)
for r, row in enumerate(mat):
    for col, v in enumerate(row):
        if v: c.rect(qx + col * m, qy + size - (r + 1) * m, m + 0.02, m + 0.02, stroke=0, fill=1)
fill(DARK); c.setFont('OS7', 7.6); c.drawCentredString(bx + bw / 2, by + 24, 'yesilhat-antalya.web.app')
c.setFont('OS', 7.2); c.drawCentredString(bx + bw / 2, by + 12, 'Ürünler ve bugünün fiyatı')
c.save()
print('QR sürüm', qr.version, 'modül', n, 'boyut', round(size / 72 * 2.54, 2), 'cm')

w = PdfWriter(clone_from=SRC)                  # ön yüz (1. sayfa) hiç değişmez
w.pages[1].merge_page(PdfReader(OVL).pages[0])
w.add_metadata({'/Title': 'Yeşil Hat Antalya broşür (çift taraflı A5, matbaa)'})
with open(OUT, 'wb') as f: w.write(f)
