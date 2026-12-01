# Demo-mode browser tests (not part of the app)

Headless Chromium + Playwright, run in a Claude workspace. Nothing here is loaded by the app.

**Run everything:** `bash tests/run.sh` (or name some: `bash tests/run.sh a_load p_plan`). It makes the demo copy in `/tmp/hs-copy`, serves it with `serve.js` on 127.0.0.1:8765, runs each test and prints PASS/FAIL (logs in `/tmp/hs-logs`). A test fails on a non-zero exit, a 90 s timeout, or FAIL / PAGEERROR / a console error in its output.

By hand:
1. Copy the repo to `/home/claude/hs-copy` and in the copy's `shared.js` make the Firebase apiKey start with `PASTE` (demo mode). Never commit that.
2. Serve the copy: `cd /home/claude/hs-copy && python3 -m http.server 8765`
3. Run from this folder: `node a_load.js` (pages load), `node b_flow.js` (plan → upload `run.csv` → send → ✓ Sent → delete clears), `node b2_mark.js` (Mark not sent), `node d_offline.js` (opens offline), `node p_prefs.js` (store preferences: Route Board editor → upload → phone), `node s_sheet.js` (Add from sheet: colored paste → cards, re-paste updates), `node mode.js` / `node plan.mjs` (scanner frame order, plan matching; these read files from `/home/claude/handscan`).

`common.js` blocks outside requests and stubs Leaflet. Real camera, real PDFs and live Firebase can't be tested this way.
