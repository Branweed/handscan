// Add from sheet: a paste with no invoice lines shows the text in the box, a message, and "Copy paste for Claude".
const {chromium}=require('playwright');const C=require('./common');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:'http://127.0.0.1:8765'});const log=[];await C.wire(ctx,log);
const r=await ctx.newPage();C.watch(r,'routes',log);await r.goto(C.BASE+'admin.html');await r.waitForTimeout(1200);await r.goto(C.BASE+'routes.html');await r.waitForTimeout(1500);
await r.click('button:has-text("Add from sheet")');
await r.locator('dialog textarea').evaluate(el=>{const dt=new DataTransfer();dt.setData('text/html','<p>hello there</p>');dt.setData('text/plain','hello there');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));});
await r.waitForTimeout(300);
const box=await r.locator('dialog textarea').inputValue(),err=await r.locator('dialog .err').innerText(),vis=await r.locator('button:has-text("Copy paste for Claude")').isVisible();
await r.click('button:has-text("Copy paste for Claude")');await r.waitForTimeout(300);
const clip=await r.evaluate(()=>navigator.clipboard.readText());
const ok=box==='hello there'&&/Nothing new read/.test(err)&&vis&&clip.startsWith('HANDSCAN PASTE')&&clip.includes('<p>hello there</p>');
console.log({box,err:err.slice(0,40),vis,clip:clip.slice(0,60)});console.log(log.join('\n'));console.log(ok?'PASS':'FAIL');await b.close();})();
