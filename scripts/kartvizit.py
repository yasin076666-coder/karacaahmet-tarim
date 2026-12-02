# Kartvizit (85 × 55 mm, çift taraflı, 3 mm taşma payı, CMYK) — magnet C ile aynı tasarım.
# Kullanım: python3 scripts/kartvizit.py <çıktı.pdf> <yazı-tipi-klasörü> <klasör: logo.png, fC.jpg, emoji/*.png>
import sys, glob, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
OUT, FD, M = sys.argv[1:4]
for n, f in [('OS', 'OpenSans_400Regular'), ('OS6', 'OpenSans_600SemiBold'), ('OS7', 'OpenSans_700Bold'), ('OS8', 'OpenSans_800ExtraBold'), ('NS7', 'NotoSerif_700Bold'), ('NSI', 'NotoSerif_400Regular_Italic')]:
    pdfmetrics.registerFont(TTFont(n, glob.glob(f'{FD}/*/{f}.ttf')[0]))
B = 3 * mm; W, H = 85 * mm, 55 * mm
DEEP = (0.85, 0.40, 0.85, 0.80); GOLD = (0.08, 0.25, 0.70, 0.12); LIME = (0.14, 0.0, 0.48, 0.0); WHITE = (0, 0, 0, 0); SOFT = (0.10, 0.04, 0.14, 0.05)
URL = 'https://yesilhat-antalya.web.app/k'
c = canvas.Canvas(OUT, pagesize=(W + 2 * B, H + 2 * B), initialFontName='OS'); c.setTitle('Yeşil Hat Antalya kartvizit 85x55 mm')
fill = lambda col: c.setFillColorCMYK(*col)
emo = lambda k, x, y, s=3 * mm: c.drawImage(ImageReader(f'{M}/emoji/{k}.png'), x, y, s, s, mask='auto', preserveAspectRatio=True, anchor='c')
def base():   # koyu zemin + altın çerçeve (kesimden 3 mm içeride)
    c.translate(B, B)
    fill(DEEP); c.rect(-B, -B, W + 2 * B, H + 2 * B, stroke=0, fill=1)
    c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.45); c.roundRect(3 * mm, 3 * mm, W - 6 * mm, H - 6 * mm, 2.5 * mm, stroke=1, fill=0)

# ---- Ön yüz: fotoğraf, marka, iletişim
base()
r = 12.5 * mm; px, py = 18 * mm, H - 19 * mm
p = c.beginPath(); p.circle(px, py, r); c.saveState(); c.clipPath(p, stroke=0, fill=0)
c.drawImage(ImageReader(f'{M}/fC.jpg'), px - r, py - r, 2 * r, 2 * r); c.restoreState()
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(1); c.circle(px, py, r, stroke=1, fill=0)
X = 35 * mm
c.drawImage(f'{M}/logo.png', X, H - 17.5 * mm, 10 * mm, 10 * mm, mask='auto')
fill(WHITE); c.setFont('NS7', 13); c.drawString(X + 11.5 * mm, H - 12 * mm, 'Yeşil Hat')
fill(GOLD); c.setFont('OS7', 5.4); c.drawString(X + 11.6 * mm, H - 15.8 * mm, 'A N T A L Y A')
fill(LIME); c.setFont('NSI', 8.6); c.drawString(X, H - 25 * mm, 'Tarladan mutfağa taze marul')
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.35); c.line(7 * mm, 21.5 * mm, W - 7 * mm, 21.5 * mm)
L = 7.5 * mm
emo('phone', L, 14.6 * mm, 3.4 * mm); fill(WHITE); c.setFont('OS8', 10); c.drawString(L + 5 * mm, 15.3 * mm, '0553 575 85 60')
fill(GOLD); c.setFont('OS', 5.6); c.drawString(L + 35.5 * mm, 15.7 * mm, 'WhatsApp / Telefon')
fill(SOFT); c.setFont('OS6', 6.2)
emo('web', L, 8.6 * mm); c.drawString(L + 4.4 * mm, 9.4 * mm, 'yesilhat-antalya.web.app')
emo('camera', L + 37 * mm, 8.6 * mm); c.drawString(L + 41.4 * mm, 9.4 * mm, '@yesilhatantalya')
c.showPage()

# ---- Arka yüz: karekod + maddeler
base()
fill(WHITE); c.setFont('NS7', 12.5); c.drawString(7.5 * mm, H - 13.5 * mm, 'Marul mu bitti?')
fill(LIME); c.setFont('NSI', 9); c.drawString(7.5 * mm, H - 18.5 * mm, 'Okutun, sipariş verin.')
for i, (k, t) in enumerate([('bag', '10’lu poşetlerle teslim'), ('money', 'Bugünün fiyatı sitede'), ('truck', '16.00’ya kadar sipariş:')]):
    y = 27 * mm - i * 4.6 * mm
    emo(k, 7.5 * mm, y - .8 * mm); fill(WHITE); c.setFont('OS6', 6.4); c.drawString(12 * mm, y, t)
fill(WHITE); c.setFont('OS6', 6.4); c.drawString(12 * mm, 27 * mm - 2 * 4.6 * mm - 3.2 * mm, 'aynı gün akşam teslim')
qr = list(segno.make(URL, error='h', boost_error=False).matrix); n = len(qr)
QS = 25 * mm; cx = W - 21 * mm; qy = 13 * mm; pad = 2 * mm
fill(WHITE); c.roundRect(cx - QS / 2 - pad, qy - pad, QS + 2 * pad, QS + 2 * pad, 2 * mm, stroke=0, fill=1)
fill((0, 0, 0, 1)); m = QS / n
for rr, row in enumerate(qr):
    for k, v in enumerate(row):
        if v: c.rect(cx - QS / 2 + k * m, qy + QS - (rr + 1) * m, m + .02, m + .02, stroke=0, fill=1)
fill(LIME); c.setFont('OS8', 5.8); tw = c.stringWidth('SİPARİŞ İÇİN OKUTUN', 'OS8', 5.8)
emo('phonecell', cx - tw / 2 - 3.4 * mm, 5.6 * mm, 2.8 * mm); c.drawString(cx - tw / 2, 6.3 * mm, 'SİPARİŞ İÇİN OKUTUN')
c.save()
