// Fake router.project-osrm.org for tests: straight miles × 1.2 at 40 mph. Returns null for other URLs.
const mi=(a,b)=>{const r=x=>x*Math.PI/180,dl=r(b[1]-a[1]),dg=r(b[0]-a[0]),q=Math.sin(dl/2)**2+Math.cos(r(a[1]))*Math.cos(r(b[1]))*Math.sin(dg/2)**2;return 3958.8*2*Math.asin(Math.sqrt(q))*1.2;};
module.exports=u=>{if(!u.includes('router.project-osrm.org'))return null;const U=new URL(u),seg=U.pathname.split('/');
  const pts=decodeURIComponent(seg[seg.length-1]).split(';').map(p=>p.split(',').map(Number));
  if(seg[1]==='table'){const S=(U.searchParams.get('sources')||'').split(';').map(Number),D=(U.searchParams.get('destinations')||'').split(';').map(Number);
    return {code:'Ok',durations:S.map(i=>D.map(j=>mi(pts[i],pts[j])/40*3600)),distances:S.map(i=>D.map(j=>mi(pts[i],pts[j])*1609.34))};}
  const legs=pts.slice(1).map((p,i)=>{const m=mi(pts[i],p);return {distance:m*1609.34,duration:m/40*3600,steps:[{maneuver:{type:'depart',modifier:''},name:'Main St',distance:m*800,duration:m*45},{maneuver:{type:'turn',modifier:'right'},name:'Route 24',distance:m*800,duration:m*45},{maneuver:{type:'arrive',modifier:''},name:'',distance:0,duration:0}]};});
  return {code:'Ok',routes:[{distance:legs.reduce((n,l)=>n+l.distance,0),duration:legs.reduce((n,l)=>n+l.duration,0),legs,geometry:{type:'LineString',coordinates:pts}}]};};
