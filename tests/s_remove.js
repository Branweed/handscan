// v44: ✕ on a card (two clicks) removes one invoice; "Remove a paste" takes off every card from one sheet paste.
const {chromium}=require('playwright');const C=require('./common');const KEY="manifest-check-demo:v4";
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);await r.goto(C.BASE+'routes.html');await r.waitForTimeout(1500);
const n=()=>r.evaluate(k=>Object.keys(JSON.parse(localStorage.getItem(k)).routes.stops).length,KEY);
const n0=await n();
await r.click('button:has-text("Add from sheet")');
await r.locator('dialog textarea').fill('Paste Shop A 31001 pull 1x 5\nPaste Shop B 31002 pull 1x 6');await r.click('dialog button:has-text("Read typed text")');await r.waitForTimeout(300);
while(await r.locator('dialog .ask.bad button:has-text("new store")').count())await r.locator('dialog .ask.bad button:has-text("new store")').first().click();
await r.locator('dialog .btns button.primary').last().click();await r.waitForTimeout(800);
const n1=await n();console.log('ADDED',n1-n0);if(n1-n0!==2)console.log('FAIL add');
const x=r.locator('.rcard',{hasText:'Paste Shop A'}).locator('button.x');await x.click();console.log('X TEXT:',await x.innerText());await x.click();await r.waitForTimeout(600);
const n2=await n();if(n2!==n1-1)console.log('FAIL x remove');if(await r.locator('dialog[open]').count())console.log('FAIL x opened editor');
await r.click('details.more>summary');await r.click('.more button:has-text("Remove a paste")');await r.waitForTimeout(300);console.log('PASTES:',(await r.locator('dialog .card').first().innerText()).replace(/\n/g,' | '));
const btn=r.locator('dialog .card').first().locator('button');await btn.click();await btn.click();await r.waitForTimeout(800);if(await r.locator('dialog[open]').count())console.log('FAIL remove paste dialog still open');
const n3=await n();console.log('LEFT',n3-n0);if(n3!==n0)console.log('FAIL paste remove');
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
