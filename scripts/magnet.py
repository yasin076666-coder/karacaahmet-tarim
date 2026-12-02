# Buzdolabı magneti (10 × 7 cm, 3 mm taşma payı, CMYK): siteye giden QR + kısa bilgi.
# Kullanım: python3 scripts/magnet.py <çıktı.pdf> <yazı-tipi-klasörü> <logo.png>
import sys, glob, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
OUT, FD, LOGO = sys.argv[1:4]
for n, f in [('OS', 'OpenSans_400Regular'), ('OS6', 'OpenSans_600SemiBold'), ('OS7', 'OpenSans_700Bold'), ('OS8', 'OpenSans_800ExtraBold'), ('NS7', 'NotoSerif_700Bold'), ('NSI', 'NotoSerif_400Regular_Italic')]:
    pdfmetrics.registerFont(TTFont(n, glob.glob(f'{FD}/*/{f}.ttf')[0]))
B = 3 * mm; W, H = 100 * mm, 70 * mm
GREEN = (0.85, 0.30, 0.90, 0.62); CREAM = (0.02, 0.03, 0.08, 0.0); GOLD = (0.08, 0.25, 0.70, 0.12)
INK = (0.80, 0.40, 0.85, 0.70); MUTED = (0.45, 0.25, 0.45, 0.30); LIME = (0.14, 0.0, 0.48, 0.0); WHITE = (0, 0, 0, 0)
URL = 'https://yesilhat-antalya.web.app/m'
c = canvas.Canvas(OUT, pagesize=(W + 2 * B, H + 2 * B), initialFontName='OS')
c.setTitle('Yeşil Hat Antalya magnet 10x7 cm')
c.translate(B, B)
fill = lambda col: c.setFillColorCMYK(*col)
# zemin (taşmaya kadar) ve sağdaki koyu yeşil panel
fill(CREAM); c.rect(-B, -B, W + 2 * B, H + 2 * B, stroke=0, fill=1)
PX = 62 * mm
fill(GREEN); c.rect(PX, -B, W - PX + B, H + 2 * B, stroke=0, fill=1)
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.8); c.line(PX, -B, PX, H + B)
# sol: logo + ad
L = 6 * mm
c.drawImage(LOGO, L, H - 20 * mm, 14 * mm, 14 * mm, mask='auto')
fill(INK); c.setFont('NS7', 15); c.drawString(L + 16.5 * mm, H - 12.2 * mm, 'Yeşil Hat')
fill(GOLD); c.setFont('OS7', 6.3); c.drawString(L + 16.6 * mm, H - 16.6 * mm, 'A N T A L Y A')
# başlık
fill(INK); c.setFont('NS7', 14.5); c.drawString(L, H - 30.5 * mm, 'Marul mu bitti?')
fill(GREEN); c.setFont('NSI', 11.5); c.drawString(L, H - 36 * mm, 'Okutun, sipariş verin.')
# maddeler
fill(INK); c.setFont('OS6', 7.6)
rows = ['10’lu poşetlerle teslim', 'Bugünün fiyatı sitede', '16.00’ya kadar sipariş:\naynı gün akşam teslim']
for i, t in enumerate(rows):
    y = H - 43.5 * mm - i * 4.6 * mm
    fill(GREEN); c.circle(L + 1.1 * mm, y + 1.0 * mm, .75 * mm, stroke=0, fill=1)
    fill(INK)
    for j, part in enumerate(t.split('\n')): c.drawString(L + 3.4 * mm, y - j * 3.4 * mm, part)
# telefon
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.5); c.line(L, 11.5 * mm, PX - 5 * mm, 11.5 * mm)
fill(MUTED); c.setFont('OS', 6.4); c.drawString(L, 7.4 * mm, 'WhatsApp / Telefon')
fill(INK); c.setFont('OS8', 9.6); c.drawString(L, 3.4 * mm, '0553 575 85 60')
# sağ: QR (beyaz kutu, sessiz bölge dahil)
cx = PX + (W - PX) / 2
fill(LIME); c.setFont('OS8', 7.2); c.drawCentredString(cx, H - 9.5 * mm, 'SİPARİŞ İÇİN')
fill(WHITE); c.drawCentredString(cx, H - 13.4 * mm, 'OKUTUN')
qr = segno.make(URL, error='h', boost_error=False); mat = list(qr.matrix); n = len(mat)
QS = 26 * mm; pad = 2.2 * mm; qx, qy = cx - QS / 2, 22 * mm
fill(WHITE); c.roundRect(qx - pad, qy - pad, QS + 2 * pad, QS + 2 * pad, 2 * mm, stroke=0, fill=1)
fill((0, 0, 0, 1)); m = QS / n
for r, row in enumerate(mat):
    for col, v in enumerate(row):
        if v: c.rect(qx + col * m, qy + QS - (r + 1) * m, m + .02, m + .02, stroke=0, fill=1)
fill(WHITE); c.setFont('OS7', 6.2); c.drawCentredString(cx, 13.2 * mm, 'yesilhat-antalya.web.app')
fill(LIME); c.setFont('OS6', 5.8); c.drawCentredString(cx, 8.8 * mm, '@yesilhatantalya')
c.save()
print('QR sürüm', qr.version, 'modül', n, 'boyut', QS / mm, 'mm')
