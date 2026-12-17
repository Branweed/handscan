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
await pg.evaluate(k=>{const st=JSON.parse(localStorage.getItem(k));st.trucks.W99={code:'W99',nickname:'White 99',plates:[]};st.trucks.BW={code:'BW',nickname:'Berry White',plates:['X78446']};localStorage.setItem(k,JSON.stringify(st));},'manifest-check-demo:v4');
await pg.reload();await pg.waitForTimeout(1200);
// 1) upload page: paste two invoices at once (the real one + one for a store not in this run), save, then choose the files
const real=fs.readFileSync(PASTE,'utf8'), other=real.replace(/NEA18687/g,'NEA99999').replace(/MR283098/g,'MR999999');
await pg.click('summary:has-text("Apex invoices")');
await pg.fill('textarea.pastebox',real+'\n'+other);
console.log('HINT',await pg.locator('.pastewrap .meta').first().innerText(),'|',await pg.locator('.pastewrap button.primary').innerText());
await pg.click('.pastewrap button.primary');await pg.waitForTimeout(500);
let chips=await pg.locator('.invlist .chip').allInnerTexts();console.log('SAVED',chips.join(' / '));if(chips.length!==2)console.log('FAIL not 2 saved');
await pg.reload();await pg.waitForTimeout(1200);
if(!(await pg.locator('summary:has-text("2 saved")').count()))console.log('FAIL saved list lost on reload');
await pg.setInputFiles('input[type=file]',files);await pg.waitForSelector('.salesbox',{timeout:20000});
const n=await pg.locator('.salesbox').count();console.log('BOXES',n);if(n!==1)console.log('FAIL expected 1 invoice box');
let t=await pg.locator('.salesbox').first().innerText();console.log('BOX1',t.replace(/\n/g,' | ').slice(0,300));
if(!/NEA18687/.test(t)||!/35 cases \/ 35 boxes · 1190 units/.test(t))console.log('FAIL summary');
if(!/Line 6 .*150mg on the invoice, 100mg/.test(t))console.log('FAIL Lavender strength not flagged');
if(!/Second agent Jared Gosselin/.test(await pg.locator('details.checked').first().innerText()))console.log('FAIL second agent not flagged');
const body=await pg.innerText('body');if(/NEA99999/.test(body.split('Apex invoices')[0]))console.log('FAIL other invoice warned about');
if(/Account Number|840928909/.test(await pg.evaluate(()=>localStorage.getItem('hs-saved-invoices'))))console.log('FAIL bank details saved');
chips=await pg.locator('.invlist .chip').allInnerTexts();console.log('REVIEW CHIPS',chips.join(' / '));if(!chips.some(c=>/^✓ NEA18687/.test(c)))console.log('FAIL used chip not marked');
const tv=await pg.inputValue('input[data-k="d-truck"]');const why=await pg.locator('input[data-k="d-truck"]').locator('xpath=..').locator('.meta').innerText();console.log('TRUCK',tv,'|',why);
if(tv!=='W99')console.log('FAIL truck default not W99');if(!/plate X78446 is saved on BW/.test(why))console.log('FAIL plate hint');
const ck=await pg.locator('details.checked').first().innerText();console.log('CHECKED',ck.replace(/\n/g,' | '));
for(const w of ['Tags','Quantities','Batches','Strength (mg)','Box numbers','Ships from','Lines','Cases = boxes','Units','Ship-to license','Delivery date','Driver','Second agent','Truck'])if(!ck.includes(w))console.log('FAIL checked list missing '+w);
// 2) send the run: the used invoice is cleared, the other stays
await pg.fill('input[list], input[data-k="d-truck"], input[placeholder*="W99"]','W99').catch(()=>{});
const send=pg.locator('button.primary:has-text("Send to")');if(await send.count()){await send.click();await pg.waitForTimeout(1500);}
const left=await pg.evaluate(()=>JSON.parse(localStorage.getItem('hs-saved-invoices')||'[]').map(x=>x.invoiceNo));const plates=await pg.evaluate(k=>{const st=JSON.parse(localStorage.getItem(k));return JSON.stringify([st.trucks.W99.plates,st.trucks.BW.plates]);},'manifest-check-demo:v4');console.log('PLATES W99,BW',plates);if(plates!=='[["X78446"],[]]')console.log('FAIL plate not moved');
console.log('LEFT after send',left.join(','));
if(left.join(',')!=='NEA99999')console.log('FAIL saved list after send');
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
