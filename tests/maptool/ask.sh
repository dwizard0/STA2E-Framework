#!/bin/bash
# Usage: ask.sh gm|pl EXT [FILE|-]   (the body from FILE, or from stdin)
# Hands that client its next command and prints the answer. EXT is js (run in the STA 2E window),
# mt (a chat line or slash command), chat (the chat log), shot (a screenshot) or quit: see StaProbe.java.
. "$(dirname "$0")/env.sh"
D="$STA_TEST_DIR/$1"
EXT=$2
SRC=${3:--}
[ -f "$D/ready" ] || { echo "The $1 client isn't running (start.sh starts it)."; exit 1; }
if [ "$SRC" != "-" ] && [ ! -f "$SRC" ]; then echo "no such file: $SRC"; exit 1; fi
N=$(( $(cat "$D/next" 2>/dev/null || echo 1) ))
if [ "$SRC" = "-" ]; then cat > "$D/$N.$EXT.tmp"; else cp "$SRC" "$D/$N.$EXT.tmp"; fi
echo $(( N + 1 )) > "$D/next"
mv "$D/$N.$EXT.tmp" "$D/$N.$EXT"
for i in $(seq 1 "${WAIT:-200}"); do
  [ -f "$D/$N.out" ] && break
  sleep 0.25
done
if [ -f "$D/$N.out" ]; then cat "$D/$N.out"; else echo "NO ANSWER YET ($1 #$N)"; fi
echo
