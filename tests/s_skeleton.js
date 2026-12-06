// v56: next week's template (crews + "pull 1x" placeholders, no invoices) becomes a skeleton (out.slots), and headings whose
// date and weekday disagree ("WEDNESDAY 12/17/26" = a Thursday) are read by the weekday with a warning. Run: node s_skeleton.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const BL='#cfe2f3',GR='#d9ead3',YL='#ffff00',PK='#ff00ff';
const sp=(t,bg)=>`<span style="background-color:${bg};">${t}</span>`;const p=(...x)=>`<p dir="ltr">${x.join('')}</p>`;
const html=`<meta charset="utf-8"><b id="docs-internal-guid-s"><div><table><tbody>
<tr><td>${p(sp('MONDAY 12/14/26',''))}</td><td>${p(sp('TUESDAY 12/15/26',''))}</td><td>${p(sp('WEDNESDAY 12/17/26',''))}</td><td>${p(sp('THURSDAY 12/18/26',''))}</td></tr>
<tr><td>${p(sp('W99: John &amp; James Stewart',YL))}${p(sp('-----',''))}${p(sp('White Widow: James Jorge &amp; Giovanni',YL))}${p(sp('Seekonk ',BL),sp('pull 1x',PK))}${p(sp('Fall River AU ',GR),sp('pull 1x',PK))}</td>
<td>${p(sp('W99: John &amp; James Stewart',YL))}${p(sp('-----',''))}${p(sp('Berry White: Julio &amp; Jesse',YL))}${p(sp('NETA toll v3 top rack on left',''))}</td>
<td>${p(sp('W99: John &amp; James Stewart',YL))}${p(sp('Berry White: Julio &amp; Jesse',YL))}${p(sp('New Bedford ',BL),sp('pull 1x',PK))}</td>
<td>${p(sp('W99: John &amp; James Stewart',YL))}${p(sp('Proverde ',BL),sp('pull 1x',PK))}${p(sp('Berry White: Julio &amp; Jesse',YL))}${p(sp('Major Bloom 18552 ',BL),sp('pull 1x 3',PK))}</td></tr>
<tr><td>${p(sp('FRIDAY 12/19/26 ',''),sp('Berry White: Julio &amp; Jesse',YL))}</td><td>${p(sp('FRIDAY 12/19/26 ',''),sp('White Widow: James &amp; Giovanni',YL))}${p(sp('Seekonk bulk ',GR),sp('pull 1x',PK))}</td>
<td>${p(sp('Do not add notes here',''))}</td><td>${p(sp('YGP: tbd',YL))}${p(sp('Seed Boston 18533',BL))}</td></tr>
</tbody></table></div></b>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage();
await pg.route('http://hs.test/**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname);r.fulfill({body:fs.existsSync(f)?fs.readFileSync(f):'<html></html>',contentType:f.endsWith('.js')?'text/javascript':'text/html'});});
await pg.goto('http://hs.test/blank.html');
const res=await pg.evaluate(async h=>{const m=await import('/shared.js');const o=m.parseSheet(m.sheetGrid('x',h),2026);
  return {rows:o.map(x=>[x.name,x.invoiceNo,x.day,x.truck,x.origin].join('|')),slots:Object.values(o.slots).map(s=>[s.day,s.truck,s.crew.join('+'),s.holds.join('+')].join('|')).sort(),warns:o.warns};},html);
console.log(JSON.stringify(res,null,1));
const want=['2026-12-14|W99|John+James Stewart|','2026-12-14|WW|James Jorge+Giovanni|Seekonk+Fall River AU','2026-12-15|BW|Julio+Jesse|','2026-12-15|W99|John+James Stewart|',
 '2026-12-16|BW|Julio+Jesse|New Bedford','2026-12-16|W99|John+James Stewart|','2026-12-17|BW|Julio+Jesse|','2026-12-17|W99|John+James Stewart|Proverde',
 '2026-12-18|BW|Julio+Jesse|','2026-12-18|WW|James+Giovanni|Seekonk bulk'];
const bad=[];if(JSON.stringify(res.slots)!==JSON.stringify(want.sort()))bad.push('slots');
if(res.rows.join()!=='Major Bloom|18552|2026-12-17|BW|FR')bad.push('rows');
if(res.warns.length!==3)bad.push('warns '+res.warns.length);
console.log(bad.length?'FAIL '+bad.join(', '):'PASS');if(bad.length)process.exitCode=1;await b.close();})();
