// Runs in the Route Board tab. window.__apex = payload from Apex. dry=true returns a summary without writing.
async (dry) => {
  const S = await import('./shared.js?v=' + Date.now());
  const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const appM = await import(FB + 'firebase-app.js'), F = await import(FB + 'firebase-firestore.js');
  const db = F.getFirestore(appM.getApp());
  const snap = await F.getDocs(F.collection(db, 'buyers')); const B = {}; snap.forEach(d => B[d.id] = d.data());
  const SHEET = { 'n-bud-s-goods-abington': 'MR282410', 'n-bud-s-goods-watertown': 'MR281774', 'n-bud-s-goods-worcester': 'MR282319',
    'n-hidden-wonders': 'MR285040', 'n-smyth-pure-lowell': 'MR282815', 'n-smyth-pure-tewksbury': 'MR284994', 'n-local-calyx': 'MR283842' };
  const byLic = {}; for (const p of window.__apex) if (p.lic) byLic[p.lic.toUpperCase()] ||= p;
  const isLic = l => /^M[A-Z]\d{6}$/.test(String(l || '').toUpperCase().trim());
  const mk = (p, old) => {
    const patch = {}; old = old || {};
    if (!old.name) patch.name = p.name;
    if (isLic(p.lic) && !old.license) patch.license = p.lic.toUpperCase().trim();
    patch.apexName = p.name; if (p.group) patch.apexGroup = p.group;
    if (!old.address && p.address) patch.address = p.address;
    if (old.geo !== 'manual' && !(typeof old.lat === 'number') && typeof p.lat === 'number' && p.lat) Object.assign(patch, { lat: p.lat, lng: p.lng, geo: 'apex' });
    if (p.recv) {
      if (!old.notes) patch.notes = 'From Apex:\n' + p.recv.slice(0, 3000);
      const r = S.parseRecv(p.recv); let any = false;
      if (r.recvDays && !(old.recvDays && old.recvDays.length)) { patch.recvDays = r.recvDays; any = true; }
      if ((r.winFrom || r.winTo) && !old.winFrom && !old.winTo) { patch.winFrom = r.winFrom || ''; patch.winTo = r.winTo || ''; any = true; }
      if (r.callAhead && !old.callAhead) { patch.callAhead = r.callAhead; any = true; }
      if (any) patch.prefSrc = 'apex';
    }
    if (p.phone && !old.contactPhone) patch.contactPhone = p.phone;
    return patch;
  };
  const writes = [];
  for (const p of window.__apex) { const key = S.buyerKey(isLic(p.lic) ? p.lic : '', p.name); writes.push([key, mk(p, B[key])]); }
  for (const [k, lic] of Object.entries(SHEET)) if (B[k] && byLic[lic]) { const pt = mk(byLic[lic], B[k]); delete pt.name; writes.push([k, pt]); }
  const sum = { buyersBefore: Object.keys(B).length, writes: writes.length, newDocs: writes.filter(([k]) => !B[k]).length,
    withHours: writes.filter(([, p]) => p.winFrom || p.winTo).length, withDays: writes.filter(([, p]) => p.recvDays).length,
    withCall: writes.filter(([, p]) => p.callAhead).length, withPin: writes.filter(([, p]) => p.lat).length,
    sheet: writes.filter(([k]) => k.startsWith('n-')).map(([k, p]) => k + ' -> ' + p.apexName + ' | ' + (p.address || '') + ' | ' + [p.recvDays && p.recvDays.join(''), p.winFrom, p.winTo, p.callAhead].join(' ')) };
  if (dry) return sum;
  let n = 0; for (let i = 0; i < writes.length; i += 400) { const wb = F.writeBatch(db);
    for (const [k, p] of writes.slice(i, i + 400)) { wb.set(F.doc(db, 'buyers', k), { ...p, updatedAt: Date.now() }, { merge: true }); n++; } await wb.commit(); }
  return { ...sum, written: n };
}
