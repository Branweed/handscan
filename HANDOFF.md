# handscan — hand-off for a new chat

Paste this into a new chat (or say "continue handscan, read HANDOFF.md"). Claude updates this file at the end of each work session.
Repo is public: no passwords, driver names or employee IDs here.

## Live
- Driver app: https://branweed.github.io/handscan/
- Office: https://branweed.github.io/handscan/admin.html (on a phone it opens only from the Office / Admin button)
- Code: github.com/Branweed/handscan, GitHub Pages from `main`. A new session may need `add_repo` (push access) first. A claude.ai chat without push access clones the public repo and hands back the changed files (zip) for Brandon to upload on GitHub.
- Firebase project `handscan-72136` (free Spark): Email/Password + Anonymous sign-in, Firestore. Rules come from `firestore.rules` and must be pasted into the console and published (console matches repo as of Oct 28 — includes Route Board `buyers`/`routeStops`; Claude can publish them via Chrome by setting the CodeMirror editor).
- How-to doc (current as of Nov 1: adds Navigate, driver notes, Route Board office section, Upload using the plan, ✓ Sent / Mark not sent, offline + glare scanning tips): https://claude.ai/code/artifact/475dd7ec-e6aa-433c-b4e6-467191b693a6 — edit it with the Claude Docs connector, not a publish

