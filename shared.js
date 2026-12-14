// ==========================================================================================
//  STEP 1 — Paste your Firebase web app config here.
//  Firebase console → Project settings → General → "Your apps" → Web app → SDK setup → Config
//  While it still says PASTE_YOUR_API_KEY the app runs in DEMO mode: no accounts, sample data,
//  and everything stays in this browser.
// ==========================================================================================
export const firebaseConfig = {
  apiKey: "AIzaSyBgmmC3mCSgw5htmIfYKv9gVK3VkhRnFgQ",
  authDomain: "handscan-72136.firebaseapp.com",
  projectId: "handscan-72136",
  storageBucket: "handscan-72136.firebasestorage.app",
  messagingSenderId: "870432272595",
  appId: "1:870432272595:web:b4e06f88feecad5156e426",
};
export const DEMO = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("PASTE");

/* ---------------- Metrc tags ---------------- */
// A Metrc package tag is 24 characters and starts with 1A, e.g. 1A4FF0100000022000000123
export const TAG_RE = /1A[0-9A-Z]{22}/;
export const TAG_RE_G = /1A[0-9A-Z]{22}/g;

// Turns whatever a scanner read (a bare tag, a QR with a URL, a typed tag with spaces) into one comparable tag.
export function normalizeTag(raw) {
  const s = String(raw ?? "").toUpperCase().replace(/[\s​-‍﻿]+/g, "");
  const m = s.match(TAG_RE);
  return m ? m[0] : s.replace(/[^0-9A-Z]/g, "");
}
export const looksLikeTag = t => /^1A[0-9A-Z]{22}$/.test(String(t || ""));

