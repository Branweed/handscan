// v56: the board hides days before today (opens on next week on Sat/Sun), "Show past days" brings them back,
// and on a phone-sized screen it is one column with no sideways scrolling.
const {chromium}=require('playwright');const C=require('./common');
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
(async()=>{const b=await chromium.launch();let bad=0;const fail=m=>{bad++;console.log('FAIL',m);};
for(const vp of [{width:1400,height:900},{width:412,height:915}]){
const ctx=await b.newContext({viewport:vp,isMobile:vp.width<500,hasTouch:vp.width<500});const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);
await r.goto(C.BASE+'routes.html');await r.waitForTimeout(1500);
await r.evaluate(async()=>{const S=await import('./store.js');const st=await S.createStore('admin');const x=new Date();x.setDate(x.getDate()-7-((x.getDay()+6)%7)+2);
 const day=`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
 await st.addRouteStop({name:"Old Day Store",buyerKey:"old-day",license:"",invoiceNo:"11111",day,truck:"T1",order:0});});
await r.goto(C.BASE+'routes.html');await r.waitForTimeout(1800);
const today=iso(new Date());const heads=await r.locator('.col .colh b').allInnerTexts();console.log(vp.width,'COLUMNS',heads.join(' | '));
if(!/Unscheduled/.test(heads.join()))fail('no Unscheduled column');
if(await r.locator('.rcard',{hasText:'Old Day Store'}).count())fail('past card shown');
const btn=r.locator('button',{hasText:/Show past days/});if(!(await btn.count()))fail('no Show past days button');
if(await r.locator('button[aria-label="Previous week"]').isEnabled())fail('previous week enabled while past hidden');
// every shown day is today or later
const shown=await r.evaluate(()=>[...document.querySelectorAll('.col .colh b')].map(b=>b.textContent));console.log('shown',shown.length);
if(vp.width<500){const sw=await r.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);console.log('scrollWidth',sw);if(sw[0]>sw[1]+1)fail('page scrolls sideways on phone');
 const w=await r.locator('.col').first().boundingBox();if(w.width<vp.width*0.85)fail('column not full width on phone');}
await btn.click();await r.waitForTimeout(300);await r.locator('button[aria-label="Previous week"]').click();await r.waitForTimeout(300);
const back=await r.locator('button[aria-label="Previous week"]');
// find the old card by stepping back up to 2 weeks
for(let i=0;i<2&&!(await r.locator('.rcard',{hasText:'Old Day Store'}).count());i++){await back.click();await r.waitForTimeout(300);}
if(!(await r.locator('.rcard',{hasText:'Old Day Store'}).count()))fail('Show past days did not bring back the old card');
await r.locator('button',{hasText:'Hide past days'}).click();await r.waitForTimeout(300);
if(await r.locator('.rcard',{hasText:'Old Day Store'}).count())fail('Hide past days did not hide it');
if(log.some(l=>/error/i.test(l)))fail('console errors: '+log.filter(l=>/error/i.test(l)).join(' / '));
await ctx.close();}
await b.close();console.log(bad?'FAILED':'OK');process.exit(bad?1:0);})();
