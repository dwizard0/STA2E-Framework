#!/bin/bash
# Restart only the GM client, keeping its home folder (and so its browser storage), and import the add-on
# files given, by default the two in dist/. Use it after rebuilding: the player client's add-ons come from the GM.
#   tests/maptool/restart-gm.sh [MTLIB...]
. "$(dirname "$0")/env.sh"
need_maptool || exit 1
[ $# -gt 0 ] || set -- "${STA_ADDONS[@]}"
"$HERE/stop.sh" gm > /dev/null 2>&1
client gm "$STA_GM_NAME" "$STA_GM_PASSWORD" "$STA_GM_DISPLAY" "$@" && grep -h PROBE "$STA_TEST_DIR/gm/log.txt"
