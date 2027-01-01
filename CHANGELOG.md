# Changelog

## Core 1.12.1 / Remote 0.9.4

- **`/sta` and `/staremote` no longer post an empty line to chat.** With some MapTool versions, each use showed the player's name followed by two boxes ("Dustin: □□") to everyone. The commands now end with `abort(0)`, which stops MapTool from posting anything.

## Core 1.12.0 / Remote 0.9.3

Challenges and time pressure, and ship attacks and assists from the phone.

### Challenges (Core Rulebook p.268)
- **Extended tab → Create:** a new kind, **Challenge (key tasks)**. List its key tasks, one per line, and give it a Difficulty.
- **Roll toward this** on a challenge: a success completes one key task, picked on the result card (the first one still open, unless you choose another). There's no Impact and no Additional Progress.
- When every key task is done, the challenge is complete. The GM can tick key tasks by hand on its card.

### Time pressure (pp.269-270)
- An extended task or a challenge can have a **time limit**: how many intervals there are (minutes, rounds, hours: you name the interval) and how many each task takes (2 by default).
- The result card says how long the task takes and how much time is left. **Done** records the time, on a failure too.
- On a success, **Faster** (2 Momentum) takes 1 interval off, to a minimum of 1. On a failure, **Cut losses** adds 2 Threat to take 1 interval off (an NPC spends the 2 Threat).
- Complications can add an interval each. By default those on a challenge or a failure do; on a successful extended task they reduce Impact as before, and you choose how many do which.
- The item's card shows the time used and left, with **Out of time** once it runs out. The GM can change the time used and the limit there. Running out has whatever consequences you set out beforehand: the add-on only says so.

### Remote add-on (0.9.3) and player page
- Players can roll toward a challenge from the phone and pick its key task. The roll card and result show the time a task takes and what's left, with **Faster** on a success and **Cut losses** on a failure. Done records the key task and the time, as in the window.
- **Ship weapons attacks:** Fire: Energy Weapon and Fire: Torpedo on the Actions tab pick a target ship players can see and one of the active ship's weapons, with a salvo, Area or Spread, a Targeting Solution's system and a found weakness's Piercing where they apply. The Difficulty counts Cumbersome and the ships' Evasive Action and Attack Pattern; a torpedo adds 1 Threat and a salvo 3. On a hit, +1 Damage, Devastating Attack (Repeatable with Spread) and the extra Area target can be bought, and **Apply damage** works out the damage as the window does: shields, breaches, Shaken and the effects the attack uses up.
- **Assists:** the assist actions (Assist, Assist (Command), Direct, Assist Helm) are rolled from the phone. The assistant rolls 1d20, or buys more when the GM's setting allows it, and the dice are banked for the next task of the character or ship they help, as from the window. Direct costs 1 Momentum, and the Christopher Pike Medal of Valor makes its die a 1.
- Works with STA 2E 1.10.0 or newer, as before. An older remote add-on lists a challenge as an ordinary extended task, so update both together.

### Shared code
- The ship hit (damage, shields, breaches, Shaken, the effects an attack uses up) moved into the code the window and the remote add-on share, so a weapons attack from the phone is worked out exactly as one from the window.

## Core 1.11.0 / Remote 0.9.2

NPCs: Personal Threat and allies, and a turn tracker.

### Personal Threat (Core Rulebook p.346)
- Notable and Major NPCs have a **Personal Threat** pool: 3 for a Notable NPC, 6 plus 1 per value for a Major NPC, unless you set it. The GM sees and changes it on the Character tab.
- An NPC spends its Personal Threat first on its own bought dice (a tick box on the roll lets you keep it), on buying off its own complications, and on avoiding an Injury. The rest comes from the GM's pool.
- **End scene** fills every NPC's Personal Threat again.
- Tokens from the STA builder bring their Personal Threat across.

### Allied NPCs (p.347)
- Tick **Allied** on an NPC's Character tab and it's on the players' side: it buys dice with Momentum or by adding Threat, its unspent Momentum goes to the group pool, and its complications are bought off by adding Threat, as for a player character.

### Turn tracker (pp.293-294)
- **GM tab → Turns:** start round 1 and the characters on your current map are listed, with the side they're on, and NPC-crewed ships with one turn per point of Scale (p.348). Mark each turn as it's taken; **Next round** clears them.
- When a character takes their turn, the effects they started that last "until your next turn" end: Evasive Action, Attack Pattern, Defensive Fire and Modulate Shields. Calibrated weapons and the like stay until they're used.

