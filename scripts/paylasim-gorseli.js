// Link önizleme görseli (WhatsApp, Facebook…): node scripts/paylasim-gorseli.js → site/public/img/paylasim.jpg (1200×630)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const img = f => 'file://' + path.resolve(__dirname, '../site/public/img', f);
const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
:root { --deep:#0b2016; --pine:#10291d; --lime:#d7eb95; --white:#fffffa; --soft:#c9d6c0; --serif: Georgia, Charter, 'Bitstream Charter', Caladea, serif; --sans: Inter, system-ui, sans-serif; }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: var(--deep); color: var(--white); font-family: var(--sans); display: grid; grid-template-columns: 650px 550px; grid-template-rows: 630px; overflow: hidden; }
.l { padding: 64px 56px 56px 72px; display: flex; flex-direction: column; background: radial-gradient(120% 90% at 0% 0%, #17402a 0%, var(--deep) 70%); }
.brand { display: flex; align-items: center; gap: 22px; }
.brand img { width: 92px; height: 92px; border-radius: 50%; box-shadow: 0 0 0 2px #b8924a; }
.brand b { display: block; font: 700 50px/1 var(--serif); }
.brand small { display: block; margin-top: 8px; font: 700 18px/1 var(--sans); letter-spacing: .32em; color: var(--lime); }
h1 { margin-top: 62px; font: 400 58px/1.08 var(--serif); letter-spacing: -.01em; }
p { margin-top: 22px; font: 500 28px/1.35 var(--sans); color: var(--soft); }
.url { margin-top: auto; font: 700 27px/1 var(--sans); color: var(--lime); }
.r { position: relative; }
.r img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 58%; display: block; }
.r::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, var(--deep) 0, #0b201600 70px); z-index: 1; }
</style></head><body>
<div class="l">
  <div class="brand"><img src="${img('logo.webp')}" alt=""><span><b>Yeşil Hat</b><small>ANTALYA</small></span></div>
  <h1>İşletmelere toptan kıvırcık marul</h1>
  <p>10’lu poşetlerle, kapınıza teslim.</p>
  <div class="url">yesilhatantalya.com.tr</div>
</div>
<div class="r"><img src="${img('arsiv/kivircik-poset.webp')}" alt=""></div>
</body></html>
`;
(async () => {
  const out = path.resolve(__dirname, '../site/public/img/paylasim.jpg'), tmp = path.join(require('os').tmpdir(), 'yh-paylasim.html');
  fs.writeFileSync(tmp, html);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto('file://' + tmp); await p.waitForLoadState('networkidle'); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, type: 'jpeg', quality: 84 });
  await b.close(); fs.unlinkSync(tmp); console.log(out, fs.statSync(out).size, 'bayt');
})();
