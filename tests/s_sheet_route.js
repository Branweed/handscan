// v50: Day view "Route sheet": stops table with ETAs, directions from the (stubbed) OSRM route, map, GPX/KML downloads.
const {chromium}=require('playwright');const C=require('./common');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({acceptDownloads:true});const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);await r.goto(C.BASE+'routes.html?past=1');await r.waitForTimeout(1500);
await r.locator('button:has-text("Map and stop order")').first().click();await r.waitForTimeout(800);
await r.click('button:has-text("Route sheet")');await r.waitForTimeout(1500);
const t=await r.locator('.sheet').innerText();console.log(t.replace(/\n/g,' | ').slice(0,900));
if(!/Route sheet ·/.test(t))console.log('FAIL no sheet');
const rows=await r.locator('.stbl tr').count();console.log('ROWS',rows);if(rows<2)console.log('FAIL no stop rows');
if(!/~\d/.test(await r.locator('.stbl').innerText()))console.log('FAIL no ETAs');
if(!/Turn right onto Route 24/.test(t))console.log('FAIL no directions');
if(!/Back to /i.test(t))console.log('FAIL no return leg');
if(!(await r.locator('#smap').count()))console.log('FAIL no map');
for(const ext of ['GPX','KML']){const [d]=await Promise.all([r.waitForEvent('download'),r.click(`button:has-text("Download ${ext}")`)]);
 const p=await d.path();const x=require('fs').readFileSync(p,'utf8');console.log(ext,d.suggestedFilename(),x.length);
 if(ext==='GPX'&&!/<wpt [\s\S]*<trkpt/.test(x))console.log('FAIL gpx');if(ext==='KML'&&!/<LineString>/.test(x))console.log('FAIL kml');}
await r.click('button:has-text("← Day")');await r.waitForTimeout(400);if(!(await r.locator('button:has-text("Route sheet")').count()))console.log('FAIL back');
console.log(log.filter(l=>!l.startsWith('BLOCKED')).join('\n'));await b.close();})();
