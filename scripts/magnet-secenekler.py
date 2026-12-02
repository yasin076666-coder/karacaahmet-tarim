# Fotoğraflı magnet seçenekleri A/B/C (10x7 cm, 3 mm taşma). Kullanım: python3 scripts/magnet-secenekler.py <klasör: logo.png, fA.jpg, fB.jpg, fC.jpg> <yazı-tipi-klasörü>
import sys, glob, segno
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
M, FD = sys.argv[1:3]
for n, f in [('OS', 'OpenSans_400Regular'), ('OS6', 'OpenSans_600SemiBold'), ('OS7', 'OpenSans_700Bold'), ('OS8', 'OpenSans_800ExtraBold'), ('NS7', 'NotoSerif_700Bold'), ('NSI', 'NotoSerif_400Regular_Italic')]:
    pdfmetrics.registerFont(TTFont(n, glob.glob(f'{FD}/*/{f}.ttf')[0]))
B = 3 * mm; W, H = 100 * mm, 70 * mm
GREEN = (0.85, 0.30, 0.90, 0.62); DEEP = (0.85, 0.40, 0.85, 0.80); CREAM = (0.02, 0.03, 0.08, 0.0); GOLD = (0.08, 0.25, 0.70, 0.12)
INK = (0.80, 0.40, 0.85, 0.70); MUTED = (0.45, 0.25, 0.45, 0.30); LIME = (0.14, 0.0, 0.48, 0.0); WHITE = (0, 0, 0, 0)
URL = 'https://yesilhat-antalya.web.app/m'
qr = list(segno.make(URL, error='h', boost_error=False).matrix)
def page(name):
    c = canvas.Canvas(f'{M}/{name}.pdf', pagesize=(W + 2 * B, H + 2 * B), initialFontName='OS'); c.translate(B, B); return c
fill = lambda c, col: c.setFillColorCMYK(*col)
def QR(c, cx, y, S, pad=2.2 * mm, box=WHITE):
    fill(c, box); c.roundRect(cx - S / 2 - pad, y - pad, S + 2 * pad, S + 2 * pad, 2 * mm, stroke=0, fill=1)
    fill(c, (0, 0, 0, 1)); m = S / len(qr)
    for r, row in enumerate(qr):
        for k, v in enumerate(row):
            if v: c.rect(cx - S / 2 + k * m, y + S - (r + 1) * m, m + .02, m + .02, stroke=0, fill=1)
def grad(c, x, y, w, h, col, a0, a1, steps=120, vertical=True):
    for i in range(steps):
        t = i / steps; c.setFillColorCMYK(*col, alpha=a0 + (a1 - a0) * t)
        if vertical: c.rect(x, y + h * t, w, h / steps, stroke=0, fill=1)
        else: c.rect(x + w * t, y, w / steps + .3, h, stroke=0, fill=1)
    c.setFillAlpha(1)
LOGO = f'{M}/logo.png'

# ---- A: sol yarı tam boy fotoğraf, üstünde başlık; sağ krem panel QR
c = page('varA')
PX = 62 * mm
c.drawImage(ImageReader(f'{M}/fA.jpg'), -B, -B, PX + B, H + 2 * B)
grad(c, -B, -B, PX + B, 40 * mm, DEEP, .92, 0)
grad(c, -B, H - 22 * mm, PX + B, 22 * mm + B, DEEP, 0, .65)
c.drawImage(LOGO, 5 * mm, H - 18 * mm, 13 * mm, 13 * mm, mask='auto')
fill(c, WHITE); c.setFont('NS7', 14); c.drawString(20 * mm, H - 11 * mm, 'Yeşil Hat')
fill(c, LIME); c.setFont('OS7', 6); c.drawString(20.1 * mm, H - 15.2 * mm, 'A N T A L Y A')
fill(c, WHITE); c.setFont('NS7', 16); c.drawString(5 * mm, 22 * mm, 'Marul mu bitti?')
fill(c, LIME); c.setFont('NSI', 11); c.drawString(5 * mm, 16.5 * mm, 'Okutun, sipariş verin.')
fill(c, WHITE); c.setFont('OS6', 6.8); c.drawString(5 * mm, 10 * mm, '10’lu poşet · Bugünün fiyatı sitede')
c.drawString(5 * mm, 6 * mm, '16.00’ya kadar sipariş: aynı gün akşam teslim')
fill(c, CREAM); c.rect(PX, -B, W - PX + B, H + 2 * B, stroke=0, fill=1)
cx = PX + (W - PX) / 2
fill(c, GREEN); c.setFont('OS8', 7.4); c.drawCentredString(cx, H - 9 * mm, 'SİPARİŞ İÇİN OKUTUN')
QR(c, cx, 25 * mm, 27 * mm, box=WHITE); c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.6); c.roundRect(cx - 15.7 * mm, 22.3 * mm, 31.4 * mm, 31.4 * mm, 2 * mm, stroke=1, fill=0)
fill(c, MUTED); c.setFont('OS', 6); c.drawCentredString(cx, 15 * mm, 'WhatsApp / Telefon')
fill(c, INK); c.setFont('OS8', 9.4); c.drawCentredString(cx, 10.5 * mm, '0553 575 85 60')
fill(c, GREEN); c.setFont('OS6', 5.8); c.drawCentredString(cx, 5 * mm, 'yesilhat-antalya.web.app')
c.save()

