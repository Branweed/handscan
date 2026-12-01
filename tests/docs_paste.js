// Docs-table paste (v38): per-line highlight colors, lines without "pull", day + truck on one line, Reserved skipped, undated block.
// Serves the repo from disk through Playwright routing (no web server needed). Run: node docs_paste.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const BL='#cfe2f3',GR='#d9ead3',PK='#ff00ff',YL='#ffff00';
const sp=(t,bg)=>`<span style="background-color:${bg};">${t}</span>`;
const p=(...parts)=>`<p dir="ltr">${parts.join('')}</p>`;
const table=`<meta charset="utf-8"><b id="docs-internal-guid-x"><div><table><tbody>
<tr><td>${p(sp('MONDAY 11/30/26','transparent'))}${p(sp('W99: John &amp; James Stewart',YL))}${p(sp('Lazy River Dracut 18417*p',BL))}${p(sp('Seekonk 18380',GR))}${p(sp('Altai Alternative 18434 ',BL),sp('V4',PK))}${p(sp('Retail return to Lakeville',GR))}${p(sp('YGP',YL))}${p(sp('Gage 18450',GR))}</td>
<td>${p(sp('FRIDAY 12/04/26 ','transparent'),sp('Berry White: Julio &amp; Jesse',YL))}${p(sp('Rise Dracut 18486 ',GR),sp('pull 1x 12',PK))}</td>
<td>${p(sp('Reserved: DO NOT DRAFT',YL))}${p(sp('Fall River 17568',BL))}</td></tr>
</tbody></table></div></b>`;
const block=`<meta charset="utf-8"><b id="docs-internal-guid-y">${p(sp('Local / Calyx 18513 ',BL),sp('pull 1x 9',PK))}${p(sp('Bud\'s Goods Worcester 18503 ',GR),sp('pull 1x 31 drafted',PK))}${p(sp('Smyth / Pure Lowell 18484 ',BL),sp('pull 1x 48',PK))}${p(sp('Full QC checks on all Lazy River &amp; Temescal Orders','#00ffff'))}</b>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage();
await pg.route('http://hs.test/**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname);r.fulfill({body:fs.existsSync(f)?fs.readFileSync(f):'<html></html>',contentType:f.endsWith('.js')?'text/javascript':'text/html'});});
await pg.goto('http://hs.test/blank.html');
const res=await pg.evaluate(async([a,c])=>{const m=await import('/shared.js');const f=h=>m.parseSheet(m.sheetGrid('x',h),2026).map(x=>[x.name,x.invoiceNo,x.day,x.truck,x.origin,x.pulls,x.cases,x.status].join('|'));return {table:f(a),block:f(c)};},[table,block]);
console.log(JSON.stringify(res,null,1));
const want=['Lazy River Dracut|18417|2026-11-30|W99|FR','Seekonk|18380|2026-11-30|W99|LV','Altai Alternative|18434|2026-11-30|W99|FR','Gage|18450|2026-11-30|YGP|LV','Rise Dracut|18486|2026-12-04|BW|LV','Local / Calyx|18513|||FR','Bud\'s Goods Worcester|18503|||LV','Smyth / Pure Lowell|18484|||FR'];
const all=[...res.table,...res.block];const miss=want.filter(w=>!all.some(x=>x.startsWith(w)));
console.log(miss.length||all.length!==8?'FAIL '+JSON.stringify(miss)+' count '+all.length:'PASS');await b.close();})();