/* ---------------- formatting ---------------- */
export function fmtQty(p) {
  if (!p) return "";
  const q = p.qty === 0 || p.qty ? String(p.qty) : "";
  return [q, p.uom].filter(Boolean).join(" ");
}
export function fmtDate(d) {
  if (!d) return "";
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const dt = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(d);
  return isNaN(dt) ? String(d) : dt.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
export const fmtTime = t => (t ? new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "");
export const uid = (p = "") => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
export const plural = (n, w, ws = w + "s") => `${n} ${n === 1 ? w : ws}`;

/* ---------------- tiny DOM helper (no innerHTML, so manifest text can't inject markup) ---------------- */
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked" || k === "disabled" || k === "selected") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false && k !== "") e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
// A tag with its last 5 characters in bold — that's the part people actually compare by eye.
export function tagNode(tag, cls = "tag") {
  const t = String(tag || "");
  return h("span", { class: cls }, t.length > 8 ? [t.slice(0, -5), h("b", null, t.slice(-5))] : t);
}
// Replaces a container's content but keeps focus (and cursor) on the input that had it.
export function swap(root, node) {
  const a = document.activeElement, k = a && a.dataset ? a.dataset.k : null;
  let sel = null;
  try { sel = k && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null; } catch (e) {}
  root.replaceChildren(node);
  if (k) {
    const n = root.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (n) { n.focus({ preventScroll: true }); if (sel) try { n.setSelectionRange(sel[0], sel[1]); } catch (e) {} }
  }
}

/* ---------------- scan results ---------------- */
export const RESULT = {
  match: { tone: "ok", title: "✓ Match" },
  duplicate: { tone: "warn", title: "Already scanned" },
  wrong_stop: { tone: "bad", title: "✗ Wrong stop" },
  not_on_manifest: { tone: "bad", title: "✗ Not on this manifest" },
};

// Everything both pages need to know about a manifest's progress, from its list of scans.
export function summarize(m, scans = []) {
  const byTag = new Map(), per = {};
  (m.stops || []).forEach((s, i) => {
    per[s.id] = { matched: new Map(), issues: [], dups: 0 };
    (s.packages || []).forEach(p => { if (!byTag.has(p.tag)) byTag.set(p.tag, { stop: s, pkg: p, index: i }); });
  });
  for (const sc of scans) {
    const r = per[sc.stopId]; if (!r) continue;
    if (sc.result === "match") { if (!r.matched.has(sc.tag)) r.matched.set(sc.tag, sc); }
    else if (sc.result === "duplicate") r.dups++;
    else r.issues.push(sc);
  }
  let total = 0, done = 0;
  for (const s of m.stops || []) { total += (s.packages || []).length; done += per[s.id].matched.size; }
  return { byTag, per, total, done };
}
// A run is what one truck carries: one or more Metrc manifests, each one a stop.
/* ---------------- where an order ships from (one Metrc manifest + WTI per facility) ---------------- */
// Most orders have a set from each facility; both go to the same customer, so they're one stop.
// Add a line here for a new facility. The order here is the order boxes are listed in.
export const ORIGINS = {
  MP281319: { name: "Fall River", short: "FR" },
  MC282112: { name: "Lakeville", short: "LV" },
};
export function originInfo(license, city) {
  const k = String(license || "").toUpperCase().trim();
  if (ORIGINS[k]) return { license: k, ...ORIGINS[k] };
  const name = String(city || "").trim() || k;
  const words = name.split(/\s+/).filter(Boolean);
  const short = (words.length > 1 ? words.map(w => w[0]).join("") : name.slice(0, 2)).toUpperCase();
  return { license: k, name, short: name ? short : "" };
}
// What each facility ships (Route Board colors match the transport sheet: blue = Fall River MIP, green = Lakeville flower).
export const KINDS = { FR: { label: "MIP", cls: "mip" }, LV: { label: "Flower", cls: "flower" } };
export const kindOf = origin => KINDS[String(origin || "FR").toUpperCase()] || KINDS.FR;
export const originRank = lic => { const i = Object.keys(ORIGINS).indexOf(String(lic || "").toUpperCase()); return i < 0 ? 99 : i; };
// The manifest/WTI sets that make up a stop (older runs have just manifestNo/invoiceNo on the stop).
export const stopSets = s => (s.sets && s.sets.length ? s.sets : s.manifestNo ? [{ manifestNo: s.manifestNo, invoiceNo: s.invoiceNo || "" }] : []);
export const stopManifestNos = s => stopSets(s).flatMap(x => String(x.manifestNo || "").split(/[,\s]+/)).filter(Boolean);
export const setText = x => `${x.origin ? x.origin + ": " : ""}Manifest ${x.manifestNo || "—"}${x.invoiceNo ? ` · WTI ${x.invoiceNo}` : ""}`;
export const multiOrigin = s => new Set((s.packages || []).map(p => p.origin).filter(Boolean)).size > 1;
// "LV Box 3" when a stop has boxes from two facilities (each WTI numbers its boxes from 1), else "Box 3"
export const boxLabel = (p, multi) => (p.box ? `${multi && p.originShort ? p.originShort + " " : ""}Box ${p.box}` : "");
export const manifestNos = m => {
  const l = [...new Set((m.stops || []).flatMap(stopManifestNos))];
  return l.length ? l : m.manifestNo ? [m.manifestNo] : [];
};
export const runTitle = m => m.title || [m.truck, fmtDate(m.date)].filter(Boolean).join(" · ") || (m.manifestNo ? `Manifest ${m.manifestNo}` : "Delivery");
export const crewNames = m => mergeCrew((m.driverNames && m.driverNames.length ? m.driverNames : m.driverName ? [m.driverName] : []).map(name => ({ name }))).map(c => c.name).join(" & ");
export const driverIdsOf = m => (m.driverIds && m.driverIds.length ? m.driverIds : m.driverId ? [m.driverId] : []);
export const firstName = n => String(n || "").trim().split(/\s+/)[0];
/* ---------------- trucks + driver logins ---------------- */
// The trucks shown as big buttons on the driver app's first screen (more are added as runs are sent to them).
export const KNOWN_TRUCKS = [
  { code: "W99", nickname: "White 99" },
  { code: "BW", nickname: "Berry White" },
  { code: "WW", nickname: "White Widow" },
  // Driver names are NOT kept here (this code is public). They live in the database: Office → Trucks & drivers.
];
// One person = one entry: "James M. Stewart", "James Stewart" and "JAMES STEWART" all match (first + last name, middle initials ignored),
// and so does the same Employee ID. Keeps the fullest name and any ID seen.
export const personKey = n => { const w = String(n || "").toLowerCase().replace(/[^a-z\s'-]/g, " ").split(/\s+/).filter(x => x.length > 1); return w.length ? w[0] + " " + w[w.length - 1] : ""; };
// A short ID for a person: "James M. Stewart" → "james_stewart" (same person however the name is written).
export const whoKey = n => personKey(n).replace(/\s+/g, "_");
export function mergeCrew(list) {
  const out = [];
  for (const c of list || []) {
    if (!c || !c.name) continue;
    const id = String(c.employeeId || "").toUpperCase(), key = personKey(c.name);
    const o = out.find(x => (id && x.employeeId && x.employeeId === id) || (key && personKey(x.name) === key));
    if (!o) { out.push({ ...c, employeeId: id }); continue; }
    if (!o.employeeId && id) o.employeeId = id;
    if (String(c.name).trim().length > String(o.name).trim().length) o.name = String(c.name).trim();
    if (c.include === false) o.include = o.include ?? false;
  }
  return out;
}
// "Ford, Transit 250 White 99, X78446" → plate "X78446", truck "W99" ("Berry White" → "BW", "White Widow" → "WW")
export function vehicleInfo(v) {
  const parts = String(v || "").split(",").map(x => x.trim()).filter(Boolean);
  const plate = (parts.slice(2).find(x => /^[A-Z0-9-]{4,10}$/i.test(x)) || "").toUpperCase();
  const words = (parts[1] || parts[0] || "").split(/\s+/).filter(Boolean);
  const modelAt = words.findIndex(w => /\d/.test(w));
  const nick = modelAt >= 0 && modelAt < words.length - 1 ? words.slice(modelAt + 1) : words.slice(1);
  const code = nick.map(w => (/^\d+$/.test(w) ? w : w[0].toUpperCase())).join("");
  return { plate, nickname: nick.join(" "), code };
}
// Office admins sign in with a username ("Brandon"); behind the scenes that's this made-up email address.
// An email address typed in full also works.
export const ADMIN_DOMAIN = "admins.handscan.app";
export const adminEmail = u => { const v = String(u || "").trim(); return v.includes("@") ? v : `${v.toLowerCase().replace(/[^a-z0-9._-]/g, "")}@${ADMIN_DOMAIN}`; };
/* ---------------- load check: every box scanned onto the truck before it leaves ---------------- */
// Load-check scans are ordinary scans with stopId "load", so the delivery counts above never see them.
export const LOAD = "load";
export function loadSummary(m, scans = [], localTags = null) {
  const byTag = new Map(), loaded = new Map(), extras = new Map();
  (m.stops || []).forEach((s, i) => (s.packages || []).forEach(p => { if (!byTag.has(p.tag)) byTag.set(p.tag, { stop: s, pkg: p, index: i }); }));
  for (const sc of scans) if (sc.stopId === LOAD) {
    if (sc.result === "match" && byTag.has(sc.tag)) { if (!loaded.has(sc.tag)) loaded.set(sc.tag, sc); }
    else if (sc.result === "not_on_manifest") extras.set(sc.tag, sc);
  }
  if (localTags) for (const t of localTags) if (byTag.has(t) && !loaded.has(t)) loaded.set(t, { tag: t });
  return { byTag, loaded, extras: [...extras.values()], total: byTag.size, done: (m.stopsDone || {})[LOAD] || null };
}
/* ---------------- Route Board ---------------- */
// A buyer is remembered by license number (or by name when there isn't one), so notes carry over to every future invoice.
export function buyerKey(license, name) {
  const l = String(license || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (l) return l;
  const n = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return n ? "n-" + n : uid("b");
}
// Directions from where the phone is now: a pin the office fixed by hand wins, then the address.
export function navUrl(s) {
  const dest = typeof s.lat === "number" && typeof s.lng === "number" ? `${s.lat},${s.lng}` : String(s.address || "").trim();
  return dest ? "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(dest) : "";
}

export const packageCount = m => (m.stops || []).reduce((n, s) => n + (s.packages || []).length, 0);
export const stopIsDone = (m, id) => !!(m.stopsDone && m.stopsDone[id]);

export function downloadCsv(name, rows) {
  const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const blob = new Blob([rows.map(r => r.map(q).join(",")).join("\n")], { type: "text/csv" });
  const a = h("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export function friendlyError(e) {
  const c = (e && (e.code || e.message)) || String(e);
  if (/invalid-credential|wrong-password|user-not-found|invalid-email/.test(c)) return "That email or password isn't right.";
  if (/too-many-requests/.test(c)) return "Too many tries. Wait a few minutes and try again.";
  if (/network-request-failed|unavailable|offline/i.test(c)) return "No internet connection. You need one for this step.";
  if (/permission-denied|insufficient permissions/i.test(c)) return "Your account doesn't have access to this. Ask the office to check it.";
  if (/email-already-in-use/.test(c)) return "There's already an account with that email.";
  if (/weak-password/.test(c)) return "The password needs at least 6 characters.";
  return "Something went wrong: " + c;
}

/* ---------------- store preferences (Route Board buyer profiles) ---------------- */
// Saved on buyers/{license}: recvDays [0-6, Sun=0] (empty = any day), winFrom/winTo "HH:MM", callAhead (minutes, 0 = no),
// contactName, contactPhone, noDrivers [names], prefs [{ text, driver }] (driver = shows on the phone).
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function fmtClock(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "")); if (!m) return "";
  const hr = +m[1], ap = hr < 12 ? "a" : "p", h12 = hr % 12 || 12;
  return m[2] === "00" ? `${h12}${ap}` : `${h12}:${m[2]}${ap}`;
}
export function fmtWindow(b) {
  const f = fmtClock(b && b.winFrom), t = fmtClock(b && b.winTo);
  const bf = fmtClock(b && b.brkFrom), bt = fmtClock(b && b.brkTo), brk = bf && bt ? ` (not ${bf}–${bt})` : "";
  return (f && t ? `${f}–${t}` : f ? `after ${f}` : t ? `before ${t}` : "") + brk;
}
// Deliveries only run Mon–Fri, so Sat/Sun are never shown; all five weekdays = any day.
export const recvDaysText = b => {
  const d = ((b && b.recvDays) || []).filter(x => x >= 1 && x <= 5).sort((x, y) => x - y);
  return d.length && d.length < 5 ? d.map(x => DAY_SHORT[x]).join(", ") : "";
};
// Does the store take deliveries on this date ("YYYY-MM-DD")? true when no days are set.
export function receivesOn(b, isoDay) {
  const d = ((b && b.recvDays) || []).filter(x => x >= 1 && x <= 5);   // no weekend deliveries
  if (!isoDay) return true;
  const [y, m, dd] = isoDay.split("-").map(Number);
  if (b && +b.noMonthEnd > 0 && dd > new Date(y, m, 0).getDate() - +b.noMonthEnd) return false;   // "no deliveries the last 2 days of the month"
  return !d.length || d.includes(new Date(y, m - 1, dd).getDay());
}
// Drivers this store asked not to get, matched however the name is written.
export const barredDrivers = (b, names) => {
  const no = ((b && b.noDrivers) || []).map(personKey).filter(Boolean);
  return (names || []).filter(n => no.includes(personKey(n)));
};
// The parts a driver sees, copied onto a run's stop when it's sent. Office notes and the no-send list stay off the phone.
export function driverPrefs(b) {
  const o = {}, w = fmtWindow(b), days = recvDaysText(b), prefs = ((b && b.prefs) || []).filter(p => p && p.driver && String(p.text || "").trim()).map(p => String(p.text).trim());
  if (w || days) o.window = [days, w].filter(Boolean).join(" · ");
  if (b && +b.callAhead > 0) o.callAhead = +b.callAhead;
  if (b && String(b.contactName || "").trim()) o.contactName = String(b.contactName).trim();
  if (b && String(b.contactPhone || "").trim()) o.contactPhone = String(b.contactPhone).trim();
  if (prefs.length) o.prefs = prefs;
  return o;
}
export const telHref = p => "tel:" + String(p || "").replace(/[^\d+]/g, "");

// ---- Transport sheet paste (Route Board "Add from sheet") ----
// Grid in: rows of cells { text, bg, fg }. One column per weekday ("MONDAY 12/07/26"), truck headings ("W99: names"),
// then one line per invoice: "<store> [bulk] <5-digit invoice> pull <n>x [cases] [status]". Blue = Fall River, green = Lakeville.
export const SHEET_TRUCKS = { "berry white": "BW", "white widow": "WW" };
const DOW = /^(MON|TUE|WED|THU|FRI|SAT|SUN)[A-Z]*\.?\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/i;
const INV = /^(.+?)\s+(?:(bulk)\s+)?#?(\d{5})(?!\d)(.*)$/i;
export function colorOrigin(c) {
  const s = String(c || "").trim().toLowerCase(); let r, g, b, m;
  if ((m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/))) { const x = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1]; [r, g, b] = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); }
  else if ((m = s.match(/rgba?\(\s*(\d+)\D+(\d+)\D+(\d+)/))) [r, g, b] = [m[1], m[2], m[3]].map(Number);
  else return "";
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx - mn < 12) return "";                                   // white / grey / black
  const d = mx - mn, hue = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4), H = (hue + 360) % 360;
  return H >= 75 && H < 165 ? "LV" : H >= 165 && H < 265 ? "FR" : "";
}
// Clipboard -> grid. Google Sheets/Docs put HTML on the clipboard (keeps colors); plain text is tab-separated.
// Each cell gets lines [{ text, bg, fg }]: a Docs table cell holds many lines, each with its own highlight (blue FR / green LV).
const BLOCK = /^(P|DIV|LI|H[1-6]|TR|TABLE|TBODY|UL|OL)$/;
function cellLines(el) {
  const lines = [], st = n => (n && n.getAttribute && n.getAttribute("style")) || "";
  let cur = null;
  const flush = () => { if (cur && cur.text.trim()) { const pick = m => Object.entries(m).sort((x, y) => (!!colorOrigin(y[0]) - !!colorOrigin(x[0])) || y[1] - x[1])[0]; cur.bg = (pick(cur.bgs) || [""])[0]; cur.fg = (pick(cur.fgs) || [""])[0]; delete cur.bgs; delete cur.fgs; lines.push(cur); } cur = null; };
  const add = (t, node) => {
    cur ||= { text: "", bgs: {}, fgs: {} }; cur.text += t;
    let bg = "", fg = "";
    for (let n = node.parentNode; n && n !== el.parentNode; n = n.parentNode) {
      const s = st(n);
      if (!bg) { const m = s.match(/background(?:-color)?\s*:\s*([^;]+)/i); if (m && !/transparent/i.test(m[1])) bg = m[1].trim(); else if (n.getAttribute && n.getAttribute("bgcolor")) bg = n.getAttribute("bgcolor"); }
      if (!fg) { const m = s.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i); if (m) fg = m[1].trim(); else if (n.tagName === "FONT" && n.color) fg = n.color; }
      if (n === el) break;
    }
    const k = t.replace(/\s/g, "").length; if (bg) cur.bgs[bg] = (cur.bgs[bg] || 0) + k; if (fg) cur.fgs[fg] = (cur.fgs[fg] || 0) + k;
  };
  (function walk(n) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { for (const [i, part] of c.nodeValue.split("\n").entries()) { if (i) flush(); if (part) add(part, c); } }
      else if (c.nodeType === 1) { if (c.tagName === "BR") { flush(); continue; } const blk = BLOCK.test(c.tagName); if (blk) flush(); walk(c); if (blk) flush(); }
    }
  })(el);
  flush();
  return lines;
}
export function sheetGrid(text, html) {
  if (html && /<(t[dh]|p|span|div)[\s>]/i.test(html) && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(html, "text/html"), rows = [];
    const tds = doc.querySelectorAll("td,th");
    if (tds.length) for (const tr of doc.querySelectorAll("tr")) {
      const row = [];
      for (const td of tr.querySelectorAll(":scope > td, :scope > th")) {
        const lines = cellLines(td);
        row.push({ text: lines.map(l => l.text).join("\n"), lines });
        for (let k = 1; k < (+td.getAttribute("colspan") || 1); k++) row.push({ text: "", lines: [] });
      }
      rows.push(row);
    }
    else { const lines = cellLines(doc.body); rows.push([{ text: lines.map(l => l.text).join("\n"), lines }]); }
    if (rows.some(r => r.some(c => c.lines.length))) return rows;
  }
  return String(text || "").replace(/\r/g, "").split("\n").map(l => l.split("\t").map(t => ({ text: t.replace(/^"|"$/g, ""), bg: "", fg: "" })));
}
// Lines: day headings ("MONDAY 12/07/26", maybe followed by a truck), truck headings ("W99: names", "Berry White: ...", or a bare code
// like "YGP"), and invoices "<store> [bulk] <5-digit #> [pull <n>x [cases]] [status]". A cell with several lines (Docs) stands on its own;
// one-line cells (Sheets) carry the day/truck down the column; a multi-line cell takes its day from a heading-only cell right above it.
// Everything under a "Reserved: DO NOT DRAFT" heading is skipped (rest of that cell, or down the column until the next day); bare "Fall River 17568" lines too.
// The office plans only its three vans: W99, Berry White (BW), White Widow (WW). Lines for any other truck on the transport
// sheet (MMM, YGP, …) are skipped, and other trucks never show on the Route Board. No truck yet (Unscheduled) is fine.
export const OUR_VANS = ["W99", "BW", "WW"];
// White Widow only does retail drops and runs Mondays (instead of W99) and Fridays (instead of Berry White). Days 1 = Mon … 5 = Fri.
// Used for the Plan routes defaults (boxes can still be ticked by hand) and the retail-only rule.
export const VAN_DAYS = { W99: [2, 3, 4, 5], BW: [1, 2, 3, 4], WW: [1, 5] };
export const RETAIL_ONLY = ["WW"];
export const vanRunsOn = (truck, day) => { const d = VAN_DAYS[String(truck || "").toUpperCase()]; return !d || d.includes(new Date(day + "T12:00").getDay()); };
// Retail drop = not a bulk order and not a non-retail license (MP, MC…). No license: retail unless bulk.
export const isRetail = s => !s.bulk && !/^M[A-QS-Z]/i.test(String(s.license || "").trim());
export const plannedTruck = t => { const c = String(t || "").trim().toUpperCase(); return !c || OUR_VANS.includes(c) || (DEMO && /^T\d$/.test(c)); };   // demo data uses T1, T2
// "WEDNESDAY 12/17/26" when 12/17 is a Thursday: the weekday wins (nearest date with that weekday) and a warning is kept.
const DOWS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
function dowDay(m, year, warns) {
  const y = m[4] ? (m[4].length === 2 ? "20" + m[4] : m[4]) : String(year), day = `${y}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  const want = DOWS.indexOf(m[1].slice(0, 3).toUpperCase()), d = new Date(day + "T12:00");
  if (want < 0 || isNaN(d) || d.getDay() === want) return day;
  let k = want - d.getDay(); if (k > 3) k -= 7; if (k < -3) k += 7;
  const fixed = new Date(d.getTime() + k * 864e5), iso = `${fixed.getFullYear()}-${String(fixed.getMonth() + 1).padStart(2, "0")}-${String(fixed.getDate()).padStart(2, "0")}`;
  const full = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const w = `"${m[0].trim()}": ${m[2]}/${m[3]} is a ${full[d.getDay()]}, so it's read as ${full[want]} ${fixed.getMonth() + 1}/${fixed.getDate()}.`;
  if (!warns.includes(w)) warns.push(w);
  return iso;
}
// Returns the invoice lines; out.slots = truck-days named on the sheet (day, truck, crew, holds = placeholder stops like "Seekonk"),
// even with no invoices yet (next week's template), and out.warns = headings whose date and weekday disagree.
// v59 plain text / PDF: day headings stacked on top ("MONDAY 12/14/26" … "THURSDAY 12/17/26", one per line or all on one line) are
// queued; the first truck block is Monday, and a truck heading already seen that day starts the next day (W99 again = Tuesday).
// "^" after the invoice # marks MIP on the sheet: with no colors at all, "^" lines are MIP (FR) and the others Flower (LV).
// "No Deliveries" / "No shifts" under a day = no deliveries that day (out.off), so the standing retail drops aren't shown.
const DOW_G = /(MON|TUE|WED|THU|FRI|SAT|SUN)[A-Z]*\.?\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/gi;
export function headingsOnly(t) {   // "MONDAY 12/14/26 TUESDAY 12/15/26" -> [match, match] (only when the line is nothing but headings)
  const s = String(t || "").trim(); if (!DOW.test(s)) return null;
  const ms = [...s.matchAll(DOW_G)]; if (!ms.length || s.replace(DOW_G, "").replace(/[\s.,\-–]+/g, "").length > 2) return null;
  return ms.map(m => [m[0], m[1], m[2], m[3], m[4]]);
}
export function parseSheet(grid, year = new Date().getFullYear()) {
  const cols = [], out = [], warns = [], slots = {}, off = new Set();
  const slotOf = col => col.day && !col.skip && col.truck && plannedTruck(col.truck) ? (slots[col.day + "|" + col.truck] ||= { day: col.day, truck: col.truck, crew: col.crew.slice(), holds: [] }) : null;
  out.warns = warns; out.slots = slots; out.off = off;
  const fresh = () => ({ day: "", truck: "", crew: [], skip: false, queue: [], seen: new Set(), hdrRun: false });
  let above = [];                                                 // days from heading-only cells in the row above (Docs: "MONDAY 11/30/26" row over the orders)
  for (const row of grid) { const hdr = []; row.forEach((cell, c) => {
    const lines = cell.lines || String(cell.text || "").split(/\n/).map(t => ({ text: t, bg: cell.bg, fg: cell.fg }));
    const multi = lines.length > 1 || !!cell.multi;
    const col = multi ? Object.assign(fresh(), { day: above[c] || "" }) : (cols[c] ||= fresh());
    const only = lines.map(l => String(l.text || "").trim()).filter(Boolean);
    if (!multi && only.length === 1 && DOW.test(only[0]) && only[0].replace(DOW, "").trim().length < 3) hdr[c] = dowDay(only[0].match(DOW), year, warns);
    const setTruck = code => {
      if (col.queue.length && col.seen.has(code)) { col.day = col.queue.shift(); col.seen = new Set(); }   // same truck again: next day
      col.seen.add(code); col.truck = code;
    };
    const truckLine = t => {
      let m = t.match(/^([A-Za-z][A-Za-z0-9 ]{1,20}?)\s*:\s*(.*)$/);
      if (m) { const k = m[1].trim().toLowerCase(), code = SHEET_TRUCKS[k] || (/^[a-z]{1,3}\d{1,4}$/i.test(m[1].trim()) || /^[A-Z]{2,4}\d{0,3}$/.test(m[1].trim()) ? m[1].trim().toUpperCase() : "");   // "W99: …", "YGP: tbd"
        if (code) { setTruck(code); col.crew = m[2].split(/\s*(?:,|&|\/|\band\b)\s*/i).map(x => x.trim()).filter(Boolean); col.crewOpen = /&\s*$|^\s*\S+\s*$/.test(m[2]) || !m[2].trim(); const sl = slotOf(col); if (sl) sl.crew = col.crew.slice(); return true; } }
      if (/^[A-Z]{2,4}\d{0,3}$/.test(t)) { setTruck(t); col.crew = []; slotOf(col); return true; }
      return false;
    };
    let prevT = "";
    for (const ln of lines) {
      const t = String(ln.text || "").replace(/\s+/g, " ").trim(); if (!t) continue;
      const pt = prevT; prevT = t;
      const heads = headingsOnly(t);
      if (heads) {                                               // heading-only line(s): stacked headings queue up
        const ds = heads.map(m => dowDay(m, year, warns));
        if (col.hdrRun) col.queue.push(...ds);
        else Object.assign(col, { day: ds[0], queue: ds.slice(1), seen: new Set(), truck: "", crew: [], skip: false });
        col.hdrRun = true; continue;
      }
      col.hdrRun = false;
      let m = t.match(DOW);
      if (m) { const rest = t.replace(DOW, "").trim();
        Object.assign(col, { day: dowDay(m, year, warns), truck: "", crew: [], skip: false, queue: [], seen: new Set() });
        if (rest.length < 3 || truckLine(rest)) continue; }
      if (col.day && (/^no\s+(shifts|deliveries)\b/i.test(t) || (/^no$/i.test(pt) && /^(shifts|deliveries)\b/i.test(t)))) { off.add(col.day); continue; }
      if (/^reserved\b|\bdo not draft\b/i.test(t)) { col.skip = true; continue; }   // Brandon: skip everything under "Reserved: DO NOT DRAFT" for now
      // A crew wrapped onto the next line in the PDF ("Berry White: Julio" / "& Jesse", "White Widow: James &" / "Giovanni").
      const wasHead = col.crewOpen; col.crewOpen = false;
      if (wasHead && col.truck && !col.skip && (/^(&|and\b)/i.test(t) || (/&\s*$/.test(pt) && /^[A-Z][a-z]+(\s+[A-Z][a-z.]*)?$/.test(t)))) {
        col.crew.push(...t.split(/\s*(?:,|&|\/|\band\b)\s*/i).map(x => x.trim()).filter(Boolean)); const sl = slotOf(col); if (sl) sl.crew = col.crew.slice(); continue; }
      if (col.skip || truckLine(t)) continue;
      m = t.match(INV);
      if (!m) { const sl = slotOf(col); if (sl && /\bpull\b/i.test(t)) sl.holds.push(t.replace(/\*+/g, "").replace(/\s*pull\b.*$/i, "").trim()); continue; }   // placeholder ("Seekonk pull 1x"): kept on the truck-day skeleton
      if (/^(fall river|lakeville)$/.test(normName(m[1]))) continue;   // reserved numbers ("Fall River 17568"): our own site, not a store
      const r = m[4].replace(/^[\s*^]+/, "").match(/^(?:pull\s+(\d+)\s*x\b\s*(?:(\d+)\b)?\s*(?:cases?\b)?)?\s*(.*)$/i);
      const origin = colorOrigin(ln.bg) || colorOrigin(ln.fg) || colorOrigin(cell.bg) || colorOrigin(cell.fg);
      if (!plannedTruck(col.truck)) continue;                    // not one of our three vans
      out.push({ day: col.day, truck: col.truck, crew: col.crew.slice(), name: m[1].trim(), bulk: !!m[2], invoiceNo: m[3], pulls: r[1] ? +r[1] : null,
        cases: r[2] ? +r[2] : null, status: (r[3] || "").trim().toLowerCase(), origin, caret: /^\s*\^/.test(m[4]) });
    }
  }); above = hdr; }
  // No colors (plain text, PDF): per truck block, "^" lines are MIP and the rest Flower; a block without "^" follows Brian's order,
  // MIP lines first, then a second pass of Flower lines (from the first store that shows up again).
  if (!out.some(x => x.origin) && out.length) {
    const blocks = new Map(); for (const x of out) { const k = x.day + "|" + x.truck; blocks.has(k) ? blocks.get(k).push(x) : blocks.set(k, [x]); }
    for (const [k, list] of blocks) {
      if (!k.split("|")[0] || !k.split("|")[1]) continue;      // undated / no truck: no order to go by
      if (list.some(x => x.caret)) { for (const x of list) x.origin = x.caret ? "FR" : "LV"; continue; }
      const seen = new Set(); let flower = false;
      for (const x of list) { const n = normName(x.name) + (x.bulk ? " bulk" : ""); if (seen.has(n)) flower = true; seen.add(n); x.origin = flower ? "LV" : "FR"; }
    }
    out.guessOrigin = true;
  }
  return out;
}
// v59: the transport Doc saved as a PDF. pages = the text pieces of each page in the PDF's own order ({ s, x, y }); Google Docs
// draws a table cell by cell, so a jump back up the page starts the next cell. Day-heading lines become a heading row, the cells
// after them a row under it (cell n = day n), like a copy from the Doc. A cell carries on over a page break when it lines up.
export function scheduleGrid(pages) {
  const lines = [];
  pages.forEach((items, pi) => { for (const it of items) {
    const s = String(it.s || ""); if (!s.trim()) continue;
    const L = lines[lines.length - 1];
    if (L && L.page === pi && Math.abs(L.y - it.y) <= 2) { L.t += (/\s$/.test(L.t) || /^\s/.test(s) ? "" : " ") + s; continue; }
    lines.push({ t: s, x: it.x, y: it.y, page: pi });
  } });
  const rows = []; let row = null, cell = null, prev = null;
  const newCell = L => { cell = { text: "", lines: [], multi: true, minX: L.x }; if (!row) { row = []; rows.push(row); } row.push(cell); };
  for (const L of lines) {
    const t = L.t.replace(/\s+/g, " ").trim(), heads = headingsOnly(t);
    if (heads && heads.length >= 2) { rows.push(heads.map(m => ({ text: m[0], lines: [{ text: m[0] }] }))); row = null; cell = null; prev = null; continue; }
    if (!cell || (prev && (L.page === prev.page ? L.y > prev.y + 4 : Math.abs(L.x - cell.minX) > 30 && !/^[A-Za-z ]{2,20}:/.test(t)))) newCell(L);
    cell.lines.push({ text: t }); cell.minX = Math.min(cell.minX, L.x); prev = L;
  }
  for (const r of rows) for (const c of r) { c.text = c.lines.map(l => l.text).join("\n"); delete c.minX; }
  return rows;
}
// v59: standing retail drops, shown on the Route Board and week sheet every week like on the transport Doc, even before the invoices
// exist: Monday White Widow, Wednesday Berry White, Friday White Widow (+ the bulk orders). Two lines per store: MIP, then Flower.
export const RETAIL_STORES = ["Seekonk", "Fall River AU", "New Bedford", "Fall River MED"];
export const RETAIL_DROPS = { 1: { truck: "WW" }, 3: { truck: "BW" }, 5: { truck: "WW", bulk: true } };
const FIXED_OFF = ["01-01", "07-04", "12-25"];   // no deliveries (the Doc says "No Deliveries"); other days off come from the sheet
export const isOffDay = (day, offDays) => FIXED_OFF.includes(String(day).slice(5)) || !!(offDays && offDays.has && offDays.has(day));
export function retailDrop(day, offDays) {
  const d = new Date(day + "T12:00"), r = RETAIL_DROPS[d.getDay()];
  if (!r || isOffDay(day, offDays)) return null;
  const lines = [];
  for (const origin of ["FR", "LV"]) for (const store of RETAIL_STORES) lines.push({ store, origin, bulk: false });
  if (r.bulk) for (const store of RETAIL_STORES) lines.push({ store, origin: "", bulk: true });
  return { truck: r.truck, lines };
}
// Which retail store a card is for ("Seekonk", "Fall River AU"…), from the sheet spelling or the store name; "" if none.
export function retailStoreOf(s) {
  const n = normName((s && (s.sheetName || s.name)) || "").replace(/\bbulk\b/g, "").replace(/\s+/g, " ").trim();
  return RETAIL_STORES.find(x => normName(x) === n) || "";
}
// Fill the template with that day's invoices: each retail invoice takes the first open line of its store (same MIP/Flower,
// bulk to bulk). Returns [{ store, origin, bulk, stop|null }] plus extra retail invoices that had no line.
export function fillRetail(tpl, stops) {
  const lines = tpl.lines.map(l => ({ ...l, stop: null })), extra = [];
  for (const s of stops) {
    const st = retailStoreOf(s); if (!st) continue;
    const hit = lines.find(l => !l.stop && l.store === st && l.bulk === !!s.bulk && (l.bulk || (l.origin || "FR") === (s.origin || "FR")))
      || lines.find(l => !l.stop && l.store === st && l.bulk === !!s.bulk);
    if (hit) hit.stop = s; else extra.push(s);
  }
  return { lines, extra };
}
export const normName = s => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