# ---- B: üstte fotoğraf şeridi, altta krem; QR sağda şeride taşan kart
c = page('varB')
SH = 30 * mm
fill(c, CREAM); c.rect(-B, -B, W + 2 * B, H + 2 * B, stroke=0, fill=1)
c.drawImage(ImageReader(f'{M}/fB.jpg'), -B, H - SH, W + 2 * B, SH + B)
grad(c, -B, H - SH, W + 2 * B, SH + B, DEEP, .55, .1)
c.drawImage(LOGO, 5 * mm, H - 19 * mm, 14 * mm, 14 * mm, mask='auto')
fill(c, WHITE); c.setFont('NS7', 15); c.drawString(21 * mm, H - 11.5 * mm, 'Yeşil Hat')
fill(c, LIME); c.setFont('OS7', 6.2); c.drawString(21.1 * mm, H - 15.8 * mm, 'A N T A L Y A')
fill(c, INK); c.setFont('NS7', 15); c.drawString(5 * mm, H - SH - 10 * mm, 'Marul mu bitti?')
fill(c, GREEN); c.setFont('NSI', 11); c.drawString(5 * mm, H - SH - 15.5 * mm, 'Okutun, sipariş verin.')
fill(c, INK); c.setFont('OS6', 7)
for i, t in enumerate(['10’lu poşetlerle teslim', 'Bugünün fiyatı sitede', '16.00’ya kadar: aynı gün akşam teslim']):
    y = H - SH - 22 * mm - i * 4 * mm; fill(c, GREEN); c.circle(5.8 * mm, y + .9 * mm, .7 * mm, stroke=0, fill=1); fill(c, INK); c.drawString(8 * mm, y, t)
fill(c, INK); c.setFont('OS8', 9.4); c.drawString(5 * mm, 3.5 * mm, '0553 575 85 60'); fill(c, MUTED); c.setFont('OS', 6); c.drawString(37 * mm, 3.9 * mm, 'WhatsApp / Telefon')
cx = W - 21 * mm
fill(c, GREEN); c.roundRect(cx - 18 * mm, 5 * mm, 36 * mm, 52 * mm, 3 * mm, stroke=0, fill=1)
fill(c, LIME); c.setFont('OS8', 7); c.drawCentredString(cx, 50.5 * mm, 'SİPARİŞ İÇİN'); fill(c, WHITE); c.drawCentredString(cx, 46.6 * mm, 'OKUTUN')
QR(c, cx, 14.5 * mm, 27 * mm, pad=2 * mm)
fill(c, WHITE); c.setFont('OS7', 5.4); c.drawCentredString(cx, 8.2 * mm, 'yesilhat-antalya.web.app')
c.save()

# ---- C: koyu yeşil premium, yuvarlak fotoğraf, altın detay
c = page('varC')
fill(c, DEEP); c.rect(-B, -B, W + 2 * B, H + 2 * B, stroke=0, fill=1)
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(.5); c.roundRect(3 * mm, 3 * mm, W - 6 * mm, H - 6 * mm, 3 * mm, stroke=1, fill=0)
r = 15 * mm; px, py = 21 * mm, H - 22 * mm
p = c.beginPath(); p.circle(px, py, r); c.saveState(); c.clipPath(p, stroke=0, fill=0)
c.drawImage(ImageReader(f'{M}/fC.jpg'), px - r, py - r, 2 * r, 2 * r); c.restoreState()
c.setStrokeColorCMYK(*GOLD); c.setLineWidth(1.2); c.circle(px, py, r, stroke=1, fill=0)
c.drawImage(LOGO, 38 * mm, H - 17 * mm, 10 * mm, 10 * mm, mask='auto')
fill(c, WHITE); c.setFont('NS7', 12.5); c.drawString(49.5 * mm, H - 11.5 * mm, 'Yeşil Hat')
fill(c, GOLD); c.setFont('OS7', 5.6); c.drawString(49.6 * mm, H - 15.3 * mm, 'A N T A L Y A')
fill(c, WHITE); c.setFont('NS7', 14); c.drawString(38 * mm, H - 27 * mm, 'Marul mu bitti?')
fill(c, LIME); c.setFont('NSI', 10); c.drawString(38 * mm, H - 32 * mm, 'Okutun, sipariş verin.')
fill(c, WHITE); c.setFont('OS6', 6.6)
for i, t in enumerate(['10’lu poşetlerle teslim', 'Bugünün fiyatı sitede', '16.00’ya kadar: aynı gün akşam teslim']):
    y = 23 * mm - i * 4 * mm; fill(c, GOLD); c.circle(8.6 * mm, y + .9 * mm, .65 * mm, stroke=0, fill=1); fill(c, WHITE); c.drawString(10.8 * mm, y, t)
fill(c, GOLD); c.setFont('OS', 5.8); c.drawString(8 * mm, 7.6 * mm + .3 * mm, 'WhatsApp / Telefon'); fill(c, WHITE); c.setFont('OS8', 8.8); c.drawString(28 * mm, 7.4 * mm, '0553 575 85 60')
cx = W - 20 * mm
QR(c, cx, 11.5 * mm, 21 * mm, pad=2 * mm)
fill(c, LIME); c.setFont('OS8', 6); c.drawCentredString(cx, 5.8 * mm, 'SİPARİŞ İÇİN OKUTUN')
c.save()
print('ok')
