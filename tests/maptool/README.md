# Checks in real MapTool

The tests in `tests/` run the add-on's pages in Chromium against a mock of MapTool. This harness runs the
built add-ons in **real MapTool clients**: a GM and a player, each on its own Xvfb display, connected to a
scratch MapTool server that starts with a copy of a test campaign. Each check is a short script run inside a
client's STA 2E window, so the MTScript macros, MapTool's browser and the permissions are the real ones.

It never touches another server or campaign: the server listens on its own port (51240) and works on a copy.

## What it needs

- Linux with `xvfb-run`, and Java 21 with JavaFX (MapTool's HTML5 windows need it), for example BellSoft
  Liberica JDK "Full".
- A built MapTool that includes a headless server. The `headless` branch of
  [dwizard0/maptool](https://github.com/dwizard0/maptool/tree/headless) has one:

      git clone -b headless https://github.com/dwizard0/maptool.git maptool-headless
      cd maptool-headless && ./gradlew headlessClasspath

  That compiles MapTool and writes `build/headless-classpath.txt`, which the scripts read.
- A test campaign whose tokens the checks know: see the top of [`js/_h.js`](js/_h.js). `tokens.py` lists
  the tokens in a campaign file, and `run.sh gm ids` prints the ids to put in `_h.js` for yours. `all.sh`
  makes the player client ("Ann") an owner of Aleek-Om before the checks.

Point the scripts at these in `tests/maptool/env.local.sh` (not committed), or in the environment:

```bash
MAPTOOL_DIR=$HOME/maptool-headless
STA_CAMPAIGN=$HOME/campaigns/sta-test.cmpgn
JAVA_HOME=/usr/lib/jvm/bellsoft-java21-full-amd64
```

`env.sh` has the rest, with their defaults: `STA_TEST_DIR` (where the clients and the server keep their
files, `tests/maptool/run`), `MT_VERSION`, `STA_PORT`, the names and passwords, and the Xvfb displays.

**A copy of a live campaign holds the remote add-on's relay key.** Don't open the Remote window in the
harness with one: it would connect to the relay as your game.

## Running

```bash
python tools/build.py                       # the GM client imports the add-ons from dist/
(setsid nohup tests/maptool/start.sh > /tmp/sta-start.log 2>&1 < /dev/null &)   # about two minutes
cat /tmp/sta-start.log                      # "PROBE connected as ..." and "PROBE imported ..." when ready
tests/maptool/all.sh                        # every check, in order
tests/maptool/stop.sh
```

One check at a time: open the window in a client, then run checks from `js/`:

```bash
echo "/sta" | tests/maptool/ask.sh gm mt -
tests/maptool/run.sh gm state
tests/maptool/run.sh gm t11-gm
```

After rebuilding, `tests/maptool/restart-gm.sh` restarts the GM client with the new `dist/` files; the player
client gets them from the GM. Open the window again in both.

| Script | What it does |
| --- | --- |
| `start.sh` | Compiles `StaProbe.java`, starts the server with a copy of `STA_CAMPAIGN`, then the GM client (which imports the add-ons) and the player client |
| `ask.sh gm\|pl EXT [FILE]` | Gives a client one command and prints the answer. `js` runs the file in the STA 2E window, `mt` runs a chat line or slash command, `chat` prints the chat log, `shot` saves a screenshot, `quit` exits |
| `run.sh gm\|pl CHECK` | Runs `js/CHECK.js` after the helpers in `js/_h.js` |
| `all.sh` | Every check in order, once per start (they change the campaign as they go) |
| `restart-gm.sh [MTLIB...]` | Restarts the GM client with new add-on files |
| `stop.sh` | Quits both clients and stops the server |
| `server.sh start\|stop\|status` | The server on its own |
| `tokens.py FILE` | Lists a campaign's maps and tokens |

## The checks

Most checks return what they saw. Run in the order of `all.sh`, they should show:

| Checks | Should show |
| --- | --- |
| `state` | The add-on version, and the tokens each client's window lists: the player's only what Ann may see |
| `t1-gm-setup`, `t1-pl-attack`, `t1-gm-wait` | Aleek-Om hits Test A (a Notable NPC): the Injury waits (pending) and the hit card appears in the GM's window by itself, with Avoid and Accept |
| `t2-pl-open`, `t2-gm-accept-and-attack`, `t2-pl-wait` | The GM accepts (Test A Defeated), then Test A hits Aleek-Om while Ann's result is open: the hit card appears above it, the result stays open |
| `t3-pl-avoid-done` | Avoiding costs Stress and clears the hit; Done pressed twice banks the Momentum once (`poolAfter` = `expected`) |
| `t4-gm-pool`, `t4-pl-buy` (twice) | With one free bonus die, two bought dice cost 5 Momentum by the rules (slots 2 and 3), and 3 with the GM's house rule; the labels and the cost line match what's paid |
| `t5-gm-setup`, `t5-pl-stress` | Recover Stress: at most 3 per character from one task, and the fourth goes to someone else |
| `t6-gm-ram` | A ram from the players' ship: shields and effects change on both ships |
| `t7-gm-tasks`, `t7-pl-sac`, `t7-pl-open-y`, `t7-pl-done-y` | Succeed at Cost on an extended task, and Done after the GM removed the task: the result closes and the Momentum is banked |
| `t8-rollers` | "Rolling as" never offers the players' ship; an NPC-crewed ship gets the crew card |
| `t9-gm`, `t9-pl` | The GM sees and can move everything; Ann's window and the macros leave out the hidden token, and refuse changes to it |
| `t10-gm`, `t10-pl`, `t10-gm-hit`, `t10-pl-hit`, `t10-gm-mission` | Awards from the builder: Star Cross doubles the critical range, the Legion of Honor ignores a complication, the Medal of Honor adds 2 bonus Momentum once per task, the Karagite Order avoids a hit for free; uses are saved, and Start Mission makes them available again |
| `t11-gm`, `t11-pl`, `t11-gm2` | A hidden extended item stays with the GM in `api/libGet` and `api/extendedPatch`; players can't create or remove items; a double-click on Create makes one task |
| `t15-gm` | The turn tracker: round 1 lists the characters on the map; Jalik Trennet's turn ends his Evasive Action but keeps the calibrated weapons; Next round clears the turns |
| `t17-gm` | Jalik Trennet fires the Veritas's energy weapon at the other ship with the shared ship hit: `applied` true, the target's shields lower than `before.max`, `foeEffects` without `weakness` and `myEffects` without `calibrateWeapons` (both used up). |
| `t16-gm` | A challenge made on the Extended tab is stored with its key tasks (`done` false, booleans), a time limit of 3 rounds and 2 a task. Test B's success asks for the key task, offers Faster and no Additional Progress; after Faster and Done, "Seal the doors" is done and 1 round is used. |
| `t16-pl` | Aleek-Om (as the player) sees the challenge, fails it at Difficulty 3 with a complication (3 rounds), cuts his losses for 2 Threat (2 rounds), and Done records 3 of 3 rounds used through the player's `api/extendedPatch`: out of time. |
| `t16-gm2` | The card shows Out of time; the GM ticks "Divert power", which completes the challenge, then deletes it. |
| `t14-gm` | Test A as a Notable NPC: 3 Personal Threat by default, a bought die paid from it (the pool stays 6), allied it buys with Momentum, and End scene fills it again |
| `t13-gm` | `api/ctx` marks the token on the GM layer (Romulan Uhlan) as not seen by players, and the others as seen |
| `t12-gm`, `t12-pl`, `t12-gm2` | A Reputation roll (3 successes vs 1: 2 Acclaim) kept in the add-on's data; Presence + Reputation on a player's roll, with the Daystrom Award's +3 bonus Momentum; the Rigel Cup always applies; End scene clears a Stun Injury; Evasive Action and Attack Pattern in an attack's Difficulty |

`StaProbe.java` is the client: MapTool started in-process, connected to the server, reading commands from
files in its folder (`STA_TEST_DIR/gm`, `STA_TEST_DIR/pl`) and writing the answers next to them.
