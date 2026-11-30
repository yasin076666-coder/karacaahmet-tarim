# Ön yüzdeki fotoğrafı (R18) yüksek çözünürlüklü CMYK haliyle değiştirir; yerleşim, kırpma ve diğer her şey aynı kalır.
# Kullanım: python3 scripts/brosur-on.py <broşür.pdf> <yeni-foto-cmyk.tif> <çıktı.pdf>
import sys
from PIL import Image
from pypdf import PdfWriter
from pypdf.generic import NameObject, NumberObject
SRC, IMG, OUT = sys.argv[1:4]
w = PdfWriter(clone_from=SRC)
def find(xo):
    for k, v in xo.items():
        o = v.get_object()
        if k == '/R18' and o.get('/Subtype') == '/Image': return o
        if o.get('/Subtype') == '/Form' and '/XObject' in o.get('/Resources', {}):
            r = find(o['/Resources']['/XObject'])
            if r is not None: return r
img = find(w.pages[0]['/Resources']['/XObject'])
assert img is not None and img['/Width'] == 568, 'fotoğraf bulunamadı'
im = Image.open(IMG); assert im.mode == 'CMYK'
if '/DecodeParms' in img: del img['/DecodeParms']
img[NameObject('/Filter')] = NameObject('/FlateDecode')
img[NameObject('/Width')] = NumberObject(im.width); img[NameObject('/Height')] = NumberObject(im.height)
img.set_data(im.tobytes())   # pypdf /Filter'a göre kendisi sıkıştırır
with open(OUT, 'wb') as f: w.write(f)
print('ön fotoğraf', im.size)