// "Did you mean …?" for a store name from the transport sheet that matches no buyer exactly.
// Scores each buyer on shared words in its name, Apex name and town (word starts count too: "Bud's" ~ "buds goods").
const STOPW = new Set(["the", "and", "of", "co", "llc", "inc", "dba", "cannabis", "company", "dispensary", "ma", "corp"]);
const words = s => normName(s).replace(/(\w)s\b/g, "$1").split(" ").filter(w => w && !STOPW.has(w));
// Name/Apex-name words count fully, town-only words half (so "Seekonk" prefers the store named Seekonk over any store in Seekonk).
// used: buyer keys that already have cards (stores we deliver to) get a small boost.
export function suggestBuyers(name, buyers, max = 5, used = null) {
  const q = words(name); if (!q.length) return [];
  const out = [];
  const near = (x, w) => w.has(x) ? 1 : [...w].some(y => (y.length > 2 && x.startsWith(y)) || (x.length > 2 && y.startsWith(x))) ? 0.6 : 0;
  for (const [k, b] of Object.entries(buyers || {})) {
    if (k.startsWith("_") || !b || !b.name) continue;
    const nw = new Set([...words(b.name), ...words(b.apexName)]), tw = new Set(words((String(b.address || "").split(",").slice(-2, -1)[0]) || ""));
    let hit = 0;
    for (const x of q) hit += Math.max(near(x, nw), near(x, tw) * 0.5);
    if (!hit) continue;
    const score = hit / q.length + hit / Math.max(words(b.name).length, 1) * 0.3 + (used && used.has(k) ? 0.15 : 0);
    out.push({ key: k, b, score });
  }
  return out.sort((x, y) => y.score - x.score).filter(x => x.score >= 0.5).slice(0, max);
}

