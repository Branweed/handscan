// Plan routes (v38; v52: W99 has placed sheet orders every weekday, so it's locked 🔒 and gets nothing): paste an undated Docs block -> Unscheduled; give stores map spots + prefs; Plan routes -> Use this plan; day view times.
// Serves the repo from disk in demo mode through Playwright routing (no web server). Run: node p_plan.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const C=require('./common');
const ROOT=path.join(__dirname,'..'),BASE='http://hs.test/',KEY='manifest-check-demo:v4';
const sp=(t,bg)=>`<span style="background-color:${bg};">${t}</span>`,p=(...x)=>`<p dir="ltr">${x.join('')}</p>`;
const block=`<b id="docs-internal-guid-y">${p(sp('Local / Calyx 18513 ','#cfe2f3'),sp('pull 1x 9','#ff00ff'))}${p(sp("Bud's Goods Worcester 18503 ",'#d9ead3'),sp('pull 1x 31 drafted','#ff00ff'))}${p(sp('Smyth / Pure Lowell 18484 ','#cfe2f3'),sp('pull 1x 48','#ff00ff'))}${p(sp('Hidden Wonders 18515 ','#cfe2f3'),sp('pull 1x 31','#ff00ff'))}${p(sp('Full QC checks on all orders','#00ffff'))}</b>`;
const SPOTS={'Local / Calyx':[41.64,-70.93,{recvDays:[3]}],"Bud's Goods Worcester":[42.26,-71.80,{winFrom:'09:00',winTo:'12:00'}],'Smyth / Pure Lowell':[42.64,-71.32,{noDrivers:['Demo Driver']}],'Hidden Wonders':[41.83,-71.41,{}]};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const log=[];
await ctx.route(u=>u.href.startsWith(BASE),r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname.replace(/\/$/,'/index.html'));
  if(!fs.existsSync(f))return r.fulfill({status:404,body:''});let body=fs.readFileSync(f);
  if(f.endsWith('shared.js'))body=body.toString().replace(/apiKey: "[^"]*"/,'apiKey: "PASTE"');
  r.fulfill({body,contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html'});});
await ctx.route(u=>!u.href.startsWith(BASE),r=>{const u=r.request().url();if(u.includes('leaflet.js'))return r.fulfill({body:fs.readFileSync(__dirname+'/leaflet-stub.js','utf8'),contentType:'text/javascript'});if(u.includes('leaflet.css'))return r.fulfill({body:'',contentType:'text/css'});const o=require('./osrm-stub')(u);if(o)return r.fulfill({body:JSON.stringify(o),contentType:'application/json'});log.push('BLOCKED '+u.slice(0,90));r.abort();});
const r=await ctx.newPage();C.watch(r,'routes',log);
await r.goto(BASE+'admin.html');await r.waitForTimeout(1200);await r.goto(BASE+'routes.html');await r.waitForTimeout(1500);
await r.click('button:has-text("Add from sheet")');
await r.locator('dialog textarea').evaluate((el,h)=>{const dt=new DataTransfer();dt.setData('text/html',h);dt.setData('text/plain','x');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));},block);
await r.waitForTimeout(300);console.log('PASTE:',await r.locator('dialog .meta').nth(1).innerText(),'| rows',await r.locator('dialog .draft').count());
console.log('ASK:',(await r.locator('dialog .ask').allInnerTexts()).join(' / '));
while(await r.locator('dialog .ask.bad button:has-text("new store")').count())await r.locator('dialog .ask.bad button:has-text("new store")').first().click();
await r.click('dialog button.primary');await r.waitForTimeout(800);
await r.evaluate(([k,S])=>{const st=JSON.parse(localStorage.getItem(k));for(const b of Object.values(st.routes.buyers)){const x=S[b.name];if(x)Object.assign(b,{lat:x[0],lng:x[1],address:b.name+', MA',...x[2]});}
  const t=new Date();t.setDate(t.getDate()-((t.getDay()+6)%7));for(let i=0;i<5;i++){const d=new Date(t);d.setDate(t.getDate()+i);const iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    st.routes.stops['placed'+i]={id:'placed'+i,buyerKey:'x',name:'Placed Store',invoiceNo:'1900'+i,day:iso,truck:'W99',order:0,placed:true};}
  st.trucks={...(st.trucks||{}),W99:{code:'W99',plates:[],crew:[{name:'Demo Driver'}]},BW:{code:'BW',plates:[],crew:[{name:'Other Person'}]}};localStorage.setItem(k,JSON.stringify(st));},[KEY,SPOTS]);
await r.reload();await r.waitForTimeout(1500);
console.log('UNSCHEDULED:',(await r.locator('.col').first().innerText()).replace(/\n/g,' | ').slice(0,300));
await r.click('button:has-text("Plan routes")');await r.waitForTimeout(300);
// tick every weekday for W99 and BW (past days start unticked)
for(const cb of await r.locator('dialog .pgrid input').all()){const l=await cb.getAttribute('aria-label');if(/W99|BW/.test(l)&&!(await cb.isChecked()))await cb.check();}
await r.click('dialog button:has-text("Make plan")');await r.waitForTimeout(600);
console.log('PLAN:\n'+(await r.locator('dialog .dbody').innerText()));
await r.click('dialog button:has-text("Use this plan")');await r.waitForTimeout(800);
const stops=await r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.stops).filter(s=>['18513','18503','18484','18515'].includes(s.invoiceNo)).map(s=>[s.name,s.day,s.truck,s.order,s.origin].join(',')),KEY);
console.log('SAVED:',JSON.stringify(stops));
const day=stops.map(s=>s.split(',')[1]).find(Boolean);
if(day){const btn=r.locator('.col',{hasText:'Bud'}).locator('button:has-text("Map and stop order")');if(await btn.count()){await btn.click();await r.waitForTimeout(800);console.log('DAY VIEW:',(await r.locator('.day .card').innerText()).replace(/\n/g,' | ').slice(0,500));}}
const placed=await r.evaluate(k=>Object.values(JSON.parse(localStorage.getItem(k)).routes.stops).filter(s=>s.placed).map(s=>s.truck+s.order).join(','),KEY);
console.log('PLACED after plan:',placed);
const ok=stops.length===4&&stops.filter(s=>s.split(',')[1]).length>=3&&!stops.some(s=>s.split(',')[2]==='W99')&&placed==='W990,W990,W990,W990,W990';console.log(ok?'PASS':'FAIL');
console.log(log.length?log.join('\n'):'NO CONSOLE ERRORS');await b.close();})();
