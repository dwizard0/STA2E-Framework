#!/bin/bash
# The scratch MapTool server the clients connect to.  Usage: server.sh start|stop|status
# Runs MapTool's headless server from MAPTOOL_DIR on STA_PORT with a copy of STA_CAMPAIGN (or an empty
# campaign), keeping its data under STA_TEST_DIR/server. It never touches any other server or campaign.
. "$(dirname "$0")/env.sh"
H="$STA_TEST_DIR/server"
case "$1" in
start)
  need_maptool || exit 1
  mkdir -p "$H"
  # The old log goes first: the wait below looks for "listening on port" in it.
  rm -f "$H"/campaign.cmpgn* "$H/start.cmpgn" "$H/out.txt"
  CAMP=""
  if [ -n "$STA_CAMPAIGN" ]; then
    cp "$STA_CAMPAIGN" "$H/start.cmpgn" || exit 1
    CAMP="-Dmaptool.campaign=$H/start.cmpgn"
  fi
  setsid nohup "$JAVA" -Xmx"${STA_SERVER_HEAP:-4g}" $OPENS -Djava.awt.headless=true \
    -Duser.home="$H" -DMAPTOOL_DATADIR="$H/data" -Dmaptool.port="$STA_PORT" \
    -Dmaptool.gmPassword="$STA_GM_PASSWORD" -Dmaptool.playerPassword="$STA_PLAYER_PASSWORD" \
    -Dmaptool.autosaveMinutes=0 $CAMP -Dmaptool.version="$MT_VERSION" -Dmaptool.save="$H/campaign.cmpgn" \
    -cp "$(mt_classpath)" net.rptools.maptool.server.HeadlessServer > "$H/out.txt" 2>&1 < /dev/null &
  echo $! > "$H/pid"
  for i in $(seq 1 60); do
    grep -qs "listening on port" "$H/out.txt" && break
    sleep 1
  done
  grep "listening on port" "$H/out.txt" || { tail -20 "$H/out.txt"; exit 1; }
  ;;
stop)
  if [ -f "$H/pid" ]; then
    P=$(cat "$H/pid")
    ps -o args= -p "$P" 2>/dev/null | grep -q HeadlessServer && kill "$P" && echo "server stopped"
    rm -f "$H/pid"
  fi
  ;;
status)
  if [ -f "$H/pid" ] && ps -p "$(cat "$H/pid")" > /dev/null; then
    ps -p "$(cat "$H/pid")" -o pid,etime,args | cut -c1-100
  else
    echo "not running"
  fi
  ;;
*)
  echo "Usage: server.sh start|stop|status"
  exit 1
  ;;
esac
