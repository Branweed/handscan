// Fill missing case counts on Route Board cards from Apex orders (Dec 1, v55). Two steps, run by Claude in the built-in browser.
// Cases = sum of order_quantity on items sold by the case (order_unit_measurement_id 21); other units count as qty / units_per_case.
// Checked against the sheet: 18486 = 12, 18487 = 6, 18513 = 9.

// Step 1, in the Route Board tab: list cards with an invoice # and no cases.
async () => {
  const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const appM = await import(FB + 'firebase-app.js'), F = await import(FB + 'firebase-firestore.js');
  const db = F.getFirestore(appM.getApp()), snap = await F.getDocs(F.collection(db, 'routeStops')), out = [];
  snap.forEach(d => { const s = d.data(); if (!s.cases && s.invoiceNo) out.push(Number(String(s.invoiceNo).replace(/\D/g, ''))); });
  return out;
};

// Step 2, in an app.apextrading.com tab (signed in): start, then poll window.__job (~3 s per order; the tool times out at 45 s, so don't await it).
(nos) => {
  window.__job = { res: {}, odd: [], miss: [], err: [], done: false, i: 0 };
  (async () => { const J = window.__job;
    for (const n of nos) { J.i++;
      try {
        const r = await (await fetch('/b-api/shipping-orders/paginated', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ page: 1, search: 'NEA' + n }), credentials: 'include' })).json();
        const h = (r.data || []).find(x => x.custom_invoice_number === 'NEA' + n); if (!h) { J.miss.push(n); continue; }
        const o = await (await fetch('/b-api/shipping-orders/' + h.uuid, { credentials: 'include' })).json();
        let c = 0;
        for (const i of o.items || []) { const q = Number(i.order_quantity) || 0;
          if (i.order_unit_measurement_id === 21) c += q; else { J.odd.push([n, i.product_name, q, i.order_unit_measurement_id, i.units_per_case]); if (i.units_per_case) c += q / i.units_per_case; } }
        J.res[n] = { c: Math.round(c * 100) / 100, dd: o.delivery_date, st: h.order_status, buyer: o.ship_name, cancelled: o.cancelled };
      } catch (e) { J.err.push(n + ': ' + e.message); }
    } J.done = true; })();
};

// Step 3, back in the Route Board tab: write { cases, casesSrc: 'apex' } only where cases is still empty. map = { invoiceNumber: cases }.
async (map) => {
  const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const appM = await import(FB + 'firebase-app.js'), F = await import(FB + 'firebase-firestore.js');
  const db = F.getFirestore(appM.getApp()), snap = await F.getDocs(F.collection(db, 'routeStops')); let n = 0;
  for (const d of snap.docs) { const s = d.data(), k = Number(String(s.invoiceNo || '').replace(/\D/g, ''));
    if (!s.cases && map[k] > 0) { await F.updateDoc(d.ref, { cases: Math.ceil(map[k]), casesSrc: 'apex' }); n++; } }
  return n;
};
