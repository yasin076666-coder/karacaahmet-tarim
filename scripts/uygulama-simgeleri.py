#!/usr/bin/env python3
"""Sitenin "ana ekrana ekle" simgeleri, site/public/img/logo.webp (yuvarlak rozet) kaynağından:
  img/app-192.png, img/app-512.png   şeffaf köşeli rozet (manifest "any")
  img/app-maskable.png               512, rozet güvenli alanda (%80), köşeler rozet kenarının yeşili (manifest "maskable", Android)
  apple-touch-icon.png               180, opak (iPhone ana ekranı; şeffaf köşe siyah görünürdü)
  img/logo-144.webp                  sayfa başlığındaki logo (en çok 48 px gösterilir, 3x ekranda net; 256'lık asıl ~4 kat ağır)
Logo değişirse çalıştırın:  python3 -I scripts/uygulama-simgeleri.py
"""
import pathlib
from PIL import Image

PUB = pathlib.Path(__file__).resolve().parent.parent / 'site/public'
EDGE = (18, 50, 32, 255)   # rozetin dış kenar rengi: kare zemin rozetle birleşir


def badge(size, scale, bg=None):
    out = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0))
    d = round(size * scale)
    out.alpha_composite(logo.resize((d, d), Image.LANCZOS), ((size - d) // 2, (size - d) // 2))
    return out


def save(im, name):   # 256 renk: dosya ~4 kat küçük, simgede fark görünmez
    im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(PUB / name, optimize=True)


with Image.open(PUB / 'img/logo.webp') as im:
    logo = im.convert('RGBA')
save(badge(192, 1), 'img/app-192.png')
save(badge(512, 1), 'img/app-512.png')
save(badge(512, .8, EDGE), 'img/app-maskable.png')
save(badge(180, .92, EDGE), 'apple-touch-icon.png')
logo.resize((144, 144), Image.LANCZOS).save(PUB / 'img/logo-144.webp', 'WEBP', quality=85, method=6)
for f in ['img/app-192.png', 'img/app-512.png', 'img/app-maskable.png', 'apple-touch-icon.png']:
    with Image.open(PUB / f) as im:
        print(f, im.size, im.mode, (PUB / f).stat().st_size // 1024, 'KB')
with Image.open(PUB / 'apple-touch-icon.png') as im:
    assert im.convert('RGBA').getextrema()[3] == (255, 255), 'iPhone simgesi opak olmalı'