// ---- Route planning (Route Board "Plan routes") ----
// Day per truck: leave Fall River at `start` after loading the FR invoices, drive to Lakeville and load the LV ones
// (only if the truck has any), deliver, drive back to Fall River by `backBy`. Drive time = straight miles × road × mph.
export const PLAN_DEFAULTS = { start: "06:00", backBy: "16:00", frBase: 15, frPerCase: 0.25, lvLoad: 15, stopBase: 10, stopPerCase: 0.3,
  stopMin: 15, stopMax: 60, mph: 35, road: 1.3, roadX: 1.15, defCases: 20, lv: { name: "Lakeville", lat: 41.8457, lng: -70.9495 } };
export const planCfg = c => ({ ...PLAN_DEFAULTS, ...(c || {}), lv: (c && c.lv && typeof c.lv.lat === "number") ? c.lv : PLAN_DEFAULTS.lv });
export const hhmm = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "")); return m ? +m[1] * 60 + +m[2] : null; };
export const clockOf = m => { m = Math.round(m); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
export function geoMiles(a, b) {
  const r = x => (x * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const q = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(q));
}
// ---- Real road drive times: free OSRM demo server (router.project-osrm.org), car times × roadX for a loaded van.
// Kept in memory and in this browser (localStorage "hs-road"). Without them (offline, server down): straight miles × road ÷ mph.
const ROAD = new Map(); let roadReady = false;
const pk = p => (+p.lat).toFixed(4) + "," + (+p.lng).toFixed(4);
const okPt = p => p && typeof p.lat === "number" && typeof p.lng === "number";
function roadInit() { if (roadReady) return; roadReady = true; try { const o = JSON.parse(localStorage.getItem("hs-road") || "{}"); for (const k in o) ROAD.set(k, o[k]); } catch (e) {} }
function roadSave() { try { const e = [...ROAD.entries()].slice(-30000); localStorage.setItem("hs-road", JSON.stringify(Object.fromEntries(e))); } catch (e) {} }
const roadGet = (a, b) => { roadInit(); return okPt(a) && okPt(b) ? ROAD.get(pk(a) + ">" + pk(b)) : null; };   // [minutes, miles]
export const roadMin = (a, b) => { if (pk(a) === pk(b)) return 0; const v = roadGet(a, b); return v ? v[0] : null; };
export const roadMi = (a, b) => { if (pk(a) === pk(b)) return 0; const v = roadGet(a, b); return v ? v[1] : null; };
const uniqPts = pts => { const m = new Map(); for (const p of pts) if (okPt(p)) m.set(pk(p), p); return [...m.values()]; };
export const roadMissing = pts => { const P = uniqPts(pts); return P.some(a => P.some(b => a !== b && roadMin(a, b) == null)); };
// Fetches every missing pair among pts (50 × 50 per request, 1 request a second). Resolves true when all pairs are known.
export async function loadRoadTimes(pts) {
  const P = uniqPts(pts), N = 50; roadInit();
  if (P.length < 2) return true;
  let first = true;
  for (let i = 0; i < P.length; i += N) for (let j = 0; j < P.length; j += N) {
    const A = P.slice(i, i + N), B = P.slice(j, j + N);
    if (!A.some(a => B.some(b => a !== b && roadMin(a, b) == null))) continue;
    if (!first) await new Promise(r => setTimeout(r, 1100)); first = false;
    const all = [...A, ...B], url = "https://router.project-osrm.org/table/v1/driving/" + all.map(p => `${(+p.lng).toFixed(5)},${(+p.lat).toFixed(5)}`).join(";")
      + "?sources=" + A.map((_, k) => k).join(";") + "&destinations=" + B.map((_, k) => A.length + k).join(";") + "&annotations=duration,distance";
    const r = await fetch(url); if (!r.ok) throw new Error("road times " + r.status);
    const j2 = await r.json(); if (j2.code !== "Ok") throw new Error("road times " + j2.code);
    A.forEach((a, x) => B.forEach((b, y) => { const d = j2.durations[x][y], m = j2.distances ? j2.distances[x][y] : null;
      if (d != null) ROAD.set(pk(a) + ">" + pk(b), [Math.round(d / 6) / 10, m != null ? Math.round(m / 160.934) / 10 : null]); }));
  }
  roadSave();
  return !roadMissing(P);
}
// Turn-by-turn for one leg list [start, ...stops, end] (OSRM /route with steps). Used by the route sheet.
export async function roadRoute(pts) {
  const P = pts.filter(okPt); if (P.length < 2) return null;
  const url = "https://router.project-osrm.org/route/v1/driving/" + P.map(p => `${(+p.lng).toFixed(5)},${(+p.lat).toFixed(5)}`).join(";") + "?overview=full&geometries=geojson&steps=true";
  const r = await fetch(url); if (!r.ok) throw new Error("directions " + r.status);
  const j = await r.json(); if (j.code !== "Ok" || !j.routes || !j.routes[0]) throw new Error("directions " + j.code);
  return j.routes[0];
}

// ---- Route sheet helpers (v50) ----
// One OSRM step -> "Turn right onto Route 24 (0.4 mi)". Arrive steps return "" (the leg heading says where you are).
const ORD = n => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || "th");
export function fmtDist(m) { const mi = (+m || 0) / 1609.34; return mi < 0.1 ? Math.round(mi * 5280 / 50) * 50 + " ft" : (mi < 10 ? mi.toFixed(1) : Math.round(mi)) + " mi"; }
export function fmtStep(st) {
  const m = (st && st.maneuver) || {}, type = m.type || "", mod = m.modifier || "", road = st.ref && st.name ? `${st.name} (${st.ref})` : st.name || st.ref || "";
  const onto = road ? " onto " + road : "", dir = mod === "straight" ? "straight" : mod.replace("slight ", "slight ").replace("sharp ", "sharp ");
  let t;
  switch (type) {
    case "arrive": return "";
    case "depart": t = "Head out" + (road ? " on " + road : ""); break;
    case "turn": t = mod === "uturn" ? "Make a U-turn" + onto : `Turn ${dir}${onto}`; break;
    case "new name": t = "Continue" + onto; break;
    case "continue": t = (mod && mod !== "straight" ? `Keep ${dir}` : "Continue straight") + onto; break;
    case "merge": t = "Merge" + (mod && mod !== "straight" ? " " + dir : "") + onto; break;
    case "on ramp": t = `Take the ramp${mod && mod !== "straight" ? " on the " + dir.replace("slight ", "") : ""}` + (st.destinations ? ` toward ${st.destinations}` : onto); break;
    case "off ramp": t = (st.exits ? "Take exit " + st.exits : "Take the exit") + (st.destinations ? ` toward ${st.destinations}` : onto); break;
    case "fork": t = `Keep ${dir.replace("slight ", "") || "straight"} at the fork` + onto; break;
    case "end of road": t = `At the end of the road, turn ${dir}${onto}`; break;
    case "roundabout": case "rotary": case "roundabout turn": t = `At the rotary, take the ${ORD(m.exit || 1)} exit${onto}`; break;
    case "exit roundabout": case "exit rotary": t = "Leave the rotary" + onto; break;
    default: t = (mod ? `Go ${dir}` : "Continue") + onto;
  }
  return st.distance > 30 ? `${t} (${fmtDist(st.distance)})` : t;
}
const xesc = t => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// pts: [{ lat, lng, name, desc }] in order; line: [[lng, lat], ...] (OSRM geojson) or null.
export function gpxOf(title, pts, line) {
  const w = pts.filter(okPt).map(p => `<wpt lat="${p.lat}" lon="${p.lng}"><name>${xesc(p.name)}</name>${p.desc ? `<desc>${xesc(p.desc)}</desc>` : ""}</wpt>`).join("\n");
  const r = `<rte><name>${xesc(title)}</name>\n` + pts.filter(okPt).map(p => `<rtept lat="${p.lat}" lon="${p.lng}"><name>${xesc(p.name)}</name></rtept>`).join("\n") + "\n</rte>";
  const t = line && line.length > 1 ? `<trk><name>${xesc(title)} (road)</name><trkseg>\n` + line.map(c => `<trkpt lat="${c[1]}" lon="${c[0]}"/>`).join("\n") + "\n</trkseg></trk>" : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="handscan" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${xesc(title)}</name></metadata>\n${w}\n${r}\n${t}\n</gpx>\n`;
}
export function kmlOf(title, pts, line) {
  const pm = pts.filter(okPt).map(p => `<Placemark><name>${xesc(p.name)}</name>${p.desc ? `<description>${xesc(p.desc)}</description>` : ""}<Point><coordinates>${p.lng},${p.lat}</coordinates></Point></Placemark>`).join("\n");
  const coords = (line && line.length > 1 ? line : pts.filter(okPt).map(p => [p.lng, p.lat])).map(c => c[0] + "," + c[1]).join(" ");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xesc(title)}</name>\n<Style id="r"><LineStyle><color>ff4a6117</color><width>4</width></LineStyle></Style>\n${pm}\n<Placemark><name>${xesc(title)} route</name><styleUrl>#r</styleUrl><LineString><tessellate>1</tessellate><coordinates>${coords}</coordinates></LineString></Placemark>\n</Document></kml>\n`;
}

