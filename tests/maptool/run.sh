#!/bin/bash
# Usage: run.sh gm|pl CHECK    e.g.  run.sh gm t11-gm
# Runs js/CHECK.js in that client's STA 2E window, after the helpers in js/_h.js, and prints its answer.
# A check whose first line is //FRAME: NAME runs in that HTML5 frame instead.
. "$(dirname "$0")/env.sh"
[ $# -eq 2 ] || { echo "Usage: run.sh gm|pl CHECK"; exit 1; }
F="$HERE/js/${2%.js}.js"
[ -f "$F" ] || { echo "no such check: $F"; exit 1; }
T=$(mktemp)
if head -1 "$F" | grep -q '^//FRAME:'; then
  { head -1 "$F"; cat "$HERE/js/_h.js"; tail -n +2 "$F"; } > "$T"
else
  cat "$HERE/js/_h.js" "$F" > "$T"
fi
WAIT=${WAIT:-480} "$HERE/ask.sh" "$1" js "$T"
rm -f "$T"
