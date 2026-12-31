#!/bin/bash
# Quit the clients and stop the scratch server.   stop.sh [gm|pl]  (just that client)
. "$(dirname "$0")/env.sh"
for who in ${1:-pl gm}; do
  D="$STA_TEST_DIR/$who"
  [ -f "$D/ready" ] && echo | WAIT=40 "$HERE/ask.sh" "$who" quit > /dev/null
  rm -f "$D/ready"
  if [ -f "$D/pid" ]; then
    sleep 2
    P=$(cat "$D/pid")
    # Anything left of that client and its Xvfb (the pid file is the xvfb-run that started it).
    ps -o args= -p "$P" 2>/dev/null | grep -q xvfb-run && kill -- -"$P" 2>/dev/null
    rm -f "$D/pid"
  fi
done
[ -n "$1" ] || "$HERE/server.sh" stop
