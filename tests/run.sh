#!/usr/bin/env bash
# One-command demo tests: bash tests/run.sh   (optional: names, e.g. bash tests/run.sh a_load p_plan)
# Makes a demo-mode copy in /tmp/hs-copy, serves it on 127.0.0.1:8765, runs each test, prints PASS/FAIL.
# A test fails if it exits non-zero, times out (90 s), or prints FAIL / PAGEERROR / a console error.
cd "$(dirname "$0")"; T=$PWD; R=$(cd .. && pwd); C=/tmp/hs-copy
rm -rf "$C"; mkdir -p "$C"; (cd "$R" && tar --exclude=.git --exclude=tests -cf - .) | tar -xf - -C "$C"
sed -i -E 's/(apiKey: *")[^"]*/\1PASTE-demo/' "$C/shared.js"
grep -q 'apiKey: *"PASTE' "$C/shared.js" || { echo "could not switch the copy to demo mode"; exit 1; }
node serve.js "$C" 8765 & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT; sleep 0.5
TESTS=${*:-"mode plan recv docs_paste s_weeksheet s_skeleton a_load d_offline b_flow b2_mark p_prefs s_sheet s_badpaste p_plan s_didyoumean s_remove s_undo s_combine s_sheet_route s_past s_salesinv s_pasteinv"}
pass=0; fail=0; mkdir -p /tmp/hs-logs
for t in $TESTS; do
  f=$t.js; [ -f "$f" ] || f=$t.mjs
  timeout 90 node "$f" > /tmp/hs-logs/$t.log 2>&1; rc=$?
  if [ $rc -ne 0 ] || grep -qE 'FAIL|PAGEERROR|\] error:|Error:' /tmp/hs-logs/$t.log; then
    echo "FAIL $t (exit $rc) — see /tmp/hs-logs/$t.log"; grep -E 'FAIL|PAGEERROR|\] error:|Error:' /tmp/hs-logs/$t.log | head -3 | sed 's/^/     /'; fail=$((fail+1))
  else echo "PASS $t"; pass=$((pass+1)); fi
done
echo "$pass passed, $fail failed"; [ $fail -eq 0 ]
