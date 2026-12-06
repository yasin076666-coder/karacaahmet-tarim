#!/usr/bin/env python3
"""Sitedeki teslimat haritası: OpenStreetMap ilçe sınırlarından sade bir SVG üretir.

    python3 -I scripts/teslimat-haritasi.py geoBoundaries-TUR-ADM2_simplified.geojson
    → site/public/img/teslimat-haritasi.svg

Veri: geoBoundaries TUR ADM2 (kaynağı OpenStreetMap, ODbL). Sayfada "© OpenStreetMap katkıcıları" yazmalı.
"""
import json, math, os, sys

TEXT_W = {'Döşemealtı': 69, 'Konyaaltı': 57, 'Aksu': 32, 'Korkuteli': 55, 'Kepez': 38}   # 12.5px kalın yazı genişliği (ölçüldü)
SERVED = {'Konyaaltı': 0, 'Muratpaşa': 0, 'Kepez': 0, 'Aksu': 0, 'Döşemealtı': 1, 'Korkuteli': 1}  # 1: sevkiyat günüyle
LON0, LON1, LAT0, LAT1 = 30.12, 31.00, 36.66, 37.28   # şehir büyük görünsün; Korkuteli batısı kesilir
COS = math.cos(math.radians((LAT0 + LAT1) / 2))
W = 360
K = W / ((LON1 - LON0) * COS)
H = round((LAT1 - LAT0) * K)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'public', 'img', 'teslimat-haritasi.svg')


def proj(lon, lat):
    return ((lon - LON0) * COS * K, (LAT1 - lat) * K)


def clip(ring, x0=-2, y0=-2, x1=W + 2, y1=H + 2):
    """Sutherland-Hodgman: halkayı harita çerçevesine kırpar (taşan kenar çizgileri görünmesin)."""
    for inside, cut in (
        (lambda p: p[0] >= x0, lambda a, b: (x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0]))),
        (lambda p: p[0] <= x1, lambda a, b: (x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0]))),
        (lambda p: p[1] >= y0, lambda a, b: (a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0)),
        (lambda p: p[1] <= y1, lambda a, b: (a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1)),
    ):
        out = []
        for i, b in enumerate(ring):
            a = ring[i - 1]
            if inside(b):
                if not inside(a):
                    out.append(cut(a, b))
                out.append(b)
            elif inside(a):
                out.append(cut(a, b))
        ring = out
        if not ring:
            break
    return ring


def num(v):
    s = f'{v:.1f}'.rstrip('0').rstrip('.')
    s = s.replace('0.', '.', 1) if s.startswith('0.') else s.replace('-0.', '-.', 1)
    return '0' if s in ('', '-0', '-') else s


def path(rings):
    """Yuvarlanmış mutlak noktalardan göreli komutlar (kayma birikmez)."""
    out = []
    for ring in rings:
        pts = []
        for x, y in ring:
            p = (round(x * 10), round(y * 10))
            if not pts or p != pts[-1]:
                pts.append(p)
        if len(pts) > 1 and pts[0] == pts[-1]:
            pts.pop()
        if len(pts) < 3:
            continue
        d = f'M{num(pts[0][0] / 10)} {num(pts[0][1] / 10)}l'
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            for v in (num((bx - ax) / 10), num((by - ay) / 10)):
                d += v if v.startswith('-') or d.endswith('l') else ' ' + v
        out.append(d + 'z')
    return ''.join(out)


