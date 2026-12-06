// Son fiyat, grafik ayrıntısı, yedek uyarısı ve internetsiz açılış testi.  node scripts/ui-test.js public <tohum.json>
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const [dir,seedFile]=process.argv.slice(2); const seed=JSON.parse(fs.readFileSync(seedFile,'utf8'));
let fails=0; const check=(ok,m)=>{console.log((ok?'  ✔ ':'  ✘ ')+m); if(!ok) fails++;};
let slow=false; // zayıf internet taklidi: cevaplar 10 sn gecikir
const s=http.createServer((q,res)=>{if(slow) return setTimeout(()=>serve(q,res),10000); serve(q,res);}).listen(8830,main);
function serve(q,res){const u=q.url.split('?')[0];const f=path.join(dir,u==='/'?'index.html':u);fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html','Cache-Control':'no-cache'});res.end(b);});}
async function main(){
const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844}});await c.addInitScript(s=>{if(!sessionStorage.x){for(const k in s)localStorage.setItem(k,s[k]);sessionStorage.x=1;}},seed);
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8830/',{waitUntil:'networkidle'});
// 0) Özet sekmesi: açılışta kasa, asistan ve dönem özeti; diğer sekmelerde yok, dönem çubuğu açık sekmeye taşınır
check(await p.locator('#nav-tab-home').evaluate(e=>e.classList.contains('active')) && await p.locator('.hd-kasa').isVisible() && await p.locator('#tab-home .ds').isVisible() && await p.locator('#tab-sales').isHidden(), 'açılışta Özet: kasa ve dönem özeti görünüyor, Satış gizli');
await p.click('nav button:has-text("Satış")');
check(await p.locator('.hd-kasa').isHidden() && await p.locator('#tab-sales #rec-filter').isVisible() && await p.locator('#tab-sales .tab-h').innerText().then(t=>t.includes('Satışlar')&&t.includes('Satış ekle')), 'Satış sekmesinde kasa yok; başlık, ekle düğmesi ve dönem çubuğu var');
await p.click('#nav-tab-home');
check(await p.locator('.hd-kasa').isVisible() && await p.locator('#tab-home #rec-filter').isVisible(), 'Özet\'e dönünce kasa ve dönem çubuğu yerinde');
// 1) Son fiyat
const want=await p.evaluate(()=>{let best=null;sales.forEach(r=>r.items.forEach(i=>{if(i.prod==='Kıvırcık'&&(!best||r.date>best.d))best={d:r.date,p:i.price};}));return best&&best.p;});
await p.evaluate(()=>openModal('sale-modal'));
const prod=p.locator('#sale-items-container .row-prod').first(); await prod.click(); await prod.pressSequentially('kıvır');
await p.locator('[data-i="0"]').first().dispatchEvent('pointerdown');
const got=await p.locator('#sale-items-container .row-price').first().inputValue();
check(String(got)===String(want), `Kıvırcık seçilince son satış fiyatı doldu (${got} = ${want})`);
await p.evaluate(()=>closeModal('sale-modal'));
// 2) Grafik ayrıntısı: verisi olan son ay
await p.evaluate(()=>switchTab('tab-tables'));
const tip=await p.locator('#chart-tip').innerText(); check(/Ekim 2026/.test(tip), 'grafik ayrıntısı verisi olan son ayı gösteriyor: '+tip.split('\n')[0].trim());
// 2b) Ana ekran: dönem seçici, tarih aralığı, Sıfırla, dönem özeti; kayıtlar güne göre gruplu kartlar
await p.evaluate(()=>{switchTab('tab-sales'); setQuickDate('all');});
const g=await p.evaluate(()=>{const d=[...sales].sort(byDateDesc)[0].date, n=sales.filter(x=>x.date===d).length, h=document.querySelector('#sales-list .rc-day'); return {ok:h.textContent.includes(dayTitle(d))&&h.textContent.includes(n+' satış'), cards:document.querySelectorAll('#sales-list .rc').length, all:sales.length, t:h.textContent};});
check(g.ok && g.cards===g.all, `satışlar güne göre gruplu (${g.t}; ${g.cards} kart)`);
check(await p.evaluate(()=>document.getElementById('btn-all').classList.contains('on')) && await p.locator('#date-range').isHidden() && await p.locator('#filter-reset').isHidden(), 'Tümü seçili, tarih kutuları ve Sıfırla gizli');
check(await p.evaluate(()=>{const z=t=>t==='₺0,00', n=document.getElementById('stat-net-profit').textContent; return document.getElementById('ds-disc').hidden===z(document.getElementById('stat-discounts').textContent) && document.getElementById('ds-gift').hidden===z(document.getElementById('stat-gifts').textContent) && /^[+−]₺/.test(n) && document.getElementById('ds-net').classList.contains('neg')===n.startsWith('−');}), 'dönem özeti: sıfır kesinti/hediye satırı gizli, net kâr işaretli');
await p.click('#btn-range'); check(await p.locator('#date-range').isVisible(), '"Aralık" tarih kutularını açıyor');
await p.fill('#filter-start','2026-10-20'); await p.fill('#filter-end','2026-10-23');
const r2=await p.evaluate(()=>({range:document.getElementById('btn-range').classList.contains('on'), all:document.getElementById('btn-all').classList.contains('on'), per:document.getElementById('ds-period').textContent, n:document.querySelectorAll('#sales-list .rc').length, want:sales.filter(x=>x.date>='2026-10-20'&&x.date<='2026-10-23').length}));
check(r2.range && !r2.all && r2.per==='20.10.2026 - 23.10.2026' && r2.n===r2.want && r2.n>0, `aralık seçilince liste ve özet o tarihlere göre (${r2.per}, ${r2.n} satış)`);
check(await p.locator('#filter-reset').isVisible(), 'aralık seçiliyken Sıfırla görünüyor');
await p.click('#filter-reset');
check(await p.evaluate(()=>!document.getElementById('filter-start').value && document.getElementById('btn-all').classList.contains('on')) && await p.locator('#date-range').isHidden() && await p.locator('#filter-reset').isHidden(), 'Sıfırla aralığı temizledi, Tümü seçili');
const card=p.locator('#sales-list .rc').first(); await card.locator('summary').click();
check(await card.locator('text=Bugüne kopyala').isVisible() && await card.locator('.rc-del').isVisible(), 'kart menüsü açılıyor (Düzenle, Bugüne kopyala, Sil)');
await p.locator('#tab-sales .tab-h h2').click();
check(await card.locator('.rc-menu').isHidden(), 'dışarı dokununca kart menüsü kapanıyor');
// 3) Yedek uyarısı bulut açıkken gizli
await p.evaluate(()=>{window.__ktCloudOk=true;updateBackupBanner();});
check(await p.locator('#backup-banner').isHidden(), 'bulut eşitlemesi açıkken yedek uyarısı gizli');
// 4) İnternetsiz açılış
await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:10000}).catch(()=>{});
await p.reload({waitUntil:'networkidle'}); // önbellek dolsun (SW kontrolünde ikinci yükleme)
await c.setOffline(true);
await p.reload({waitUntil:'load'}).catch(e=>errs.push('offline reload: '+e.message));
await p.waitForTimeout(800);
const n=await p.evaluate(()=>typeof sales!=='undefined'?sales.length:-1).catch(()=>-1);
check(n===JSON.parse(seed.tp_sales).length, `internet yokken uygulama açıldı ve ${n} satış görünüyor`);
check(await p.locator('nav button').count()===8, 'internet yokken alt menü yerinde (8 sekme, stil yüklendi)');
await c.setOffline(false);
// 5) Zayıf internet: ağ cevap vermezse birkaç saniye içinde son çalışan sürümle açılır
slow=true; const t0=Date.now();
await p.reload({waitUntil:'load',timeout:30000}).catch(e=>errs.push('slow reload: '+e.message));
const secs=(Date.now()-t0)/1000; slow=false;
check(secs<8 && await p.evaluate(()=>typeof sales!=='undefined'&&sales.length>0).catch(()=>false), `zayıf internette ${secs.toFixed(1)} sn içinde açıldı`);
check(errs.filter(e=>!/offline|Firebase|firestore/i.test(e)).length===0,'sayfa hatası yok '+JSON.stringify(errs.slice(0,3)));
console.log(fails?`SONUÇ: ${fails} BAŞARISIZ`:'SONUÇ: TÜM KONTROLLER GEÇTİ'); await b.close(); s.close(); process.exit(fails?1:0);}
