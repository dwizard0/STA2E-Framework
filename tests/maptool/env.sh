# Settings for the MapTool test harness, read by the other scripts. Set any of them in the environment,
# or in env.local.sh next to this file (not committed), for example:
#   MAPTOOL_DIR=$HOME/maptool-headless
#   STA_CAMPAIGN=$HOME/campaigns/sta-test.cmpgn
#   JAVA_HOME=/usr/lib/jvm/bellsoft-java21-full-amd64

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ -f "$HERE/env.local.sh" ] && . "$HERE/env.local.sh"

REPO_ROOT="${REPO_ROOT:-$(cd "$HERE/../.." && pwd)}"
MAPTOOL_DIR="${MAPTOOL_DIR:-}"                    # a built MapTool working copy that has the headless server
STA_TEST_DIR="${STA_TEST_DIR:-$HERE/run}"         # clients' homes, command files and logs, and the server's data
STA_CAMPAIGN="${STA_CAMPAIGN:-}"                  # the campaign the server starts with: copied, never changed
MT_VERSION="${MT_VERSION:-NIGHTLY-4be234fc2b}"    # the version the server and clients report to each other
STA_PORT="${STA_PORT:-51240}"
STA_GM_NAME="${STA_GM_NAME:-Probe GM}"
STA_GM_PASSWORD="${STA_GM_PASSWORD:-scratch-gm}"
STA_PLAYER_NAME="${STA_PLAYER_NAME:-Ann}"
STA_PLAYER_PASSWORD="${STA_PLAYER_PASSWORD:-scratch-player}"
STA_GM_DISPLAY="${STA_GM_DISPLAY:-141}"           # Xvfb display numbers
STA_PL_DISPLAY="${STA_PL_DISPLAY:-142}"
STA_ADDONS=("$REPO_ROOT/dist/STA2e.mtlib" "$REPO_ROOT/dist/STA2e-Remote.mtlib")

JAVA="${JAVA_HOME:+$JAVA_HOME/bin/}java"
JAVAC="${JAVA_HOME:+$JAVA_HOME/bin/}javac"
OPENS="-Xss8M $(cat "$HERE/opens.txt")"

need_maptool() {
  if [ -z "$MAPTOOL_DIR" ] || [ ! -f "$MAPTOOL_DIR/build/headless-classpath.txt" ]; then
    echo "Set MAPTOOL_DIR to a built MapTool working copy with the headless server (see tests/maptool/README.md)."
    return 1
  fi
}
mt_classpath() {
  echo "$MAPTOOL_DIR/build/classes/java/main:$MAPTOOL_DIR/build/resources/main:$(cat "$MAPTOOL_DIR/build/headless-classpath.txt")"
}

# client gm|pl NAME PASSWORD DISPLAY [MTLIB...]: start one StaProbe client and wait until it's connected
# (and has imported the add-ons given).
client() {
  local who=$1 name=$2 pass=$3 disp=$4
  shift 4
  local D="$STA_TEST_DIR/$who"
  mkdir -p "$D/home"
  rm -f "$D"/[0-9]*.* "$D/next" "$D/ready"
  setsid nohup xvfb-run -n "$disp" -s "-screen 0 1920x1080x24" "$JAVA" $OPENS -Duser.home="$D/home" \
    -cp "$STA_TEST_DIR/classes:$(mt_classpath)" StaProbe "$STA_PORT" "$name" "$pass" "$D" "$MT_VERSION" "$@" \
    > "$D/log.txt" 2>&1 < /dev/null &
  echo $! > "$D/pid"
  for i in $(seq 1 120); do
    [ -f "$D/ready" ] && return 0
    sleep 2
  done
  echo "The $who client isn't ready:"
  grep PROBE "$D/log.txt"
  tail -20 "$D/log.txt"
  return 1
}