// stops: [{ lat, lng, cases, origin: "FR"|"LV", winFrom, winTo, parts?: [{ cases, origin }] }] in delivery order. Times are minutes after midnight.
// road: true when every leg used real road times.
export function routeTimes(stops, start, cfg) {
  let road = true;
  const c = planCfg(cfg), drive = (a, b) => { const m = roadMin(a, b); if (m != null) return m * c.roadX; road = false; return (geoMiles(a, b) * c.road / c.mph) * 60; }, cs = s => (s.cases == null || s.cases === "" ? c.defCases : +s.cases);
  const parts = s => s.parts || [s], all = stops.flatMap(parts);   // a combined stop (FR + LV invoices) carries parts
  const fr = all.filter(s => s.origin !== "LV"), lv = all.filter(s => s.origin === "LV");
  let t = hhmm(c.start) ?? 360, pos = start; const late = [], eta = [], wait = [];
  t += fr.length ? c.frBase + c.frPerCase * fr.reduce((n, s) => n + cs(s), 0) : 0;
  const leaveFR = t, lvAt = lv.length ? t + drive(start, c.lv) : null;
  if (lv.length) { t = lvAt + c.lvLoad; pos = c.lv; }
  for (const s of stops) {
    t += drive(pos, s);
    const from = hhmm(s.winFrom), to = hhmm(s.winTo);
    const t1 = t; if (from != null && t < from) t = from;
    const bf = hhmm(s.brkFrom), bt = hhmm(s.brkTo); if (bf != null && bt != null && t >= bf && t < bt) t = bt;   // store's break (lunch)
    wait.push(t - t1);
    eta.push(t); late.push(to != null && t > to);
    t += Math.min(c.stopMax, Math.max(c.stopMin, c.stopBase + c.stopPerCase * parts(s).reduce((n, p) => n + cs(p), 0))); pos = s;
  }
  const back = stops.length ? t + drive(pos, start) : hhmm(c.start) ?? 360, backBy = hhmm(c.backBy) ?? 1440;
  return { eta, late, wait, leaveFR, lvAt, leaveLV: lv.length ? lvAt + c.lvLoad : null, back, over: back > backBy, ok: !late.some(Boolean) && back <= backBy, road };
}
// Puts stops on days and trucks. routes: [{ day, truck, crew: [names], stops: [fixed stops, in order] }].
// pool: [{ id, lat, lng, cases, origin, winFrom, winTo, recvDays, noDrivers, retail, day? (only that day) }].
// v58: split by area first (sweep around Fall River, one seed per van needed), then cheapest insertion with a cost for
// starting another van and for long days, then move stops between vans while it gets better, then 2-opt per van.
export function planRoutes(routes, pool, start, cfg) {
  const c = planCfg(cfg), R = routes.map(r => ({ ...r, stops: r.stops.slice() })), cost = st => routeTimes(st, start, c);
  const okTruck = (r, s) => s.retail !== false || !RETAIL_ONLY.includes(String(r.truck).toUpperCase());
  const fits = (r, s) => (!s.day || s.day === r.day) && receivesOn(s, r.day) && okTruck(r, s) && !barredDrivers(s, r.crew).length;
  const unplaced = [], has = s => typeof s.lat === "number" && typeof s.lng === "number";
  const todo = pool.filter(s => { if (!has(s)) { unplaced.push({ s, why: "No map location yet (add the address)" }); return false; } return true; });
  const t0 = hhmm(c.start) ?? 360, soft = (hhmm(c.backBy) ?? 960) - 60, OPEN = 30;
  const fixedN = new Map(R.map(r => [r, r.stops.length]));
  // what a van's day "costs": its minutes, growing faster as the day gets long (so long days get split), + a small fee for using a van, + double past an hour before back-by
  const dayCost = (r, st) => { if (!st.length) return 0; const t = cost(st); if (!t.ok) return Infinity; const dur = t.back - t0; return dur + 0.002 * dur * dur + (fixedN.get(r) ? 0 : OPEN) + 2 * Math.max(0, t.back - soft); };
  const opts = s => R.filter(r => fits(r, s)).length, far = s => geoMiles(start, s);
  const work = s => Math.min(c.stopMax, Math.max(c.stopMin, c.stopBase + c.stopPerCase * (s.parts || [s]).reduce((n, p) => n + (p.cases == null || p.cases === "" ? c.defCases : +p.cases), 0))) + 30;
  // 1. seeds: how many vans the work needs, split the stops by direction from Fall River, seed each slice with its farthest stop
  const empty = R.filter(r => !r.stops.length), cap = ((hhmm(c.backBy) ?? 960) - t0 - 90) * 0.55;
  let k = Math.min(empty.length, Math.max(0, Math.ceil(todo.reduce((n, s) => n + work(s), 0) / cap) - (R.length - empty.length)));
  if (!k && todo.length && R.length === empty.length) k = 1;
  const bear = s => Math.atan2(s.lng - start.lng, s.lat - start.lat), seeded = new Set();
  if (k > 0) {
    const sw = todo.slice().sort((a, b) => bear(a) - bear(b)), tot = sw.reduce((n, s) => n + work(s), 0); let acc = 0; const slices = Array.from({ length: k }, () => []);
    for (const s of sw) { slices[Math.min(k - 1, Math.floor(acc / (tot / k)))].push(s); acc += work(s); }
    for (const sl of slices) {
      for (const s of sl.slice().sort((a, b) => far(b) - far(a))) {
        const r = empty.filter(r => !r.stops.length && fits(r, s)).sort((x, y) => x.day < y.day ? -1 : x.day > y.day ? 1 : 0)[0];
        if (r && cost([s]).ok) { r.stops = [s]; seeded.add(s); break; }
      }
    }
  }
  // 2. cheapest insertion, hardest stops first
  const bestSpot = (s, skip) => {
    let best = null;
    for (const r of R) {
      if (r === skip || !fits(r, s)) continue;
      const base = dayCost(r, r.stops);
      for (let i = 0; i <= r.stops.length; i++) {
        const st = [...r.stops.slice(0, i), s, ...r.stops.slice(i)], d = dayCost(r, st) - base;
        if (d < Infinity && (!best || d < best.d)) best = { r, st, d };
      }
    }
    return best;
  };
  const rest = todo.filter(s => !seeded.has(s)).sort((a, b) => opts(a) - opts(b) || (!!(b.winTo || b.winFrom) - !!(a.winTo || a.winFrom)) || far(b) - far(a));
  for (const s of rest) {
    const best = bestSpot(s);
    if (best) { best.r.stops = best.st; continue; }
    const why = !R.some(r => (!s.day || s.day === r.day)) ? "Its day isn't being planned"
      : !R.some(r => (!s.day || s.day === r.day) && receivesOn(s, r.day)) ? "Doesn't take deliveries on the days picked"
      : !R.some(r => (!s.day || s.day === r.day) && receivesOn(s, r.day) && okTruck(r, s)) ? "Wholesale/bulk stop, and only White Widow (retail only) runs on its days"
      : !R.some(r => fits(r, s)) ? "Every truck has a driver this store asked not to get"
      : (s.winFrom || s.winTo) ? "Can't make its delivery window, or the trucks would be back too late" : "Trucks are full (would be back too late)";
    unplaced.push({ s, why });
  }
  // 3. move single planned stops to another van while the total gets cheaper (fixed cards stay put)
  const mine = new Set(todo);
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const r of R) for (const s of r.stops.slice()) {
      if (!mine.has(s)) continue;
      const without = r.stops.filter(x => x !== s), save = dayCost(r, r.stops) - dayCost(r, without), b = bestSpot(s, r);
      if (b && b.d < save - 1) { r.stops = without; b.r.stops = b.st; moved = true; }
    }
    if (!moved) break;
  }
  for (const r of R) {               // 2-opt: shorter day, windows still kept
    let cur = cost(r.stops), improved = r.stops.length > 2;
    while (improved) {
      improved = false;
      for (let i = 0; i < r.stops.length - 1 && !improved; i++) for (let j = i + 1; j < r.stops.length; j++) {
        const st = [...r.stops.slice(0, i), ...r.stops.slice(i, j + 1).reverse(), ...r.stops.slice(j + 1)], t = cost(st);
        if (t.ok && t.back < cur.back - 0.5) { r.stops = st; cur = t; improved = true; break; }
      }
    }
    r.times = cost(r.stops);
  }
  return { routes: R, unplaced };
}

