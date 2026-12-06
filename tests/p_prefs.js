// Store preferences (v36): Route Board chips + editor, upload carries them to the run, wrong-day warning, phone banner.
const {chromium}=require('playwright');const C=require('./common');
const KEY="manifest-check-demo:v4";
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);
await r.goto(C.BASE+'routes.html?past=1');await r.waitForTimeout(1500);
const card=r.locator('.rcard',{hasText:'Harbor Light'}).first();
console.log('CARD chips:',(await card.locator('.chip').allInnerTexts()).join(' | '));
await card.click();await r.waitForTimeout(400);
const dlg=r.locator('dialog');
console.log('DIALOG has prefs:',await dlg.locator('legend:has-text("Store preferences")').count(),
  'days checked:',(await dlg.locator('fieldset .chk input:checked').count()),
  'call:',await dlg.locator('fieldset select').inputValue());
await dlg.locator('button:has-text("+ Add a preference")').click();
await dlg.locator('.prefrow input:not([type=checkbox])').last().fill('Park on the street');
await dlg.locator('fieldset label.chk:has-text("Fri") input').check();
await dlg.locator('button.primary:has-text("Save")').click();await r.waitForTimeout(600);
const nb=await r.evaluate(k=>JSON.parse(localStorage.getItem(k)).routes.buyers['DEMO-NB1'],KEY);
console.log('SAVED buyer:',JSON.stringify({recvDays:nb.recvDays,winFrom:nb.winFrom,winTo:nb.winTo,callAhead:nb.callAhead,noDrivers:nb.noDrivers,prefs:nb.prefs}));
// upload: date 10/27 (Tue) then change to Mon 10/26
const a=await ctx.newPage();C.watch(a,'admin',log);await a.goto(C.BASE+'admin.html');await a.waitForTimeout(1500);
await a.setInputFiles('input[type=file]',__dirname+'/run.csv');await a.waitForTimeout(2000);
let t=(await a.innerText('body'));
console.log('REVIEW prefs line:',t.split('\n').filter(l=>/Store preferences/.test(l)).join(' || '));
await a.fill('input[data-k=d-date]','2026-10-26');await a.locator('input[data-k=d-date]').dispatchEvent('change');await a.waitForTimeout(400);
t=(await a.innerText('body'));
console.log('REVIEW warnings:',t.split('\n').filter(l=>/Store preference:/.test(l)).join(' || '));
await a.fill('input[data-k=d-date]','2026-10-27');await a.locator('input[data-k=d-date]').dispatchEvent('change');
await a.fill('input[data-k=d-truck]','T1');await a.locator('input[data-k=d-truck]').dispatchEvent('change');await a.waitForTimeout(300);
await a.click('button.primary:has-text("Send to")');await a.waitForTimeout(1500);
const run=await a.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));const m=Object.values(s.manifests).sort((x,y)=>y.createdAt-x.createdAt)[0];return m.stops.map(x=>({n:x.name,window:x.window,callAhead:x.callAhead,phone:x.contactPhone,prefs:x.prefs,noDrivers:x.noDrivers}));},KEY);
console.log('RUN stops:',JSON.stringify(run));
// put Harbor Light on a Monday -> "Doesn't receive Mon"
const mon=await r.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));const st=Object.entries(s.routes.stops).find(([id,x])=>x.buyerKey==='DEMO-NB1');return st[0];},KEY);
await r.evaluate(async id=>{const S=await import('./store.js');const s=await S.createStore('admin');await s.updateRouteStop(id,{day:(()=>{const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`})(),truck:'T1',order:0});},mon);
await r.bringToFront();await r.reload();await r.waitForTimeout(1500);
console.log('WRONG DAY chip:',await r.locator('text=/Doesn\'t receive Mon/').count());
// phone
const p=await ctx.newPage();C.watch(p,'phone',log);await p.setViewportSize({width:412,height:900});
await p.goto(C.BASE+'index.html');await p.waitForTimeout(1500);
await p.locator('button:has-text("T1"), a:has-text("T1")').first().click().catch(()=>{});await p.waitForTimeout(800);
const body1=await p.innerText('body');
console.log('PHONE run list:',body1.split('\n').filter(l=>/🕘|📞/.test(l)).join(' || ')||body1.slice(0,300));
await p.locator('a.card',{hasText:'Oct 27'}).first().click().catch(()=>{});await p.waitForTimeout(800);
console.log('PHONE run list:',(await p.innerText('body')).split('\n').filter(l=>/🕘|📞/.test(l)).join(' || '));
await p.locator('a.card',{hasText:'Harbor Light'}).first().click().catch(e=>console.log('no stop link',e.message));await p.waitForTimeout(800);
const body2=await p.innerText('body');
console.log('PHONE stop:',body2.split('\n').filter(l=>/🕘|📞|⭐|Call 5|Slow/.test(l)).join(' || '));
await p.screenshot({path:'/home/claude/phone_stop.png'});
console.log('LOG:',log.filter(l=>!/BLOCKED/.test(l)).join('\n')||'clean');
await b.close();})();
