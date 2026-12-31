#!/bin/bash
# Start the scratch server, then a GM client that imports the add-ons from dist/ and a player client, each
# on its own Xvfb display. It takes about two minutes, so run it in the background:
#   (setsid nohup tests/maptool/start.sh > tests/maptool/run/start.log 2>&1 < /dev/null &)
. "$(dirname "$0")/env.sh"
need_maptool || exit 1
for f in "${STA_ADDONS[@]}"; do [ -f "$f" ] || { echo "missing $f: run python tools/build.py"; exit 1; }; done
"$HERE/stop.sh" > /dev/null 2>&1
sleep 2
mkdir -p "$STA_TEST_DIR/classes"
"$JAVAC" -proc:none -d "$STA_TEST_DIR/classes" -cp "$(mt_classpath)" "$HERE/StaProbe.java" || exit 1
"$HERE/server.sh" start || exit 1
client gm "$STA_GM_NAME" "$STA_GM_PASSWORD" "$STA_GM_DISPLAY" "${STA_ADDONS[@]}" || exit 1
client pl "$STA_PLAYER_NAME" "$STA_PLAYER_PASSWORD" "$STA_PL_DISPLAY" || exit 1
grep -h PROBE "$STA_TEST_DIR/gm/log.txt" "$STA_TEST_DIR/pl/log.txt"
