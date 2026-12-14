// v46: FR + LV invoices for the same store, day and truck show as one card / one stop with a line per invoice; drag, ✕, undo, day view, planner act on both.
const {chromium}=require('playwright');const C=require('./common');const KEY="manifest-check-demo:v4";
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);await r.goto(C.BASE+'routes.html?past=1');await r.waitForTimeout(1500);
// make a twin LV invoice of the first dated stop
const name=await r.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));const st=d.routes.stops;const [id,s]=Object.entries(st).find(([,s])=>s.day&&s.truck);
 s.origin="FR";s.cases=40;s.invoiceNo="18515";st.rTwin={...s,origin:"LV",cases:12,invoiceNo:"18516",createdAt:s.createdAt+1};localStorage.setItem(k,JSON.stringify(d));return s.name;},KEY);
await r.reload();await r.waitForTimeout(1500);
const cards=r.locator('.rrow',{hasText:name});console.log('CARDS',await cards.count());if(await cards.count()!==1)console.log('FAIL not combined');
const txt=(await cards.first().getAttribute('title'))+' '+(await cards.first().innerText());console.log('CARD:',txt.replace(/\n/g,' | '));
if(!/MIP 18515 · 40/.test(txt)||!/Flower 18516 · 12/.test(txt)||!/\b52\b/.test(txt))console.log('FAIL card lines');
// click LV line opens that invoice
await cards.first().locator('.dot.flower').click();await r.waitForTimeout(300);
const inv=await r.locator('dialog[open] input').evaluateAll(es=>es.map(e=>e.value));if(!inv.includes('18516'))console.log('FAIL line edit opens wrong invoice');
await r.keyboard.press('Escape');await r.waitForTimeout(200);if(await r.locator('dialog[open]').count())await r.click('dialog[open] button:has-text("Cancel")');
// day view: one stop row with both lines
const day=await r.evaluate(k=>JSON.parse(localStorage.getItem(k)).routes.stops.rTwin.day,KEY);
await r.evaluate(()=>{});const col=r.locator('.col',{has:r.locator('.rrow',{hasText:name})});await col.locator('button:has-text("Map and stop order")').click();await r.waitForTimeout(800);
const rows=r.locator('.stoprow',{hasText:name});console.log('DAY ROWS',await rows.count());if(await rows.count()!==1)console.log('FAIL day not combined');
console.log('ROW:',(await rows.first().innerText()).replace(/\n/g,' | '));
await r.click('button:has-text("← Board")');await r.waitForTimeout(400);
// ✕ removes both, undo restores both
const x=r.locator('.rrow',{hasText:name}).locator('button.x');await x.click();await x.click();await r.waitForTimeout(600);
const gone=await r.evaluate(k=>{const st=JSON.parse(localStorage.getItem(k)).routes.stops;return !st.rTwin&&!Object.values(st).some(s=>s.invoiceNo==="18515");},KEY);if(!gone)console.log('FAIL x both');
await r.locator('button:has-text("↶ Undo")').first().click();await r.waitForTimeout(600);
if(await r.locator('.rrow',{hasText:name}).count()!==1)console.log('FAIL undo both');
// drag to Unscheduled moves both
await r.locator('.rrow',{hasText:name}).dragTo(r.locator('.col').first());await r.waitForTimeout(600);
const un=await r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.stops).filter(s=>["18515","18516"].includes(s.invoiceNo)).map(s=>s.day||"-"),KEY);console.log('AFTER DRAG',un);
if(un.some(d=>d!=="-"))console.log('FAIL drag both');
// planner keeps them together
await r.click('button:has-text("Plan routes")');await r.waitForTimeout(300);
const boxes=r.locator('dialog .pgrid input');for(let i=0;i<await boxes.count();i++){if(!(await boxes.nth(i).isChecked()))await boxes.nth(i).check();}
await r.click('dialog button:has-text("Make plan")');await r.waitForTimeout(2500);
const ptxt=await r.locator('dialog').innerText();const m=ptxt.split('\n').filter(l=>l.includes(name));console.log('PLAN:',m.join(' || '));
if(m.length&&!/MIP 40 \+ Flower 12 cases/.test(m.join(' ')))console.log('FAIL plan not combined');
if(/Use this plan/.test(ptxt)){await r.click('dialog button:has-text("Use this plan")');await r.waitForTimeout(800);
 const ds=await r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.stops).filter(s=>["18515","18516"].includes(s.invoiceNo)).map(s=>[s.day,s.truck,s.order].join('/')),KEY);console.log('PLANNED',ds);
 if(m.length&&ds[0]!==ds[1])console.log('FAIL plan split them');}
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
