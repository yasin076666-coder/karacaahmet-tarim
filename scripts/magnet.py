# Buzdolabı magneti C (koyu premium, emojili) — 10 × 7 cm, 3 mm taşma payı, CMYK.
# Kullanım: python3 scripts/magnet.py <çıktı.pdf> <yazı-tipi-klasörü> <klasör: logo.png, fC.jpg, emoji/*.png>
import sys, glob, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
OUT, FD, M = sys.argv[1:4]
for n, f in [('OS', 'OpenSans_400Regular'), ('OS6', 'OpenSans_600SemiBold'), ('OS7', 'OpenSans_700Bold'), ('OS8', 'OpenSans_800ExtraBold'), ('NS7', 'NotoSerif_700Bold'), ('NSI', 'NotoSerif_400Regular_Italic')]:
    pdfmetrics.registerFont(TTFont(n, glob.glob(f'{FD}/*/{f}.ttf')[0]))
B = 3 * mm; W, H = 100 * mm, 70 * mm
DEEP = (0.85, 0.40, 0.85, 0.80); GOLD = (0.08, 0.25, 0.70, 0.12); LIME = (0.14, 0.0, 0.48, 0.0); WHITE = (0, 0, 0, 0); SOFT = (0.10, 0.04, 0.14, 0.05)
URL = 'https://yesilhat-antalya.web.app/m'
c = canvas.Canvas(OUT, pagesize=(W + 2 * B, H + 2 * B), initialFontName='OS'); c.setTitle('Yeşil Hat Antalya magnet 10x7 cm'); c.translate(B, B)
fill = lambda col: c.setFillColorCMYK(*col)
emo = lambda k, x, y, s=3.4 * mm: c.drawImage(ImageReader(f'{M}/emoji/{k}.png'), x, y, s, s, mask='auto', preserveAspectRatio=True, anchor='c')
# zemin ve altın çerçeve
fill(DEEP); c.rect(-B, -B, W + 2 * B, H + 2 * B, stroke=0, fill=1)
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.5); c.roundRect(3 * mm, 3 * mm, W - 6 * mm, H - 6 * mm, 3 * mm, stroke=1, fill=0)
# yuvarlak fotoğraf
r = 14 * mm; px, py = 20 * mm, H - 20 * mm
p = c.beginPath(); p.circle(px, py, r); c.saveState(); c.clipPath(p, stroke=0, fill=0)
c.drawImage(ImageReader(f'{M}/fC.jpg'), px - r, py - r, 2 * r, 2 * r); c.restoreState()
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(1.2); c.circle(px, py, r, stroke=1, fill=0)
emo('lettuce', px + r * .62, py - r * .95, 7 * mm)   # fotoğrafın köşesinde küçük rozet
# marka ve başlık
X = 38 * mm
c.drawImage(f'{M}/logo.png', X, H - 16.5 * mm, 10 * mm, 10 * mm, mask='auto')
fill(WHITE); c.setFont('NS7', 12.5); c.drawString(X + 11.5 * mm, H - 11 * mm, 'Yeşil Hat')
fill(GOLD); c.setFont('OS7', 5.6); c.drawString(X + 11.6 * mm, H - 14.8 * mm, 'A N T A L Y A')
fill(WHITE); c.setFont('NS7', 14); c.drawString(X, H - 25.5 * mm, 'Marul mu bitti?')
fill(LIME); c.setFont('NSI', 10); c.drawString(X, H - 30.5 * mm, 'Okutun, sipariş verin.')
# maddeler
L = 8 * mm
for i, (k, t) in enumerate([('bag', '10’lu poşetlerle teslim'), ('money', 'Bugünün fiyatı sitede'), ('truck', '16.00’ya kadar: aynı gün akşam teslim')]):
    y = 29.5 * mm - i * 4.6 * mm
    emo(k, L, y - .9 * mm); fill(WHITE); c.setFont('OS6', 6.7); c.drawString(L + 5 * mm, y, t)
# iletişim
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.4); c.line(L, 17.2 * mm, 62 * mm, 17.2 * mm)
emo('phone', L, 11.6 * mm); fill(WHITE); c.setFont('OS8', 9.4); c.drawString(L + 5 * mm, 12.3 * mm, '0553 575 85 60')
fill(GOLD); c.setFont('OS', 5.6); c.drawString(L + 33.5 * mm, 12.6 * mm, 'WhatsApp / Telefon')
emo('web', L, 6.2 * mm, 3 * mm); fill(SOFT); c.setFont('OS6', 5.9); c.drawString(L + 4.4 * mm, 7 * mm, 'yesilhat-antalya.web.app')
emo('camera', L + 31 * mm, 6.2 * mm, 3 * mm); c.drawString(L + 35.4 * mm, 7 * mm, '@yesilhatantalya')
# karekod
qr = list(segno.make(URL, error='h', boost_error=False).matrix); n = len(qr)
QS = 20.5 * mm; cx = W - 19.5 * mm; qy = 15 * mm; pad = 2 * mm
fill(WHITE); c.roundRect(cx - QS / 2 - pad, qy - pad, QS + 2 * pad, QS + 2 * pad, 2 * mm, stroke=0, fill=1)
fill((0, 0, 0, 1)); m = QS / n
for rr, row in enumerate(qr):
    for k, v in enumerate(row):
        if v: c.rect(cx - QS / 2 + k * m, qy + QS - (rr + 1) * m, m + .02, m + .02, stroke=0, fill=1)
fill(LIME); c.setFont('OS8', 6); tw = c.stringWidth('SİPARİŞ İÇİN OKUTUN', 'OS8', 6)
emo('point', cx - tw / 2 - 3.6 * mm, 7.4 * mm, 3 * mm); c.drawString(cx - tw / 2, 8.2 * mm, 'SİPARİŞ İÇİN OKUTUN')
c.save()
