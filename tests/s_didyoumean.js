// "Did you mean …?" (v41): a sheet name that matches no store exactly asks instead of making a new store; Yes links the card to that store.
const {chromium}=require('playwright');const C=require('./common');
const KEY="manifest-check-demo:v4";
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);await r.goto(C.BASE+'routes.html');await r.waitForTimeout(1500);
await r.evaluate(k=>{const st=JSON.parse(localStorage.getItem(k));st.routes.buyers['MR999999']={name:'Hidden Wonders',license:'MR999999',address:'1 Main St, Uxbridge, MA',lat:42.07,lng:-71.63};localStorage.setItem(k,JSON.stringify(st));},KEY);
await r.reload();await r.waitForTimeout(1500);
await r.click('button:has-text("Add from sheet")');
await r.locator('dialog textarea').fill('Hiden Wonders 18999 pull 1x 10\nHiden Wonders 18996 pull 1x 3');await r.click('dialog button:has-text("Read typed text")');await r.waitForTimeout(300);
const ask=await r.locator('dialog .ask').first().innerText();console.log('ASK:',ask.replace(/\n/g,' '));
if(!/Did you mean "Hidden Wonders \(Uxbridge\)"/.test(ask))console.log('FAIL no suggestion');
await r.locator('dialog .draft button.primary, dialog .btns button.primary').last().click();await r.waitForTimeout(300);
console.log('BLOCKED MSG:',await r.locator('dialog .err').last().innerText());
await r.locator('dialog .ask button:has-text("Yes")').first().click();if(await r.locator('dialog .ask.bad').count())console.log('FAIL same name asked twice');await r.locator('dialog .btns button.primary').last().click();await r.waitForTimeout(800);
const s=await r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.stops).find(s=>s.invoiceNo==='18999'),KEY);
console.log('STOP:',s&&[s.buyerKey,s.name,s.address].join(','));if(!s||s.buyerKey!=='MR999999')console.log('FAIL not linked');
const nb=await r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.buyers).filter(b=>/hiden/i.test(b.name)).length,KEY);if(nb)console.log('FAIL made a new store');
// v48: the answer is remembered (no question next time), and a clear best guess is picked automatically.
await r.click('button:has-text("Add from sheet")');
await r.locator('dialog textarea').fill('Hiden Wonders 18998 pull 1x 5\nHidden Wonder 18997 pull 1x 4');await r.click('dialog button:has-text("Read typed text")');await r.waitForTimeout(300);
const asks=await r.locator('dialog .ask.bad').count(), txt=await r.locator('dialog').innerText();console.log('OPEN ASKS:',asks,'| AUTO:',/Matched automatically/.test(txt),'| KNOWN:',/Known store/.test(txt));
if(asks)console.log('FAIL still asking');if(!/Known store/.test(txt))console.log('FAIL answer not remembered');if(!/Matched automatically/.test(txt))console.log('FAIL no auto pick');
await r.locator('dialog .btns button.primary').last().click();await r.waitForTimeout(800);
const two=await r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.stops).filter(s=>['18998','18997'].includes(s.invoiceNo)).map(s=>s.buyerKey).join(','),KEY);
console.log('LINKED:',two);if(two!=='MR999999,MR999999')console.log('FAIL second paste not linked');
const days=await r.locator('.col h3, .col .colh, .col b').allInnerTexts();if(days.some(t=>/^(Sat|Sun)/.test(t)))console.log('FAIL weekend column');
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
