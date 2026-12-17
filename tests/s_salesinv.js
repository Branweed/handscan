// Apex sales invoice (picture-only PDF) checked against its WTI and manifest on the office upload.
// Needs the real files (not in the repo): HS_INV_DIR with TransferManifest.pdf, a WTI PDF and NEA*.pdf, and tesseract.js in HS_TESS (node_modules).
const {chromium}=require('playwright');const C=require('./common');const fs=require('fs'),path=require('path');
const DIR=process.env.HS_INV_DIR, NM=process.env.HS_TESS, PJ='/opt/npm-tools/node_modules/pdfjs-dist/build/';
if(!DIR||!NM){console.log('SKIP (set HS_INV_DIR and HS_TESS)');process.exit(0);}
const files=fs.readdirSync(DIR).filter(f=>/\.pdf$/i.test(f)).map(f=>path.join(DIR,f));
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
// CDN → local copies: pdf.js, tesseract.js (+ its worker, core and English data)
await ctx.route(u=>u.href.includes('cdn.jsdelivr.net'),r=>{const u=new URL(r.request().url());let m;
  if(u.pathname.includes('pdfjs-dist')){const f=u.pathname.includes('worker')?'pdf.worker.min.mjs':'pdf.min.mjs';return r.fulfill({body:fs.readFileSync(PJ+f),contentType:'text/javascript'});}
  m=u.pathname.match(/^\/npm\/((?:@[^/]+\/)?[^@/]+)(?:@[^/]+)?\/(.+)$/); if(!m) return r.abort();
  const f=path.join(NM,m[1],m[2]); if(!fs.existsSync(f)){log.push('MISSING '+f);return r.abort();}
  r.fulfill({body:fs.readFileSync(f),contentType:/\.wasm$/.test(f)?'application/wasm':/\.gz$/.test(f)?'application/octet-stream':'text/javascript',headers:{'access-control-allow-origin':'*'}});});
const pg=await ctx.newPage();C.watch(pg,'admin',log);
await pg.goto(C.BASE+'admin.html');await pg.waitForTimeout(1500);
await pg.setInputFiles('input[type=file]',files);
const t0=Date.now();let seen=new Set();
while(Date.now()-t0<80000){const t=await pg.innerText('body');const m=t.match(/Reading [^\n]*page \d of \d[^\n]*/);if(m)seen.add(m[0]);if(/Check the run/.test(t))break;await pg.waitForTimeout(500);}
console.log('PROGRESS',[...seen].join(' | '),'in',Math.round((Date.now()-t0)/1000)+'s');
if(process.env.HS_DUMP){const nea=files.find(f=>/NEA/i.test(f));const b64=fs.readFileSync(nea).toString('base64');
  const txt=await pg.evaluate(async b64=>{const P=await import('./manifest-parser.js');const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const r=await P.parseManifestFile(new File([u],'NEA.pdf',{type:'application/pdf'}));return r.rawText;},b64);
  fs.writeFileSync('/tmp/hs-ocr.txt',txt);}
const box=pg.locator('.salesbox').first();
if(!await box.count()){console.log('FAIL no invoice check shown');console.log((await pg.innerText('body')).slice(0,1500));}
else{const t=await box.innerText();console.log('BOX',t.replace(/\n/g,' | '));
  if(!/✓ 24 of 24 lines match the WTI/.test(t))console.log('FAIL not 24/24');
  if(!/35 cases \/ 35 boxes · 1190 units/.test(t))console.log('FAIL totals');
  await box.locator('button:has-text("Show lines")').click();const rows=await box.locator('.salestbl tr').count();console.log('TABLE rows',rows);if(rows!==25)console.log('FAIL table rows');
  await pg.setViewportSize({width:1100,height:900});await pg.locator('details.checked').first().scrollIntoViewIfNeeded();await pg.screenshot({path:'/tmp/hs-salesinv.png'});}
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