def polys(geom):
    return [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']


def inside(pt, rings):
    x, y, c = pt[0], pt[1], False
    for r in rings:
        for i, (bx, by) in enumerate(r):
            ax, ay = r[i - 1]
            if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
                c = not c
    return c


def seg_dist(p, a, b):
    (px, py), (ax, ay), (bx, by) = p, a, b
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def label_rect(rings, w, h):
    """Etiket yeri: yazı kutusu ilçenin içinde; kenara yeterince uzak noktalardan ilçenin ortasına en yakını."""
    xs = [p[0] for r in rings for p in r]
    ys = [p[1] for r in rings for p in r]
    edges = [(r[i - 1], r[i]) for r in rings for i in range(len(r))]
    big = max(rings, key=len)
    a2 = sum(ax * by - bx * ay for (ax, ay), (bx, by) in zip(big, big[1:] + big[:1]))
    cx = sum((ax + bx) * (ax * by - bx * ay) for (ax, ay), (bx, by) in zip(big, big[1:] + big[:1])) / (3 * a2)
    cy = sum((ay + by) * (ax * by - bx * ay) for (ax, ay), (bx, by) in zip(big, big[1:] + big[:1])) / (3 * a2)
    samples = [(dx * w / 2, dy * h / 2) for dx in (-1, -.5, 0, .5, 1) for dy in (-1, 0, 1)]
    best = None
    for x in range(int(min(xs) + w / 2), int(max(xs) - w / 2) + 1):
        for y in range(int(min(ys) + h / 2), int(max(ys) - h / 2) + 1):
            pts = [(x + a, y + b) for a, b in samples]
            if not all(inside(p, rings) for p in pts):
                continue
            d = min(seg_dist(p, a, b) for p in pts for a, b in edges)
            score = min(d, 9) - .04 * math.hypot(x - cx, y - cy)
            if not best or score > best[3]:
                best = (d, x, y, score)
    return best and best[:3]



def main(src):
    feats = json.load(open(src, encoding='utf-8'))['features']
    land, served = [], {}
    for f in feats:
        rings = [clip([proj(*p) for p in ring]) for poly in polys(f['geometry']) for ring in poly]
        rings = [r for r in rings if len(r) >= 3]
        if not rings:
            continue
        name = f['properties']['shapeName']
        if name in SERVED:
            served[name] = rings
        else:
            land.extend(rings)
    missing = set(SERVED) - set(served)
    assert not missing, f'bulunamadı: {missing}'
    labels = {}
    for n, r in served.items():
        if n == 'Muratpaşa':
            continue
        for fs in (12.5, 11.5, 10.5):   # sığmazsa yazı küçülür
            got = label_rect(r, TEXT_W[n] * fs / 12.5 * 1.05 + 2, fs)
            if got:
                labels[n] = (*got, fs)
                break
        assert n in labels, f'etiket sığmadı: {n}'
    for n, (d, x, y, fs) in labels.items():
        print(f'{n:11s} etiket ({x:.0f},{y:.0f}) kenara {d:.1f}, yazı {fs}px')
    # Muratpaşa küçük: adı kıyının hemen altında, denizde
    mx = [p[0] for r in served['Muratpaşa'] for p in r]
    my = max(p[1] for r in served['Muratpaşa'] for p in r)
    mcx = (min(mx) + max(mx)) / 2
    txt = []
    for n, (d, x, y, fs) in labels.items():
        size = '' if fs == 12.5 else f' font-size="{fs}"'
        txt.append(f'<text class="{"tf" if SERVED[n] else "tn"}" x="{num(x)}" y="{num(y + fs * .36)}"{size}>{n}</text>')
    txt.append(f'<path class="tick" d="M{num(mcx)} {num(my - 3)}v9"/><text class="tm" x="{num(mcx)}" y="{num(my + 18)}">Muratpaşa</text>')
    sea_x, sea_y = W - 34, H - 12
    km20 = 20 / 111.32 * K   # ölçek çubuğu: 20 km
    txt.append(f'<path class="sc" d="M12 {H - 15}v4h{num(km20)}v-4"/><text class="st" x="{num(12 + km20 / 2)}" y="{H - 19}">20 km</text>')
    near = ''.join(f'<path class="near" d="{path(r)}"/>' for n, r in served.items() if not SERVED[n])
    far = ''.join(f'<path class="far" d="{path(r)}"/>' for n, r in served.items() if SERVED[n])
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<style>
svg{{--sea:#1c4553;--sea-t:#9fc4d1;--land:#183726;--land-line:#2b5039;--lime:#d7eb95;--pine:#10291d;--deep:#0b2016;--paper:#f6f9ec;--muted:#9db3a2}}
.sea{{fill:var(--sea)}}
.land{{fill:var(--land);stroke:var(--land-line);stroke-width:.7;stroke-linejoin:round}}
.near{{fill:var(--lime);stroke:var(--pine);stroke-width:1.2;stroke-linejoin:round}}
.far{{fill:url(#hatch);stroke:var(--lime);stroke-width:1.3;stroke-dasharray:3.5 2.5;stroke-linejoin:round}}
.hb{{fill:var(--land)}}.hl{{fill:var(--lime);fill-opacity:.5}}
text{{font:700 12.5px system-ui,-apple-system,'Segoe UI',sans-serif;text-anchor:middle}}
.tn{{fill:var(--pine)}}
.tf,.tm{{fill:var(--paper);paint-order:stroke;stroke:var(--deep);stroke-width:3.2px;stroke-linejoin:round}}
.tm{{fill:var(--lime)}}
.tick{{stroke:var(--lime);stroke-width:1.2}}
.ts{{fill:var(--sea-t);font:italic 400 12px Georgia,'Times New Roman',serif}}
.sc{{fill:none;stroke:var(--muted);stroke-width:1.2}}.st{{fill:var(--muted);font-size:10px;font-weight:600}}
</style>
<defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hb" width="5" height="5"/><rect class="hl" width="2" height="5"/></pattern></defs>
<rect class="sea" width="{W}" height="{H}"/>
<path class="land" d="{path(land)}"/>
{far}{near}
{"".join(txt)}
<text class="ts" x="{sea_x}" y="{sea_y}">Akdeniz</text>
</svg>
'''
    with open(OUT, 'w', encoding='utf-8') as fh:
        fh.write(svg)
    print(f'{OUT}: {W}x{H}, {len(svg)} bayt')


if __name__ == '__main__':
    main(sys.argv[1])