### Token types
- STA2e Character gains **PersonalThreat**, **PersonalThreatMax** and **Allied**. Everything works without them; import `STA2e-TokenTypes.mtprops` again to see them in Edit Token.

### Remote add-on (0.9.2)
- Carries the updated shared core; nothing changes for remote players.

## Core 1.10.0 / Remote 0.9.1

Reputation rolls at the end of a mission, Reputation for social tasks, rules the window didn't handle yet, the Exploration Guide's awards, and remote players' Actions tab and extended tasks.

### Reputation (Core Rulebook pp.169-175)
- **Mission end: Reputation rolls** on the GM tab. Pick a main character, tick the mission's positive and negative influences (paraphrased from p.171, plus counters for your own questions), and roll: target number 7 + Reputation, Difficulty = negative influences, one d20 per positive influence with no limit, 2 successes at or under Reputation. Reprimands left over widen the complication range, from 20 up to 15-20 (p.172).
- **Acclaim** is spent there and then: raise Reputation (once per adventure), buy an award from the catalog, commend another main character (one more positive influence on their roll), promotion, elevation, status (with a trait added to the character), or a favor. What's left when you finish is lost.
- **Reprimands** go onto the character's total: reduce Reputation (once per adventure), be stripped of an award, shame by association (one more negative influence on everyone who hasn't rolled), detention, demotion, status, antipathy or a court martial. What's left stays on record.
- Each roll and spend is posted to chat. Results are kept for the mission, so no one rolls twice; Start Mission clears them.
- **Roll tab:** a main character can use **Reputation instead of the department** when convincing someone who knows them only by reputation (p.169). The roll card says "Presence + Reputation".

### Rules
- **Evasive Action and Attack Pattern are counted in an attack's Difficulty** (p.302): +1 for an evading ship's own attacks and rams, -1 against a ship flying an Attack Pattern. Not the -1 when the pilot who took Attack Pattern has the Attack Run talent.
- **Complications may reduce damage and Impact** (pp.270, 307): the result card has a control for how many do. By default all of them, as before.
- **Technical Expertise** (p.150): when the ship assists with Computers or Sensors, click its die to have the free re-roll take it instead of one of yours.
- **Warnings before rolling:** as a Defeated or Dying character; with a ship that has critical damage or is destroyed; a weapons attack with the weapons not armed. They don't stop the roll: the GM may have a reason.
- **DESTROYED:** a ship that takes a breach after critical damage is flagged as destroyed, in the attack's chat card, on the Ship tab and on the token's stat sheet (p.311). Rams show critical damage and destruction too.
- **End scene** first shows what it will do. It warns about Dying characters (they die at the end of the scene without medical attention, p.292), removes the Stun Injuries of characters no longer Defeated (you can untick that), and removes waiting hits whose token or Injury is gone. Hits still waiting for an answer stay.
- **Foundry VTT import:** a starship's tractor beam strength comes from the builder's export, instead of always Scale - 1.

### The Exploration Guide's awards (p.17)
- The Carrington Award (nominee 2, winner 5), Daystrom Award, Nobel Prize, Rigel Cup and Zee-Magnees Prize are in the catalog.
- **Daystrom Award:** +3 bonus Momentum is offered on a success with its focus, once per mission.
- **Carrington Award:** +1 Impact on Medicine tasks toward an extended task.
- The Carrington Award and the Rigel Cup always apply, so they show "Always applies" and have no Use button, in the window and on the player page.

### Remote add-on (0.9.0) and player page
- **The Actions tab works.** The Remote window sends the actions list to the relay, and the player page fetches it once per version.
  - Bridge actions without a roll act on the active ship: Attack Pattern (with Attack Run), Evasive Action, Defensive Fire (not both), Modulate Shields, Calibrate Weapons and Sensors, Targeting Solution, Reroute Power, and raising or lowering shields and arming weapons.
  - Other actions post to chat. Assist and opposed rolls can be announced; they're still rolled in MapTool.
  - The snapshot's ship now carries its effects, Reserve Power, shields and weapons.
