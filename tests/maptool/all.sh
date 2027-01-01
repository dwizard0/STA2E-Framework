#!/bin/bash
# Run every check in order, after start.sh, printing each answer. The checks change the campaign as they
# go (it's the server's copy), so run them once per start. Most return what they saw rather than PASS or
# FAIL: README.md says what each should show.
#   tests/maptool/all.sh 2>&1 | tee tests/maptool/run/all.txt
. "$(dirname "$0")/env.sh"
step() { echo; echo "=== $1 $2"; "$HERE/run.sh" "$1" "$2"; }
setvar() { echo "window.$2 = $3; return window.$2;" | "$HERE/ask.sh" "$1" js - > /dev/null; }

# The player plays Aleek-Om; then the STA 2E window in both clients.
echo "[h: setOwner(\"$STA_PLAYER_NAME\", findToken(\"Aleek-Om\", \"Galaxy bridge\"), \"Galaxy bridge\")]" | "$HERE/ask.sh" gm mt - > /dev/null
sleep 2
echo "/sta" | "$HERE/ask.sh" gm mt - > /dev/null
echo "/sta" | "$HERE/ask.sh" pl mt - > /dev/null
sleep 5
step gm state; step pl state
# Hits wait for the target's choice (1.8.2)
step gm t1-gm-setup; step pl t1-pl-attack; step gm t1-gm-wait
step pl t2-pl-open; step gm t2-gm-accept-and-attack; step pl t2-pl-wait
step pl t3-pl-avoid-done
# Buying dice, with and without the GM's house rule
step gm t4-gm-pool; step pl t4-pl-buy
setvar gm __cheap true; step gm t4-gm-pool; step pl t4-pl-buy; setvar gm __cheap false
# Recover Stress, a ram, extended tasks, who you can roll as
step gm t5-gm-setup; step pl t5-pl-stress
step gm t6-gm-ram
step gm t7-gm-tasks; step pl t7-pl-sac; step pl t7-pl-open-y
setvar gm __remove true; step gm t7-gm-tasks; setvar gm __remove false; step pl t7-pl-done-y
step gm t8-rollers; step pl t8-rollers
# Hidden tokens stay with the GM (1.8.3)
step gm t9-gm; step pl t9-pl
# Awards (1.9.0)
step gm t10-gm; step pl t10-pl; step gm t10-gm-hit; step pl t10-pl-hit; step gm t10-gm-mission
# Hidden extended tasks and the double-click guard (1.9.1)
step gm t11-gm; step pl t11-pl; step gm t11-gm2
# Reputation rolls, Reputation for social tasks, the Exploration Guide's awards, End scene, helm effects (1.10.0)
step gm t12-gm; step pl t12-pl; step gm t12-gm2
# Which tokens players can see, for remote attacks (1.10.0)
step gm t13-gm
# Personal Threat, allied NPCs and the turn tracker (1.11.0)
step gm t14-gm; step gm t15-gm
# Challenges and time limits (1.12.0)
step gm t16-gm; step pl t16-pl; step gm t16-gm2
# A weapons attack through the shared ship hit (1.12.0)
step gm t17-gm
