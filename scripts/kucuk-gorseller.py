#!/usr/bin/env python3
"""Arşiv fotoğraflarının (dikey 9:16) sitede kullanılan küçük kopyaları, ortadan kırpılmış (sayfadaki object-fit: cover ile aynı görüntü):
  site/public/img/arsiv/k/  192×192   sipariş listesindeki kutu (3.6rem ≈ 58 px, 3x ekranda da net)
  site/public/img/arsiv/g/  tam en, 3:2  öne çıkan ürün (2.1:1) ve ana sayfa vitrini (3:2) kartı
  site/public/img/arsiv/o/  600 px en, kırpılmadan  ana sayfa galerisi (telefonda asıl fotoğrafın yerine, srcset)
Yeni arşiv fotoğrafından sonra çalıştırın:  python3 -I scripts/kucuk-gorseller.py
"""
import pathlib
from PIL import Image, ImageOps

SRC = pathlib.Path(__file__).resolve().parent.parent / 'site/public/img/arsiv'
SIZES = {'k': lambda w, h: (192, 192), 'g': lambda w, h: (w, round(w / 1.5)), 'o': lambda w, h: (600, round(600 * h / w))}
names = {f.name for f in SRC.glob('*.webp')}
for d, size in SIZES.items():
    out = SRC / d
    out.mkdir(exist_ok=True)
    for name in sorted(names):
        with Image.open(SRC / name) as im:
            ImageOps.fit(im.convert('RGB'), size(*im.size), Image.LANCZOS).save(out / name, 'WEBP', quality=72, method=6)
    for f in out.glob('*.webp'):   # silinen fotoğrafın kopyası da gitsin
        if f.name not in names:
            f.unlink()
    assert {f.name for f in out.glob('*.webp')} == names
    print(len(names), 'görsel:', out)
