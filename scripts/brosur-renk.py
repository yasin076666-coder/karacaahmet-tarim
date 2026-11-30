# Eski broşür fotoğrafının RGB→CMYK dönüşümünü (tasarım programının renk profili) eşleşen piksellerden öğrenip yeni yüksek çözünürlüklü görsele uygular.
# Kullanım: python3 scripts/brosur-renk.py <eski-foto-cmyk.tif> <yeni-foto-kesit.png> <çıktı-cmyk.tif>
import sys, numpy as np
from PIL import Image
OLD, NEWCROP, OUT = sys.argv[1:4]
N = 17; step = 255 / (N - 1)
old = np.asarray(Image.open(OLD)).reshape(-1, 4).astype(float)
src = np.asarray(Image.open(NEWCROP).convert('RGB').resize((568, 966), Image.LANCZOS)).reshape(-1, 3).astype(float)
idx = np.rint(src / step).astype(int)
flat = idx[:, 0] * N * N + idx[:, 1] * N + idx[:, 2]
sums = np.zeros((N ** 3, 4)); cnt = np.zeros(N ** 3)
np.add.at(sums, flat, old); np.add.at(cnt, flat, 1)
lut = np.zeros((N ** 3, 4)); have = cnt > 0
lut[have] = sums[have] / cnt[have][:, None]
grid = np.stack(np.meshgrid(*[np.arange(N)] * 3, indexing='ij'), -1).reshape(-1, 3)
hv = np.where(have)[0]
for i in np.where(~have)[0]:   # boş hücre: en yakın dolu hücreler (ters uzaklık ağırlıklı)
    d = ((grid[hv] - grid[i]) ** 2).sum(1); k = np.argsort(d)[:6]; w = 1 / (d[k] + 1e-6)
    lut[i] = (lut[hv[k]] * w[:, None]).sum(0) / w.sum()
lut = lut.reshape(N, N, N, 4)

def apply(rgb):   # üç doğrusal ara değer
    f = rgb.astype(float) / step; i0 = np.clip(np.floor(f).astype(int), 0, N - 2); t = f - i0
    out = 0
    for dr in (0, 1):
        for dg in (0, 1):
            for db in (0, 1):
                w = (t[..., 0] if dr else 1 - t[..., 0]) * (t[..., 1] if dg else 1 - t[..., 1]) * (t[..., 2] if db else 1 - t[..., 2])
                out = out + w[..., None] * lut[i0[..., 0] + dr, i0[..., 1] + dg, i0[..., 2] + db]
    return out

test = apply(src.reshape(966, 568, 3)).reshape(-1, 4)
print('öğrenme hatası (0-255, kanal başına ort.):', np.abs(test - old).mean(0).round(1))
big = np.asarray(Image.open(NEWCROP).convert('RGB'))
cmyk = np.clip(np.rint(apply(big)), 0, 255).astype(np.uint8)
Image.fromarray(cmyk, 'CMYK').save(OUT)
print('çıktı', cmyk.shape)
