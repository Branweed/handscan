// Add from sheet (v37): paste HTML cells with blue/green fills -> review -> cards with day/truck/cases/FR-LV; re-paste updates, no duplicates.
const {chromium}=require('playwright');const C=require('./common');
const KEY="manifest-check-demo:v4";
const mon=(()=>{const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return d;})();
const md=d=>`${d.getMonth()+1}/${String(d.getDate()).padStart(2,'0')}/${String(d.getFullYear()).slice(2)}`;
const tue=new Date(mon);tue.setDate(mon.getDate()+1);
const td=(t,bg)=>`<td style="${bg?'background-color:'+bg+';':''}">${t}</td>`;
const html=(c1,c2)=>`<google-sheets-html-origin><table><tbody>
<tr>${td('MONDAY '+md(mon))}${td('TUESDAY '+md(tue))}</tr>
<tr>${td('W99: Test A, Test B')}${td('White Widow: Test C')}</tr>
<tr>${td('Sheet Store One Town 18473 pull 1x '+c1+' drafted','#cfe2f3')}${td('Sheet Store Two bulk 01234 pull 2x adding','#d9ead3')}</tr>
<tr>${td('Seekonk pull 1x')}${td('Do not add notes')}</tr>
<tr>${td('Sheet Store Three 22222 pull 1x '+c2,'#93c47d')}${td('')}</tr></tbody></table>`;
async function paste(r,h){await r.locator('dialog textarea').evaluate((el,h)=>{const dt=new DataTransfer();dt.setData('text/html',h);dt.setData('text/plain','x');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));},h);await r.waitForTimeout(300);}
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);
await r.goto(C.BASE+'routes.html?past=1');await r.waitForTimeout(1500);
await r.click('button:has-text("Add from sheet")');await paste(r,html(76,12));
console.log('INFO:',await r.locator('dialog .meta').nth(1).innerText());
console.log('ROWS:',await r.locator('dialog .draft').count(),'| chips:',(await r.locator('dialog .draft .chips').allInnerTexts()).join(' / '));
console.log('ASK:',(await r.locator('dialog .ask').allInnerTexts()).join(' / '));
while(await r.locator('dialog .ask.bad button:has-text("new store")').count())await r.locator('dialog .ask.bad button:has-text("new store")').first().click();
await r.click('dialog button.primary');await r.waitForTimeout(800);
const get=()=>r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.stops).filter(s=>/^Sheet/.test(s.name)).map(s=>[s.name,s.invoiceNo,s.day,s.truck,s.order,s.cases,s.origin,s.status,s.bulk].join(',')).sort(),KEY);
console.log('STOPS:',JSON.stringify(await get()));
console.log('CARD:',(await r.locator('.rcard',{hasText:'Sheet Store One'}).innerText()).replace(/\n/g,' | '));
await r.click('button:has-text("Add from sheet")');await paste(r,html(80,12));
console.log('REPASTE chips:',(await r.locator('dialog .draft .chips').allInnerTexts()).join(' / '));
await r.click('dialog button.primary');await r.waitForTimeout(800);
const st=await get();console.log('AFTER:',st.length,'stops;',st.find(x=>x.includes('18473')));
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
