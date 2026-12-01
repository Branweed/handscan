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
  return f && t ? `${f}–${t}` : f ? `after ${f}` : t ? `before ${t}` : "";
}
export const recvDaysText = b => {
  const d = ((b && b.recvDays) || []).slice().sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7));
  return d.length && d.length < 7 ? d.map(x => DAY_SHORT[x]).join(", ") : "";
};
// Does the store take deliveries on this date ("YYYY-MM-DD")? true when no days are set.
export function receivesOn(b, isoDay) {
  const d = (b && b.recvDays) || [];
  if (!d.length || !isoDay) return true;
  const [y, m, dd] = isoDay.split("-").map(Number);
  return d.includes(new Date(y, m - 1, dd).getDay());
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
const INV = /^(.+?)\s+(?:(bulk)\s+)?#?(\d{5})\s+pull\s+(\d+)\s*x\b\s*(?:(\d+)\b)?\s*(?:cases?\b)?\s*(.*)$/i;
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
// Clipboard -> grid. Google Sheets puts an HTML table on the clipboard (keeps colors); plain text is tab-separated.
export function sheetGrid(text, html) {
  if (html && /<t[dh][\s>]/i.test(html) && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(html, "text/html"), rows = [];
    for (const tr of doc.querySelectorAll("tr")) {
      const row = [];
      for (const td of tr.querySelectorAll("td,th")) {
        const st = el => (el && el.getAttribute && el.getAttribute("style")) || "";
        const pick = (re, ...els) => { for (const el of els) { const m = st(el).match(re); if (m) return m[1]; } return ""; };
        const inner = td.querySelector("span,font,div");
        td.querySelectorAll("br").forEach(br => br.replaceWith("\n"));
        const cell = { text: td.textContent || "", bg: pick(/background(?:-color)?\s*:\s*([^;]+)/i, td, inner) || td.getAttribute("bgcolor") || "",
          fg: pick(/(?:^|;)\s*color\s*:\s*([^;]+)/i, inner, td) || (td.querySelector("font") || {}).color || "" };
        row.push(cell);
        for (let k = 1; k < (+td.getAttribute("colspan") || 1); k++) row.push({ text: "", bg: "", fg: "" });
      }
      rows.push(row);
    }
    if (rows.length) return rows;
  }
  return String(text || "").replace(/\r/g, "").split("\n").map(l => l.split("\t").map(t => ({ text: t.replace(/^"|"$/g, ""), bg: "", fg: "" })));
}
export function parseSheet(grid, year = new Date().getFullYear()) {
  const cols = [], out = [];
  const colOf = c => (cols[c] ||= { day: "", truck: "", crew: [] });
  for (const row of grid) row.forEach((cell, c) => {
    const col = colOf(c), origin = colorOrigin(cell.bg) || colorOrigin(cell.fg);
    for (const raw of String(cell.text || "").split(/\n/)) {
      const t = raw.replace(/\s+/g, " ").trim(); if (!t) continue;
      let m = t.match(DOW);
      if (m && t.replace(DOW, "").trim().length < 3) { const y = m[4] ? (m[4].length === 2 ? "20" + m[4] : m[4]) : String(year);
        col.day = `${y}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`; col.truck = ""; col.crew = []; continue; }
      m = t.match(/^([A-Za-z][A-Za-z0-9 ]{1,20}?)\s*:\s*(.*)$/);
      if (m) { const k = m[1].trim().toLowerCase(), code = SHEET_TRUCKS[k] || (/^[a-z]{1,3}\d{1,4}$/i.test(m[1].trim()) ? m[1].trim().toUpperCase() : "");
        if (code) { col.truck = code; col.crew = m[2].split(/\s*(?:,|&|\/|\band\b)\s*/i).map(x => x.trim()).filter(Boolean); continue; } }
      m = t.match(INV);
      if (!m) continue;                                           // notes, placeholders without an invoice #
      out.push({ day: col.day, truck: col.truck, crew: col.crew.slice(), name: m[1].trim(), bulk: !!m[2], invoiceNo: m[3], pulls: +m[4],
        cases: m[5] ? +m[5] : null, status: (m[6] || "").trim().toLowerCase(), origin });
    }
  });
  return out;
}
export const normName = s => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
