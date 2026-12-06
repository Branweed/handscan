// v58: re-read every store's Apex notes with the location-aware reader. Runs in the Route Board tab (signed in):
//   paste the function, then: await f(true)  -> dry run, list of changes on the page
//                              await f(false) -> save (old values backed up in localStorage "hs-recv-backup-v58")
// Only stores whose hours still equal what the old (v57) reader gave are touched (hand edits are left alone):
// build that list first with the v57 parseRecv into localStorage "hs-untouched" {key: true/false}.
// Never blanks a field: if the store's own section has no hours, the old ones stay. Notes that only name other
// locations keep their hours and get recvCheck (shown as "⚠ Check hours").
async (dry) => {
  const S = await import('./shared.js?v=' + Date.now());
  const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const appM = await import(FB + 'firebase-app.js'), Fs = await import(FB + 'firebase-firestore.js'), db = Fs.getFirestore(appM.getApp());
  const snap = await Fs.getDocs(Fs.collection(db, 'buyers')); const B = {}; snap.forEach(d => B[d.id] = d.data());
  const city = a => { const p = String(a || '').split(',').map(x => x.trim()).filter(Boolean); return p.length >= 3 ? p[p.length - 2] : p.length === 2 ? p[1].replace(/\s*\b[A-Z]{2}\b\.?\s*\d{5}(-\d{4})?\s*$/, '').trim() : ''; };
  const towns = [...new Set(Object.values(B).map(b => city(b.address)).filter(Boolean))], U = JSON.parse(localStorage.getItem('hs-untouched') || '{}');
  const F = ['recvDays', 'winFrom', 'winTo', 'brkFrom', 'brkTo', 'callAhead', 'noMonthEnd', 'appt', 'recvCheck'], str = (b, f) => f === 'recvDays' ? (b[f] || []).join('') : String(b[f] || '');
  const lines = [], back = {}; let n = 0;
  for (const [k, b] of Object.entries(B)) {
    if (!b.notes || !U[k]) continue;
    const tw = city(b.address), p = S.parseRecv(b.notes.replace(/^From Apex:\s*/, ''), tw, towns);
    const w = Object.fromEntries(F.map(f => [f, f === 'recvDays' ? (p[f] || []) : (p[f] || (f === 'callAhead' || f === 'noMonthEnd' ? 0 : ''))]));
    for (const f of ['recvDays', 'winFrom', 'winTo', 'callAhead']) if (!str(w, f) && str(b, f)) w[f] = b[f];
    if (p.otherOnly) w.recvCheck = `Apex notes list other locations, not ${tw || 'this town'}: these hours may be another location's. Check with the store.`;
    if (w.brkFrom && (w.brkFrom <= w.winFrom || w.brkTo >= w.winTo)) { w.brkFrom = ''; w.brkTo = ''; }
    const d = F.filter(f => str(b, f) !== str(w, f)); if (!d.length) continue;
    lines.push(`${b.name} [${tw}]: ` + d.map(f => `${f} ${str(b, f) || '∅'}→${str(w, f) || '∅'}`).join(', '));
    back[k] = Object.fromEntries(F.map(f => [f, b[f] ?? null]));
    if (!dry) { await Fs.setDoc(Fs.doc(db, 'buyers', k), { ...w, prefSrc: 'apex' }, { merge: true }); n++; }
  }
  if (!dry) localStorage.setItem('hs-recv-backup-v58', JSON.stringify(back));
  document.body.innerHTML = '<article><pre style="white-space:pre-wrap"></pre></article>'; document.querySelector('pre').textContent = lines.join('\n');
  return { changes: lines.length, saved: n };
}
