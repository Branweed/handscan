/*
 * sales-invoice.js: reads an Apex sales invoice (e.g. NEA12345.pdf) and checks it against the WTI / manifest of the same order.
 *
 *   isSalesInvoice(text)            → true for an Apex invoice ("INVOICE #", "SHIP TO", "Units total")
 *   parseSalesInvoice(text, name)   → { kind: "sales", invoiceNo, delivery, shipping, driver, shipToLicense, lines, totalUnits, totalCases }
 *   ocrPdf(lib, data, onPage)       → text of a PDF that is only pictures (Apex often saves invoices that way), via Tesseract (free, in the browser)
 *   checkSales(inv, packages)       → line-by-line check: each invoice line ↔ one batch on the WTI (by batch and product name),
 *                                     cases = number of boxes, units = total quantity
 *
 * Text recognition gets line numbers, names, cases and units right; batch numbers in small grey print can come out garbled,
 * so a line is matched by product name AND batch together (whichever reads better), never by batch alone.
 */
import { unitSizes } from "./manifest-parser.js";

const TESS_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js";

export const isSalesInvoice = t => /INVOICE\s*#/i.test(t) && /SHIP\s*TO/i.test(t) && /Units\s+total/i.test(t);

/* ======================= picture-only PDF → text ======================= */
export async function ocrPdf(lib, data, onPage = () => {}) {
  const pdf = await lib.getDocument({ data, isEvalSupported: false }).promise;
  const mod = await import(/* @vite-ignore */ TESS_URL);
  const T = mod.default || mod;
  const worker = await T.createWorker("eng", 1);
  let text = "";
  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      onPage(p, pdf.numPages);
      const page = await pdf.getPage(p), vp = page.getViewport({ scale: 300 / 72 });   // 300 dpi: batch numbers read much better than at 200
      const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const r = await worker.recognize(c);
      text += r.data.text + "\n";
      c.width = c.height = 0;
    }
  } finally { await worker.terminate(); }
  return text;
}