- **Extended tasks:** players pick one on the Roll card. A success shows its Impact (department or the ship's, minus Resistance) and offers Additional Progress for 2 Momentum. Done marks the track, with breakthroughs, as the window does. Hidden tasks and consequences aren't offered.
- **An opposed Difficulty** set against a remote player's character is shown on the Roll card and used as the roll's Difficulty, then cleared, as in the window.
- **Banked assists** from other players' windows join a remote player's roll and are used up. The result says who assisted.
- **Personal attacks from the phone:** Melee or Ranged Attack from the Actions tab asks for a target and a weapon (Stun or Deadly for weapons that can do either; Deadly adds 1 Threat). On a hit, +1 Severity can be bought, and **Apply Injury** gives the target the Injury, waiting for their choice to avoid it, exactly as from the STA 2E window. Only characters players can see are offered as targets: `api/ctx` now says which tokens those are, so the Remote add-on needs STA 2E 1.10.0.
- Remote players get the Daystrom Award offer on their results, and awards that always apply can't be "used".
- **Update the player page with the relay:** it shows the opposed Difficulty and the assists, and shows awards that always apply as "Always applies".

## Core 1.9.1 / Remote 0.8.1 / Relay 4

Fixes from the third review, privacy in the relay's lobby, and the MIT license.

### Core
- **A double-click no longer does a job twice.** Any button whose action saves something ignores a second press until the first finishes. Before, Create on the Extended tab made two tasks, Trigger consequence spent the Threat twice, and Import's Create token made two tokens.
- **Trigger consequence** works from the current track and Threat, so trouble marked from another window counts. The GM's progress **+** and **−** add to the current track too.
- **Creating or deleting an extended task changes only that task.** Before, it saved the whole list from the GM's window, which could undo progress a player had just marked. Delete now asks first.
- **Awards right after Start Mission:** a window that hadn't caught up with the new mission could record an award under the old one, so it could be used again. Award use now re-reads the mission first.
- **Re-rolls come first.** Once a complication is bought off or ignored, or an award is used on the result, the re-roll buttons are off, as after a Momentum spend. Before, re-rolling the 20 removed the complication and kept the Threat paid for it.
- **Calibrate Weapons, Targeting Solution and a Weakness are used up only when the attack's damage is saved.** If the save failed, they used to be gone anyway.
- **Hidden extended tasks and consequences stay with the GM** in the macros as well as the window: `api/libGet` and `api/extendedPatch` leave them out for players.
- Removing an award asks first. "Ready" awards are shown in green. The Momentum spends list says Recover Stress is capped at 3 per character from one task.

### Remote add-on and player page
- **The dice price follows the GM's house rule.** With "a free bonus die doesn't raise the cost" on, the player page showed the rules-as-written price; it now shows what's charged.
- The Roll button shows the doubled critical range when Star Cross is ticked.
- **The Actions tab appears only when the remote add-on sends the actions list.** No remote add-on does yet, so the tab no longer sits on "Loading…".
- Re-rolls come first here too: none after a complication is avoided or ignored, or an award is used.
- The Remote window warns when the STA 2E add-on is older than 1.9.0, which it needs for awards and hits.

### Relay 4: the lobby
- **A game shows in the public lobby only when the GM ticks "List this game in the lobby"** in the Remote window. It's off for every game until then, existing ones included: tick it once if your players pick their connection from the lobby. Join links work either way.
- The public list shows connections' names, not their characters.
- **"Players can ask to join"** lets the GM turn join requests off. At most two requests can wait from one network address.
- Update `api.php` and the player page together. Older remote add-ons keep working with relay 4, but their games stay off the list.

### Token types
- STA2e Character and STA2e Ship gain **TalentInfo** and **TraitInfo**, the talent and trait text kept from the builder. Import `STA2e-TokenTypes.mtprops` again to see them in Edit Token.

### Repository
- The code is released under the **MIT License**.
- Pushing a version tag drafts the GitHub release with the packages built from that tag, `STA2e-Relay.zip` and the notes. Issue templates, a syntax check that keeps the pages within ES2017, README screenshots, and INSTALL updates.
- **One shared core.** The STA 2E window and the remote add-on's runners now work out a roll's Difficulty and dice price, awards, re-rolls, Recover Stress, hits and the outcome card with the same code (`ops.js`), and the remote page carries the whole window core instead of its own copy. A rules fix made once reaches remote players too. Unit tests cover these operations in both pages.
- `tests/maptool/`: the harness that runs the add-ons in real MapTool clients against a scratch server, with the checks run for each release.

## Core 1.9.0 / Remote 0.8.0 / Relay 3

Reputation and Starfleet awards, to go with the STA builder's Reputation rolls.

### From the builder
- Tokens from the builder's MapTool export now bring **Reputation**, **Reprimands** and **Awards** onto the character, as fields rather than a line in Notes. Status traits from Reputation rolls come in with the other traits. Older exports, without these, leave a token's awards as they are.
- The JSON import reads Reputation as well.

### Character tab
- A **Reputation and awards** card: Reputation (0–5) and Reprimands, and the character's awards. Click an award for its condition, benefit and page.
- **Add an award** from the eleven in the Core Rulebook (pp.173–175), with the focus or peace mission for the two that name one, or type a custom one. Adding another Medal of Honor counts it (x2, x3); the others can be held once.
- Each award shows whether it's been used this mission. **Use** ticks it off and posts its benefit to chat.

### Once per mission
- Every award can be used once per mission; the Medal of Honor once per medal held. **Start Mission** on the GM tab makes them all available again.
- Start Mission no longer depends on the GM tab having been opened to know the number of player characters.

### Offered where they apply
- **Roll tab:** Star Cross (when a focus is picked: the critical range doubles), the Christopher Pike Medal of Valor (on a Direct: its die counts as a 1) and the Starfleet Surgeons' Decoration (on a Medicine task: Difficulty −2, minimum 1). The roll card names the award used.
- **Result:** the Legion of Honor (+2 bonus Momentum on a success, or ignore a complication) and the Medal of Honor (+2 bonus Momentum on a success, once per task).
- **Hit prompt:** the Karagite Order of Heroism (avoid the Injury for free) and the Starfleet Decoration of Gallantry (halve the Severity, rounding up, then avoid it).
- The rest (Cochrane Medal, Grankite Order, Palm Leaf, Citation for Conspicuous Gallantry, and the Karagite Order's ship option) use the **Use** button.

### Remote players (Remote 0.8.0, Relay 3)
- The player page shows Reputation, Reprimands and the character's awards, with what each does and whether it's been used this mission. **Use** ticks one off and posts its benefit to chat.
- **Star Cross** and the **Surgeons' Decoration** can be ticked before a roll; the **Legion of Honor** and **Medal of Honor** are offered on the result.
- **Remote players can answer a hit themselves.** A "*Name* is hit" card offers Avoid (with Stress), the **Karagite Order** and **Decoration of Gallantry** if held, or Accept. Before, the GM had to answer for them in MapTool.
- The Pike Medal of Valor stays in MapTool, as remote players don't roll Directs yet.
- The relay accepts the new `award` and `hit` commands (version 3). Older add-ons and player pages keep working with it; a new player page on an older relay says the relay needs updating.

### Token types
- The STA2e Character type gains Reputation, Reprimands, Awards and Award uses. Import `STA2e-TokenTypes.mtprops` again to see them in Edit Token; the add-on works without it.

### Development
- The award list (keys, names, costs, pages and paraphrased text) matches the STA builder's, so tokens round-trip between them.
- Checked in real MapTool (a GM and a player client against a scratch headless server with a copy of a real campaign): awards stored on a token whose type doesn't define them yet, Star Cross, Legion of Honor, Medal of Honor, the Karagite Order on the hit card, and Start Mission.

## Core 1.8.4 / Remote 0.7.1

Protection from the Species Sourcebook.

- **Importing a character now works out Protection from Species Sourcebook abilities, talents and Borg implants**, not only Durability and Brak'lul. Examples:
  - Rock Hard 2, raised to 3 by Ablative Hide (Brikar).
  - Photonic 2, minus 1 with a Mobile Emitter (Hologram).
  - Silicon-Based Burrower 3, Incorporeal Being 3, Morphogenic Matrix 2.
  - 1 for Scaly Hide/Carapace, Insectoid, Atavistic Defenses (2 with Defensive Posture), Perfect Soldier, Durable Physiology and Resistant Anatomy.
  - +1 for Duranium Polyalloy Construction, Feral Aggression and Exo-Plating.
- **Protection that only applies sometimes gets a warning on import instead**, as Sturdy already did:
  - Stun-only Protection: Synthetic Life-Form, Technological Life, Straightforward, Brute Force, Hardy, Cortical Node and Regenerative Healing; the higher Stun values of Durable Physiology and Resistant Anatomy.
  - Hardened For Battle (energy weapons only) and Gelatinous Form (solid state or a refrigeration suit).
- Characters already in the campaign keep the Protection they have. Import them again, or set Protection on the Character tab.
- The remote add-on carries the same rules code, so it moves to 0.7.1; nothing in it changed otherwise.
- Checked against the STA2e Rules / System Reference v1.5 (Species Sourcebook v1.0). Tests: each species entry, plus importing a Brikar, an Android and a Hologram.

## Core 1.8.3 / Remote 0.7.0 / Relay 2

Permission fixes from the second review, confirmed in MapTool.

### What players can see, roll as and move
- **Players roll only as tokens they own.** "Rolling as" used to list every STA token, NPCs included.
- **The Character and Ship tabs show players the player characters and the players' ship.** NPC sheets appear only if the GM turns on the new GM setting **Players can open NPC character and ship sheets**. Players still pick NPCs as targets, by name.
- **Tokens on the GM layer, or hidden from players, no longer appear in a player's window**, unless the player owns them. `api/ctx`, `api/tokenGet` and `api/tokenSet` leave them out for players. MapTool can only check "visible to players" on the current map, so a hidden token on another map the player can see still appears; the GM layer is checked on every map.
- **Only the GM or a token's owner can move it** with `api/tokenMove` (the **Move to view** button). A player's chat line could move any token, including hidden NPCs, into view.
- A player who owns no character is told to ask the GM for ownership, instead of being shown someone else's.
- The README says plainly that this is a friendly-table trust model: the window works out each player's rolls, so it reads the numbers of the NPCs they attack, and MapTool sends every client the whole campaign.

### Remote: the GM key and players' links
- The relay's GM key and each player's join link stay in the campaign, so the link works from any computer. Any player's MapTool can read them, so there are now buttons to replace them:
  - **New GM key**, on the server card. The old key stops working at once.
  - **New link**, on each connection card. The player's old link stops working; devices you approved from the list keep working.
- If another GM window issues a new key, this window picks it up instead of switching the link off and saving its old key over the new one.

### Relay and player page, now in the repository
- `src/STA2e-Relay`: the relay (`api.php`) and the player page, as deployed at wizardsgate.net, plus a `config.example.php`. The real `config.php` isn't included.
- Relay version 2 adds `gm.rotateKey` and `gm.newLink`. `ping` reports the version.
- The player page offers Recover Stress only for characters who haven't had 3 from that task, and shows how many they've had.

### Development
- Checked in real MapTool (a GM and a player client against a scratch headless server with a copy of a real campaign): a GM-layer NPC and a hidden character were missing from the player's window and refused by `tokenGet`, `tokenSet` and `tokenMove`; the player rolled only as their own character; the GM still saw and moved everything.
- End-to-end tests for the player rules above (the mock follows the new macro rules), and for the Remote window against a real copy of the relay run by PHP's built-in server. The relay tests are skipped if PHP isn't installed.

## Core 1.8.2 / Remote 0.6.4

Bug fixes from the second review. Each has an end-to-end test.

### The hit choice always arrives
- The "*Name* is hit" card now appears by itself whichever token the window is showing. Before, the GM only saw an NPC's choice if that NPC happened to be on screen, and otherwise had to press ⟳.
- It also appears while a roll result is open. Before, a player in the middle of spending Momentum didn't see their own character's hit until they pressed Done.
- A waiting hit on a token that has since been deleted no longer stops the others refreshing.

### Buttons pressed twice
- **Done**, **Add 2 Threat to avoid**, the re-rolls, Momentum spends, **Give N Momentum** and the Ship tab's Incoming damage **Apply** now act once however fast they're clicked. Before, a double-click on Done banked the roll's Momentum twice, and a double-click on the Determination re-roll spent 2 Determination.

### Rules
- **A free bonus die uses the first purchase slot (p.255).** With one free die from a talent, the next bought die costs 2 and the one after 3. Before, bought dice always started at 1. The buy buttons show each die's price. GM → Settings has a house rule to keep the old, cheaper reading. The remote add-on charges the same way.
- **Recover Stress is capped at 3 per character from one task (p.278)**, not 3 in total. What one character can't take stays to give to someone else, and the card shows how many each has had. Same in the remote add-on.
- **Ram shakes both ships** when the collision takes their shields below half or a quarter, like any other damage. Before, Ram never applied Shaken.
- **Devastating Attack's extra hit keeps the weapon's Depleting quality**, so it can't shake the target.
- Avoiding one hit while another hit on the same character has been accepted leaves them Defeated. Before, the avoid cleared Defeated.

### Extended tasks
- **Done** after **Succeed at Cost** marks the progress. Before, it closed the roll and the progress was lost.
- If the GM removed the extended task while the result was open, Done says so, saves the Momentum and closes. Before, the result stayed open with no message.

### Rolling as
- The players' ship is no longer offered under "Rolling as": it assists a character's roll and doesn't roll for itself. Ships with an NPC crew are still listed.

### Smaller
- Character names are escaped in the opposed-task and extended-task chat cards.

### Remote add-on, for whoever hosts the player page
- The roll view's `allies` entries gain `recovered` (Stress recovered from this task), and the view gains `stressBy`. `stressFixed` is still sent for older player pages; it reaches 3 only when no one can recover any more.
- A player page that shows the price of bought dice should add the free bonus dice first. The GM's window is what charges, and its "Not enough Momentum" message now states the cost.

## Core 1.8.1

- A Notable NPC that has already avoided an Injury this scene no longer gets Avoid buttons, on the hit card or the Character tab. A new hit on it Defeats at once, as the rules say (p.347). Before, the buttons showed and were refused when clicked.
- The hit card no longer reads "(Spend 4 Threat (once per scene).)".

## Core 1.8.0 (unreleased)

### Avoid Injury is offered to the target (p.292)
- When an attack hits a character who can avoid the Injury, the hit **waits for their choice** instead of Defeating them at once. A red card appears at the top of the STA 2E window for whoever controls that character, on any tab, within about 6 seconds. It reads "*Name* is hit", with **Avoid: take N Stress** and **Accept the Injury**. Notable and Major NPCs get **Avoid (N Threat)** on the GM's window.
- Until they choose, the character isn't Defeated. The Injury shows "Hit: avoid or accept" on the Character tab, and its Avoid button still works there.
- **Accept** marks the character Defeated. **Avoid** removes the Injury, takes the Stress (or Threat), and leaves the character as they were before the hit.
- The GM sees every waiting choice and can answer for a player who's away.
- The hit card says who chooses and where.
- Hits that can't be avoided (Minor NPCs, supporting characters with no Values, a full Stress track) Defeat at once, as before.
- New `api/hits` macro keeps the waiting hits in shared data.

### Out-of-date windows
- A window left open across an update now warns: "This window is out of date. It's running STA 2E X but Y is installed…". It checks the new `api/version` macro every few seconds. An old window caused lost assists in testing.
- `api/libSet` no longer lets players write banked assists or extended tasks. The current window uses `api/assists` and `api/extendedPatch` for those, so only an out-of-date window would still use the old whole-list write, and it's now refused.

### Development
- `tools/sync_shared.py` also keeps `api/version.mts` and the page's version in step with `library.json`; `--check` fails if they differ.
- End-to-end tests for the waiting hit: avoid, accept, the GM's view, the NPC Threat choice and players not seeing it. Also tests for the version warning and the libSet refusal.

## Core 1.7.2 (unreleased)

- **Done** on a successful extended-task roll now marks the progress if "Mark N spaces" wasn't pressed. Before, Done banked the Momentum and the progress was lost. Spend Momentum on Additional Progress before pressing Done.
- The 6-second refresh no longer stalls in MapTool after a dropdown was used: MapTool's browser could keep the dropdown "focused" after a redraw, so the window thought the player was still typing and skipped every refresh. It now pauses only for a field that's still on the page while the window has focus.

## Core 1.7.1 (unreleased)

- The window's 6-second refresh now redraws when banked assists, opposed rolls or extended tasks change on another client. Before, only Momentum, Threat, settings and on-screen tokens did, so the GM tab's Pending list needed ⟳.

## Core 1.7.0 / Remote 0.6.3 (unreleased)

### Character rules
- **Recover Stress** (p.278): at most 3 Stress per task, counted across every purchase. Before, applying the recovered Stress reset the count, so more could be bought. The spend card shows how many of the 3 are used.
- **Avoid Injury** (p.292): avoiding an Injury also prevents being Defeated by it. The character goes back to how they were before the hit, even if they still have an older Injury. Before, any remaining Injury left them Defeated. New Injuries record whether the character was already Defeated. Injuries from before this version keep the old behavior.
- **Supporting characters with no Values** (p.291, p.347) are Defeated outright by a successful attack, like Minor NPCs, and get no Injury to avoid. Before, they got an Injury record.
- **Succeed at Cost** (p.259) is the GM's call:
  - The GM always gets the button.
  - Players get it for Warp and Regain Power, whose rules allow it.
  - Players get it on any failed task when the GM ticks **Players may choose Succeed at Cost** on the GM tab. An open result picks the change up within a few seconds.
  - Otherwise the result says to ask the GM.
  - Remote players follow the same setting.

### Tests
- End-to-end tests for each change: the Stress cap across purchases, Avoid Injury with an older Injury, Supporting with no Values, and Succeed at Cost for players, for Regain Power and for remote players.

## Core 1.6.0

### Multiplayer
- **Banked assists** go through a new `api/assists` macro that adds or removes individual assists, reading the current list in the same call. Before, each assist roll and each task that used assists rewrote the whole list, so two players banking at once lost one assist. A task could also wipe an assist banked after the window loaded.
- **Extended tasks**: marking progress re-reads the track first and saves through a new `api/extendedPatch` macro that changes only that task. Progress marked by two players stacks, and a change the GM makes to another task at the same time is kept. Players can change only progress (progress, done, the breakthrough bonus and the log). Creating, deleting and editing tasks stay with the GM.
- **Opposed tasks** (p.256): the reactive roll has an **Against** choice. When it names the attacker, only that roller picks up the Difficulty; other rollers see that it's waiting. "Whoever rolls next" keeps the old behavior. The GM tab shows who it's against.
- **End Scene** also clears banked assists.

### Tests
- End-to-end tests for each change: assists banked and used while another player banks, the opposed target, extended progress marked meanwhile, the player field limit, and End Scene.

## Core 1.5.0

### Ship combat rules
- **Shaken** (p.308-309): for a player ship, the commanding officer now picks the result. The damage leaves a "Shaken: pick a result" effect, and the Ship tab offers Brace for Impact!, Losing Power!, Casualties and Minor Damage, or Roll d20. A roll of 19-20 rolls again. Before, the result was rolled at random and a 19-20 just said "Roll Again". Several Shaken results from one attack stack up to be picked one at a time.
- Shaken results now take effect:
  - **Brace for Impact!** adds an effect, and the Roll tab warns when someone aboard tries a major action.
  - **Losing Power!** removes Reserve Power and makes the next Regain Power +1 Difficulty. The penalty is used up by that attempt.
  - **Casualties** tells the GM to add a complication.
- NPC ships always Brace for Impact, and that's now applied as an effect instead of only described.
- **Dampening** (p.227): a hit from a Dampening weapon removes the target's Reserve Power. The Ship tab's Incoming damage tool has a Dampening box for GM attacks.
- **Cumbersome** (p.227): attacking with a Cumbersome ship weapon adds +1 to the Difficulty. Before, this was only shown as text. A Cumbersome torpedo can't be fired as a salvo, so the salvo box is disabled for it.

### Tests
- New rules tests for the Shaken table and the 50%/25% thresholds, and end-to-end tests for each change above.

## Remote 0.6.2 (unreleased)

- The remote page's action list is in step with the core page again: Ram no longer lists Reserve Power and a Prepare minor action as requirements, and Reroute Power's description matches the core rule fix.

### Development
- Tests are now in the repository: `tests/rules.test.js` checks the rules engine in both pages, and `tests/e2e.test.js` drives both pages in Chromium against the built-in mock MapTool. Run them with `npm test`.
- `tools/sync_shared.py` copies the shared rules, action data and mock MapTool from the core page into the remote page and refreshes `STA2e-preview.html`. `--check` reports a copy that has drifted.
- GitHub runs the sync check, the package check and the tests on every push and pull request.

## Core 1.4.1

- The Momentum and Threat shown in the header and on the Spend Momentum card now stay current while a roll result is open. Before, they only updated after leaving the result.
- If a spend, bought die, complication buy-off, consequence or Avoid Injury looks unaffordable from the pools on screen, the window re-reads the pools and tries again before refusing. Before, an out-of-date display could refuse a spend the pool could cover.
- The GM tab's Momentum and Threat steppers change the pools by +1 / −1 instead of writing a total, so they don't undo a player's spend made a moment earlier.

## Core 1.4.0 / Remote 0.6.1

### Rules fixes
- Reroute Power: every complication rolled on the task now counts as two (Core p.185). Before, only the ship's die was doubled, and that die is always a 1, so nothing doubled.
- Phaser Arrays and torpedo salvos now ask for Area or Spread when firing (p.228-229). With Spread, Devastating Attack costs 1 Momentum and can be bought repeatedly, with one extra system hit for each (p.227). With Area there's a 1-Momentum extra-target spend.
- Ram no longer requires or spends Reserve Power (p.302).
- Raising lowered shields restores the total they had when lowered, not full shields (p.305). End Scene still restores shields to maximum (p.308).

### Multiplayer and permissions
- New `api/poolAdd` macro changes Momentum and Threat by an amount, reading the current pools in the same call. Rolls, Momentum spends, banking, complication buy-offs, opposed-task Momentum and End Scene use it, so players acting at the same time no longer overwrite each other. Costs are paid before the dice are rolled; if the pool has already been spent by someone else, the roll stops with a message.
- `api/tokenSet`: the GM and a token's owners can change anything. Other players can only change conflict-state properties (Injuries, Defeated, Stress, Shields, Breaches, Effects, Reserve Power) and can't rename or retype the token.
- `api/libSet`: players can write only banked assists, opposed rolls, extended-task progress, and clear the one-time Difficulty modifier. Momentum and Threat go through `api/poolAdd`. Only the GM can spend Threat.
- `api/tokenGet`: players only get tokens on maps they can see, and Notes are blank on tokens they don't own.
- The STA2e Remote add-on uses the same pool changes for its players' rolls, spends and banking.

- Token changes worked out from current values now re-read the token from MapTool first: applying attacks, damage, Regenerate Shields, Damage Control, repairs, First Aid and healing, Avoid Injury, rests, Stress recovery, Determination spends, Reserve Power and Regain Power, ship effects, breaches, and lowering or raising shields. Before, a player's window that hadn't been reloaded could write back old values, for example undoing damage the GM had just applied.

### Display
- The window re-reads the pools and the tokens it's showing every 6 seconds, so a change made from another client (damage applied by the GM, say) shows up without pressing ⟳. It skips this while a roll result is open or while you're typing.
- The window opens with `cachelib=false`, so after installing a new version, MapTool loads the new page rather than a cached copy of the old one.
- The add-on version is shown next to the STA 2E badge.
- Regenerate Shields is refused while shields are lowered (their maximum is 0), so Reserve Power isn't wasted.
- Apply cards remind you to buy +1 Damage, Devastating Attack, +1 Severity or +2 Shields before pressing Apply.

### Error handling
- `api/tokenSet` and `api/tokenGet` check that the token is still on the given map. If it has moved, been deleted, or its map was renamed since the window last loaded, the window now says "MapTool can't find … press ⟳" right away instead of timing out after 15 seconds.
- Apply Injury, Apply damage, the other Apply buttons and extended-task progress only show "Applied." after MapTool has saved the change. A failed save leaves the button available, and a second click while saving does nothing.

### Other
- Versions: core 1.4.0, remote 0.6.1 (the remote manifest said 0.4.0 while the docs said 0.6.0).
- Token types: new `ShieldsLowered` ship property. Re-importing `STA2e-TokenTypes.mtprops` is recommended but not required.
- `STA2e-preview.html` refreshed from the current app (it was still 1.2.0).

## Installation documentation update — 2026-10-18

- Made the character builder's native MapTool `.rptok` export the recommended import route.
- Documented token setup, refresh, permissions, and the separate Foundry JSON alternative.
- Updated the bundled add-on README and rebuilt its package; framework behavior and version remain unchanged.

## Initial GitHub import — 2026-10-18

- Imported the existing core framework 1.3.0, remote add-on 0.6.0, and token property package without changing their contents.
- Added editable package source, a reproducible package builder, and package consistency checks.
- Added installation and maintenance documentation.

Earlier development history was not available as Git commits in the supplied files.
