#!/usr/bin/env python3
"""Ana sayfa üst fotoğrafının telefon kopyaları (sayfa ≤750px). Telefonda fotoğrafın yalnız ortası görünür (object-fit: cover,
style.css'te `object-position: center 48%`); kopyada yalnız o kısım var, aynı %48'den kırpılır: kutu kopyadan genişse görüntü
aynı kalır. 0.7 oranı 344 px'e kadar telefonları karşılar (daha dar ya da uzun kutuda biraz yakınlaşır).
  site/public/img/sef-tel.avif / .webp       872 px en (3x iPhone)
  site/public/img/sef-tel-744.avif / .webp   744 px en (düşük çözünürlüklü telefon; PageSpeed test telefonu 412 px × 1,75 = 721 px ister,
                                             Chrome yoğunluğu 1,75'ten az kopyayı seçmiyor)
AVIF q55, WebP q72 ile aynı netlikte ve %25 küçük; AVIF açamayan tarayıcı (iOS 15) WebP alır.
Fotoğraf değişince (yeni adla, /img 1 yıl saklanır) en net hâlinden çalıştırın; en farklıysa pages.js srcset'i de:
  python3 -I scripts/ana-gorsel.py <kaynak>      (sef.webp'in ilk hâli: git show 6926f3f:site/public/img/sef.webp)
"""
import pathlib, sys
from PIL import Image

PUB = pathlib.Path(__file__).resolve().parent.parent / 'site/public/img'
ASPECT, Y = 0.7, 0.48   # en/boy; Y = style.css ≤750px object-position
with Image.open(sys.argv[1] if len(sys.argv) > 1 else PUB / 'sef.webp') as im:
    im = im.convert('RGB')
    w, h = im.size
    rows = round(w / ASPECT)
    assert rows <= h, 'fotoğraf bu orandan dikey değil'
    top = round(Y * (h - rows))
    tel = im.crop((0, top, w, top + rows))
for width, name in ((tel.width, 'sef-tel'), (744, 'sef-tel-744')):
    out = tel if width == tel.width else tel.resize((width, round(tel.height * width / tel.width)), Image.LANCZOS)
    out.save(PUB / f'{name}.webp', 'WEBP', quality=72, method=6)
    out.save(PUB / f'{name}.avif', 'AVIF', quality=55, speed=2)
    print(name, out.size, *(f'{(PUB / f"{name}.{e}").stat().st_size // 1024} KB {e}' for e in ('avif', 'webp')))
