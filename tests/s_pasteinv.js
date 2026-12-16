// Apex invoice pasted as text (copied from its web page), checked with the manifest + WTI.
// Needs the real files (not in the repo): HS_INV_DIR (manifest + WTI PDFs; NEA*.pdf is ignored here) and HS_PASTE (the copied invoice text).
const {chromium}=require('playwright');const C=require('./common');const fs=require('fs'),path=require('path');
const DIR=process.env.HS_INV_DIR, PASTE=process.env.HS_PASTE, PJ='/opt/npm-tools/node_modules/pdfjs-dist/build/';
if(!DIR||!PASTE){console.log('SKIP (set HS_INV_DIR and HS_PASTE)');process.exit(0);}
const files=fs.readdirSync(DIR).filter(f=>/\.pdf$/i.test(f)&&!/NEA/i.test(f)).map(f=>path.join(DIR,f));
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
await ctx.route(u=>u.href.includes('pdfjs-dist'),r=>{const f=r.request().url().includes('worker')?'pdf.worker.min.mjs':'pdf.min.mjs';r.fulfill({body:fs.readFileSync(PJ+f),contentType:'text/javascript'});});
await ctx.route(u=>u.href.includes('tesseract'),r=>{log.push('FAIL picture reader loaded for a pasted invoice');r.abort();});
const pg=await ctx.newPage();C.watch(pg,'admin',log);
await pg.goto(C.BASE+'admin.html');await pg.waitForTimeout(1500);
// 1) paste on the upload page, keep it, then choose the files
await pg.click('summary:has-text("Paste an Apex invoice")');
await pg.fill('textarea.pastebox',fs.readFileSync(PASTE,'utf8'));
console.log('HINT',await pg.locator('.pastewrap .meta').innerText());
await pg.click('button:has-text("Keep it with the files")');
await pg.setInputFiles('input[type=file]',files);await pg.waitForSelector('.salesbox',{timeout:20000});
let t=await pg.locator('.salesbox').first().innerText();console.log('BOX1',t.replace(/\n/g,' | '));
if(!/1 to look at|2 to look at/.test(t)||!/35 cases \/ 35 boxes · 1190 units/.test(t))console.log('FAIL summary');
if(!/Line 6 .*150mg on the invoice, 100mg/.test(t))console.log('FAIL Lavender strength not flagged');
if(!/Second agent Jared Gosselin/.test(t))console.log('FAIL second agent not flagged');
const body=await pg.innerText('body');if(/Account Number|840928909/.test(body))console.log('FAIL bank details shown');
// 2) paste again in the review (same invoice): replaces, not doubles
await pg.click('.addmore ~ details.pastewrap summary, details.pastewrap summary');
await pg.fill('textarea.pastebox',fs.readFileSync(PASTE,'utf8'));await pg.click('button:has-text("Check this invoice")');
await pg.waitForTimeout(2500);const n=await pg.locator('.salesbox').count();console.log('BOXES after re-paste',n);if(n!==1)console.log('FAIL invoice doubled');
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
