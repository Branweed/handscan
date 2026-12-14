// v45: Undo (button + Ctrl+Z) after ✕ and after a drag-free move; "Remove all" takes off every unsent card, Undo puts them back.
const {chromium}=require('playwright');const C=require('./common');const KEY="manifest-check-demo:v4";
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);await r.goto(C.BASE+'routes.html');await r.waitForTimeout(1500);
const st=()=>r.evaluate(k=>JSON.parse(localStorage.getItem(k)).routes.stops,KEY);
const s0=await st(),n0=Object.keys(s0).length;console.log('START',n0);
const card=r.locator('.rcard').first();const name=(await card.locator('b').first().innerText());
const x=card.locator('button.x');await x.click();await x.click();await r.waitForTimeout(600);
if(Object.keys(await st()).length!==n0-1)console.log('FAIL x remove');
const ub=r.locator('button:has-text("↶ Undo")').first();console.log('UNDO BTN:',await ub.innerText());
await ub.click();await r.waitForTimeout(600);
const s1=await st();if(JSON.stringify(Object.keys(s1).sort())!==JSON.stringify(Object.keys(s0).sort()))console.log('FAIL undo restore ids');
const id=Object.keys(s0).find(k=>s1[k]&&s0[k].name===s1[k].name);
for(const k of Object.keys(s0)){const a={...s0[k]},c={...s1[k]};delete a.updatedAt;delete c.updatedAt;if(JSON.stringify(a)!==JSON.stringify(c)){console.log('FAIL undo changed',k);break;}}
console.log('RESTORED',name,await r.locator('.rcard',{hasText:name}).count());
// remove again, then Ctrl+Z
await r.locator('.rcard',{hasText:name}).first().locator('button.x').click();await r.locator('.rcard',{hasText:name}).first().locator('button.x').click();await r.waitForTimeout(500);
await r.locator('body').click({position:{x:5,y:5}});await r.keyboard.press('Control+z');await r.waitForTimeout(600);
if(Object.keys(await st()).length!==n0)console.log('FAIL ctrl+z');
// Remove all
const sentN=Object.values(s0).filter(s=>s.sentRunId).length;
await r.click('details.more>summary');await r.click('.more button:has-text("Remove all")');await r.waitForTimeout(300);
console.log('DIALOG:',(await r.locator('dialog').innerText()).replace(/\n/g,' | '));
const btn=r.locator('dialog .card').last().locator('button');await btn.click();await btn.click();await r.waitForTimeout(800);if(await r.locator('dialog[open]').count())console.log('FAIL remove all dialog still open');
const left=Object.values(await st());console.log('AFTER REMOVE ALL',left.length,'sent',sentN);
if(left.length!==sentN||left.some(s=>!s.sentRunId))console.log('FAIL remove all');
await r.locator('button:has-text("↶ Undo")').first().click();await r.waitForTimeout(800);
if(Object.keys(await st()).length!==n0)console.log('FAIL undo remove all');
console.log('BACK',Object.keys(await st()).length);
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