## How it works
- Drivers: pick name from dropdown, tap a truck. No PINs. Phones sign in invisibly (Anonymous). Anyone with the link can see runs (accepted).
- Office upload: a truck's MA Metrc manifest PDFs + Apex WTI PDFs together → review → Send to truck. One stop per customer; Fall River (MP281319, FR) and Lakeville (MC282112, LV) sets merge, boxes labelled FR/LV.
- WTI check: every tag checked against the manifest; quantity check divides weight by unit size in the item name (multi-packs too).
- Review page: "WTI check" column per package (✓ Match with WTI # and qty, or ✗ Off / Check with the reason), "X of Y match the WTI" per stop and overall, "Show only problems" toggle. Warnings include item names. The check isn't saved with the run.
- Stop screen (v33): "🧭 Navigate" opens Google Maps directions (office-fixed pin if there is one, else the address); the buyer's driver note shows as a 📝 banner (and on the run list).
- Load check at the dock (Done loading; office sees X of Y loaded). Delivery scans: Match / Wrong stop / Not on manifest / Already scanned. Offline scanning, syncs later, CSV export.
- Office → Trucks & phones: Drivers (add/remove/add back; new names on an uploaded manifest are added as soon as the files are read, and the review page says who), Trucks (add/edit/remove, removed copies in `trucks/_removed`), Office admins (add/remove/change password).

## Route Board (routes.html)
- Office page for Brian, linked from the Office tabs ("Route Board"). Same admin sign-in; not a phone page.
- Add invoices: Apex invoice PDFs (read by `parseManifestFile`, then `readInvoice` in routes.html for Buyer/Ship To/License/Invoice #/Delivery date), pasted email text, .eml, or by hand. Review before adding.
- **Only three vans are planned** (v42): W99, Berry White (BW), White Widow (WW) = `OUR_VANS` in shared.js. Sheet lines under any other truck (MMM, YGP…) are skipped; other trucks never show in truck lists, Plan routes or the board (demo mode also allows T1/T2).
- Removing (v44): ✕ on each card (click, then "Remove?" within 3 s; none on sent cards). "Remove a paste" (board header) lists sheet pastes by time (`pasteId`/`pasteAt` saved on new pasted cards; older pasted cards = "Earlier pastes", found by having a `bulk` field) and removes all unsent cards of one. Test `tests/s_remove.js`.
- Undo + Remove all (v45): `remember(label, cards)` snapshots cards before ✕, Remove a paste, Remove all, editor Remove/Save, drag to a day, ▲▼/Suggest order, truck assign, Use this plan; "↶ Undo <what>" button (board bar + green banner) or Ctrl+Z restores them via `restoreRouteStop` (setDoc, same id), last 20, this tab only (lost on reload). "Remove all" (board bar): this week + Unscheduled, or every week; sent cards stay. Sheet-paste adds aren't undoable. Test `tests/s_undo.js`.
- Combined stops (v46): invoices with the same `buyerKey` + day + truck (`visitKey`, `visits()` in routes.html) show as ONE card / day-view stop / map pin / planner stop, with a line per invoice (FR/LV, invoice #, cases; click a line to edit that invoice) and "N cases total". Data stays one `routeStops` doc per invoice. Drag, ✕, ▲▼, Suggest order, Plan routes move/remove the whole group. Planner stop = `visitStop(g)` with `ids` + `parts` [{cases, origin}]; `routeTimes` sums parts for FR loading, Lakeville stop and stop time. Test `tests/s_combine.js`.
- **White Widow (v47)**: retail drops only, runs Mon (instead of W99) and Fri (instead of Berry White). shared.js `VAN_DAYS` {W99 Tue–Fri, BW Mon–Thu, WW Mon+Fri} sets the Plan routes grid defaults (still tickable by hand); `RETAIL_ONLY`/`isRetail` (not bulk, not an MP/MC… license) keep wholesale stops off WW in `planRoutes` ("Didn't fit" reason says so). Manual drags onto WW aren't checked yet.
- Week board: Unscheduled + Mon–Fri. **No weekend deliveries ever** (v41): no Sat/Sun column or receiving-day boxes; `recvDaysText`/`receivesOn` ignore Sat/Sun (Apex data may still hold them); drag cards to days. A card dropped on a one-truck day joins that truck.
- Day view: per-truck tabs, stop list with ▲▼, Suggest stop order (nearest + 2-opt, straight-line), Open in Google Maps (9 waypoints per link, splits into parts), Copy stop list, OpenStreetMap map via Leaflet (jsdelivr), drag a pin to fix a location.
- Addresses are looked up with OpenStreetMap Nominatim (1/s, saved on the buyer; ", MA" added; falls back to the town).
- Firestore (office-only rules): `buyers/{license}` { name, license, address, lat, lng, geo, notes (office), driverNote }, `buyers/_start` (where trucks leave from), `routeStops/{id}` { buyerKey, name, license, address, invoiceNo, day, truck, order }. Watches the last 90 days.
- Upload uses the plan (v33, `applyPlan` in admin.html): stops matched by WTI/invoice # (any day, leading zeros ignored), else license on the delivery date. Stops sorted by the plan's truck and order, unmatched last. The truck is pre-picked from the plan only if the manifest has none; if they differ, the review says so with a "Use W12" button. It also lists stops on another truck and planned stops missing from the files. Each stop gets the buyer's `driverNote` (editable on review) and the pin if fixed by hand (`lat`/`lng`); office `notes` never go on a run. `buyerKey` now lives in shared.js.
- Sent flag (v34): Send to truck marks the matched `routeStops` with `sentRunId`, `sentTruck`, `sentDate`, `sentAt` (`markPlanSent`); deleting the run clears them (`clearPlanSent`). Route Board cards and day list show "✓ Sent on W99"; the edit dialog has "Mark not sent". Upload review warns "Already sent on a run" and leaves sent stops out of "planned but missing". No rule change.
- Store preferences (v36): the stop edit dialog has a "Store preferences" box saved on the buyer: `recvDays` [0–6, Sun=0; empty = any day], `winFrom`/`winTo` "HH:MM", `callAhead` (min), `contactName`, `contactPhone`, `noDrivers` [names, office only], `prefs` [{text, driver}] (driver=false stays office only). Helpers in shared.js (`fmtWindow`, `recvDaysText`, `receivesOn`, `barredDrivers`, `driverPrefs`). Board cards show 🕘/📞/🚫/⭐ chips and "Doesn't receive Mon" in red; day view shows them in full; Copy stop list includes them. Driver names for the no-send list come from `trucks/_drivers`.
- Upload (admin.html `applyPlan`) copies `driverPrefs(buyer)` onto each stop (`window`, `callAhead`, `contactName`, `contactPhone`, `prefs`); the review shows them and warns "⚠ Store preference: X asked not to get <driver>" (checked crew) or "doesn't take deliveries on <day>". `noDrivers` and office prefs never go on a run. Phone stop screen shows a banner with hours, call-ahead (ask for contact), ⭐ prefs and a tap-to-call button; run list shows 🕘/📞.
- Ideas not built: stop order that respects receiving hours (needs drive-time estimates), a Google Sheet import for filling in many stores at once.
- Next: tune `readInvoice` with a real Apex invoice.

## Scanner (barcode-scanner.js)
- Live camera: 1080p, continuous focus, tap the picture to focus there (3 s, then auto). Zoom button 1×–5× (whatever the phone allows), starts 2×, remembered.
- Formats (v35, `FORMATS` in index.html): Code 128, QR, Code 39 only (data_matrix and pdf417 dropped: they slow the phone's reader).
- Views (v35): every other frame goes to the reader untouched (full frame, the fast Pickup Board way). Frames in between: the view that last read a tag (`bcs-favor`) every other time, else rotate center crop / "tight" (aim box enlarged ~2.4× for far tags) / high-contrast crop (glare).
- Glare: if nothing reads for ~1.1 s, exposure switches between normal and -1 EV; whichever reads is kept and remembered (`bcs-expo`).
- Timing (v31): 15 ms between frames, 0.45 s pause after a read, a tag just read is ignored for 2.5 s so the next tag reads straight away. Code 128/QR accept one read; retail/Code 39 need two. Tip after 6 s with no read.
- 📷 Photo: reads every tag in one picture (full photo + 2×2 and 3×3 overlapping tiles + contrast pass on 2×2), numbered green/yellow/red boxes. 4–6 tags per photo, up to 8–10 in good conditions.
- Not testable here; syntax-checked only. Goal: a tag through plastic in 1–2 s. Brandon timed v31 at ~3 s or more, depending on angle and focus; the Pickup Board scanner (visual-shopping-list `app.js`, plain `det.detect(video)` at 720p, 4 retail formats) felt much faster, so v35 borrows that. If still slow, next ideas: 720p instead of 1080p for the untouched frames, drop Code 39, skip the contrast pass on phones where `bcs-favor` is full.

## Publishing
- Edit, bump `VERSION` in `sw.js` (now `manifest-check-v52`), push. Rule changes also go in the Firebase console.
- Demo mode: apiKey starting with "PASTE" in `shared.js`.
- Claude can't type passwords or create accounts.

## Tested by Claude (Nov 1, demo mode, headless Chromium)
- index/admin/routes load with no console errors. v34 passed end to end: CSV upload matched the plan (order, truck, driver note, "not on plan", "planned but missing"), Send set `sentRunId/sentTruck/sentDate`, Route Board showed "✓ Sent on T1", a second upload warned "Already sent", run delete and "Mark not sent" cleared it. `applyPlan` invoice match (leading zeros, other day) checked in node.
- v35 `nextMode`: every even frame is full; crop/tight/boost all get turns, favor = full handled. Offline: the app shell and a run load from the service worker in offline mode.
- Not testable here: real camera speed, real PDFs, Firebase. No bugs found, so still v35.
- Dec 1 (v36): `tests/p_prefs.js` passed: chips, editor save, wrong-day chip, review line + Mon warning, run carries only driver-facing prefs, phone banner + call button, no console errors. Barred-driver warning checked in node only (CSV uploads have no crew). `b_flow.js` times out on v35 too: its hard-coded 2026-10-27 no longer matches the demo plan (seeded on this week's Tuesday); fix the test dates.

## Done Dec 1 (v39)
- `bash tests/run.sh` runs every demo test (makes `/tmp/hs-copy`, serves it with `tests/serve.js`, PASS/FAIL, logs in `/tmp/hs-logs`). All 17 pass (v52). Tests fake OSRM with `tests/osrm-stub.js` (wired in common.js and p_plan.js). b_flow now uses this week's Tuesday.
- Scanner A/B: open the app once with `?scan=fast` (remembered; `?scan=normal` turns it off): untouched frames go to the reader at 720p, camera stays 1080p. Title shows ⚡ when on. Default unchanged.
- Route Board invoice review: "Copy text" button on "Text read from the file".
- "Copy paste for Claude" (text + HTML, now up to 200k chars of HTML) is how Brandon sends a paste; Claude can also read it straight off his clipboard (computer use, clipboard read).

## Add from sheet (v37, built Dec 1)
- Route Board button "Add from sheet": Brandon copies cells from the work "Transport Schedule LIVE" sheet and pastes. The paste reads the clipboard's HTML table, so **cell colors come through: blue = FR, green = LV** (`colorOrigin`, pastel fills too); plain/typed text defaults to FR with a picker per row.
- Parser in shared.js (`sheetGrid`, `parseSheet`, `normName`, `SHEET_TRUCKS`): day columns "MONDAY 12/07/26", truck headings "W99: names" / "Berry White:" (BW) / "White Widow:" (WW), invoice lines `<store> [bulk] <5-digit #> pull <n>x [cases] [status]`. Placeholders without an invoice # and notes are skipped.
- Review shows store, day, truck, cases, Loads at (FR/LV), chips (New store / Known store / On the board: will update / bulk / status). Saves `cases`, `status`, `origin` (FR/LV), `bulk`, `crew` on routeStops; keeps sheet order per truck. Same invoice # (leading zeros ignored) updates the card instead of duplicating. Stores matched by name, else a new name-only buyer ("Needs an address"). Cards show "76 cases · FR · drafted". Tested: `tests/s_sheet.js` (demo), a_load, p_prefs.
- **Live feed decision (Dec 1): no Apps Script on the shared sheet** (many people use it; Brandon doesn't want to risk it). Paste-with-colors replaces it. If ever wanted later: a standalone read-only script in Brandon's own work account (`SpreadsheetApp.openById`, not bound to the sheet), only with his OK.

## Plan routes (v38, built Dec 1)
- Brandon's flow: paste the undated lower-right block of the transport **Doc** ("Transport Schedule LIVE - MA" is a Google Doc table, not a Sheet) → cards land in Unscheduled → Route Board "Plan routes" picks day, truck and order from location + store preferences. Day view has "Plan this day".
- Paste reader v38 (shared.js `sheetGrid`/`cellLines`/`parseSheet`): colors per line (Docs highlights; FR/LV beats the pink "pull" highlight), lines without "pull" (`Seekonk 18380`, `… 18434 V4`, `*p` → status), "FRIDAY 12/04/26 Berry White: …" on one line, bare codes like "YGP" as a truck, "Reserved" cell skipped, multi-line cells stand alone (no day carried in from the cell above).
- Planner (shared.js `routeTimes`, `planRoutes`, `PLAN_DEFAULTS`; UI `openPlan` in routes.html): grid of days × trucks (default: days after today, all trucks), optional re-plan of cards already on those days. Day model: start 06:00, FR load 15 + 0.25/case (FR cases), Lakeville 15 min if any LV stops, stop 10 + 0.3/case (15–60), straight miles × 1.3 at 35 mph, back by 16:00; editable under "Times and speeds" and saved as `buyers/_start.plan` (Lakeville address geocoded into `plan.lv`; default = town center). Rules: receiving days, windows (waits if early, rejects if late), no-send drivers (crew from the day's sheet `crew`, else `trucks/<code>.crew`). Cheapest insertion (hardest stops first) then 2-opt. Sent cards are never touched. Preview shows ETAs, waits, "moved", and "Didn't fit" with reasons, then "Use this plan" saves day/truck/order.
- Day view shows ~ETA chips (red if after the window) and a leave/Lakeville/back line; Copy stop list includes ETAs.
- **v51 (Dec 1, from Brandon's real paste):** the full-week Doc table = row of day headings (Mon–Thu), row of multi-line order cells under them, then a row with Friday cells (own "FRIDAY … Truck:" line) + the undated block. Multi-line cells now take the day from a heading-only cell right above (`above`/`hdr` in `parseSheet`). "Reserved: DO NOT DRAFT" is just a note now (it used to drop the rest of the cell, i.e. the whole undated block); bare "Fall River 17568"/"Lakeville …" lines (reserved numbers) are skipped. Real paste: 87 lines read, every Mon–Fri line dated. Layout added to `tests/docs_paste.js`.
- **v52 placed lock:** a sheet line with a day = already placed (`placed: true` on the routeStop, set/cleared on every paste; undated line → `placed: false`, back to Unscheduled). Cards show "📌 Placed". Plan routes: a truck-day with any placed or sent card is 🔒 (`lockedRun` in routes.html): not tickable, nothing added, nothing moved, also not with re-plan. Brandon (Dec 1): "minimize errors when copy-pasting"; he had pasted a week of placed/sent orders and v51's Plan routes added stops to those days. Cleanup: re-paste the whole table on v52 (sets the flags, sends the wrongly planned undated cards back to Unscheduled). `tests/p_plan.js` checks the lock.
- Tests: `tests/docs_paste.js`, `tests/p_plan.js` serve the repo through Playwright routing (no web server, demo mode by rewriting apiKey on the fly). Both pass. The older tests still need the http.server copy, which this workspace refused to start this session.
- Known: insertion packs nearby stops onto as few truck-days as fit (empty truck-days are fine); no real drive times.

## Apex buyers import (Dec 1, v40)
- Claude pulled Apex (app.apextrading.com, Brandon signed in to the built-in browser) via its own API: `POST /b-api/buyers/paginated` {page} (10 per page, 80 pages, sequential only: parallel gets refused), then `GET /b-api/buyers/<uuid>` per buyer (coordinates, notes, receiving_* fields; 4 at a time OK). ~8 min total.
- Kept 523 active buyers (ordered before, or stage Active/First Order/Occasional). Saved 530 writes → 520 `buyers` docs (key = license, or name): name, license, address, lat/lng (`geo: "apex"`), `apexName`, `apexGroup`, Receiving notes in office `notes` ("From Apex: …"), and `parseRecv` (shared.js) → `recvDays`/`winFrom`/`winTo`/`callAhead` with `prefSrc: "apex"`. Fill-empty-only. Script: `tests/apex_import.js` (runs in the Route Board tab with `window.__apex`).
- Moving data between tabs: window.open replaced the Apex tab (lost data); `navigator.clipboard.writeText` was denied; worked: textarea + `execCommand("copy")` on a real click in Apex, then **Brandon** pressed Ctrl+V in a paste box on the Route Board (the pane blocks Claude's Ctrl+V).
- The 7 name-only stores from the first transport paste (`n-bud-s-goods-*`, `n-hidden-wonders`, `n-smyth-pure-*`, `n-local-calyx`) got their Apex data. Local / Calyx = Calyx Peak dba Local Cannabis Co, Swampscott (Brandon confirmed). Bud's Goods Lakeville is its own store (MP281507).
- Sheet paste store matching (v41): exact `name` or `apexName`; otherwise the review asks **"Did you mean <store (town)>?"** (`suggestBuyers` in shared.js: shared words in name/apexName/town, partial word starts) with Yes / another store / "No, it's a new store". Add is blocked until each is answered. No more silent new stores. **v48 remembers answers:** a Yes/other pick saves the sheet spelling on the buyer (`sheetNames`, normalized) and the card (`sheetName`); `buyerByName` checks those, so it's asked once per spelling. v49: one answer fills every line with the same name in that paste (`setPick`); `suggestBuyers` counts town-only words half and boosts stores that already have cards. Re-pasting cards already on the board also teaches the spelling (`learn`). A clear best guess (all words found, ≥0.25 ahead of the next) is pre-picked with a "Matched automatically: check" chip. Test: `tests/s_didyoumean.js`.
- "Refresh from Apex" button: Brandon asked why; explained (re-pull new stores / changed hours). Not built unless he wants it.

## Route sheet build (Brandon asked Dec 1, all free)
1. **Done v43: real road times.** shared.js `loadRoadTimes(pts)` (OSRM public `/table`, 50×50 per request, 1/s, cached in memory + localStorage `hs-road`), `roadMin`/`roadMi`, `roadMissing`. `routeTimes` uses road minutes × `roadX` (1.15, in PLAN_DEFAULTS) per leg, else straight × 1.3 at 35 mph; returns `road: true` when every leg was real. Day view loads them in the background (`wantRoad`, once per stop set) and redraws; the times line says "Road drive times (OSRM)" or "Rough times". Plan routes fetches first ("Getting road drive times…", 25 s timeout, falls back). Suggest stop order uses drive minutes. **Not checked against the real server** (workspace can't reach it): Brandon should open a day on the Route Board and see the line switch to "Road drive times"; if it stays "Rough times", check the console for "road times:".
2. **Done v50: Route sheet** (Day view button "Route sheet", `R.view = "sheet"`, `openRouteSheet`/`sheetView`/`drawSheetMap` in routes.html; `openSheet` is the unrelated "Add from sheet"). Printable (Print / Save as PDF, print CSS hides the top bar): crew, stops, cases, total miles, times line, Leaflet map with the OSRM road line (dashed straight line until it loads), table # / ETA (+wait, red if late) / store, address, invoices / hours, call-ahead, contact / 📝 driver note, ⭐ driver prefs; then turn-by-turn per leg (start → Lakeville if LV → stops → back to start) via `roadRoute` + `fmtStep`/`fmtDist` (shared.js). Stops without a location are listed and flagged, left off map/directions.
3. **Done v50: Download GPX / KML** on the sheet (`gpxOf`/`kmlOf` in shared.js: stops as waypoints + road track). Test `tests/s_sheet_route.js` (17 tests pass). Not checked against the real OSRM server: Brandon should open a Route sheet and see directions (not "couldn't load") and the road line on the map.
4. Optional: the same sheet on the driver's phone run screen.

## Then, with Brandon, in order
0. **v52 paste check:** hard refresh, paste the whole transport table again (fixes the board: placed days get 📌/🔒, undated cards go back to Unscheduled). Then Plan routes: placed truck-days show 🔒 and only free ones get the undated orders. Bare "Fall River 17568/17330" lines are skipped. (Brandon: ignore the bare "Fall River" lines, unknown origin.)
0a. **v38 paste + Plan routes:** at work, copy the undated lower-right block from the transport Doc, paste on the Route Board (check FR/LV per line), add addresses for new stores, then Plan routes and check the days/trucks/times make sense. Also paste a whole day column. Check FR/LV came from the colors, cases/trucks/days right, then paste again and confirm it updates rather than duplicates. Tell Claude any line it missed (copy the text).
0b. **v36 store preferences:** fill in a few real stores on the Route Board (hours, call ahead, no-send drivers, extras), upload a run for one, check the review warnings and the phone banner/tap-to-call.
1. **Fix what Brandon found testing** (v33–v35 passed a demo test, not tested at work yet). Ask for results first:
   - v35 scanner: time a tag through plastic (goal 1–2 s; was ~3 s), far tags with 3–5× zoom, tap to focus, multi-tag photos. Does any tag type stop reading (QR, older Code 39)? Too dark (glare exposure)?
   - v34 sent flag: send a run planned on the Route Board, check its cards show ✓ Sent; delete a test run and check the flag clears.
   - v33: plan a day on the Route Board (give a buyer a driver note), upload that truck's manifests + WTIs: stop order, truck, warnings, note. On a phone: Navigate opens Maps, the note shows.
   - Non-admin phone loads trucks (hard refresh if "can't load trucks"); a new driver on a manifest shows in the drivers' list; Route Board "Trucks leave from" set.
2. **Apex invoice PDFs are image-only. Decided Dec 1: do nothing** (the transport-doc paste + Apex buyer data cover the Route Board; no OCR). Notes kept in case: (Brandon's sample NEA18515, Dec 1: 4 pages, pdftotext gets nothing), so pdf.js reads no text and `readInvoice` gets nothing. Next: when a PDF has no text, OCR page 1 in the browser with Tesseract.js (free, jsdelivr), then read it. Page 1 layout: top right "INVOICE # NEA18515  DATE Dec 1, 2026  STATUS Submitted"; FROM block (our license MP281319 Fall River); **SHIP TO** block left: store name, street, unit, "City, MA zip", buyer license (MR……) on the last line; CONTACT block beside it (name, email, phone); Terms; then the item table (# / Name / Details / Price / Quantity "1 Case · 30 Units total"). Sheet invoice # is the digits (18515): match ignoring the "NEA" letters. Ask Brandon to re-attach the PDF in the new chat (uploads don't carry over); don't commit it (public repo).

## Leftovers / later
- Verify a real Lakeville set. Add RJ as an admin if not done. Check two drivers' employee IDs read from manifests.

## Working style
Batch requests, short replies, low usage, keep it simple for drivers.

## For Claude: when to hand off
Brandon wants long chats split up to save usage. Every chat on this project should:
1. Start by reading this file instead of re-reading the whole repo. Open only the files the task needs.
2. After every push, update this file (version, what changed, what's waiting on Brandon) in the same commit or right after it.
3. Keep a rough running count of tokens used in this chat (Claude doesn't get an exact number, so estimate):
   - about 4 characters = 1 token; a tool result or reply you can see counts at its length.
   - full file reads cost roughly: admin.html 13k, manifest-parser.js 10k, index.html 8k, barcode-scanner.js 7k, store.js 4k, shared.js 3k, this file 1k.
   - a screenshot is about 1–1.5k; each back-and-forth (request, edits, reply) is usually 3–8k on top of file reads.
   - if a counter like "N tokens left" is shown, use how much it has dropped since the chat started.
4. Hand off by token use:
   - Around 60k used: finish the current request, push, update this file, then end the reply with the hand-off line.
   - Around 90k used: stop starting new work. Push what's done, update this file (note anything half-done), and give the hand-off line.
5. Hand off by number of requests too (whichever comes first, tokens or requests):
   - Count Brandon's messages that ask for something (questions or work; "ok"/"thanks" don't count).
   - At 8 requests: after finishing that one, update this file and push, and say a hand-off is coming soon.
   - At 10 requests: hand off. Push, update this file (note anything half-done), and give the hand-off line with the count, e.g. "(10 requests, about 70k tokens)".
   - Also hand off early when a batch of work is pushed and the next step is Brandon testing at work, a long-conversation reminder shows up, or the topic moves to another project.
   The hand-off line, one line at the end of the reply: "Good point to start a new chat (N requests, about Nk tokens used here): paste 'continue handscan, read HANDOFF.md (repo: Branweed/handscan)' there. HANDOFF.md is up to date."
6. When Brandon says "wrap up": update this file (including this section if the rules changed), push, and confirm in one line.
7. Keep this file short. Replace old status, don't append history. Git log has the history.