/* ======================= invoice text → lines ======================= */
const num = s => +String(s || "").replace(/[^\d.]/g, "") || 0;
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function isoDate(s) {
  const m = String(s || "").match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s*(\d{4})/);
  if (!m || !MONTHS[m[1].toLowerCase()]) return "";
  return `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}
const LIC_RE = /\bM[A-Z]\d{6}\b/g;
// a new invoice line: "13 Sapura Sku: …" (OCR can drop "Sku:", so also "13 Brand … $150.00 3 Cases")
const START_RE = /^\s*(\d{1,3})\s+(\S.{0,40}?)\s+(?:Sku:|S[kc]u[:;]|.*?\$[\d,]+\.\d\d\s+\d+\s+Cases?\b)/i;

export function parseSalesInvoice(text, name = "") {
  const t = String(text || "").replace(/\r/g, "");
  const rows = t.split("\n").map(x => x.replace(/[~|]+/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
  const warnings = [];
  const invoiceNo = ((t.match(/INVOICE\s*#\s*:?\s*([A-Z]{0,4}\s?\d{4,7})/i) || [])[1] || (name.match(/[A-Z]{2,4}\d{4,7}/i) || [""])[0]).replace(/\s/g, "").toUpperCase();
  const delivery = isoDate((t.match(/Delivery:\s*([A-Za-z]{3,9}\.?\s+\d{1,2},?\s*\d{4})/i) || [])[1]);
  const invDate = isoDate((t.match(/\bDATE\s+([A-Za-z]{3,9}\.?\s+\d{1,2},?\s*\d{4})/) || [])[1]);
  const shipping = ((t.match(/Shipping:\s*(.+?)\s+Delivery:/i) || [])[1] || "").trim();
  const agent = ((t.match(/Second Agent:\s*([A-Za-z][A-Za-z .'-]{1,40}?)\s*$/im) || [])[1] || "").trim().replace(/^TBD$/i, "");
  const driver = ((t.match(/Driver:\s*([A-Za-z][A-Za-z .'-]{1,40}?)(?:\s+Second\b|\s*$)/im) || [])[1] || "").trim();
  // store name: the line under "Ship TO" (copied page); a picture read puts contact columns on the same line, so only take it when it's alone
  const shipTo = ((t.match(/SHIP\s*TO\s*\n\s*([^\n]{2,60})\n/i) || [])[1] || "").trim();
  const shipAt = t.search(/SHIP\s*TO/i), lic = [...t.matchAll(LIC_RE)];
  const originLicense = (lic.find(m => m.index < shipAt) || [])[0] || "";
  const shipToLicense = (lic.find(m => m.index > shipAt && m[0] !== originLicense) || [])[0] || "";
  const totalUnits = num((t.match(/Total\s+Units\s+([\d,]+)/i) || [])[1]);
  const totalCases = num((t.match(/Total\s+Cases\s+([\d,]+)/i) || [])[1]);
  // product lines: from one numbered row to the next; stop at the totals/payment block
  const lines = []; let cur = null, seenHead = false;
  for (const r of rows) {   // a line number may be skipped or misread, so the next one can be up to 3 ahead
    if (/^(Download (All )?Media|Make Checks Payable|Total Units|SIGNATURES|TERMS)/i.test(r)) { cur = null; continue; }
    if (/^Page \d+ of \d+$/i.test(r)) continue;
    const last = lines.length ? lines[lines.length - 1].n : 0;
    // copied from the Apex invoice page: the line number sits alone on its row, the brand on the next
    if (seenHead && /^\d{1,3}$/.test(r) && +r === last + 1) { cur = { n: +r, brand: "", rows: [r] }; lines.push(cur); continue; }
    if (cur && !cur.brand && cur.rows.length === 1) cur.brand = r;
    if (/^#\s+Name\b/i.test(r)) seenHead = true;
    const m = r.match(START_RE);
    // "11 Double Baked Sku: …" can read as "1 Double…": a row that plainly starts a line (Sku + cases) takes the next number
    if (m && !(+m[1] > last && +m[1] <= last + 3) && /S[kc]u[:;]/i.test(r) && /\$[\d,]+\.\d\d\s+\d+\s+Cases?\b/i.test(r)) m[1] = String(last + 1);
    if (m && +m[1] > last && +m[1] <= last + 3) { cur = { n: +m[1], brand: m[2].replace(/\s+Sku.*$/i, ""), rows: [r] }; lines.push(cur); continue; }
    if (cur) cur.rows.push(r);
  }
  for (const L of lines) {
    const all = L.rows.join(" ");
    L.text = all;
    L.cases = num((L.rows[0].match(/(\d+)\s+Cases?\b/i) || all.match(/(\d+)\s+Cases?\b/i) || [])[1]);
    L.units = num((all.match(/(\d[\d,]*)\s+Units\s+total/i) || [])[1]);
    const gpu = all.match(/(\d+(?:\.\d+)?)\s+Grams?\s+Per\s+Unit/i) || all.match(/Weight:\s*(\d+(?:\.\d+)?)\s*Grams?/i);
    L.gramsPerUnit = gpu ? +gpu[1] : 0;
    const b = all.match(/Batch\s*[:;.]?\s*(.+?)(?=\s+\d+(?:\.\d+)?\s+(?:Units|Grams?|Milligram)|\s+\$|\s+Use[:;]|\s+Weight:|$)/i);
    L.batch = b ? b[1].replace(/\s+/g, "") : "";
    L.sku = ((all.match(/Sku[:;]\s*(.+?)\s+\$/i) || [])[1] || "").trim();
    delete L.rows;
  }
  if (!lines.length) warnings.push("No product lines were found on this invoice.");
  if (lines.some(L => !L.cases)) warnings.push(`Couldn't read the case count on line ${lines.filter(L => !L.cases).map(L => L.n).join(", ")}.`);
  return { kind: "sales", rawText: t.split(/Make Checks Payable|ACH\/WIRE|Account Number/i)[0], fileName: name, invoiceNo, invDate, delivery, shipping, driver, agent, shipTo, originLicense, shipToLicense, totalUnits, totalCases, lines, warnings, stops: [], manifestNo: "" };
}

/* ======================= check against the WTI (or manifest) ======================= */
// OCR mixes up look-alike characters, so compare batches with those folded together
const fold = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/[OQD]/g, "0").replace(/[IL|]/g, "1").replace(/S/g, "5").replace(/B/g, "8").replace(/Z/g, "2").replace(/G/g, "6");
function lev(a, b) {
  if (!a.length) return b.length; if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
const batchSim = (a, b) => { const x = fold(a), y = fold(b); return x.length >= 4 && y.length >= 4 ? 1 - lev(x, y) / Math.max(x.length, y.length) : 0; };
const words = s => new Set(String(s || "").toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !/^\d+$/.test(w)));

// packages → one group per batch (and item), in box order: what the invoice line should match
export function wtiGroups(packages) {
  const map = new Map();
  for (const p of packages) {
    const k = fold(p.batch) + "|" + (p.batch ? "" : p.item);
    if (!map.has(k)) map.set(k, { batch: p.batch || "", item: p.item || "", uom: p.uom || "", boxes: [], tags: [], qty: 0 });
    const g = map.get(k); g.boxes.push(p.box || ""); g.tags.push(p.tag); g.qty += +p.qty || 0;
  }
  return [...map.values()];
}

