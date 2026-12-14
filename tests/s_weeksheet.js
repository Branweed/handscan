// Week sheet + schedule PDF upload (v59). Needs the transport Doc saved as a PDF: HS_PDF=/path/to/file.pdf node s_weeksheet.js
// (not kept in the repo: real store and crew names). Upload -> review -> add; Week sheet shows the Doc layout with the standing
// retail drops (Mon WW, Wed BW, Fri WW + bulk), "No Deliveries" on 12/25; board columns show the retail line.
const {chromium}=require('playwright');const C=require('./common');const fs=require('fs');
const PDF=process.env.HS_PDF;if(!PDF||!fs.existsSync(PDF)){console.log('SKIP: set HS_PDF to the schedule PDF');process.exit(0);}
const PJ='/opt/npm-tools/node_modules/pdfjs-dist/build/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:1000}});const log=[];await C.wire(ctx,log);
await ctx.route(u=>u.href.includes('pdfjs-dist'),r=>{const f=r.request().url().includes('worker')?'pdf.worker.min.mjs':'pdf.min.mjs';r.fulfill({body:fs.readFileSync(PJ+f),contentType:'text/javascript'});});
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);
await r.goto(C.BASE+'routes.html');await r.waitForTimeout(1500);
await r.click('button:has-text("Add from sheet")');
const [fc]=await Promise.all([r.waitForEvent('filechooser'),r.click('dialog button:has-text("Upload the schedule PDF")')]);await fc.setFiles(PDF);
await r.waitForFunction(()=>/From the PDF/.test(document.querySelector('dialog').innerText),null,{timeout:30000});
const info=await r.locator('dialog .meta').nth(1).innerText();console.log('INFO:',info);
const rows=await r.locator('dialog .draft').count();console.log('ROWS:',rows);
let guard=0;while(await r.locator('dialog .ask.bad button:has-text("new store")').count()&&guard++<200)await r.locator('dialog .ask.bad button:has-text("new store")').first().click();
await r.click('dialog button.primary');await r.waitForTimeout(2500);
const ok=[];const want=(t,re,label)=>{const hit=re.test(t);ok.push(hit);if(!hit)console.log('FAIL',label);};
want(info,/weeks of Dec 7, Dec 14, Dec 21, Dec 28|weeks of Dec 14, Dec 21, Dec 28/,'weeks read');want(info,/MIP\/Flower read from the \^ marks/,'origin note');
// board: opens on the week of Dec 14 (homeWeek); go there if today is earlier
while(!/12\/14|Dec 14/.test(await r.locator('body').innerText().then(t=>t.slice(0,4000)))&&guard++<205){await r.click('button[aria-label="Next week"]');await r.waitForTimeout(300);}
const board=await r.locator('.cols').innerText();console.log('BOARD retail lines:',(board.match(/🏪[^\n]*/g)||[]).join(' | '));
await r.setViewportSize({width:820,height:900});await r.screenshot({path:'/tmp/hs-board.png'});await r.click('.rgroup>summary');await r.click('button:has-text("BW")');await r.screenshot({path:'/tmp/hs-board-bw.png'});await r.click('.seg button:has-text("All")');await r.screenshot({path:'/tmp/hs-board-open.png'});await r.setViewportSize({width:1400,height:1000});
want(board,/🏪 Retail drop · WW\s*8\/8 in/,'Mon retail 8/8');want(board,/🏪 Retail drop · BW\s*8\/8 in/,'Wed retail 8/8');want(board,/🏪 Retail drop · WW\s*12\/12 in/,'Fri retail 12/12');
await r.click('button:has-text("Week sheet")');await r.waitForTimeout(600);
const ws=await r.locator('.wtbl').innerText();
await r.screenshot({path:'/tmp/hs-weeksheet-1214.png',fullPage:true});
for(const [re,l] of [[/MONDAY 12\/14\/26/,'heading'],[/White Widow: James Jorge & Giovanni/,'WW crew'],[/Seekonk 18600/,'Mon retail invoice'],[/Lazy River Dracut 18657/,'Tue Lazy River'],[/Rolling J.s 18656/,'Tue Rolling J'],[/FRIDAY 12\/18\/26 White Widow/,'Fri WW'],[/Seekonk bulk 18677/,'Fri bulk invoice'],[/Not yet scheduled/,'unscheduled cell']]) want(ws,re,l);
const order=ws.slice(ws.indexOf('Berry White: Julio & Jesse',ws.indexOf('WEDNESDAY')));
want(order,/Seekonk 18609[\s\S]*Mayflower Lowell 18635[\s\S]*Seekonk 18608/,'Wed BW: MIP pass then Flower pass');
await r.click('button[aria-label="Next week"]');await r.waitForTimeout(500);
const ws2=await r.locator('.wtbl').innerText();await r.screenshot({path:'/tmp/hs-weeksheet-1221.png',fullPage:true});
want(ws2,/No Deliveries/,'12/25 off');want(ws2,/Seekonk\s*pull 1x/,'Mon 12/21 retail placeholders');want(ws2,/Proverde\s*pull 1x/,'Proverde placeholder');
console.log(ok.every(Boolean)&&ok.length?'PASS':'FAIL '+ok.filter(x=>!x).length);
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