// ---- Apex "Receiving" notes -> store preferences (best effort; only fills empty fields, marked prefSrc "apex") ----
// Reads free text like "📅Receiving Window: Tues thru Thurs 9am - 3pm ... Call Security 15 minutes before arrival".
const DAYW = [["sun", 0], ["mon", 1], ["tue", 2], ["wed", 3], ["thu", 4], ["fri", 5], ["sat", 6]];
function dayOf(w) {
  w = w.toLowerCase().replace(/\./g, "");
  if (/^(m|mo)$/.test(w)) return 1; if (/^(tu|t)$/.test(w)) return 2; if (/^w$/.test(w)) return 3; if (/^(th|r)$/.test(w)) return 4; if (/^f$/.test(w)) return 5;
  for (const [k, n] of DAYW) if (w.startsWith(k)) return n;
  return null;
}
const DAYTOK = "(?:mon(?:day)?s?|tue(?:s(?:day)?)?s?|wed(?:nesday)?s?|thu(?:r(?:s(?:day)?)?)?s?|fri(?:day)?s?|sat(?:urday)?s?|sun(?:day)?s?|m|tu|w|th|f)\\.?";
function parseDays(t) {
  const no = new Set();
  for (const m of t.matchAll(new RegExp(`\\b(?:no(?: deliver(?:y|ies)(?: on)?)?|not on|avoid(?:s)?(?: deliveries on)?|closed(?: on)?)\\s+(${DAYTOK})\\b`, "gi"))) { const d = dayOf(m[1]); if (d != null) no.add(d); }
  const R = new RegExp(`\\b(${DAYTOK})\\s*(?:-|–|—|thru|through|to)\\s*(${DAYTOK})\\b`, "i");
  let m = t.match(R), days = null;
  if (m) {
    const a = dayOf(m[1]), b = dayOf(m[2]);
    if (a != null && b != null && a <= b) { days = []; for (let d = a; d <= b; d++) days.push(d); }
  }
  if (!days) {   // a list of full day names: "Mondays and Wednesdays", "Wednesday or Thursday", "Mon - Wed + FRI"
    const L = [...t.matchAll(/\b(mon|tues?|wed(?:nes)?|thurs?|fri|satur|sun)(?:day)?s?\b/gi)].map(x => dayOf(x[1])).filter(d => d != null && !no.has(d));
    if (L.length >= 1 && (/day/i.test(t) || new Set(L).size >= 2)) days = [...new Set(L)].sort();
  } else {
    for (const x of t.matchAll(/\+\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*/gi)) { const d = dayOf(x[1]); if (d != null && !days.includes(d)) days.push(d); }
  }
  if (days) days = days.filter(d => !no.has(d)).sort();
  return days && days.length && days.length < 7 ? days : null;
}
const hm = (h, m, ap, other) => {
  h = +h; m = +(m || 0); ap = (ap || "").toLowerCase();
  if (!ap) ap = other && h > +other.h && other.ap === "pm" && h < 12 ? "am" : h === 12 || h <= 6 ? "pm" : "am";
  if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
  return h >= 6 && h <= 21 && m < 60 && m % 5 === 0 ? String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") : null;
};
function parseTimes(t) {
  const T = "(\\d{1,2})(?::?(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.|a(?![a-z])|p(?![a-z]))?";
  const R = new RegExp(`(?<![\\d/$.])${T}\\s*(?:-|–|—|to|until|till)\\s*${T}(?![\\d/%])`, "gi");
  const got = [];
  for (const m of t.matchAll(R)) {
    const a = { h: m[1], m: m[2], ap: (m[3] || "").replace(/\./g, "").replace(/^(a|p)$/, "$1m") }, b = { h: m[4], m: m[5], ap: (m[6] || "").replace(/\./g, "").replace(/^(a|p)$/, "$1m") };
    if (!a.ap && !b.ap && !/hour|window|time|receiv|deliver|intake|between|prefer|any ?day|\b(mon|tue|wed|thu|fri)[a-z]*\b[\s:]*$/i.test(t.slice(Math.max(0, m.index - 60), m.index))) continue;
    if (a.m && a.m.length === 2 && !m[0].includes(":") && +a.h > 12) continue;   // phone numbers etc.
    let to = hm(b.h, b.m, b.ap), from = hm(a.h, a.m, a.ap, { h: b.h, ap: b.ap || (to && +to.slice(0, 2) >= 12 ? "pm" : "am") });
    if (from && to && to < from && !b.ap) to = hm(+b.h + 12 > 21 ? b.h : b.h, b.m, "pm");
    if (from && to && to > from) got.push({ winFrom: from, winTo: to, at: m.index, end: m.index + m[0].length });
  }
  if (got.length) {
    const w = { winFrom: got[0].winFrom, winTo: got[0].winTo }, g2 = got[1], gap = g2 ? hhmm(g2.winFrom) - hhmm(w.winTo) : 0;
    // "9am-12pm; 1pm-4pm" or "9-4 (cannot arrive between 12pm-1pm)": one window with a break
    const brkWord = g2 && /(cannot|can't|no|not)\s+(arrive|deliver|receiv)|lunch|closed/i.test(t.slice(got[0].end, g2.at + 5));
    if (g2 && brkWord && g2.winFrom > w.winFrom && g2.winTo < w.winTo) { w.brkFrom = g2.winFrom; w.brkTo = g2.winTo; }
    else if (g2 && gap > 0 && gap <= 120 && t.slice(got[0].end, g2.at).length < 40) { w.brkFrom = w.winTo; w.brkTo = g2.winFrom; w.winTo = g2.winTo; }
    return w;
  }
  const af = t.match(/\bafter\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (af && /hour|window|receiv|deliver/i.test(t)) { const f = hm(af[1], af[2], af[3]); if (f) return { winFrom: f, winTo: "" }; }
  const bf = t.match(/\b(?:before|by|cut ?off(?: time)?(?: =|:)?)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|noon)\b/i);
  if (bf && /receiv|deliver/i.test(t)) { const to = /noon/i.test(bf[3]) ? "12:00" : hm(bf[1], bf[2], bf[3]); if (to) return { winFrom: "", winTo: to }; }
  if (/before noon/i.test(t)) return { winFrom: "", winTo: "12:00" };
  return null;
}
// town: the store's own town. Notes often list several locations of one company ("Receiving - Worcester: … Receiving - Hudson: …");
// only the part about this store's town is read. towns: every town name the board knows (to spot where sections start).
export function pickSection(text, town, towns) { return sectionOf(text, town, towns).text; }
// mode: "all" (one location, or no towns known), "mine" (this store's own section), "other" (only other locations: general part only)
export function sectionOf(text, town, towns) {
  const t = String(text || ""), me = String(town || "").trim().toLowerCase();
  const names = [...new Set((towns || []).map(x => String(x || "").trim().toLowerCase()).filter(x => x.length > 2))];
  if (!names.length) return { text: t, mode: "all" };
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), hits = [];
  const re = new RegExp("\\b(" + names.sort((a, b) => b.length - a.length).map(esc).join("|") + ")\\b", "gi");
  for (const m of t.matchAll(re)) {
    // only a heading starts a section: "Worcester:", "Receiving - Hudson", "LOWELL RETAIL", "Dudley/Taunton/Lynn", start of a line part
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 12), before = t.slice(Math.max(0, m.index - 16), m.index);
    const head = /^\s*(?:[:\/|&,]|[-–—]\s*[A-Z]|(?:receiv|store|location|retail|deliver|intake|is\b|hours))/i.test(after) && !/^\s*-\s*,/.test(after)
      || /(?:receiving|location|store|hours)\s*[-–—:]?\s*$/i.test(before) || /(?:^|[¦|\/]\s*)$/.test(before) || (m[0] === m[0].toUpperCase() && m[0].length > 3);
    if (head) hits.push({ at: m.index, town: m[1].toLowerCase() });
  }
  const set = new Set(hits.map(x => x.town));
  if (!hits.length || (set.size === 1 && (!me || set.has(me)))) return { text: t, mode: "all" };
  const mine = hits.filter(x => x.town === me);
  if (!mine.length) return { text: t.slice(0, hits[0].at), mode: "other" };   // other locations only: keep the general part before them
  // towns written together ("Dudley/Taunton/Lynn:") share one section: it runs until a town outside that group
  let out = t.slice(0, hits[0].at);
  for (const h0 of mine) {
    const grp = new Set([me]); let i = hits.indexOf(h0);
    for (let j = i - 1; j >= 0 && /^\s*(?:[\/,&+]|and)\s*$/i.test(t.slice(hits[j].at + hits[j].town.length, hits[j + 1].at)); j--) grp.add(hits[j].town);
    for (let j = i + 1; j < hits.length && /^\s*(?:[\/,&+]|and)\s*$/i.test(t.slice(hits[j - 1].at + hits[j - 1].town.length, hits[j].at)); j++) grp.add(hits[j].town);
    const nx = hits.find(x => x.at > h0.at && !grp.has(x.town)); out += " " + t.slice(h0.at, nx ? nx.at : t.length);
  }
  return { text: out, mode: "mine" };
}
export function parseRecv(text, town, towns) {
  const sec = sectionOf(String(text || "").replace(/\s+/g, " "), town, towns), t = sec.text;
  const out = {};
  const days = parseDays(t); if (days) out.recvDays = days;
  const w = parseTimes(t); if (w) Object.assign(out, w);
  const c = t.match(/(\d{1,3})\s*(?:-\s*)?(?:min(?:ute)?s?|mins?)\.?\s*(?:prior|before|ahead|out|in advance|notice|away|beforehand)/i) || t.match(/call\w*[^.]{0,40}?(\d{1,3})\s*min/i);
  if (c && +c[1] >= 5 && +c[1] <= 120) out.callAhead = +c[1];
  const me = t.match(/last (two|2|three|3|one|1)(?:\s*\(\d\))? (?:business )?days? of (?:the|each) month/i);
  if (me) out.noMonthEnd = { one: 1, two: 2, three: 3 }[me[1].toLowerCase()] || +me[1];
  const ap = [], nt = t.match(/(\d{1,3})\s*(?:-\s*)?(?:hours?|hrs?)\s*(?:notice|in advance|before|prior|advance notice)/i);
  if (/appointment|calendly|portal|book(?:ed|ing)? (?:in|through|a slot)|check portal|must (?:be )?schedul/i.test(t)) ap.push(/calendly/i.test(t) ? "Book in Calendly" : /portal/i.test(t) ? "Book in their portal" : "Appointment only");
  if (nt && +nt[1] >= 12 && +nt[1] <= 168) ap.push(nt[1] + " h notice");
  if (ap.length) out.appt = ap.join(" · ");
  if (sec.mode === "other") Object.defineProperty(out, "otherOnly", { value: true });   // not in JSON: the caller keeps old hours and flags the store
  return out;
}