export function checkSales(inv, packages) {
  const groups = wtiGroups(packages);
  // rarer words count more (every gummy line says "gummies"; only one says "limoncello")
  const df = new Map(); groups.forEach(g => words(g.item).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
  const idf = w => Math.log(1 + groups.length / (df.get(w) || 0.5));
  const nameSim = (L, g) => { const gw = words(g.item), lw = words(L.brand + " " + L.text); let have = 0, all = 0;
    for (const w of gw) { all += idf(w); if (lw.has(w)) have += idf(w); } return all ? have / all : 0; };
  const pairs = [];
  inv.lines.forEach((L, i) => groups.forEach((g, j) => {
    const n = nameSim(L, g), b = batchSim(L.batch, g.batch);
    pairs.push({ i, j, n, b, s: Math.max(n, b, (n + b) / 2 + (n > 0.5 && b > 0.5 ? 0.25 : 0)) });
  }));
  pairs.sort((x, y) => y.s - x.s);
  const li = new Map(), gj = new Set();
  for (const p of pairs) if (p.s >= 0.4 && !li.has(p.i) && !gj.has(p.j)) { li.set(p.i, p); gj.add(p.j); }
  const rows = inv.lines.map((L, i) => {
    const p = li.get(i); if (!p) return { n: L.n, line: L, level: "bad", notes: ["Not on the WTI"] };
    const g = groups[p.j], notes = []; let level = "ok";
    if (L.cases && g.boxes.length !== L.cases) { level = "bad"; notes.push(`${L.cases} case${L.cases > 1 ? "s" : ""} on the invoice, ${g.boxes.length} box${g.boxes.length > 1 ? "es" : ""} on the WTI`); }
    const grams = /^(g|gram|grams)$/i.test(g.uom.trim());
    const unitsOk = !L.units || (grams ? [L.gramsPerUnit, ...unitSizes(g.item)].some(s => s && Math.abs(L.units * s - g.qty) < 0.01) : Math.abs(L.units - g.qty) < 0.01);
    if (!unitsOk) { level = "bad"; notes.push(`${L.units} units on the invoice, ${g.qty} ${g.uom || ""} on the WTI`.trim()); }
    // batch: only a clear mismatch counts (a garbled read is not a mismatch when the name agrees)
    // (a clean read looks like a real batch: no lowercase or stray marks, a separator, 4+ digits — e.g. typed-text invoices)
    const clean = /^[A-Z0-9+]+(?:[.:\-][A-Z0-9+]+)+$/.test(L.batch) && (L.batch.match(/\d/g) || []).length >= 4;
    const own = batchSim(L.batch, g.batch), other = groups.some((h, k) => k !== p.j && batchSim(L.batch, h.batch) >= 0.95 && batchSim(L.batch, h.batch) > own);
    // typed-text invoice: any difference is real. Read from a picture: only a batch that reads as another box's batch, or reads cleanly and far off.
    if (fold(L.batch) !== fold(g.batch) && L.batch && (inv.ocr ? other || (clean && own < 0.5) : clean)) { if (level === "ok") level = "warn"; notes.push(`batch ${L.batch} on the invoice, ${g.batch} on the WTI`); }
    // strength: "Gummies 150mg" on the invoice vs "Gummy - 100mg (20Pk)" in the manifest's item name (potency "4.53 Mg" has a space, so it's skipped)
    const mg = t => new Set([...String(t || "").matchAll(/(\d+)mg\b/gi)].map(x => +x[1]).filter(x => x >= 10));
    const im = mg(L.text), gm = mg(g.item);
    if (im.size && gm.size && ![...gm].some(x => im.has(x))) { if (level === "ok") level = "warn"; notes.push(`${[...im].join("/")}mg on the invoice, ${[...gm].join("/")}mg in the manifest's item name`); }
    const batch = !L.batch ? "unread" : fold(L.batch) === fold(g.batch) ? "ok" : notes.some(n => /^batch /.test(n)) ? "diff" : batchSim(L.batch, g.batch) >= 0.8 ? "ok" : "unread";
    return { n: L.n, line: L, group: g, level, notes, batch, casesOk: !L.cases || g.boxes.length === L.cases, unitsOk };
  });
  const extra = groups.filter((g, j) => !gj.has(j));
  const boxes = groups.reduce((n, g) => n + g.boxes.length, 0), units = groups.reduce((n, g) => n + g.qty, 0);
  const sumCases = inv.lines.reduce((n, L) => n + L.cases, 0), sumUnits = inv.lines.reduce((n, L) => n + L.units, 0);
  const notes = [];
  if (inv.totalCases && inv.totalCases !== sumCases) notes.push(`The invoice total says ${inv.totalCases} cases but its lines add up to ${sumCases} (some line may not have read right).`);
  const cases = inv.totalCases || sumCases;
  if (cases !== boxes) notes.push(`${cases} cases on the invoice, ${boxes} boxes on the WTI.`);
  const tu = inv.totalUnits || sumUnits;
  if (tu && !groups.some(g => /^(g|gram|grams)$/i.test(g.uom.trim())) && tu !== units) notes.push(`${tu} units on the invoice, ${units} on the WTI.`);
  return { invoiceNo: inv.invoiceNo, rows, extra, cases, boxes, units: tu, ok: rows.filter(r => r.level === "ok").length, of: rows.length, notes };
}
