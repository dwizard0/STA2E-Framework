// End-to-end tests: drives the core and remote pages in Chromium against their built-in mock MapTool.
//   node tests/e2e.test.js
// Needs Playwright with Chromium (npm install, then npx playwright install chromium).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn, spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const appPath = path.join(ROOT, "src/STA2e/library/public/app.html");
const remotePath = path.join(ROOT, "src/STA2e-Remote/library/public/remote.html");
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "src/STA2e/library.json"), "utf8")).version;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.goto("file://" + path.resolve(appPath));
  await page.waitForFunction(() => window.App && !App.S.loading && App.S.order.length > 0);
  const results = await page.evaluate(async (VERSION) => {
    const A = App, S = A.S, M = MockBackend, out = [];
    const ok = (cond, name) => out.push((cond ? "PASS " : "FAIL ") + name);
    const until = async (f, ms = 3000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) return false; await new Promise(r => setTimeout(r, 20)); } return true; };
    const lastChat = () => (M.log[M.log.length - 1] || {}).html || "";
    const btn = (re) => [...document.querySelectorAll("button")].find(b => re.test(b.textContent));
    const toastsNow = () => [...document.querySelectorAll(".toast")].map(t => t.textContent);

    // ---- 1. Pools: pay before rolling, bank as a delta ----
    M.lib.Momentum = 2; M.lib.Threat = 6; await A.refreshPools();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1, buy: [1, 0, 0] });
    window.MockDice = [1, 2, 3];
    await A.doRoll();
    ok(M.lib.Momentum === 1, "buying a die takes 1 Momentum from the pool before rolling (pool " + M.lib.Momentum + ")");
    ok(S.r.result && S.r.result.momentumRoll === 3, "roll generated 3 Momentum");
    A.finishRoll(); await until(() => !S.r.result);
    ok(M.lib.Momentum === 4, "3 leftover Momentum banked (pool " + M.lib.Momentum + ")");
    ok(/3 Momentum saved/.test(lastChat()), "outcome card reports what was banked");

    M.lib.Momentum = 5; await A.refreshPools();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 });
    window.MockDice = [1, 2]; await A.doRoll();
    A.finishRoll(); await until(() => !S.r.result);
    ok(M.lib.Momentum === 6 && /1 Momentum saved.*1 lost/.test(lastChat()), "banking past 6 reports the lost Momentum (" + lastChat().replace(/<[^>]+>/g, "").slice(-60) + ")");

    // ---- 2. Stale cache: someone else spent the pool; the roll stops instead of overwriting ----
    M.lib.Momentum = 0; S.lib.Momentum = 6;
    const logLen = M.log.length;
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1, buy: [1, 0, 0] });
    window.MockDice = [1, 2, 3];
    try { await A.doRoll(); } catch (e) { }
    ok(M.lib.Momentum === 0 && M.log.length === logLen && !S.r.result, "stale pool: roll refused, nothing rolled or overwritten");
    ok(S.lib.Momentum === 0, "client pool corrected from the macro's answer");
    ok(/Not enough Momentum/.test((document.querySelector(".toast") || {}).textContent || ""), "player sees why");
    // Stale result open: the window thinks 2 + 0 is enough, the macro refuses, the header shows the real pool.
    M.lib.Momentum = 2; await A.refreshPools();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 2 }); window.MockDice = [3, 4]; await A.doRoll();
    M.lib.Momentum = 0;
    try { await A.spend("Create Trait", 2); } catch (e) { }
    ok(/in the group pool \(Momentum 0/.test((document.querySelector(".toast") || {}).textContent || ""), "open result, pool emptied meanwhile: the macro refuses the spend");
    ok(/MOMENTUM\s*0/i.test(document.querySelector(".pool.mom").textContent.replace(/\s+/g, " ")) && !S.r.result.spentLog.length, "header redrawn with the real pool (0), nothing recorded as spent");
    S.r.result = null;

    // ---- 2b. Display behind the pool (someone added Momentum): re-read before refusing ----
    M.lib.Momentum = 2; S.lib.Momentum = 0;
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 2 }); window.MockDice = [3, 4]; await A.doRoll();
    ok(S.r.result && S.r.result.rollLeft === 0, "result open with no Momentum from the roll");
    await A.spend("Create Trait", 2);
    ok(M.lib.Momentum === 0 && S.r.result.spentLog.join() === "Create Trait (2)", "stale-low display: spend re-reads the pool and goes through (pool " + M.lib.Momentum + ", log " + S.r.result.spentLog.join() + ")");
    S.lib.Momentum = 0; M.lib.Momentum = 0;
    await A.spend("Create Trait", 2);
    ok(/Not enough Momentum for Create Trait/.test((document.querySelector(".toast") || {}).textContent || "") && S.r.result.spentLog.length === 1, "really short: still refused after re-reading");
    // The 6-second refresh keeps the header and the spend card current while the result stays open.
    M.lib.Momentum = 3;
    const seenPool = await until(() => /MOMENTUM\s*3/i.test(document.querySelector(".pool.mom").textContent.replace(/\s+/g, " ")), 7500);
    ok(seenPool && S.r.result, "open result: header shows Momentum 3 from the background refresh, result still open");
    ok(/Group pool: 3/.test(document.body.textContent), "open result: Spend Momentum card shows Group pool: 3");
    S.r.result = null;
    M.lib.Momentum = 1; S.lib.Momentum = 0;
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1, buy: [1, 0, 0] }); window.MockDice = [1, 2, 3];
    await A.doRoll();
    ok(S.r.result && M.lib.Momentum === 0, "stale-low display: buying a die re-reads the pool and rolls (pool " + M.lib.Momentum + ")");
    S.r.result = null;
    // GM steppers change the pool by one, not to the total on screen.
    M.lib.Momentum = 0; S.lib.Momentum = 2; S.tab = "gm"; A.render();
    const poolsCard = [...document.querySelectorAll(".card")].find(c => /^Pools/.test(c.querySelector("h3").textContent));
    const plus = [...poolsCard.querySelectorAll("button")].find(b => b.textContent.trim() === "+");
    plus.click(); await until(() => M.lib.Momentum !== 0);
    ok(M.lib.Momentum === 1, "GM + on a stale Momentum display adds 1 (pool " + M.lib.Momentum + ")");
    S.tab = "roll"; A.render();

    // ---- 3. Player permissions ----
    M.ctx.isGM = false; M.tokens.npc1.props.Notes = "GM secret: is a changeling";
    await A.reload();
    let r = await A.api("libSet", { values: { Threat: 0, Settings: { x: 1 } } });
    ok(r.ok === 0 && r.refused.join() === "Threat,Settings" && M.lib.Threat === 6, "player can't write Threat or Settings");
    r = await A.api("libSet", { values: { DiffOneTime: { value: 3, reason: "x" } } });
    ok(r.ok === 0, "player can't set a one-time modifier");
    r = await A.api("libSet", { values: { DiffOneTime: { value: 0, reason: "" }, Opposed: {} } });
    ok(r.ok === 1, "player can clear the one-time modifier and set opposed rolls");
    r = await A.api("tokenSet", { id: "npc1", map: "Bridge", props: { Daring: 20 }, name: "Renamed", type: "Basic" });
    ok(r.ok === 0 && M.tokens.npc1.props.Daring === 11 && M.tokens.npc1.name === "Jem'Hadar Soldier" && M.tokens.npc1.type === "STA2e Character", "player can't change an NPC's stats, name or type");
    r = await A.api("tokenSet", { id: "npc1", map: "Bridge", props: { Injuries: "[]", Defeated: 1, StressText: "" } });
    ok(r.ok === 1, "player can still apply an Injury to an NPC");
    r = await A.api("tokenSet", { id: "pc1", map: "Bridge", props: { Daring: 10 } });
    ok(r.ok === 1, "owner can edit their own character");
    let threw = ""; try { await A.addPools(0, -1); } catch (e) { threw = e.message; }
    ok(/Only the GM/.test(threw) && M.lib.Threat === 6, "player can't spend Threat");
    await A.addPools(0, 2); ok(M.lib.Threat === 8, "player can add Threat");
    ok(A.tok("npc1").p.Notes === "", "NPC Notes hidden from players");
    S.tab = "character"; S.charId = "npc1"; A.render();
    ok(!/changeling/.test(document.body.textContent), "Character tab doesn't show NPC Notes to players");
    M.ctx.isGM = true; await A.reload();
    ok(A.tok("npc1").p.Notes.indexOf("changeling") >= 0, "GM still sees NPC Notes");
    M.tokens.npc1.props.Daring = 11;

    // ---- 4. Phaser Arrays: Spread choice, repeatable Devastating Attack ----
    M.lib.Momentum = 0; M.lib.Threat = 6; await A.refreshPools();
    const fire = A.actionById("tac_fire_energy");
    A.newRoll("pc1"); A.startAction(fire); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "ship2"; S.r.atk.weapon = "Phaser Arrays"; S.tab = "roll"; A.render();
    ok(/Area or Spread/.test(document.body.textContent), "Arrays show the Area-or-Spread choice");
    window.MockDice = [1, 1, 1]; await A.doRoll();
    ok(S.r.result && S.r.result.success, "attack hits");
    let dev = btn(/^Devastating Attack/);
    ok(dev && /\(1\)$/.test(dev.textContent), "Spread: Devastating Attack costs 1 (" + (dev && dev.textContent) + ")");
    dev.click(); await until(() => S.r.result.extra.devastating === 1);
    dev = btn(/^Devastating Attack/);
    ok(dev && !dev.disabled && /#2/.test(dev.textContent), "Spread: Devastating Attack can be bought again");
    dev.click(); await until(() => S.r.result.extra.devastating === 2);
    window.MockDice = [12, 5, 4, 15];
    await A.applyShipAttack();
    const card = lastChat();
    ok(/Devastating Attack 1:/.test(card) && /Devastating Attack 2:/.test(card), "two Devastating hits applied");
    ok(/Spread/.test(card), "attack card names the Spread choice");
    A.finishRoll(); await until(() => !S.r.result);

    A.newRoll("pc1"); A.startAction(fire); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "ship2"; S.r.atk.weapon = "Phaser Arrays"; S.r.atk.aos = "area";
    window.MockDice = [1, 1, 1]; await A.doRoll();
    dev = btn(/^Devastating Attack/);
    ok(dev && /\(2\)$/.test(dev.textContent), "Area: Devastating Attack costs 2");
    ok(!!btn(/^Extra target \(Area\)/), "Area: extra-target spend offered");
    dev.click(); await until(() => S.r.result.extra.devastating === 1);
    ok(btn(/^Devastating Attack/).disabled, "without Spread it can only be bought once");
    S.r.result = null;

    // ---- 5. Ram doesn't need Reserve Power ----
    const ship = A.tok("ship1");
    await A.saveToken(ship, { ReservePower: 0 });
    A.newRoll("pc1"); A.startAction(A.actionById("helm_ram")); S.r.atk.target = "ship2";
    window.MockDice = [1, 2, 3]; await A.doRoll();
    ok(S.r.result && !!S.r.result.ev, "Ram rolls without Reserve Power");
    ok(Number(M.tokens.ship1.props.ReservePower) === 0, "Ram doesn't touch Reserve Power");
    S.r.result = null;

    // ---- 6. Shields: lowering and raising keeps the damaged total ----
    await A.saveToken(ship, { Shields: 10, ShieldsRaised: 1, ReservePower: 1 });
    S.tab = "ship"; S.shipId = "ship1"; A.render();
    const box = () => [...document.querySelectorAll("label")].find(l => /Shields raised/.test(l.textContent)).querySelector("input");
    box().click(); await until(() => Number(M.tokens.ship1.props.ShieldsRaised) === 0);
    ok(Number(M.tokens.ship1.props.Shields) === 0 && Number(M.tokens.ship1.props.ShieldsLowered) === 10, "lowered: shields 0, total 10 kept");
    await until(() => !box().checked || true); A.render();
    box().click(); await until(() => Number(M.tokens.ship1.props.ShieldsRaised) === 1);
    ok(Number(M.tokens.ship1.props.Shields) === 10, "raised: back to 10, not full 16 (got " + M.tokens.ship1.props.Shields + ")");
    S.tab = "gm"; S.endScenePrep = false; A.render(); btn(/^End scene\u2026$/).click(); btn(/^End the scene$/).click();
    await until(() => /Scene ends/.test((M.log[M.log.length - 1] || {}).html || "")); await new Promise(r => setTimeout(r, 50));
    ok(Number(M.tokens.ship1.props.Shields) === 16 && M.tokens.ship1.props.ShieldsLowered === "", "new scene: shields to max (" + M.tokens.ship1.props.Shields + ")");

    // ---- 7. Reroute: all complications on the task double ----
    await A.saveToken(ship, { ReroutedSystem: "Sensors" });
    A.newRoll("pc1"); A.startAction(A.actionById("sen_sweep")); S.r.baseDiff = 1;
    window.MockDice = [3, 20]; await A.doRoll();
    ok(S.r.result.comps.length === 2, "rerouted Sensors: leader's one 20 counts as two complications (" + S.r.result.comps.length + ")");
    S.r.result = null;

    // ---- 8. Token moved since the window loaded: clear error, Apply stays available ----
    M.ctx.isGM = false; await A.reload();
    A.newRoll("pc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "npc1"; S.r.atk.injury = "stun";
    window.MockDice = [1, 2]; await A.doRoll();
    M.tokens.npc1.map = "Other";            // moved after the window loaded
    const injBefore = String(M.tokens.npc1.props.Injuries || "[]");
    try { await A.applyPersonalAttack(); } catch (e) { }
    const toast = (document.querySelector(".toast") || {}).textContent || "";
    ok(/can't find Jem'Hadar Soldier on map/.test(toast), "moved token: clear message instead of a 15 s timeout (" + toast.slice(0, 60) + ")");
    ok(!S.r.result.applied && !!btn(/^Apply Injury$/), "moved token: result not marked Applied, button still there");
    ok(String(M.tokens.npc1.props.Injuries || "[]") === injBefore, "moved token: nothing written");
    await A.reload();                       // ⟳ picks up the new map
    const res8 = S.r.result;
    ok(!!res8 && !res8.applied, "after reload the open result is still unapplied");
    const p1 = A.applyPersonalAttack(), p2 = A.applyPersonalAttack();   // double click
    await p1; await p2;
    const inj = JSON.parse(M.tokens.npc1.props.Injuries || "[]");
    ok(res8.applied && inj.length === 1, "after reload: injury applied once, despite a double click (" + inj.length + ")");
    ok(/Applied\./.test(document.body.textContent), "card shows Applied. only after the save");
    M.tokens.npc1.map = "Bridge"; M.tokens.npc1.props.Injuries = "[]"; M.tokens.npc1.props.Defeated = 0;
    M.ctx.isGM = true; await A.reload(); S.r.result = null;

    // ---- 9. Stale token data: someone else changed the token after this window loaded ----
    M.tokens.ship1.props.Shields = 16; M.tokens.ship1.props.ReservePower = 1; M.tokens.ship1.props.Breaches = "{}";
    M.ctx.isGM = false; await A.reload();
    M.tokens.ship1.props.Shields = 5;       // the GM's window applied damage; this window still thinks 16
    A.newRoll("pc1"); A.startAction(A.actionById("ops_regen")); window.MockDice = [1, 2, 3]; await A.doRoll();
    await A.applySimpleEffect();
    ok(Number(M.tokens.ship1.props.Shields) === 9, "Regenerate Shields works from the current 5 shields: 5 + Engineering 4 = 9 (got " + M.tokens.ship1.props.Shields + ")");
    ok(/regains 4 shields \(9\/16\)/.test(lastChat()), "card reports the real gain (" + lastChat().replace(/<[^>]+>/g, "").slice(-45) + ")");
    ok(M.tokens.ship1.props.ShieldsText === "9 / 16", "hover-sheet text matches (" + M.tokens.ship1.props.ShieldsText + ")");
    S.r.result = null;

    M.tokens.npc1.props.Injuries = JSON.stringify([{ id: "gm1", name: "GM's earlier hit", severity: 2, kind: "stun", treated: false }]);
    A.newRoll("pc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "npc1"; window.MockDice = [1, 2]; await A.doRoll();
    await A.applyPersonalAttack();
    const inj9 = JSON.parse(M.tokens.npc1.props.Injuries);
    ok(inj9.length === 2 && inj9[0].id === "gm1", "attack adds to the Injuries the GM applied meanwhile (" + inj9.length + ")");
    S.r.result = null;

    M.ctx.isGM = true; await A.reload();
    const sh = A.tok("ship1");
    M.tokens.ship1.props.Breaches = JSON.stringify({ Sensors: { count: 2, patched: false } });   // another client added breaches
    S.tab = "ship"; S.shipId = "ship1"; A.render();            // window still shows 0 on Sensors
    const row = [...document.querySelectorAll("tr")].find(tr => /^Sensors/.test(tr.textContent));
    row.querySelector(".stepper button:last-child").click();
    await until(() => (JSON.parse(M.tokens.ship1.props.Breaches || "{}").Sensors || {}).count === 3);
    ok((JSON.parse(M.tokens.ship1.props.Breaches).Sensors || {}).count === 3, "breach + adds one to the current count (2 -> 3), not 0 -> 1");
    M.tokens.npc1.props.Injuries = "[]"; M.tokens.npc1.props.Defeated = 0; M.tokens.ship1.props.Breaches = "{}"; M.tokens.ship1.props.Shields = 16;
    await A.reload(); S.tab = "roll";

    // ---- 10. Version shown; regenerate refused while shields are lowered; on-screen tokens refresh by themselves ----
    ok(document.querySelector(".brand").textContent.replace(/\s+/g, "").endsWith(VERSION), "header shows the add-on version " + VERSION + " (" + document.querySelector(".brand").textContent + ")");
    M.tokens.ship1.props.ShieldsRaised = 0; M.tokens.ship1.props.Shields = 0; M.tokens.ship1.props.ReservePower = 1; await A.reload();
    A.newRoll("pc1"); A.startAction(A.actionById("ops_regen")); window.MockDice = [1, 2, 3]; await A.doRoll();
    ok(!S.r.result && /shields are lowered/.test((document.querySelector(".toast") || {}).textContent || ""), "Regenerate Shields refused while shields are lowered");
    ok(Number(M.tokens.ship1.props.ReservePower) === 1, "...and Reserve Power isn't spent");
    M.tokens.ship1.props.ShieldsRaised = 1; M.tokens.ship1.props.Shields = 16; await A.reload();
    S.tab = "ship"; S.shipId = "ship1"; A.render();
    M.tokens.ship1.props.Shields = 7;       // another client damages the ship; this window does nothing
    const seen = await until(() => /Shields 7 \/ 16/.test(document.body.textContent), 9000);
    ok(seen, "Ship tab shows another client's change within a few seconds, without pressing reload");
    M.tokens.ship1.props.Shields = 16; await A.reload(); S.tab = "roll";

    // ---- 11. Ship combat: Shaken picked by the commanding officer, Losing Power, Brace, Dampening, Cumbersome ----
    const effects = (id) => JSON.parse(M.tokens[id].props.Effects || "[]");
    const hasEff = (id, key) => effects(id).some(e => e.key === key);
    // Incoming damage that takes the players' ship from full to between 25% and 50%: one Shaken result.
    async function incomingTo(id, extra) {
      await A.reload();
      const s = A.tok(id), mx = R.shieldsMax(s.p), fin = Math.ceil(mx * 0.6);
      M.tokens[id].props.Shields = mx; await A.reload();
      S.dmgTool = Object.assign({ damage: fin + R.resistance(A.tok(id).p), piercing: false, depleting: false, highYield: false, comps: 0, system: "Structure" }, extra || {});
      S.tab = "ship"; S.shipId = id; A.render();
      const before = M.log.length;
      const card = [...document.querySelectorAll(".card")].find(c => /^Incoming damage/.test((c.querySelector("h3") || {}).textContent || ""));
      [...card.querySelectorAll("button")].find(b => b.textContent === "Apply").click();
      await until(() => M.log.length > before);
    }
    const R = window.Rules;
    M.ctx.isGM = true; M.tokens.ship1.props.Effects = "[]"; M.tokens.ship2.props.Effects = "[]";
    M.tokens.ship1.props.ReservePower = 1; M.tokens.ship1.props.RegainAttempts = 0;
    await incomingTo("ship1");
    ok(effects("ship1").some(e => e.key === "shaken" && Number(e.count) === 1), "PC ship shaken: a Shaken result is left for the commanding officer (" + M.tokens.ship1.props.Effects + ")");
    ok(/commanding officer picks a result/.test(lastChat()), "damage card says the commanding officer picks");
    A.render();
    const shakenCard = () => [...document.querySelectorAll(".card")].find(c => /^Shaken/.test((c.querySelector("h3") || {}).textContent || ""));
    ok(!!shakenCard(), "Ship tab shows the Shaken card");
    [...shakenCard().querySelectorAll("button")].find(b => b.textContent === "Losing Power!").click();
    await until(() => !hasEff("ship1", "shaken"));
    ok(!hasEff("ship1", "shaken") && hasEff("ship1", "losingPower") && Number(M.tokens.ship1.props.ReservePower) === 0, "Losing Power: Reserve Power lost, Losing Power effect added, nothing left to pick");
    ok(/Losing Power!/.test(lastChat()), "chat card reports the pick");
    A.newRoll("pc1"); A.startAction(A.actionById("ops_regain"));
    ok(S.r.baseDiff === 2 && /Losing Power/.test(S.r.diffNote), "next Regain Power is +1 Difficulty (" + S.r.baseDiff + ", " + S.r.diffNote + ")");
    window.MockDice = [1, 1, 1]; await A.doRoll();
    await until(() => !hasEff("ship1", "losingPower"));
    ok(!hasEff("ship1", "losingPower") && Number(M.tokens.ship1.props.RegainAttempts) === 1, "the Regain Power attempt uses up the Losing Power penalty");
    S.r.result = null;

    await incomingTo("ship1");
    A.render();
    window.MockDice = [19, 20, 3];
    [...shakenCard().querySelectorAll("button")].find(b => b.textContent === "Roll d20").click();
    await until(() => !hasEff("ship1", "shaken"));
    ok(hasEff("ship1", "brace") && /d20: 19, 20, 3/.test(lastChat()), "Roll d20: 19 and 20 roll again, 3 is Brace for Impact (" + lastChat().replace(/<[^>]+>/g, "").slice(-60) + ")");
    A.newRoll("pc1"); A.startAction(A.actionById("tac_trait")); S.tab = "roll"; A.render();
    ok(/Brace for Impact on U\.S\.S\. Veritas: no major action/.test(document.body.textContent), "major action from aboard a braced ship shows the Brace for Impact notice");

    await incomingTo("ship2");
    ok(hasEff("ship2", "brace") && !hasEff("ship2", "shaken") && /NPC ships always brace/.test(lastChat()), "NPC ship shaken: Brace for Impact applied, no pick");

    M.tokens.ship1.props.Effects = "[]"; M.tokens.ship1.props.ReservePower = 1;
    await incomingTo("ship1", { dampening: true, damage: 1 });
    ok(Number(M.tokens.ship1.props.ReservePower) === 0 && /Dampening/.test(lastChat()), "incoming Dampening damage drains Reserve Power");

    // Positron torpedoes: Calibration, Cumbersome, Dampening.
    M.tokens.ship1.props.ShipWeapons = JSON.stringify([{ kind: "torpedo", type: "Positron", name: "Positron Torpedoes" }]);
    M.tokens.ship1.props.Effects = "[]"; M.tokens.ship2.props.Effects = "[]"; M.tokens.ship2.props.ReservePower = 1;
    M.lib.Momentum = 0; M.lib.Threat = 6; await A.reload();
    A.newRoll("pc1"); A.startAction(A.actionById("tac_fire_torpedo")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "ship2"; S.r.atk.salvo = true; S.tab = "roll"; A.render();
    const salvoBox = [...document.querySelectorAll("label")].find(l => /^Salvo/.test(l.textContent));
    ok(salvoBox && salvoBox.querySelector("input").disabled && !S.r.atk.salvo, "Cumbersome torpedo: salvo box disabled and cleared (" + (salvoBox && salvoBox.textContent) + ")");
    ok(/\+1 Cumbersome/.test(document.body.textContent), "Cumbersome shows in the Difficulty");
    window.MockDice = [1, 1, 1]; await A.doRoll();
    ok(S.r.result && S.r.result.difficulty === 4, "Cumbersome torpedo attack is Difficulty 3 + 1 = " + (S.r.result && S.r.result.difficulty));
    ok(M.lib.Threat === 7, "single torpedo adds 1 Threat, not a salvo's 3 (Threat " + M.lib.Threat + ")");
    window.MockDice = [12];
    await A.applyShipAttack();
    ok(Number(M.tokens.ship2.props.ReservePower) === 0 && /Dampening: Klingon Bird-of-Prey loses its Reserve Power/.test(lastChat()), "Dampening torpedo hit drains the target's Reserve Power");
    S.r.result = null;
    M.tokens.ship1.props.ShipWeapons = JSON.stringify([{ kind: "energy", type: "Phaser", delivery: "Arrays", name: "Phaser Arrays" }, { kind: "torpedo", type: "Photon", name: "Photon Torpedoes" }]);
    ["ship1", "ship2"].forEach(id => { const p = M.tokens[id].props; p.Effects = "[]"; p.ReservePower = 1; p.RegainAttempts = 0; p.Breaches = "{}"; });
    M.tokens.ship1.props.Shields = 16; await A.reload(); S.tab = "roll";

    // ---- 12. Shared data: assists, opposed target, extended progress, End Scene ----
    M.ctx.isGM = false; M.lib.Opposed = null; await A.reload();
    // Another player banked an assist for Vale a moment ago; this window hasn't seen it.
    M.lib.Assists = { pc1: [{ id: "other", fromId: "npc1", fromName: "Someone", attr: "Control", dept: "Command", tn: 10, critMax: 1, dice: [5], at: 1 }] };
    S.lib.Assists = {};
    A.newRoll("pc2"); Object.assign(S.r, { mode: "assist", attr: "Control", dept: "Medicine", targets: ["pc1"] });
    window.MockDice = [4]; await A.doRoll();
    ok(M.lib.Assists.pc1 && M.lib.Assists.pc1.length === 2 && M.lib.Assists.pc1[0].id === "other", "banking an assist keeps one another player banked meanwhile (" + (M.lib.Assists.pc1 || []).length + " banked)");
    S.r.result = null;
    M.lib.Momentum = 3; await A.refreshPools();
    M.lib.Assists.pc1.push({ id: "late", fromId: "pc2", fromName: "Dr. Yilil", attr: "Control", dept: "Medicine", tn: 10, critMax: 1, dice: [6], at: 2 });
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 });
    window.MockDice = [1, 2]; await A.doRoll();
    ok(S.r.result && S.r.result.assists.length === 2, "task uses the 2 assists this window knew about");
    ok(M.lib.Assists.pc1 && M.lib.Assists.pc1.length === 1 && M.lib.Assists.pc1[0].id === "late", "using assists removes only those, keeping one banked meanwhile");
    A.finishRoll(); await until(() => !S.r.result);

    A.newRoll("pc2"); Object.assign(S.r, { mode: "opposed", attr: "Control", dept: "Medicine", opposeId: "npc1" }); S.tab = "roll"; A.render();
    ok(/Against/.test(document.body.textContent), "opposed roll asks who it's against");
    window.MockDice = [1, 2]; await A.doRoll();
    ok(M.lib.Opposed && M.lib.Opposed.forId === "npc1" && M.lib.Opposed.forName === "Jem'Hadar Soldier", "opposed Difficulty stored against the Jem'Hadar");
    S.r.result = null;
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); A.render();
    ok(/is waiting for Jem'Hadar Soldier/.test(document.body.textContent) && !/Opposed: Dr\. Yilil/.test(document.body.textContent), "another roller doesn't pick it up");
    M.ctx.isGM = true; await A.reload();   // the GM rolls for the NPC
    A.newRoll("npc1"); Object.assign(S.r, { attr: "Control", dept: "Security" }); A.render();
    ok(/Opposed: Dr\. Yilil set Difficulty/.test(document.body.textContent), "the named attacker picks it up");
    M.ctx.isGM = false; await A.reload();

    M.ctx.isGM = true;
    M.lib.Extended = { list: [
      { id: "x1", kind: "task", name: "Repair the core", track: 10, progress: 0, difficulty: 1, resistance: 0, breakthroughs: false, log: [] },
      { id: "x2", kind: "task", name: "Decode", track: 8, progress: 0, difficulty: 1, resistance: 0, breakthroughs: false, log: [] }] };
    M.ctx.isGM = false; await A.reload();
    M.lib.Extended.list[0].progress = 3; M.lib.Extended.list[1].name = "Decode the signal";   // meanwhile, elsewhere
    A.startExtended("x1"); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" });
    window.MockDice = [1, 2]; await A.doRoll();
    const mark = btn(/^Mark \d+ space/);
    const n = mark ? Number(mark.textContent.match(/\d+/)[0]) : 0;
    mark && mark.click(); await until(() => M.lib.Extended.list[0].progress !== 3);
    ok(n > 0 && M.lib.Extended.list[0].progress === Math.min(10, 3 + n), "marking progress adds to what others marked meanwhile (3 + " + n + " = " + M.lib.Extended.list[0].progress + ")");
    ok(M.lib.Extended.list[1].name === "Decode the signal", "a change to another task made meanwhile is kept");
    r = await A.api("extendedPatch", { id: "x1", patch: { difficulty: 0 } });
    ok(r.ok === 0 && r.refused.join() === "difficulty" && M.lib.Extended.list[0].difficulty === 1, "player can't change a task's Difficulty through extendedPatch");
    S.r.result = null;

    M.ctx.isGM = true; await A.reload();
    M.lib.Assists = { pc1: [{ id: "old", fromId: "pc2", fromName: "Dr. Yilil", tn: 10, critMax: 1, dice: [3], at: 3 }] }; await A.refreshPools();
    S.tab = "gm"; S.endScenePrep = false; A.render();
    btn(/^End scene\u2026$/).click(); btn(/^End the scene$/).click(); await until(() => /Scene ends/.test((M.log[M.log.length - 1] || {}).html || "")); await new Promise(r => setTimeout(r, 50));
    ok(!Object.keys(M.lib.Assists || {}).length && !(M.lib.Opposed && M.lib.Opposed.value !== undefined), "End Scene clears banked assists and the opposed Difficulty");
    // Done on a successful extended roll marks the progress when "Mark N spaces" wasn't pressed.
    M.ctx.isGM = true;
    M.lib.Extended = { list: [{ id: "x3", kind: "task", name: "Done marks", track: 10, progress: 0, difficulty: 0, resistance: 0, breakthroughs: false, log: [] }] };
    M.ctx.isGM = false; await A.reload();
    A.startExtended("x3"); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" }); S.tab = "roll"; A.render();
    window.MockDice = [1, 2]; await A.doRoll();
    const markBtn = btn(/^Mark \d+ space/), want = markBtn ? Number(markBtn.textContent.match(/\d+/)[0]) : -1;
    A.finishRoll(); await until(() => !S.r.result);
    ok(want > 0 && M.lib.Extended.list[0].progress === want && !S.r.result, "Done marks " + want + " spaces without pressing Mark (progress " + M.lib.Extended.list[0].progress + ")");
    // A dropdown left "focused" after a redraw doesn't stop the refresh.
    S.tab = "extended"; A.render();
    const ghost = document.createElement("select"); document.body.appendChild(ghost); ghost.focus(); ghost.remove();
    M.lib.Extended.list[0].progress = 9;
    const ghostOk = await until(() => /Progress 9 \/ 10/.test(document.body.textContent), 9000);
    ok(ghostOk, "refresh keeps running after a focused dropdown is removed from the page");
    M.ctx.isGM = true; await A.reload();

    // Another client banks an assist; the GM tab's Pending list shows it without pressing reload.
    S.tab = "gm"; A.render();
    M.lib.Assists = { pc1: [{ id: "bg", fromId: "pc2", fromName: "Dr. Yilil", tn: 10, critMax: 1, dice: [4], at: 4 }] };
    const pendingSeen = await until(() => /Dr\. Yilil \u2192 Lt\. Jordan Vale|Dr\. Yilil.*Jordan Vale/.test(document.body.textContent), 9000);
    ok(pendingSeen, "GM tab shows an assist banked on another client within a few seconds");
    M.lib.Extended = { list: [] }; M.lib.Assists = {}; M.lib.Opposed = null;
    ["ship1", "ship2"].forEach(id => { M.tokens[id].props.Effects = "[]"; });
    await A.reload(); S.tab = "roll";

    // ---- 13. Characters: Recover Stress cap, Avoid Injury and Defeated, Supporting without Values, Succeed at Cost ----
    const pick = (sel, value) => { sel.value = value; sel.dispatchEvent(new Event("change", { bubbles: true })); };
    M.lib.Momentum = 10; M.tokens.pc2.props.Stress = 5; await A.reload();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); S.tab = "roll"; A.render();
    window.MockDice = [1, 2]; await A.doRoll();
    for (let i = 1; i <= 2; i++) { btn(/^Recover 1 Stress/).click(); await until(() => S.r.result.extra.stressBought === i); }
    const stressSel = [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "pc2"));
    pick(stressSel, "pc2"); await until(() => Number(M.tokens.pc2.props.Stress) === 3);
    ok(Number(M.tokens.pc2.props.Stress) === 3, "2 Stress recovered for Dr. Yilil (5 -> " + M.tokens.pc2.props.Stress + ")");
    ok(!btn(/^Recover 1 Stress/).disabled && /Dr\. Yilil 2 of 3/.test(document.body.textContent), "more can still be bought, and the card says Dr. Yilil has had 2 of 3");
    // The cap is 3 per character from one task (p.278), not 3 in total: the rest goes to someone else.
    M.tokens.pc1.props.Stress = 2;
    for (let i = 3; i <= 4; i++) { btn(/^Recover 1 Stress/).click(); await until(() => S.r.result.extra.stressBought === i); }
    const stressSel2 = () => [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "pc2" || o.value === "pc1"));
    pick(stressSel2(), "pc2"); await until(() => Number(M.tokens.pc2.props.Stress) === 2);
    ok(Number(M.tokens.pc2.props.Stress) === 2 && S.r.result.extra.stressFix === 1, "Dr. Yilil takes only her third (Stress " + M.tokens.pc2.props.Stress + "); 1 is left to give");
    await until(() => !!stressSel2() && ![...stressSel2().options].some(o => o.value === "pc2"));
    ok(![...stressSel2().options].some(o => o.value === "pc2") && [...stressSel2().options].some(o => o.value === "pc1"), "she's no longer offered; Lt. Vale still is");
    pick(stressSel2(), "pc1"); await until(() => Number(M.tokens.pc1.props.Stress) === 1);
    ok(Number(M.tokens.pc1.props.Stress) === 1 && S.r.result.extra.stressFix === 0, "the leftover Stress recovery goes to another character");
    A.finishRoll(); await until(() => !S.r.result);
    M.tokens.pc1.props.Stress = 0; await A.reload();

    // A hit that can be avoided waits for the target's choice (p.292). Dr. Yilil had an older, treated Injury and was back on her feet.
    M.tokens.pc2.props.Stress = 0; M.tokens.pc2.props.Defeated = 0; M.lib.Hits = {};
    M.tokens.pc2.props.Injuries = JSON.stringify([{ id: "old1", name: "Old burn", severity: 1, kind: "stun", treated: true }]);
    M.lib.Threat = 6; await A.reload();
    A.newRoll("npc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "pc2"; window.MockDice = [1, 2]; await A.doRoll();
    await A.applyPersonalAttack();
    let injP = JSON.parse(M.tokens.pc2.props.Injuries);
    ok(injP.length === 2 && injP[1].pending === 1 && injP[1].prevDefeated === 0 && Number(M.tokens.pc2.props.Defeated) === 0, "the hit waits for her choice: Injury marked waiting, not Defeated yet");
    ok(Object.keys(M.lib.Hits || {}).length === 1 && /Dr\. Yilil chooses:/.test(lastChat()), "a waiting hit is shared and the hit card says she chooses");
    S.r.result = null;
    // Her player's window (she's owned by this player) shows the choice above any tab.
    M.ctx.isGM = false; await A.reload(); S.tab = "extended"; A.render();
    const hitCard = () => [...document.querySelectorAll(".card")].find(c => /^Dr\. Yilil is hit/.test((c.querySelector("h3") || {}).textContent || ""));
    ok(!!hitCard() && /Avoid: take \d+ Stress/.test(hitCard().textContent) && /Accept the Injury/.test(hitCard().textContent), "her player sees 'Dr. Yilil is hit' with Avoid and Accept, on any tab");
    [...hitCard().querySelectorAll("button")].find(b => /^Avoid: take/.test(b.textContent)).click();
    await until(() => JSON.parse(M.tokens.pc2.props.Injuries).length === 1);
    ok(Number(M.tokens.pc2.props.Defeated) === 0 && JSON.parse(M.tokens.pc2.props.Injuries)[0].id === "old1" && Number(M.tokens.pc2.props.Stress) > 0,
      "Avoid: the new Injury is gone, she takes the Stress, isn't Defeated, and the old Injury is kept");
    await until(() => !hitCard());
    ok(!Object.keys(M.lib.Hits || {}).length && !hitCard(), "the choice card goes away once she's chosen");
    // A second hit, accepted this time.
    M.ctx.isGM = true; M.tokens.pc2.props.Stress = 0; await A.reload();
    A.newRoll("npc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "pc2"; window.MockDice = [1, 2]; await A.doRoll();
    await A.applyPersonalAttack(); S.r.result = null; S.tab = "roll"; A.render();
    ok(!!hitCard(), "the GM sees the choice for a player's character too");
    [...hitCard().querySelectorAll("button")].find(b => b.textContent === "Accept the Injury").click();
    await until(() => Number(M.tokens.pc2.props.Defeated) === 1);
    injP = JSON.parse(M.tokens.pc2.props.Injuries);
    ok(Number(M.tokens.pc2.props.Defeated) === 1 && injP.length === 2 && !injP[1].pending && !Object.keys(M.lib.Hits || {}).length && /takes the Injury/.test(lastChat()),
      "Accept: she's Defeated, the Injury stays, the choice is cleared");
    // A Notable NPC's choice is the GM's, paid in Threat.
    M.tokens.npc1.props.Injuries = "[]"; M.tokens.npc1.props.Defeated = 0; M.lib.NpcAvoidUsed = {}; await A.reload();
    A.newRoll("pc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "npc1"; window.MockDice = [1, 2]; await A.doRoll();
    await A.applyPersonalAttack(); S.r.result = null; A.render();
    const npcCard = [...document.querySelectorAll(".card")].find(c => /^Jem'Hadar Soldier is hit/.test((c.querySelector("h3") || {}).textContent || ""));
    ok(npcCard && /Avoid \(\d+ Threat\)/.test(npcCard.textContent), "Notable NPC hit: the GM gets Avoid (N Threat) or Accept");
    M.ctx.isGM = false; await A.reload(); A.render();
    ok(![...document.querySelectorAll(".card")].some(c => /^Jem'Hadar Soldier is hit/.test((c.querySelector("h3") || {}).textContent || "")), "players don't see the NPC's choice");
    ok(!/\.\)/.test(lastChat()), "hit card has no stray '.)' (" + lastChat().replace(/<[^>]+>/g, "").slice(0, 90) + ")");
    // Once a Notable NPC has used its avoid this scene, no Avoid buttons, and a new hit Defeats at once (p.347).
    M.ctx.isGM = true; M.lib.Hits = {}; M.lib.NpcAvoidUsed = { npc1: 1 }; M.tokens.npc1.props.Injuries = "[]"; M.tokens.npc1.props.Defeated = 0; await A.reload();
    A.newRoll("pc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "npc1"; window.MockDice = [1, 2]; await A.doRoll();
    await A.applyPersonalAttack(); S.r.result = null;
    ok(Number(M.tokens.npc1.props.Defeated) === 1 && !Object.keys(M.lib.Hits || {}).length && /once per scene/.test(lastChat()), "Notable NPC that already avoided this scene: the hit Defeats at once");
    S.tab = "character"; S.charId = "npc1"; A.render();
    ok(![...document.querySelectorAll("button")].some(b => /^Avoid/.test(b.textContent)) && /Already avoided an Injury this scene/.test(document.body.textContent), "Character tab shows no Avoid button, and says why");
    M.lib.NpcAvoidUsed = {};
    M.ctx.isGM = true; M.lib.Hits = {}; await A.reload();
    M.tokens.pc2.props.Injuries = "[]"; M.tokens.pc2.props.Stress = 0; M.tokens.pc2.props.Defeated = 0;
    M.tokens.npc1.props.Injuries = "[]"; M.tokens.npc1.props.Defeated = 0;

    // An out-of-date window warns, and players can't overwrite assists or extended tasks with the old whole-list write.
    window.MockInstalledVersion = "9.9.9";
    const warned = await until(() => /This window is out of date/.test(document.body.textContent) && /9\.9\.9 is installed/.test(document.body.textContent), 9000);
    ok(warned, "a newer installed add-on shows the out-of-date warning");
    window.MockInstalledVersion = ""; await until(() => !/This window is out of date/.test(document.body.textContent), 9000);
    M.ctx.isGM = false;
    r = await A.api("libSet", { values: { Assists: {}, Extended: { list: [] } } });
    ok(r.ok === 0 && r.refused.join() === "Assists,Extended", "player libSet can't overwrite Assists or Extended (" + (r.refused || []).join() + ")");
    M.ctx.isGM = true; await A.reload();

    // A supporting character with no Values is Defeated outright.
    M.tokens.npc1.props.Kind = "Supporting"; M.tokens.npc1.props.Values = "[]"; M.tokens.npc1.props.Injuries = "[]"; M.tokens.npc1.props.Defeated = 0; await A.reload();
    A.newRoll("pc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
    S.r.atk.target = "npc1"; window.MockDice = [1, 2]; await A.doRoll();
    await A.applyPersonalAttack();
    ok(Number(M.tokens.npc1.props.Defeated) === 1 && JSON.parse(M.tokens.npc1.props.Injuries).length === 0 && /no Values can't Avoid Injury/.test(lastChat()), "Supporting with no Values: Defeated, no Injury record to avoid");
    S.r.result = null;
    M.tokens.npc1.props.Kind = "Notable NPC"; M.tokens.npc1.props.Defeated = 0; M.tokens.npc1.props.Injuries = "[]";

    // Succeed at Cost: the GM's call for players, except where the action allows it.
    M.ctx.isGM = false; M.lib.Settings = {}; await A.reload();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 5 }); S.tab = "roll"; A.render();
    window.MockDice = [15, 16]; await A.doRoll();
    ok(S.r.result && !S.r.result.success && !btn(/^Succeed at Cost$/) && /the GM's call/.test(document.body.textContent), "player's failed task: no Succeed at Cost button, says it's the GM's call");
    M.lib.Settings = { sacPlayers: true };
    const offered = await until(() => !!btn(/^Succeed at Cost$/), 7500);
    ok(offered && S.r.result, "GM turns on the setting: the button appears on the open result within a few seconds");
    btn(/^Succeed at Cost$/).click(); await until(() => S.r.result.sac);
    ok(S.r.result.sac && S.r.result.success, "player succeeds at cost");
    S.r.result = null; M.lib.Settings = {}; await A.refreshPools();
    M.tokens.ship1.props.ReservePower = 0; await A.reload();
    A.newRoll("pc1"); A.startAction(A.actionById("ops_regain")); S.r.baseDiff = 5; A.render();
    window.MockDice = [15, 16, 17]; await A.doRoll();
    ok(S.r.result && !S.r.result.success && !!btn(/^Succeed at Cost$/), "Regain Power allows Succeed at Cost without the setting");
    S.r.result = null; M.ctx.isGM = true; M.tokens.ship1.props.ReservePower = 1; M.tokens.ship1.props.RegainAttempts = 0;
    await A.reload(); S.tab = "roll";

    // ---- 14. 1.8.2: second-review fixes ----
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const injOf = (id) => JSON.parse(M.tokens[id].props.Injuries || "[]");
    const hitShown = (name) => [...document.querySelectorAll(".card")].some(c => new RegExp("^" + name + " is hit").test((c.querySelector("h3") || {}).textContent || ""));
    const fresh = async (gm) => {
      M.ctx.isGM = gm; M.lib.Hits = {}; M.lib.Momentum = 2; M.lib.Threat = 6; M.lib.NpcAvoidUsed = {}; M.lib.Settings = {}; M.lib.Extended = { list: [] }; M.lib.Opposed = null;
      ["pc1", "pc2", "npc1"].forEach(id => { const p = M.tokens[id].props; p.Injuries = "[]"; p.Defeated = 0; p.Stress = 0; });
      ["ship1", "ship2"].forEach(id => { const p = M.tokens[id].props; p.Effects = "[]"; p.Breaches = "{}"; p.ReservePower = 1; delete p.Shields; });
      if (S.r) S.r.result = null;
      await A.reload(); A.newRoll("pc1"); S.charId = "pc1"; S.tab = "roll"; A.render();
    };
    const hitFromElsewhere = (id, hid) => {   // what another client's attack leaves behind
      const list = injOf(id); list.push({ id: "inj-" + hid, name: "Test wound", severity: 2, kind: "stun", treated: false, prevDefeated: 0, pending: 1 });
      M.tokens[id].props.Injuries = JSON.stringify(list);
      const hs = Object.assign({}, M.lib.Hits || {}); hs[hid] = { tokenId: id, map: M.tokens[id].map, injuryId: "inj-" + hid, target: M.tokens[id].name, by: "Someone" };
      M.lib.Hits = hs;
    };

    // The hit choice reaches the window even when the hit token isn't on screen, or a result is open.
    await fresh(true);
    hitFromElsewhere("npc1", "h1");
    ok(await until(() => hitShown("Jem'Hadar Soldier"), 9000), "GM looking at another token: the NPC's hit card appears by itself");
    await fresh(false);
    Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [3, 4]; await A.doRoll();
    hitFromElsewhere("pc1", "h2");
    ok(await until(() => hitShown("Lt. Jordan Vale"), 9000) && !!S.r.result, "player with a roll result open: their hit card appears, and the result stays open");
    // A hit on a token that has since been deleted doesn't stop the refresh.
    await fresh(true);
    M.lib.Hits = { gone: { tokenId: "nope", map: "Bridge", injuryId: "x", target: "Ghost", by: "Someone" } };
    hitFromElsewhere("npc1", "h3");
    ok(await until(() => hitShown("Jem'Hadar Soldier"), 9000), "a waiting hit on a deleted token doesn't block the others");

    // Result buttons pressed twice act once.
    await fresh(true);
    Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 0 }); window.MockDice = [1, 2]; await A.doRoll();
    const left14 = S.r.result.rollLeft; M.lib.Momentum = 0; await A.refreshPools();
    A.finishRoll(); A.finishRoll(); await until(() => !S.r.result); await wait(300);
    ok(left14 === 3 && M.lib.Momentum === 3, "Done pressed twice banks the roll's Momentum once (" + left14 + " left, pool " + M.lib.Momentum + ")");
    await fresh(true);
    Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [3, 20]; await A.doRoll();
    A.buyOffComplication(0); A.buyOffComplication(0); await until(() => S.r.result.comps[0] === "bought"); await wait(300);
    ok(M.lib.Threat === 8, "'Add 2 Threat to avoid' pressed twice adds 2 Threat (6 -> " + M.lib.Threat + ")");
    await fresh(true);
    M.tokens.pc2.props.Determination = 2; await A.reload(); A.newRoll("pc2");
    Object.assign(S.r, { attr: "Control", dept: "Medicine", baseDiff: 1 }); window.MockDice = [15, 16, 5, 6, 7, 8]; await A.doRoll();
    S.r.result.pick = { 0: true }; A.rerollPicked("determination"); A.rerollPicked("determination");
    await until(() => Number(M.tokens.pc2.props.Determination) < 2); await wait(300);
    ok(Number(M.tokens.pc2.props.Determination) === 1, "Determination re-roll pressed twice spends 1 Determination (2 -> " + M.tokens.pc2.props.Determination + ")");
    await fresh(true);
    M.lib.Opposed = { value: 3, fromId: "pc2", fromName: "Dr. <Yilil>", at: 1 }; await A.refreshPools();
    A.newRoll("npc1"); Object.assign(S.r, { attr: "Control", dept: "Security" }); window.MockDice = [19, 18]; await A.doRoll();
    M.lib.Momentum = 0; await A.refreshPools(); A.render();
    A.giveReactiveMomentum(); A.giveReactiveMomentum(); await until(() => S.r.result.reactiveGiven); await wait(300);
    ok(M.lib.Momentum === 3, "'Give 3 Momentum' pressed twice gives 3 (pool " + M.lib.Momentum + ")");
    ok(/Dr\. &lt;Yilil&gt; gains/.test(lastChat()), "the opposed-task card escapes the winner's name");
    // A failed save doesn't leave the buttons dead.
    await fresh(true);
    Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [3, 20]; await A.doRoll();
    const realAdd = A.addPools; A.addPools = () => Promise.reject(new Error("MapTool didn't answer"));
    try { await A.buyOffComplication(0); } catch (e) { }
    A.addPools = realAdd;
    await A.buyOffComplication(0);
    ok(S.r.result.comps[0] === "bought" && M.lib.Threat === 8, "after a failed save the button works again");

    // Two hits waiting on one character: accepting one and avoiding the other leaves them Defeated.
    await fresh(true);
    for (const n of [1, 2]) {
      A.newRoll("npc1"); A.startAction(A.actionById("pc_ranged")); Object.assign(S.r, { attr: "Control", dept: "Security" });
      S.r.atk.target = "pc2"; window.MockDice = [1, 2]; await A.doRoll(); await A.applyPersonalAttack(); S.r.result = null;
    }
    A.render();
    const yCards = () => [...document.querySelectorAll(".card")].filter(c => /^Dr\. Yilil is hit/.test((c.querySelector("h3") || {}).textContent || ""));
    const two = yCards().length === 2;
    [...yCards()[0].querySelectorAll("button")].find(b => b.textContent === "Accept the Injury").click();
    await until(() => Number(M.tokens.pc2.props.Defeated) === 1); await until(() => yCards().length === 1);
    [...yCards()[0].querySelectorAll("button")].find(b => /^Avoid/.test(b.textContent)).click();
    await until(() => injOf("pc2").length === 1); await wait(200);
    ok(two && injOf("pc2").length === 1 && Number(M.tokens.pc2.props.Defeated) === 1, "accept one hit, avoid the other: one Injury, still Defeated (" + M.tokens.pc2.props.Defeated + ")");

    // Extended task: Done after Succeed at Cost marks the progress; Done after the task was removed still finishes.
    await fresh(true);
    M.lib.Extended = { list: [{ id: "x14", kind: "task", name: "X", track: 10, progress: 0, difficulty: 4, resistance: 0, breakthroughs: false, log: [] }] }; await A.refreshPools();
    A.startExtended("x14"); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" }); window.MockDice = [15, 16]; await A.doRoll();
    A.succeedAtCost(); await wait(100);
    const offered14 = !!btn(/^Mark \d+ space/);
    A.finishRoll(); await until(() => !S.r.result, 2000);
    ok(offered14 && !S.r.result && M.lib.Extended.list[0].progress > 0, "Done after Succeed at Cost marks the progress (" + M.lib.Extended.list[0].progress + ")");
    await fresh(false);
    M.lib.Extended = { list: [{ id: "x15", kind: "task", name: "Y", track: 10, progress: 0, difficulty: 0, resistance: 0, breakthroughs: false, log: [] }] }; await A.refreshPools();
    A.startExtended("x15"); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" }); window.MockDice = [1, 2]; await A.doRoll();
    const left15 = S.r.result.rollLeft;
    M.lib.Extended = { list: [] }; await A.refreshPools(); A.render();
    A.finishRoll(); const closed15 = await until(() => !S.r.result, 2500);
    ok(closed15 && M.lib.Momentum === 2 + left15 && [...document.querySelectorAll(".toast")].some(x => /was removed/.test(x.textContent)),
      "Done after the GM removed the task: says so, banks the Momentum (pool " + M.lib.Momentum + ") and closes");

    // A free bonus die uses the first purchase slot (p.255).
    await fresh(true);
    M.lib.Momentum = 6; await A.refreshPools();
    Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1, bonusDice: 1, buy: [1, 1, 0] }); A.render();
    const slots14 = [...document.querySelectorAll(".buyslot")].map(x => x.textContent);
    ok(/2 Momentum/.test(slots14[0]) && /3 Momentum/.test(slots14[1]), "with 1 free die, the bought dice are labelled 2 and 3 Momentum (" + slots14.slice(0, 2).join(", ") + ")");
    window.MockDice = [9, 9, 9, 9, 9]; await A.doRoll();
    ok(S.r.result.dice.length === 5 && M.lib.Momentum === 1, "1 free die + 2 bought costs 2 + 3 = 5 Momentum (paid " + (6 - M.lib.Momentum) + ")");
    S.r.result = null; M.lib.Momentum = 6; M.lib.Settings = { freeDiceCheap: true }; await A.reload(); A.newRoll("pc1");
    Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1, bonusDice: 1, buy: [1, 1, 0] }); window.MockDice = [9, 9, 9, 9, 9]; await A.doRoll();
    ok(M.lib.Momentum === 3, "with the GM's house rule on, the same roll costs 1 + 2 = 3 (paid " + (6 - M.lib.Momentum) + ")");

    // Ram shakes both ships.
    await fresh(true);
    M.tokens.ship1.props.Shields = Math.ceil(Rules.shieldsMax(A.tok("ship1").p) / 2); await A.reload();   // one more hit takes her below half
    A.newRoll("pc1"); A.startAction(A.actionById("helm_ram")); S.r.atk.target = "ship2"; S.r.atk.zones = 8; window.MockDice = [1, 1, 1]; await A.doRoll();
    await A.applySimpleEffect();
    const fx = (id) => JSON.parse(M.tokens[id].props.Effects || "[]");
    ok(fx("ship2").length > 0 && /Shaken/i.test(lastChat()), "Ram: the target is Shaken (" + fx("ship2").length + " effect) and the card says so");
    ok(fx("ship1").length > 0, "Ram: the ramming ship is Shaken too (" + fx("ship1").length + " effect)");

    // The players' ship isn't offered under "Rolling as".
    await fresh(false);
    A.newRoll("ship1"); S.tab = "roll"; A.render();
    const rollAs = [...document.querySelectorAll("select")][0];
    ok(![...rollAs.options].some(o => o.value === "ship1") && S.r.tokenId !== "ship1" && ![...document.querySelectorAll(".card h3")].some(x => /NPC ship crew/.test(x.textContent)),
      "the players' ship isn't a choice under Rolling as (now " + S.r.tokenId + ")");
    await fresh(true);
    const rollAsGm = [...document.querySelectorAll("select")][0];
    ok([...rollAsGm.options].some(o => o.value === "ship2") && ![...rollAsGm.options].some(o => o.value === "ship1"), "the GM's list has the NPC-crewed ship, not the players' ship");
    await fresh(true); M.tokens.pc2.props.Determination = 1; await A.reload(); S.tab = "roll";

    // ---- 15. 1.8.3: what players can see, roll as and move ----
    const optVals = (sel) => sel ? [...sel.options].map(o => o.value).filter(Boolean) : [];
    M.tokens.npc1.layer = "GM";
    await fresh(false);
    ok(!S.order.includes("npc1") && S.order.includes("pc1"), "player: a token on the GM layer isn't in their window (" + S.order.join(",") + ")");
    const hiddenGet = await A.api("tokenGet", { tokens: [{ id: "npc1", map: "Bridge" }], props: ["Stress"] });
    ok(!hiddenGet.npc1, "player: tokenGet leaves out a GM-layer token");
    const hiddenSet = await A.api("tokenSet", { id: "npc1", map: "Bridge", props: { Stress: 3 } });
    ok(hiddenSet.error === "noToken" && Number(M.tokens.npc1.props.Stress) === 0, "player: tokenSet refuses a GM-layer token");
    M.tokens.pc2.layer = "GM"; await A.reload();
    ok(S.order.includes("pc2"), "player: a hidden token they own is still theirs");
    delete M.tokens.pc2.layer; delete M.tokens.npc1.layer;
    M.tokens.npc1.hidden = true; await A.reload();
    ok(!S.order.includes("npc1"), "player: a token hidden from players isn't in their window");
    delete M.tokens.npc1.hidden;
    await fresh(true);
    M.tokens.npc1.layer = "GM"; await A.reload();
    ok(S.order.includes("npc1"), "GM: sees the GM-layer token");
    delete M.tokens.npc1.layer;

    await fresh(false);
    const rollers15 = optVals([...document.querySelectorAll("select")][0]);
    ok(rollers15.length && rollers15.every(id => M.tokens[id].owner === 1) && !rollers15.includes("npc1") && !rollers15.includes("ship2"),
      "player: Rolling as lists only their own tokens (" + rollers15.join(",") + ")");
    S.tab = "character"; A.render();
    const chars15 = optVals([...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "pc1")));
    ok(!chars15.includes("npc1") && chars15.includes("pc2"), "player: Character tab lists player characters, not the NPC (" + chars15.join(",") + ")");
    S.charId = "npc1"; A.render();
    ok(S.charId !== "npc1" && !/Jem'Hadar/.test((document.querySelector(".card select") || {}).value || ""), "player: the NPC's sheet can't be opened by setting it");
    S.tab = "ship"; S.shipId = "ship2"; A.render();
    const ships15 = optVals([...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "ship1")));
    ok(ships15.includes("ship1") && !ships15.includes("ship2") && S.shipId !== "ship2", "player: Ship tab has the players' ship, not the NPC ship (" + ships15.join(",") + ")");
    M.lib.Settings = { playersSeeNpcSheets: true }; await A.reload();
    S.tab = "character"; A.render();
    const chars15b = optVals([...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "pc1")));
    ok(chars15b.includes("npc1"), "with the GM setting on, players can open NPC sheets");
    S.tab = "roll"; A.newRoll("pc1"); A.render();
    ok(!optVals([...document.querySelectorAll("select")][0]).includes("npc1"), "...but still can't roll as NPCs");
    M.lib.Settings = {};

    // Move to view: only the GM or the owner.
    await fresh(false);
    const mvNpc = await A.api("tokenMove", { id: "npc1", map: "Bridge" });
    ok(mvNpc.ok === 0 && mvNpc.error === "notAllowed" && !M.tokens.npc1.movedToView, "player: tokenMove refuses a token they don't own");
    await A.moveToView(A.tok("npc1"));
    ok(toastsNow().some(t => /Only the GM or Jem'Hadar Soldier's owner can move it/.test(t)), "player: the window says why");
    const mvOwn = await A.api("tokenMove", { id: "pc1", map: "Bridge" });
    ok(mvOwn.ok === 1, "player: moving their own token works");
    delete M.tokens.pc1.movedToView;

    // A player who owns nothing gets told how to get a character.
    const owners15 = Object.keys(M.tokens).map(id => [id, M.tokens[id].owner]);
    Object.keys(M.tokens).forEach(id => { M.tokens[id].owner = 0; });
    await fresh(false);
    ok(!S.r.tokenId && /You don't own a character yet/.test(document.body.textContent), "player with no tokens: told to ask the GM, not shown someone else's");
    owners15.forEach(([id, o]) => { M.tokens[id].owner = o; });
    await fresh(true);

    // ---- 16. 1.8.4: Protection from Species Sourcebook abilities and talents, on import ----
    const builder = (talents, ability) => Importer.parseBuilderToken("Probe", {
      BuilderExport: "sta.bcholmes.org/maptool-export/test", Kind: "Main", Species: "Brikar", Fitness: 10, Control: 8,
      Talents: JSON.stringify(talents.map(n => ({ name: n, description: "", requirement: "", category: "Species" }))),
      SpeciesAbility: JSON.stringify({ name: ability, description: "" }), Values: "[]", Focuses: "[]" });
    const brikar = builder(["Ablative Hide"], "Rock Hard");
    ok(brikar.props.Protection === 3, "Brikar with Ablative Hide imports with Protection 3 (" + brikar.props.Protection + ")");
    const android = builder([], "Synthetic Life-Form");
    ok(android.props.Protection === 0 && android.warnings.some(w => /Synthetic Life-Form gives \+1 Protection against Stun/.test(w)),
      "an Android imports with Protection 0 and a warning about its Stun-only Protection");
    const holo = builder(["Mobile Emitter"], "Photonic");
    ok(holo.props.Protection === 1, "a Hologram with a Mobile Emitter imports with Protection 1 (" + holo.props.Protection + ")");

    // ---- 17. 1.9.0: Reputation, Reprimands and Starfleet awards ----
    const exported = Importer.parseBuilderToken("Probe", { BuilderExport: "sta.bcholmes.org/maptool-export/1", Kind: "Main", Species: "Human",
      Reputation: "4", Reprimands: "1", Talents: "[]", Values: "[]", Focuses: "[]", SpeciesAbility: "{}",
      Awards: JSON.stringify([
        { key: "PalmLeafPeaceMission", name: "Palm Leaf of Axanar Peace Mission", detail: "Axanar", count: 1, cost: 3, page: 174, condition: "c", benefit: "b" },
        { key: "MedalOfHonor", name: "Starfleet Medal of Honor (x2)", detail: "", count: 2, cost: 5, page: 174, condition: "", benefit: "" }]) });
    ok(exported.props.Reputation === 4 && exported.props.Reprimands === 1, "builder token: Reputation 4 and 1 Reprimand come across");
    ok(exported.props.Awards.length === 2 && exported.props.Awards[1].name === "Starfleet Medal of Honor" && exported.props.Awards[1].count === 2 &&
      /per medal held/.test(exported.props.Awards[1].benefit), "builder token: awards come across, the Medal of Honor x2 with its text filled in");
    const older = Importer.parseBuilderToken("Old", { BuilderExport: "sta.bcholmes.org/maptool-export/1", Kind: "Main", Talents: "[]", Values: "[]", Focuses: "[]", SpeciesAbility: "{}" });
    ok(older.props.Awards === undefined && older.props.Reprimands === undefined, "an older export without awards leaves a token's awards as they are");

    const held = (k, n, d) => ({ key: k, name: Rules.awardName(Rules.awardByKey(k).name, d || ""), detail: d || "", count: n || 1 });
    const pc1Props = Object.assign({}, M.tokens.pc1.props);
    M.tokens.pc1.props.Awards = JSON.stringify([held("StarCross"), held("LegionOfHonor"), held("MedalOfHonor", 2), held("SurgeonsDecoration"),
      held("PikeMedalOfValor"), held("KaragiteOrderOfHeroism"), held("DecorationOfGallantry")]);
    M.tokens.pc1.props.AwardUses = "{}"; M.tokens.pc1.props.Reputation = 4; M.tokens.pc1.props.Reprimands = 0;
    await fresh(true);
    const used = () => (JSON.parse(M.tokens.pc1.props.AwardUses || "{}").used || {});

    // Character tab
    S.tab = "character"; S.charId = "pc1"; A.render();
    ok(/Reputation and awards/.test(document.body.textContent) && /Star Cross/.test(document.body.textContent) && /Starfleet Medal of Honor \(x2\)/.test(document.body.textContent),
      "Character tab lists Reputation and the awards, the Medal of Honor as x2");
    const awSel = () => [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "CochraneMedalOfExcellence"));
    const addBtn = () => [...document.querySelectorAll("button.primary")].reverse().find(b => b.textContent === "Add");
    awSel().value = "CochraneMedalOfExcellence"; awSel().dispatchEvent(new Event("change", { bubbles: true }));
    addBtn().click(); await wait(100);
    ok(toastsNow().some(t => /Name the focus/.test(t)), "adding the Cochrane Medal asks for its focus");
    const det = [...document.querySelectorAll("input")].find(i => /^Focus, e\.g\./.test(i.placeholder || ""));
    det.value = "Warp Theory"; det.dispatchEvent(new Event("input", { bubbles: true })); addBtn().click();
    ok(await until(() => /Cochrane Medal of Excellence \(Warp Theory\)/.test(M.tokens.pc1.props.Awards || "")), "Add award: Cochrane Medal of Excellence (Warp Theory) is saved");
    awSel().value = "MedalOfHonor"; awSel().dispatchEvent(new Event("change", { bubbles: true })); addBtn().click();
    ok(await until(() => JSON.parse(M.tokens.pc1.props.Awards).find(a => a.key === "MedalOfHonor").count === 3), "adding another Medal of Honor makes it x3");
    awSel().value = "StarCross"; awSel().dispatchEvent(new Event("change", { bubbles: true })); addBtn().click(); await wait(100);
    ok(toastsNow().some(t => /already has the Star Cross/.test(t)), "a second Star Cross is refused");
    await A.reload();

    // Star Cross: focus range doubled
    const focus = A.tok("pc1").p.Focuses[0], eng = A.tok("pc1").p.Engineering;
    S.tab = "roll"; A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", focus: focus, baseDiff: 1 }); A.render();
    ok([...document.querySelectorAll("label")].some(l => /^Star Cross once per mission/.test(l.textContent)), "Roll tab offers Star Cross when a focus is picked");
    S.r.award.StarCross = true; window.MockDice = [2 * eng, 20]; await A.doRoll();
    ok(S.r.result.critMax === 2 * eng && S.r.result.ev.successes === 2, "Star Cross: a " + 2 * eng + " is a critical (crit 1-" + S.r.result.critMax + ")");
    ok(await until(() => used().StarCross === 1), "Star Cross is marked used for this mission");
    ok(/Award: Star Cross/.test(lastChat().replace(/<[^>]+>/g, "")), "the roll card says which award was used");
    await A.finishRoll(); await A.reload();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", focus: focus }); A.render();
    ok(!/Star Cross/.test([...document.querySelectorAll("label")].map(l => l.textContent).join("|")), "once used, Star Cross isn't offered again this mission");

    // Surgeons' Decoration
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Medicine", baseDiff: 3 }); S.r.award.SurgeonsDecoration = true;
    window.MockDice = [1, 2]; await A.doRoll();
    ok(S.r.result.difficulty === 1 && S.r.result.diffParts.some(x => /Surgeons/.test(x)), "Surgeons' Decoration: Difficulty 3 becomes 1");
    await until(() => used().SurgeonsDecoration === 1); await A.finishRoll(); await A.reload();

    // Pike Medal of Valor on a Direct
    A.newRoll("pc1"); A.startAction(A.actionById("cmd_direct")); S.r.targets = ["pc2"]; A.render();
    ok(/Pike Medal of Valor/.test(document.body.textContent), "Direct offers the Pike Medal of Valor");
    S.r.award.PikeMedalOfValor = true; window.MockDice = [20, 20]; await A.doRoll();
    ok(S.r.result.dice.length === 1 && S.r.result.dice[0] === 1, "Pike Medal: the Direct die counts as a 1 (" + S.r.result.dice.join(",") + ")");
    await until(() => used().PikeMedalOfValor === 1); S.r.result = null; await A.reload();

    // Legion of Honor: ignore a complication
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [1, 20]; await A.doRoll(); A.render();
    btn(/^Legion of Honor: ignore a complication$/).click();
    ok(await until(() => S.r.result.comps[0] === "ignored") && used().LegionOfHonor === 1, "Legion of Honor ignores the complication and is marked used");
    ok(!btn(/^Legion of Honor/), "...and isn't offered again");
    await A.finishRoll();
    ok(/1 complication ignored \(Legion of Honor\)/.test(lastChat().replace(/<[^>]+>/g, "")), "the outcome card says so");
    await A.reload();

    // Medal of Honor: once per task, once per medal per mission (three held after the Add above)
    for (const n of [1, 2, 3]) {
      A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [1, 2]; await A.doRoll(); A.render();
      const b0 = S.r.result.bonusLeft;
      btn(/^Medal of Honor: \+2 bonus Momentum$/).click();
      await until(() => S.r.result.bonusLeft === b0 + 2);
      ok(S.r.result.bonusLeft === b0 + 2 && !btn(/^Medal of Honor/), "Medal of Honor " + n + ": +2 bonus Momentum, once for this task");
      await A.finishRoll(); await A.reload();
    }
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [1, 2]; await A.doRoll(); A.render();
    ok(!btn(/^Medal of Honor/), "after three tasks the three medals are used up");
    await A.finishRoll(); await A.reload();

    // Hit prompt: Karagite Order, then Decoration of Gallantry
    hitFromElsewhere("pc1", "aw1"); await A.reload(); S.tab = "roll"; A.render();
    btn(/^Avoid free: Karagite Order of Heroism$/).click();
    ok(await until(() => !injOf("pc1").length) && Number(M.tokens.pc1.props.Stress) === 0 && used().KaragiteOrderOfHeroism === 1,
      "Karagite Order: avoided for free (Stress " + M.tokens.pc1.props.Stress + ") and marked used");
    hitFromElsewhere("pc1", "aw2"); await A.reload(); A.render();
    ok(!btn(/Karagite/), "the Karagite Order isn't offered a second time");
    btn(/Decoration of Gallantry halves Severity/).click();
    ok(await until(() => !injOf("pc1").length) && Number(M.tokens.pc1.props.Stress) === 1 && used().DecorationOfGallantry === 1,
      "Decoration of Gallantry: Severity 2 halved to 1, 1 Stress taken");

    // Mission start makes them available again
    const m0 = S.lib.Mission;
    S.gmPcs = undefined;   // as in a window that never opened the GM tab
    await A.startMission(); await A.reload();
    ok(Number.isFinite(S.lib.Threat) && S.lib.Threat === Rules.THREAT_PER_PC * A.chars().filter(c => c.p.Kind === "Main").length,
      "Mission start without the GM tab open counts the main characters for Threat (" + S.lib.Threat + ")");
    ok(S.lib.Mission === m0 + 1 && A.awardLeft(A.tok("pc1"), "StarCross") === 1 && A.awardLeft(A.tok("pc1"), "MedalOfHonor") === 3,
      "Mission start: every award can be used again (mission " + S.lib.Mission + ")");

    // A player can't use or change another player's awards
    M.tokens.pc2.props.Awards = JSON.stringify([held("StarCross")]);
    const pc2Owner = M.tokens.pc2.owner; M.tokens.pc2.owner = 0;
    await fresh(false); S.lib.Settings = {}; S.tab = "character"; S.charId = "pc2"; A.render();
    ok(/Star Cross/.test(document.body.textContent) && !btn(/^Use$/), "player: another character's awards are shown, without Use or remove");
    M.tokens.pc2.owner = pc2Owner; M.tokens.pc2.props.Awards = "[]";
    M.tokens.pc1.props = pc1Props;
    await fresh(true);

    // ---- 18. 1.9.1: third-review fixes ----
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const twice = (b) => { b.click(); b.click(); };
    const xt = (id, extra) => Object.assign({ id: id, kind: "task", name: "Task " + id, track: 10, progress: 0, difficulty: 2, resistance: 0, impact: 3,
      breakthroughs: false, notes: [], hidden: false, log: [], done: false, bonusNext: 0 }, extra || {});
    // Double-clicks do the job once.
    S.tab = "extended"; S.xForm = null; A.render(); S.xForm.name = "Stabilize the core"; A.render();
    twice(btn(/^Create$/)); await sleep(400);
    ok(M.lib.Extended.list.length === 1, "double-click on Create makes one extended task (" + M.lib.Extended.list.length + ")");
    M.lib.Extended = { list: [xt("c1", { kind: "consequence", name: "Alert" })] }; M.lib.Threat = 6; await A.refreshPools(); A.render();
    const chats18 = M.log.length;
    const tsel = [...document.querySelectorAll("select")].find(s => [...s.options].some(o => /spend 2 Threat/.test(o.textContent))); tsel.value = "2";
    twice(btn(/^Trigger consequence$/)); await sleep(500);
    ok(M.lib.Threat === 4 && M.lib.Extended.list[0].progress === 5 && M.log.length === chats18 + 1,
      "double-click on Trigger consequence spends 2 Threat once and marks 5 once (Threat " + M.lib.Threat + ", trouble " + M.lib.Extended.list[0].progress + ")");
    M.lib.Extended.list[0].progress = 6; A.render();   // marked elsewhere; this window still shows 5
    btn(/^Trigger consequence$/).click(); await sleep(400);
    ok(M.lib.Extended.list[0].progress === 9, "Trigger consequence adds to the current track, not the one on screen (" + M.lib.Extended.list[0].progress + ")");
    // The GM creating, deleting and stepping keeps what players marked meanwhile.
    M.lib.Extended = { list: [xt("a1")] }; await A.refreshPools(); A.render();
    M.lib.Extended.list[0].progress = 4;              // a player marks 4; the GM's window still shows 0
    S.xForm = null; A.render(); S.xForm.name = "Second task"; A.render();
    btn(/^Create$/).click(); await sleep(400);
    ok(M.lib.Extended.list.length === 2 && M.lib.Extended.list[0].progress === 4, "GM creating a task keeps progress a player just marked (" + M.lib.Extended.list[0].progress + ")");
    M.lib.Extended.list[0].progress = 6; A.render();
    const plus18 = [...document.querySelectorAll(".card")].find(c => /Task a1/.test(c.textContent)).querySelector(".stepper button:last-child");
    plus18.click(); await sleep(400);
    ok(M.lib.Extended.list[0].progress === 7, "GM's progress + adds 1 to the current track (" + M.lib.Extended.list[0].progress + ")");
    const second = M.lib.Extended.list[1].id;
    M.lib.Extended.list[0].progress = 8;
    await A.refreshPools(); A.render();
    const delB = [...[...document.querySelectorAll(".card")].find(c => /Second task/.test(c.textContent)).querySelectorAll("button")].find(b => /^Delete$/.test(b.textContent));
    delB.click(); await sleep(50);
    ok(M.lib.Extended.list.length === 2 && !!btn(/^Really delete\?$/), "Delete asks first");
    M.lib.Extended.list[0].progress = 9;
    btn(/^Really delete\?$/).click(); await sleep(400);
    ok(M.lib.Extended.list.length === 1 && M.lib.Extended.list[0].id !== second && M.lib.Extended.list[0].progress === 9,
      "GM deleting a task removes just that one, keeping progress marked meanwhile (" + M.lib.Extended.list.map(x => x.id + ":" + x.progress).join(",") + ")");
    // Hidden items stay with the GM, in the macros as well as the window.
    M.lib.Extended = { list: [xt("v1"), xt("h1", { kind: "consequence", hidden: true })] };
    await fresh(false);
    M.lib.Extended = { list: [xt("v1"), xt("h1", { kind: "consequence", hidden: true })] };
    const lg = await A.api("libGet", { keys: ["Extended"] });
    ok(lg.Extended.list.length === 1 && lg.Extended.list[0].id === "v1", "player: libGet leaves out hidden extended items");
    const hp = await A.api("extendedPatch", { id: "h1", patch: { progress: 3 } });
    ok(!hp.found && M.lib.Extended.list[1].progress === 0 && hp.list.every(x => !x.hidden), "player: extendedPatch can't find or reveal a hidden item");
    const cr = await A.api("extendedPatch", { create: xt("p1") });
    const rm = await A.api("extendedPatch", { id: "v1", remove: 1 });
    ok(!cr.ok && cr.refused.includes("create") && !rm.ok && rm.refused.includes("remove") && M.lib.Extended.list.length === 2, "player: can't create or remove extended items");
    await fresh(true);
    M.lib.Extended = { list: [xt("v1"), xt("h1", { kind: "consequence", hidden: true })] };
    ok((await A.api("libGet", { keys: ["Extended"] })).Extended.list.length === 2, "GM: libGet still returns hidden items");
    M.lib.Extended = { list: [] };
    // An award used just after Start Mission counts against the new mission.
    M.tokens.pc1.props.Awards = JSON.stringify([held("LegionOfHonor")]); M.tokens.pc1.props.AwardUses = "{}";
    M.lib.Mission = 1; await A.reload();
    M.lib.Mission = 2;                                  // the GM started mission 2; this window hasn't caught up
    const u1 = await A.useAward(A.tok("pc1"), "LegionOfHonor");
    const u2 = await A.useAward(A.tok("pc1"), "LegionOfHonor");
    ok(u1 === true && JSON.parse(M.tokens.pc1.props.AwardUses).mission === 2 && u2 === false, "award used after Start Mission is recorded for the new mission, and can't be used twice");
    // Re-rolls come before anything else on the result.
    M.lib.Threat = 6; await A.refreshPools();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [1, 20]; await A.doRoll();
    await A.buyOffComplication(0);
    S.r.result.pick = { 1: true }; window.MockDice = [5]; await A.rerollPicked("free");
    ok(S.r.result.comps.length === 1 && S.r.result.comps[0] === "bought" && S.r.result.dice[1] === 20 && btn(/^Re-roll picked: free/).disabled,
      "no re-roll after a complication is bought off (button disabled, die kept)");
    S.r.result = null;
    M.tokens.pc1.props.AwardUses = "{}"; M.lib.Mission = 3; await A.reload();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); window.MockDice = [1, 20]; await A.doRoll();
    await A.resultAward("LegionOfHonor", "ignore");
    S.r.result.pick = { 1: true }; window.MockDice = [5]; await A.rerollPicked("free");
    ok(S.r.result.comps[0] === "ignored" && S.r.result.dice[1] === 20, "no re-roll after the Legion of Honor ignores a complication");
    S.r.result = null;
    M.tokens.pc1.props = Object.assign({}, pc1Props);
    // Removing an award takes two presses.
    M.tokens.pc1.props.Awards = JSON.stringify([held("StarCross")]); await A.reload();
    S.tab = "character"; S.charId = "pc1"; A.render();
    btn(/^\u2715$/) && [...document.querySelectorAll("button")].filter(b => b.title === "Remove the award")[0].click(); await sleep(50);
    ok(JSON.parse(M.tokens.pc1.props.Awards).length === 1 && !!btn(/^Remove\?$/), "removing an award asks first");
    btn(/^Remove\?$/).click(); await sleep(300);
    ok(JSON.parse(M.tokens.pc1.props.Awards).length === 0, "...and the second press removes it");
    M.tokens.pc1.props = Object.assign({}, pc1Props);
    // An attack's Calibrate Weapons and Weakness go only when its damage is saved.
    await fresh(true);
    M.tokens.ship1.props.Effects = JSON.stringify([{ key: "calibrateWeapons", label: "Weapons calibrated" }]);
    M.tokens.ship2.props.Effects = JSON.stringify([{ key: "weakness", label: "Weakness found" }]);
    await A.reload();
    A.startAction(A.actionById("tac_fire_energy")); S.r.tokenId = "pc1"; S.r.atk.target = "ship2"; window.MockDice = [1, 2, 3]; await A.doRoll();
    const call0 = M.call;
    M.call = function (name, args) { return name === "tokenSet" && args.id === "ship2" ? Promise.resolve({ ok: 0, error: "noToken", count: 0, refused: [] }) : call0(name, args); };
    try { await A.applyShipAttack(); } catch (e) { }
    M.call = call0;
    ok(/calibrateWeapons/.test(M.tokens.ship1.props.Effects) && /weakness/.test(M.tokens.ship2.props.Effects) && !S.r.result.applied,
      "a damage save that fails leaves Calibrate Weapons and the Weakness in place");
    await A.applyShipAttack();
    ok(!/calibrateWeapons/.test(M.tokens.ship1.props.Effects) && !/weakness/.test(M.tokens.ship2.props.Effects) && S.r.result.applied,
      "once the damage is saved, both are used up");
    S.r.result = null;
    // Import: a double-click on Create token makes one token.
    const nTok = Object.keys(M.tokens).length;
    S.tab = "character"; A.render(); btn(/^Import…$/).click();
    const ta18 = document.querySelector(".importer textarea");
    ta18.value = JSON.stringify({ name: "Probe Officer", type: "character", system: { attributes: {}, disciplines: {}, stress: { value: 9, max: 9 }, determination: { value: 1 } }, items: [] });
    ta18.dispatchEvent(new Event("input")); btn(/^Preview$/).click();
    const dsel = document.querySelector(".importer select"); dsel.value = "new"; dsel.dispatchEvent(new Event("change"));
    twice(btn(/^Create token$/)); await sleep(600);
    ok(Object.keys(M.tokens).length === nTok + 1, "double-click on Create token makes one token (" + (Object.keys(M.tokens).length - nTok) + ")");
    Object.keys(M.tokens).slice(nTok).forEach(id => { delete M.tokens[id]; });
    // Text: Recover Stress is capped per character.
    S.tab = "actions"; S.actGroup = "Momentum Spends"; A.render();
    ok(/at most 3 per character from one task/.test(document.body.textContent), "Momentum spends: Recover Stress says 3 per character");
    await fresh(true);

    // ---- 19. 1.10.0: Reputation rolls, Reputation for social tasks, rules gaps, the Exploration Guide's awards ----
    const pc2Props19 = Object.assign({}, M.tokens.pc2.props);
    const card19 = (re) => [...document.querySelectorAll(".card")].find(c => re.test(c.querySelector("h3") ? c.querySelector("h3").textContent : ""));
    const repCard = () => card19(/^Mission end: Reputation rolls/);
    const inCard = (card, re) => [...card.querySelectorAll("button")].find(b => re.test(b.textContent));
    const tick = (i) => { const b = [...repCard().querySelectorAll("input[type=checkbox]")][i]; b.checked = true; b.dispatchEvent(new Event("change")); };
    M.lib.Mission = 7; M.lib.RepRolls = {};
    Object.assign(M.tokens.pc1.props, { Reputation: 3, Reprimands: 0, Awards: "[]", AwardUses: "{}" });
    Object.assign(M.tokens.pc2.props, { Reputation: 3, Reprimands: 0 });
    await A.reload(); S.tab = "gm"; S.rep = null; A.render();
    inCard(repCard(), /^Lt\. Jordan Vale/).click();
    [0, 2, 5].forEach(tick); tick(7 + 6);   // three positive influences, one negative
    ok(/Target number 10 \(7 \+ Reputation 3\), Difficulty 1, 3d20/.test(repCard().textContent), "Reputation roll: TN 7 + Reputation, Difficulty from negative influences, a die per positive one");
    window.MockDice = [2, 9, 20];
    inCard(repCard(), /^Roll 3d20 for Lt\. Jordan Vale$/).click(); await sleep(500);
    const rr19 = (M.lib.RepRolls.rolls || {}).pc1 || {};
    ok(rr19.successes === 3 && rr19.acclaim === 2 && rr19.success === true, "...a 2 at or under Reputation counts twice: 3 successes vs 1, 2 Acclaim (" + JSON.stringify(rr19.dice) + ")");
    ok(/Reputation roll/.test(M.log[M.log.length - 1].html), "...posted to chat");
    ok(inCard(repCard(), /^Increase Reputation to 4 \(4\)$/).disabled, "raising Reputation to 4 costs 4 Acclaim: not enough");
    const csel = [...repCard().querySelectorAll("select")].find(s => [...s.options].some(o => o.value === "pc2"));
    csel.value = "pc2"; csel.dispatchEvent(new Event("change"));
    inCard(repCard(), /^Commend another \(1\)$/).click(); await sleep(500);
    ok(M.lib.RepRolls.extra.pc2.pos === 1 && M.lib.RepRolls.rolls.pc1.acclaimLeft === 1, "commending another: 1 Acclaim for one more positive influence on their roll");
    inCard(repCard(), /^Finish Lt\. Jordan Vale/).click(); await sleep(500);
    ok(M.lib.RepRolls.rolls.pc1.finished && M.lib.RepRolls.rolls.pc1.acclaimLeft === 0, "finishing loses the Acclaim left");
    inCard(repCard(), /^Dr\. Yilil/).click();
    [7, 8, 9].forEach(tick);
    ok(/\+1 positive \(commended\)/.test(repCard().textContent) && /Difficulty 3, 1d20/.test(repCard().textContent), "the commendation is a positive influence on Dr. Yilil's roll");
    window.MockDice = [20];
    inCard(repCard(), /^Roll 1d20 for Dr\. Yilil$/).click(); await sleep(500);
    ok(Number(M.tokens.pc2.props.Reprimands) === 4 && M.lib.RepRolls.rolls.pc2.gained === 4, "failed by 3 with a 20: 4 Reprimands on the character (" + M.tokens.pc2.props.Reprimands + ")");
    inCard(repCard(), /^Reduce Reputation to 2 \(3\)$/).click(); await sleep(500);
    ok(Number(M.tokens.pc2.props.Reputation) === 2 && Number(M.tokens.pc2.props.Reprimands) === 1, "Reduce Reputation costs the rating held: 3 Reprimands");
    ok(inCard(repCard(), /^Reduce Reputation to 1/).disabled && !inCard(repCard(), /^Roll \d+d20 for Dr\. Yilil/), "...once per adventure, and no second roll");
    M.lib.Mission = 8; await A.refreshPools(); A.render();
    ok(!/\u2713|\u2717/.test(repCard().textContent), "the next mission starts with no results");
    M.tokens.pc1.props = Object.assign({}, pc1Props); M.tokens.pc2.props = Object.assign({}, pc2Props19);
    // Reputation instead of the department (p.169).
    await fresh(true);
    M.tokens.pc1.props.Reputation = 5; await A.reload();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Presence", dept: "Command", baseDiff: 1 }); S.tab = "roll"; A.render();
    const repBox = [...document.querySelectorAll("label")].find(l => /Use Reputation \(5\) instead of the department/.test(l.textContent));
    repBox.querySelector("input").click();
    ok(/Target #16/.test(document.body.textContent), "Reputation instead of the department: Presence 11 + Reputation 5");
    window.MockDice = [1, 2]; await A.doRoll();
    ok(S.r.result.tn === 16 && S.r.result.useRep && /Presence \+ Reputation/.test(document.body.textContent), "...on the roll and its card");
    S.r.result = null; M.tokens.pc1.props = Object.assign({}, pc1Props);
    // Warnings before rolling.
    M.tokens.pc1.props.Defeated = 1; await A.reload(); A.newRoll("pc1"); Object.assign(S.r, { attr: "Control", dept: "Engineering" }); A.render();
    ok(/Lt\. Jordan Vale is Defeated and can't take actions until revived/.test(document.body.textContent), "warning: rolling as a Defeated character");
    M.tokens.pc1.props.Defeated = 0; M.tokens.ship1.props.WeaponsArmed = 0; await A.reload();
    A.startAction(A.actionById("tac_fire_energy")); S.r.tokenId = "pc1"; S.r.atk.target = "ship2"; A.render();
    ok(/weapons aren't armed/.test(document.body.textContent), "warning: a weapons attack with the weapons not armed");
    M.tokens.ship1.props.Breaches = JSON.stringify({ Structure: { count: 5, patched: false } }); await A.reload(); A.render();
    ok(/U\.S\.S\. Veritas has critical damage/.test(document.body.textContent), "warning: a ship with critical damage attacking");
    // Evasive Action and Attack Pattern in an attack's Difficulty (p.302).
    M.tokens.ship1.props.Breaches = "{}"; M.tokens.ship1.props.WeaponsArmed = 1;
    M.tokens.ship1.props.Effects = JSON.stringify([{ key: "evasive", label: "Evasive Action" }]);
    M.tokens.ship2.props.Effects = JSON.stringify([{ key: "attackPattern", label: "Attack Pattern" }]);
    await A.reload(); A.startAction(A.actionById("tac_fire_energy")); S.r.tokenId = "pc1"; S.r.atk.target = "ship2"; A.render();
    ok(/\+1 Evasive Action \(U\.S\.S\. Veritas\)/.test(document.body.textContent) && /-1 Attack Pattern \(Klingon Bird-of-Prey\)/.test(document.body.textContent),
      "an evading ship's attack is +1 Difficulty; attacking a ship in an Attack Pattern is -1");
    M.tokens.ship2.props.Effects = JSON.stringify([{ key: "attackPattern", label: "Attack Pattern", attackRun: 1 }]); await A.reload(); A.render();
    ok(!/-1 Attack Pattern/.test(document.body.textContent), "...not when its pilot has Attack Run");
    M.tokens.pc1.props.Talents = JSON.stringify(["Technical Expertise", "Attack Run"]); M.tokens.ship1.props.Effects = "[]"; await A.reload();
    S.r.tokenId = "pc1"; A.useAction(A.actionById("helm_pattern")); await sleep(400);
    ok(JSON.parse(M.tokens.ship1.props.Effects).some(e => e.key === "attackPattern" && e.attackRun), "Attack Pattern taken by a pilot with Attack Run says so");
    M.tokens.pc1.props = Object.assign({}, pc1Props);
    // Complications may reduce damage: the GM can keep them for something else (p.307).
    await fresh(true); M.tokens.ship1.props.WeaponsArmed = 1; await A.reload();
    A.startAction(A.actionById("tac_fire_energy")); S.r.tokenId = "pc1"; S.r.atk.target = "ship2"; window.MockDice = [1, 20, 3]; await A.doRoll();
    ok(A.compsAgainst(S.r.result) === 1, "by default the complication reduces damage");
    [...[...document.querySelectorAll(".row")].find(r => /^Complications reducing damage/.test(r.textContent)).querySelectorAll(".stepper button")][0].click();
    ok(A.compsAgainst(S.r.result) === 0, "...the GM can choose not to");
    window.MockDice = [10]; await A.applyShipAttack();
    ok(!/for complications/.test(M.log[M.log.length - 1].html), "...and the damage isn't reduced");
    S.r.result = null;
    // Technical Expertise: the ship's die when Computers or Sensors assists (p.150).
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Reason", dept: "Engineering", baseDiff: 1, ship: { use: true, id: "ship1", system: "Computers", dept: "" } });
    window.MockDice = [5, 6, 19]; await A.doRoll();
    ok(/Technical Expertise: click to re-roll it instead/.test(document.body.textContent), "Technical Expertise: the ship's die can be picked when Computers assists");
    [...document.querySelectorAll(".die.helper")][0].click();
    window.MockDice = [1]; await A.rerollPicked("free");
    ok(S.r.result.shipRoll.die === 1 && S.r.result.dice[0] === 5 && S.r.result.dice[1] === 6, "...and the free re-roll takes it, leaving yours");
    S.r.result = null;
    // Destroyed: a breach after critical damage (p.311).
    ok(/DESTROYED/.test(A.damageStateRows(A.tok("ship2"), { Scale: 3, Breaches: { Structure: { count: 5 } } }).join("")) &&
      /CRITICAL DAMAGE/.test(A.damageStateRows(A.tok("ship2"), { Scale: 3, Breaches: { Structure: { count: 4 } } }).join("")), "critical damage, then DESTROYED with the next breach");
    // End Scene says what it will do first (p.292).
    await fresh(true);
    M.tokens.pc1.props.Defeated = 1; M.tokens.pc1.props.Injuries = JSON.stringify([{ id: "d1", name: "Disruptor", severity: 3, kind: "deadly", treated: false }]);
    M.tokens.pc2.props.Injuries = JSON.stringify([{ id: "s1", name: "Phaser stun", severity: 2, kind: "stun", treated: false }]);
    M.lib.Hits = { hX: { tokenId: "gone", injuryId: "x", target: "Gone", by: "Someone" } };
    await A.reload(); S.tab = "gm"; S.endScenePrep = false; S.clearStun = undefined; A.render();
    btn(/^End scene\u2026$/).click();
    const es = document.body.textContent;
    ok(/Dying: Lt\. Jordan Vale/.test(es) && /Remove the Stun Injuries of Dr\. Yilil/.test(es) && /1 waiting hit on a token or Injury that's gone/.test(es),
      "End scene first lists Dying characters, Stun Injuries to clear and stale hits");
    btn(/^End the scene$/).click(); await until(() => /Scene ends/.test((M.log[M.log.length - 1] || {}).html || "")); await sleep(100);
    ok(JSON.parse(M.tokens.pc2.props.Injuries).length === 0 && JSON.parse(M.tokens.pc1.props.Injuries).length === 1 && !M.lib.Hits.hX && /Dying/.test(M.log[M.log.length - 1].html),
      "...then clears the Stun Injury, keeps the Deadly one, removes the stale hit, and warns in chat");
    // The Exploration Guide's awards: Daystrom on a result, the Carrington Award on Impact, passive awards have no Use.
    await fresh(true);
    M.tokens.pc1.props.Awards = JSON.stringify([{ key: "DaystromAward", name: "Daystrom Award (Computers)", detail: "Computers", count: 1 }, held("RigelCup"), held("CarringtonWinner")]);
    M.tokens.pc1.props.AwardUses = "{}"; M.lib.Mission = 9; await A.reload();
    A.newRoll("pc1"); Object.assign(S.r, { attr: "Reason", dept: "Engineering", focus: "Computers", baseDiff: 1 }); window.MockDice = [9, 9]; await A.doRoll();
    ok(!!btn(/^Daystrom Award: \+3 bonus Momentum$/), "Daystrom Award offered on a success with its focus");
    await A.resultAward("DaystromAward", "momentum");
    ok(S.r.result.bonusLeft >= 3, "...+3 bonus Momentum");
    S.r.result = null;
    S.tab = "character"; S.charId = "pc1"; A.render();
    const rigel = [...document.querySelectorAll(".awardrow")].find(r => /Rigel Cup/.test(r.textContent));
    ok(/Always applies/.test(rigel.textContent) && !/\bUse\b/.test(rigel.textContent) && /Exploration Guide p\.17/.test(rigel.textContent), "the Rigel Cup always applies: no Use button, Exploration Guide p.17");
    M.lib.Extended = { list: [{ id: "m1", kind: "task", name: "Cure the plague", track: 10, progress: 0, difficulty: 0, resistance: 0, breakthroughs: false, log: [] }] };
    await A.refreshPools(); A.startExtended("m1"); Object.assign(S.r, { tokenId: "pc1", attr: "Reason", dept: "Medicine" }); window.MockDice = [1, 2]; await A.doRoll();
    ok(/\+1 Carrington Award/.test(document.body.textContent), "Carrington Award: +1 Impact on a Medicine extended task");
    S.r.result = null; M.lib.Extended = { list: [] };
    M.tokens.pc1.props = Object.assign({}, pc1Props);
    // Foundry import: the tractor beam's strength comes from the builder's export.
    const tr19 = Importer.parseStarship({ name: "Probe", type: "starship", system: { scale: 4 }, items: [{ type: "starshipweapon2e", name: "Tractor Beam", system: { damage: 5 } }] });
    const tr19b = Importer.parseStarship({ name: "Probe", type: "starship", system: { scale: 4 }, items: [] });
    ok(tr19.props.TractorStrength === 5 && tr19b.props.TractorStrength === 3, "Foundry import: tractor strength from the builder (5), else Scale - 1 (" + tr19.props.TractorStrength + ", " + tr19b.props.TractorStrength + ")");

    // ---- 20. Personal Threat and allied NPCs (pp.346-347) ----
    await fresh(true);
    const npcProps20 = Object.assign({}, M.tokens.npc1.props);
    Object.assign(M.tokens.npc1.props, { Kind: "Notable NPC", PersonalThreat: "", PersonalThreatMax: "", Allied: 0 });
    M.lib.Threat = 6; await A.reload();
    ok(A.tok("npc1").p.PersonalThreat === 3 && A.tok("npc1").p.PersonalThreatMax === 3, "a Notable NPC starts with 3 Personal Threat");
    A.newRoll("npc1"); Object.assign(S.r, { attr: "Daring", dept: "Security", baseDiff: 1, buy: [2, 0, 0] }); S.tab = "roll"; A.render();
    ok(/Pay from Jem'Hadar Soldier's Personal Threat first \(3 left/.test(document.body.textContent), "its roll offers Personal Threat first");
    window.MockDice = [5, 5, 5]; await A.doRoll();
    ok(Number(M.tokens.npc1.props.PersonalThreat) === 2 && M.lib.Threat === 6, "a bought die comes out of Personal Threat, not the GM's pool");
    S.r.result = null;
    await A.applyPersonalHit("Tester", A.tok("npc1"), { name: "Phaser", severity: 2, injury: "stun", qualities: [] }, {});
    await A.reload(); S.tab = "roll"; A.render();
    btn(/^Avoid \(\d+ Threat\)$/).click();
    await until(() => !JSON.parse(M.tokens.npc1.props.Injuries || "[]").length, 3000); await new Promise(r => setTimeout(r, 200));
    ok(Number(M.tokens.npc1.props.PersonalThreat) === 1 && M.lib.Threat === 6, "avoiding an Injury (severity 1 after Protection) spends Personal Threat first");
    M.tokens.npc1.props.Allied = 1; M.lib.Momentum = 3; await A.reload();
    A.newRoll("npc1"); Object.assign(S.r, { attr: "Daring", dept: "Security", baseDiff: 1, buy: [1, 0, 0] }); A.render();
    window.MockDice = [5, 5, 5]; await A.doRoll();
    ok(M.lib.Momentum === 2 && Number(M.tokens.npc1.props.PersonalThreat) === 1, "an allied NPC buys dice with Momentum, like a player character");
    S.r.result = null;
    M.tokens.npc1.props.Allied = 0; await A.reload();
    await A.endScene(null, false);
    ok(Number(M.tokens.npc1.props.PersonalThreat) === 3 && /Personal Threat refilled/.test(M.log[M.log.length - 1].html), "End scene fills Personal Threat again");
    M.tokens.npc1.props = Object.assign({}, npcProps20);
    const bt = Importer.parseBuilderToken("Centurion", { BuilderExport: "sta.bcholmes.org/maptool-export/1", Kind: "Notable NPC", PersonalThreat: 4, Talents: "[]", Values: "[]", Focuses: "[]" });
    ok(bt.props.PersonalThreatMax === 4 && bt.props.PersonalThreat === 4, "the builder's Personal Threat comes across on import");

    // ---- 21. The turn tracker (pp.293-294) ----
    await fresh(true);
    M.lib.Turns = {};
    M.tokens.ship1.props.Effects = JSON.stringify([{ key: "evasive", label: "Evasive Action", by: "Lt. Jordan Vale" }, { key: "calibrateWeapons", label: "Weapons calibrated", by: "Lt. Jordan Vale" }]);
    await A.reload(); S.tab = "gm"; A.render();
    const turns = () => card19(/^Turns/);
    const rowBtn = (name) => [...turns().querySelectorAll(".row")].find(r => r.textContent.indexOf(name) === 0).querySelector("button");
    inCard(turns(), /^Start round 1$/).click(); await sleep(400);
    ok(M.lib.Turns.round === 1 && /Lt\. Jordan Vale/.test(turns().textContent) && /Jem'Hadar Soldier/.test(turns().textContent), "Start round 1 lists the characters on the map");
    rowBtn("Lt. Jordan Vale").click(); await sleep(500);
    const eff21 = JSON.parse(M.tokens.ship1.props.Effects).map(e => e.key);
    ok(M.lib.Turns.acted.pc1 === 1 && !eff21.includes("evasive") && eff21.includes("calibrateWeapons"), "taking a turn ends that character's Evasive Action, but not the calibrated weapons, which wait for the next attack");
    ok(rowBtn("Lt. Jordan Vale").disabled, "...and their turn is used for this round");
    inCard(turns(), /^Next round$/).click(); await sleep(400);
    ok(M.lib.Turns.round === 2 && !Object.keys(M.lib.Turns.acted).length && /Round 2 begins/.test(M.log[M.log.length - 1].html), "Next round clears the turns taken");
    inCard(turns(), /^Stop tracking$/).click(); await sleep(400);
    ok(M.lib.Turns.round === 0, "Stop tracking");
    M.tokens.ship1.props.Effects = "[]";

    // ---- 22. Challenges and time pressure (pp.268-270) ----
    await fresh(true);
    const body = () => document.body.textContent;
    S.tab = "extended"; S.xForm = null; A.render();
    Object.assign(S.xForm, { kind: "challenge", name: "Restart the warp core", keys: "Open the casing\nRealign the coils\n\nRestart the core", difficulty: 1, timeLimit: 6, interval: "minute", perTask: 2 });
    A.render(); btn(/^Create$/).click(); await until(() => M.lib.Extended.list.length === 1);
    const ch = () => M.lib.Extended.list[0];
    ok(ch().kind === "challenge" && ch().keyTasks.map(k => k.name).join("|") === "Open the casing|Realign the coils|Restart the core" && ch().timeLimit === 6 && ch().timeUsed === 0 && ch().interval === "minute",
      "Create makes a challenge: one key task a line, blank lines skipped, and a time limit");
    await sleep(100); A.render();
    ok(/Challenge/.test(body()) && /0 of 6 minutes used, 6 left/.test(body()) && /3 of 3 key tasks left/.test(body()), "its card shows the key tasks and the time");
    S.tab = "roll"; A.newRoll("pc1"); A.render();
    ok([...document.querySelectorAll("option")].some(o => /^Restart the warp core \(3 key tasks left, Diff 1\)$/.test(o.textContent)), "the Roll tab offers the challenge");
    A.startExtended(ch().id); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" });
    ok(S.r.keyTask === 0 && S.r.baseDiff === 1, "Roll toward this starts at the first key task, at the challenge's Difficulty");
    M.lib.Momentum = 0; await A.refreshPools(); window.MockDice = [1, 2]; await A.doRoll(); A.render();
    const res22 = S.r.result;
    ok(res22.success && /Key task this roll completes/.test(body()) && !btn(/^Additional Progress/), "a success asks which key task it completes, and offers no Additional Progress");
    ok(/this task takes 2 minutes/.test(body()), "...and says the task takes 2 minutes");
    btn(/^Faster: -1 minute/).click(); await until(() => res22.extra.faster === 1);
    ok(/this task takes 1 minute(?!s)/.test(body()) && btn(/^Faster: -1 minute/).disabled, "Faster (2 Momentum): 1 minute, and no less");
    res22.keyTask = 1; A.render();
    A.finishRoll(); await until(() => !S.r.result);
    ok(ch().keyTasks[1].done && !ch().keyTasks[0].done && ch().timeUsed === 1 && !ch().done, "Done completes the key task picked and records 1 minute");
    ok(/completes the key task <b>Realign the coils<\/b>/.test(M.log[M.log.length - 2].html + M.log[M.log.length - 1].html), "...and says so in chat");
    // A failure: no key task, but the time passes, more for a complication; cutting losses takes 2 Threat.
    A.startExtended(ch().id); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" });
    window.MockDice = [20, 19]; await A.doRoll(); A.render();
    ok(!S.r.result.success && /this task takes 3 minutes/.test(body()), "a failure with a complication takes 3 minutes");
    const th22 = M.lib.Threat;
    btn(/^Cut losses \(\+2 Threat\)$/).click(); await until(() => S.r.result.extra.cut === 1);
    ok(M.lib.Threat === th22 + 2 && /this task takes 2 minutes/.test(body()) && btn(/^Cut losses/).disabled, "Cut losses adds 2 Threat for 1 minute less, down to 1 plus the complication");
    A.finishRoll(); await until(() => !S.r.result);
    ok(ch().timeUsed === 3 && ch().keyTasks.filter(k => k.done).length === 1, "Done on the failure records the time only (3 minutes used)");
    // The last two key tasks: the second runs past the limit.
    for (const k of [0, 2]) {
      A.startExtended(ch().id); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" });
      window.MockDice = [1, 2]; await A.doRoll(); S.r.result.keyTask = k; S.r.result.timeComps = 0; A.render();
      A.finishRoll(); await until(() => !S.r.result);
    }
    ok(ch().done && ch().timeUsed === 7 && /Complete, but past the time limit/.test(M.log.map(l => l.html).join()), "the last key task completes the challenge; past the limit, chat says so");
    // GM ticks: a key task by hand.
    M.lib.Extended.list[0] = Object.assign(ch(), { done: false, keyTasks: [{ name: "A", done: true }, { name: "B", done: false }] }); await A.refreshPools();
    S.tab = "extended"; A.render();
    const kbox = [...document.querySelectorAll("label")].find(l => /^B$/.test(l.textContent.trim())).querySelector("input");
    kbox.checked = true; kbox.dispatchEvent(new Event("change")); await until(() => ch().done);
    ok(ch().keyTasks[1].done && ch().done, "the GM can tick a key task, which can complete the challenge");
    // A timed extended task: progress and time together; an untimed failure changes nothing.
    M.lib.Extended = { list: [{ id: "tx", kind: "task", name: "Seal the breach", track: 10, progress: 0, difficulty: 0, resistance: 0, breakthroughs: false, log: [], timeLimit: 4, timeUsed: 0, interval: "round", perTask: 2 },
      { id: "ux", kind: "task", name: "Untimed", track: 10, progress: 0, difficulty: 3, resistance: 0, breakthroughs: false, log: [] }] }; await A.refreshPools();
    A.startExtended("tx"); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" }); window.MockDice = [1, 2]; await A.doRoll(); A.render();
    ok(!!btn(/^Mark \d+ space/) && /this task takes 2 rounds/.test(body()), "a timed extended task shows Mark and the time together");
    A.finishRoll(); await until(() => !S.r.result);
    ok(M.lib.Extended.list[0].progress > 0 && M.lib.Extended.list[0].timeUsed === 2, "Done marks the progress and records 2 rounds");
    A.startExtended("ux"); Object.assign(S.r, { tokenId: "pc1", attr: "Control", dept: "Engineering" }); window.MockDice = [20, 19]; await A.doRoll(); A.render();
    const log22 = M.lib.Extended.list[1].log.length;
    A.finishRoll(); await until(() => !S.r.result);
    ok(M.lib.Extended.list[1].log.length === log22 && M.lib.Extended.list[1].progress === 0, "an untimed failure records nothing");
    await fresh(true);
    return out;
  }, VERSION);
  results.forEach(l => console.log(l));

  // Remote window: player rolls pay and bank through poolAdd
  const p2 = await browser.newPage();
  p2.on("pageerror", e => errors.push("remote pageerror: " + e.message));
  let relayPhase = false;   // the relay checks provoke 403, 404 and 429 answers on purpose (an old key, an old link, refused requests)
  p2.on("console", m => { if (m.type() === "error" && !(relayPhase && /status of (403|404|429)/.test(m.text()))) errors.push("remote console: " + m.text()); });
  await p2.goto("file://" + path.resolve(remotePath));
  await p2.waitForFunction(() => window.App && App.X && !App.S.loading && App.S.order.length > 0);
  const r2 = await p2.evaluate(async () => {
    const A = App, X = A.X, M = MockBackend, out = [];
    const ok = (c, n) => out.push((c ? "PASS " : "FAIL ") + "remote: " + n);
    X.assign = { c1: { tokens: [{ id: "pc1", map: "Bridge" }] } }; X.conns = [{ id: "c1", name: "Ann" }];
    M.lib.Momentum = 3; M.lib.Threat = 6;
    window.MockDice = [1, 2, 3];
    const v = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1, buy: 1 });
    ok(M.lib.Momentum === 2, "bought die paid from pool (" + M.lib.Momentum + ")");
    ok(v.momentum === 3, "roll made 3 Momentum");
    await A.remoteRunners.rollAction("c1", { rollId: v.rollId, action: "spend", key: "info" });
    ok(M.lib.Momentum === 2, "spend taken from the roll's own Momentum first");
    const f = await A.remoteRunners.rollAction("c1", { rollId: v.rollId, action: "finish" });
    ok(M.lib.Momentum === 4 && f.banked === 2, "2 leftover banked as a delta (pool " + M.lib.Momentum + ")");
    M.lib.Momentum = 0;
    let err = ""; try { await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1, buy: 1 }); } catch (e) { err = e.message; }
    ok(/Not enough Momentum/.test(err) && M.lib.Momentum === 0, "refuses when the pool is empty");
    M.lib.Settings = {}; M.lib.Momentum = 2;
    window.MockDice = [15, 16];
    const fl = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 5 });
    err = ""; try { await A.remoteRunners.rollAction("c1", { rollId: fl.rollId, action: "sac" }); } catch (e) { err = e.message; }
    ok(/GM's call/.test(err), "Succeed at Cost refused for a remote player unless the GM allows it");
    M.lib.Settings = { sacPlayers: true };
    const sc = await A.remoteRunners.rollAction("c1", { rollId: fl.rollId, action: "sac" });
    ok(sc && sc.sac, "allowed once the GM turns it on");
    M.lib.Settings = {};
    await A.remoteRunners.rollAction("c1", { rollId: fl.rollId, action: "finish" });

    // 1.8.2: a free bonus die uses the first purchase slot (p.255)
    M.lib.Momentum = 6; window.MockDice = [9, 9, 9, 9, 9];
    const fd = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1, bonusDice: 1, buy: 2 });
    ok(M.lib.Momentum === 1, "1 free die + 2 bought costs 5 Momentum (paid " + (6 - M.lib.Momentum) + ")");
    await A.remoteRunners.rollAction("c1", { rollId: fd.rollId, action: "finish" });
    M.lib.Settings = { freeDiceCheap: true }; M.lib.Momentum = 6; window.MockDice = [9, 9, 9, 9, 9];
    const fd2 = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1, bonusDice: 1, buy: 2 });
    ok(M.lib.Momentum === 3, "with the GM's house rule on it costs 3 (paid " + (6 - M.lib.Momentum) + ")");
    await A.remoteRunners.rollAction("c1", { rollId: fd2.rollId, action: "finish" });
    M.lib.Settings = {};

    // 1.8.2: Recover Stress is capped at 3 per character from one task, not 3 in total
    M.lib.Momentum = 12; M.tokens.pc1.props.Stress = 5; M.tokens.pc2.props.Stress = 2; await A.loadAll(); window.MockDice = [1, 2];
    const sr = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1 });
    let sv = null;
    for (let i = 0; i < 3; i++) sv = await A.remoteRunners.rollAction("c1", { rollId: sr.rollId, action: "spend", key: "stress", target: "pc1" });
    ok(Number(M.tokens.pc1.props.Stress) === 2 && sv.stressFixed < 3, "3 Stress recovered for one character; the spend stays open for others (Stress " + M.tokens.pc1.props.Stress + ")");
    err = ""; try { await A.remoteRunners.rollAction("c1", { rollId: sr.rollId, action: "spend", key: "stress", target: "pc1" }); } catch (e) { err = e.message; }
    ok(/already recovered 3/.test(err) && Number(M.tokens.pc1.props.Stress) === 2, "a fourth for the same character is refused");
    sv = await A.remoteRunners.rollAction("c1", { rollId: sr.rollId, action: "spend", key: "stress", target: "pc2" });
    ok(Number(M.tokens.pc2.props.Stress) === 1 && sv.stressBy.pc1 === 3 && sv.stressBy.pc2 === 1, "another character can still recover from the same task");
    await A.remoteRunners.rollAction("c1", { rollId: sr.rollId, action: "finish" });
    M.tokens.pc1.props.Stress = 0; M.tokens.pc2.props.Stress = 0;

    // 1.9: awards and hits for remote players
    const held = (k, n) => ({ key: k, name: Rules.awardByKey(k).name, detail: "", count: n || 1 });
    M.tokens.pc1.props.Awards = JSON.stringify([held("StarCross"), held("SurgeonsDecoration"), held("LegionOfHonor"), held("MedalOfHonor"),
      held("KaragiteOrderOfHeroism"), held("DecorationOfGallantry"), held("GrankiteOrderOfTactics")]);
    M.tokens.pc1.props.AwardUses = "{}"; M.lib.Mission = 5; M.lib.Momentum = 2; M.lib.Hits = {};
    await A.loadAll();
    const ru = () => JSON.parse(M.tokens.pc1.props.AwardUses || "{}");
    const snapC = () => A.remoteSnapshot("c1").characters[0];
    ok(snapC().awards.length === 7 && snapC().awards.every(a => a.left === 1) && snapC().reputation === 3, "snapshot lists the awards, each with a use left, and Reputation");
    const foc = A.tok("pc1").p.Focuses[0], eng1 = A.tok("pc1").p.Engineering;
    window.MockDice = [2 * eng1, 20];
    const scv = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", focus: foc, difficulty: 1, awards: ["StarCross"] });
    ok(scv.critMax === 2 * eng1 && scv.successes === 2 && scv.awardsUsed[0] === "Star Cross", "Star Cross: critical range doubled (1-" + scv.critMax + ")");
    ok(ru().mission === 5 && ru().used.StarCross === 1, "Star Cross marked used for mission 5");
    ok(scv.awards.some(o => o.key === "LegionOfHonor" && o.how === "ignore") && scv.awards.some(o => o.key === "MedalOfHonor"), "the result offers the Legion of Honor and Medal of Honor");
    const ig = await A.remoteRunners.rollAction("c1", { rollId: scv.rollId, action: "award", key: "LegionOfHonor", how: "ignore" });
    ok(ig.comps[0] === "ignored" && ig.complications === 0 && !ig.awards.some(o => o.key === "LegionOfHonor"), "Legion of Honor ignores the complication, once");
    const md = await A.remoteRunners.rollAction("c1", { rollId: scv.rollId, action: "award", key: "MedalOfHonor", how: "momentum" });
    ok(md.bonusLeft === 2 && !md.awards.some(o => o.key === "MedalOfHonor"), "Medal of Honor: +2 bonus Momentum");
    await A.remoteRunners.rollAction("c1", { rollId: scv.rollId, action: "finish" });
    ok(/1 complication ignored \(Legion of Honor\)/.test((M.log[M.log.length - 1] || {}).html.replace(/<[^>]+>/g, "")), "the outcome card says so");
    err = ""; try { await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", focus: foc, difficulty: 1, awards: ["StarCross"] }); } catch (e) { err = e.message; }
    ok(/can't be used on this roll/.test(err), "Star Cross a second time this mission is refused");
    window.MockDice = [1, 2];
    const sg = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Medicine", difficulty: 3, awards: ["SurgeonsDecoration"] });
    ok(sg.difficulty === 1, "Surgeons' Decoration: Difficulty 3 becomes 1");
    await A.remoteRunners.rollAction("c1", { rollId: sg.rollId, action: "finish" });
    const gr = await A.remoteRunners.award("c1", { tokenId: "pc1", key: "GrankiteOrderOfTactics" });
    ok(gr.left === 0 && /Potency/.test((M.log[M.log.length - 1] || {}).html), "Use: the Grankite Order is ticked off and its benefit posted");
    // A hit waiting for Ann's character
    const addHit = (id, sev) => {
      const inj = JSON.parse(M.tokens.pc1.props.Injuries || "[]"); inj.push({ id: "inj-" + id, name: "Disruptor", severity: sev, kind: "stun", treated: false, prevDefeated: 0, pending: 1 });
      M.tokens.pc1.props.Injuries = JSON.stringify(inj);
      const hs = Object.assign({}, M.lib.Hits || {}); hs[id] = { tokenId: "pc1", map: "Bridge", injuryId: "inj-" + id, target: "Lt. Jordan Vale", by: "Jem'Hadar" }; M.lib.Hits = hs;
    };
    addHit("rh1", 3); await A.loadAll();
    const hv = snapC().hits[0];
    ok(hv && hv.severity === 3 && hv.avoid.stress === 3 && hv.karagite && hv.gallantry.stress === 2, "snapshot: the hit, with Avoid (3 Stress), Karagite, and Gallantry (2 Stress)");
    await A.remoteRunners.hit("c1", { tokenId: "pc1", injuryId: "inj-rh1", choice: "karagite" });
    ok(!JSON.parse(M.tokens.pc1.props.Injuries).length && Number(M.tokens.pc1.props.Stress) === 0 && !Object.keys(M.lib.Hits).length && ru().used.KaragiteOrderOfHeroism === 1,
      "hit: Karagite Order avoids it for free, and the waiting hit is cleared");
    addHit("rh2", 3); await A.loadAll();
    await A.remoteRunners.hit("c1", { tokenId: "pc1", injuryId: "inj-rh2", choice: "gallantry" });
    ok(Number(M.tokens.pc1.props.Stress) === 2 && ru().used.DecorationOfGallantry === 1, "hit: Decoration of Gallantry halves Severity 3 to 2 Stress");
    addHit("rh3", 2); await A.loadAll();
    ok(!snapC().hits[0].karagite && !snapC().hits[0].gallantry, "the awards aren't offered again this mission");
    await A.remoteRunners.hit("c1", { tokenId: "pc1", injuryId: "inj-rh3", choice: "accept" });
    ok(Number(M.tokens.pc1.props.Defeated) === 1 && JSON.parse(M.tokens.pc1.props.Injuries)[0].pending === 0, "hit: Accept leaves the Injury and Defeats the character");
    err = ""; try { await A.remoteRunners.hit("c1", { tokenId: "pc1", injuryId: "inj-rh3", choice: "avoid" }); } catch (e) { err = e.message; }
    ok(/already been answered/.test(err), "a hit can't be answered twice");
    M.tokens.pc1.props.Injuries = "[]"; M.tokens.pc1.props.Defeated = 0; M.tokens.pc1.props.Stress = 0;
    M.tokens.pc1.props.Awards = "[]"; M.tokens.pc1.props.AwardUses = "{}"; M.lib.Hits = {};
    await A.loadAll();

    // 0.9.0: the actions list, non-roll actions, the ship on the snapshot, extended tasks, opposed Difficulty, banked assists
    const cat = A.remoteCatalog();
    ok(cat.actions.length > 50 && cat.groups.indexOf("Helm") >= 0 && cat.momentumSpends.length && /^\d/.test(cat.version) && JSON.stringify(cat).length < 200000,
      "the actions list: " + cat.actions.length + " actions, " + JSON.stringify(cat).length + " bytes, version " + cat.version);
    M.lib.ActiveShip = { id: "ship1", map: "Space" }; M.tokens.ship1.props.Effects = "[]"; M.tokens.ship1.props.ReservePower = 1; M.tokens.ship1.props.WeaponsArmed = 0;
    await A.loadAll();
    await A.remoteRunners.action("c1", { tokenId: "pc1", actionId: "helm_evasive" });
    ok(JSON.parse(M.tokens.ship1.props.Effects).some(e => e.key === "evasive"), "Evasive Action from the Actions tab goes on the active ship");
    err = ""; try { await A.remoteRunners.action("c1", { tokenId: "pc1", actionId: "tac_defensive" }); } catch (e) { err = e.message; }
    ok(/while Evasive Action is active/.test(err), "...and Defensive Fire is refused while it lasts");
    await A.remoteRunners.action("c1", { tokenId: "pc1", actionId: "tac_prepare", option: "arm" });
    await A.remoteRunners.action("c1", { tokenId: "pc1", actionId: "ops_reroute", system: "Sensors" });
    ok(Number(M.tokens.ship1.props.WeaponsArmed) === 1 && M.tokens.ship1.props.ReroutedSystem === "Sensors" && Number(M.tokens.ship1.props.ReservePower) === 0, "arming weapons and rerouting Reserve Power from the Actions tab");
    const ss = A.remoteSnapshot("c1").ship;
    ok(ss.effects.some(e => e.key === "evasive") && ss.weaponsArmed === 1 && ss.reservePower === 0 && ss.rerouted === "Sensors" && typeof ss.shieldsMax === "number", "the snapshot's ship carries effects, weapons, Reserve Power and shields");
    err = ""; try { await A.remoteRunners.action("c1", { tokenId: "pc1", actionId: "sen_sweep" }); } catch (e) { err = e.message; }
    const ann = await A.remoteRunners.action("c1", { tokenId: "pc1", actionId: "cmd_assist", announce: true });
    ok(/from the Roll card/.test(err) && ann.action && /will roll Assist/.test(M.log[M.log.length - 1].html), "rolled actions are rolled from the Roll card; an assist can be announced");
    M.tokens.ship1.props.Effects = "[]"; M.tokens.ship1.props.ReroutedSystem = ""; M.tokens.ship1.props.ReservePower = 1;
    M.lib.Extended = { list: [{ id: "rx", kind: "task", name: "Remote repairs", track: 8, progress: 1, difficulty: 2, resistance: 1, breakthroughs: false, log: [] },
      { id: "rh", kind: "task", name: "Hidden", track: 8, progress: 0, difficulty: 2, resistance: 0, hidden: true, log: [] }] };
    M.lib.Momentum = 4; await A.loadAll();
    ok(A.remoteSnapshot("c1").extended.map(x => x.id).join() === "rx", "the snapshot lists the extended tasks players can see");
    window.MockDice = [1, 2];
    const xr = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 2, extendedId: "rx" });
    ok(xr.extended && xr.extended.impact === 3 && xr.spends.some(s => s.key === "progress"), "a roll toward it shows its Impact (Engineering 4 - Resistance 1) and offers Additional Progress");
    const xp = await A.remoteRunners.rollAction("c1", { rollId: xr.rollId, action: "spend", key: "progress" });
    ok(xp.extended.impact === 4, "Additional Progress: +1 Impact");
    const xf = await A.remoteRunners.rollAction("c1", { rollId: xr.rollId, action: "finish" });
    ok(M.lib.Extended.list[0].progress === 5 && xf.extended.result && xf.extended.result.marked === 4, "Done marks 4 spaces (1 → 5)");
    err = ""; try { await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 2, extendedId: "rh" }); } catch (e) { err = e.message; }
    ok(/finished or gone/.test(err), "a hidden extended task can't be rolled toward");
    // 0.9.3: challenges and time limits
    M.lib.Extended = { list: [{ id: "rc", kind: "challenge", name: "Restart the core", track: 3, progress: 0, difficulty: 1, resistance: 0, breakthroughs: false, log: [],
      keyTasks: [{ name: "Casing", done: false }, { name: "Coils", done: false }, { name: "Restart", done: false }], timeLimit: 6, timeUsed: 0, interval: "minute", perTask: 2 },
      { id: "ut", kind: "task", name: "Untimed", track: 8, progress: 0, difficulty: 3, resistance: 0, breakthroughs: false, log: [] }] };
    M.lib.Momentum = 0; M.lib.Threat = 6; await A.loadAll();
    const cs = A.remoteSnapshot("c1").extended.filter(x => x.id === "rc")[0];
    ok(cs && cs.kind === "challenge" && cs.keyTasks.length === 3 && cs.time && cs.time.left === 6 && cs.time.interval === "minute", "the snapshot gives a challenge's key tasks and its time");
    window.MockDice = [1, 2];
    const cr = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1, extendedId: "rc", keyTask: 1 });
    ok(cr.extended.kind === "challenge" && cr.extended.keyTask === 1 && cr.extended.time.took === 2 && !cr.spends.some(s => s.key === "progress") && cr.spends.some(s => s.key === "faster" && /minute/.test(s.label)),
      "a roll toward it: key task 1, 2 minutes, and Faster instead of Additional Progress");
    const cfst = await A.remoteRunners.rollAction("c1", { rollId: cr.rollId, action: "spend", key: "faster" });
    ok(cfst.extended.time.took === 1 && !cfst.spends.some(s => s.key === "faster"), "Faster: 1 minute, and no further");
    const ck = await A.remoteRunners.rollAction("c1", { rollId: cr.rollId, action: "keyTask", value: 2 });
    ok(ck.extended.keyTask === 2, "the player can change which key task the success completes");
    const cf = await A.remoteRunners.rollAction("c1", { rollId: cr.rollId, action: "finish" });
    const rcx = () => M.lib.Extended.list[0];
    ok(rcx().keyTasks[2].done && rcx().timeUsed === 1 && cf.extended.result.keyTask === "Restart" && cf.extended.result.took === 1, "Done completes that key task and records 1 minute");
    window.MockDice = [20, 19];
    const cfl = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1, extendedId: "rc" });
    ok(!cfl.success && cfl.extended.time.took === 3 && cfl.extended.time.canCut, "a failure with a complication takes 3 minutes and can cut its losses");
    const ccut = await A.remoteRunners.rollAction("c1", { rollId: cfl.rollId, action: "cutLosses" });
    ok(M.lib.Threat === 8 && ccut.extended.time.took === 2 && !ccut.extended.time.canCut, "Cut losses: +2 Threat, 1 minute less, and no further");
    err = ""; try { await A.remoteRunners.rollAction("c1", { rollId: cfl.rollId, action: "cutLosses" }); } catch (e) { err = e.message; }
    ok(/can't take less time/.test(err) && M.lib.Threat === 8, "...a second press is refused");
    await A.remoteRunners.rollAction("c1", { rollId: cfl.rollId, action: "finish" });
    ok(rcx().timeUsed === 3 && rcx().keyTasks.filter(k => k.done).length === 1, "Done on the failure records only the time");
    window.MockDice = [20, 19];
    const ufl = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 3, extendedId: "ut" });
    ok(!ufl.extended.time, "an untimed task has no time");
    await A.remoteRunners.rollAction("c1", { rollId: ufl.rollId, action: "finish" });
    ok(M.lib.Extended.list[1].log.length === 0, "an untimed failure records nothing");
    M.lib.Extended = { list: [] };
    M.lib.Opposed = { value: 3, fromName: "Kor", fromId: "npc1" };
    M.lib.Assists = { pc1: [{ id: "as1", fromId: "pc2", fromName: "Dr. Yilil", tn: 10, critMax: 1, dice: [1], at: 1 }] };
    await A.loadAll();
    ok(A.remoteSnapshot("c1").opposed && A.remoteSnapshot("c1").opposed.value === 3, "the snapshot shows the opposed Difficulty waiting");
    window.MockDice = [3, 4];
    const orr = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1 });
    ok(orr.difficulty === 3 && /Opposed 3 \(Kor\)/.test(orr.diffParts.join()) && !(M.lib.Opposed && M.lib.Opposed.value !== undefined), "an opposed Difficulty is this roll's Difficulty, then cleared");
    ok(orr.assistsUsed.join() === "Dr. Yilil" && orr.successes === 4 && !((M.lib.Assists || {}).pc1 || []).length, "a banked assist joins the roll (2 + 2 from the assist's 1) and is used up");
    await A.remoteRunners.rollAction("c1", { rollId: orr.rollId, action: "finish" });
    // 0.9.1: personal attacks from the phone, on characters players can see
    M.lib.Momentum = 4; M.lib.Threat = 6; M.lib.Hits = {};
    Object.assign(M.tokens.npc1.props, { Injuries: "[]", Defeated: 0, Kind: "Notable NPC" });
    M.tokens.npc1.hidden = true; await A.loadAll();
    let e91 = ""; try { await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Security", difficulty: 2, actionId: "pc_ranged", atk: { target: "npc1", weapon: "Phaser Type-2", injury: "stun" } }); } catch (e) { e91 = e.message; }
    ok(!A.remoteSnapshot("c1").targets.some(x => x.id === "npc1") && /target you can see/.test(e91), "a character hidden from players isn't a target, and can't be attacked from the phone");
    M.tokens.npc1.hidden = false; await A.loadAll();
    ok(A.remoteSnapshot("c1").targets.some(x => x.id === "npc1"), "once visible, it's on the target list");
    window.MockDice = [1, 2];
    const ar = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Security", difficulty: 2, actionId: "pc_ranged", atk: { target: "npc1", weapon: "Phaser Type-2", injury: "deadly" } });
    ok(ar.attack && ar.attack.canApply && ar.attack.kind === "deadly" && M.lib.Threat === 7, "a hit with the Deadly choice, which added 1 Threat (" + M.lib.Threat + ")");
    const sv91 = await A.remoteRunners.rollAction("c1", { rollId: ar.rollId, action: "spend", key: "severity" });
    ok(sv91.attack.severity === 5, "+1 Severity: 4 to 5");
    const ap91 = await A.remoteRunners.rollAction("c1", { rollId: ar.rollId, action: "attack" });
    const ninj = JSON.parse(M.tokens.npc1.props.Injuries);
    ok(ap91.attack.applied && ninj.length === 1 && ninj[0].pending === 1 && ninj[0].kind === "deadly" && Object.keys(M.lib.Hits).length === 1,
      "Apply Injury: a Deadly Injury waiting for the GM's choice, the same hit as from the window");
    e91 = ""; try { await A.remoteRunners.rollAction("c1", { rollId: ar.rollId, action: "attack" }); } catch (e) { e91 = e.message; }
    ok(/already been applied/.test(e91) && JSON.parse(M.tokens.npc1.props.Injuries).length === 1, "...once");
    await A.remoteRunners.rollAction("c1", { rollId: ar.rollId, action: "finish" });
    M.tokens.npc1.props.Injuries = "[]"; M.lib.Hits = {}; M.tokens.npc1.props.Kind = "Notable NPC";
    // 0.9.4: ship weapons attacks from the phone
    M.lib.ActiveShip = { id: "ship1", map: "Space" }; M.lib.Momentum = 4; M.lib.Threat = 6;
    Object.assign(M.tokens.ship1.props, { Effects: "[]", WeaponsArmed: 1 }); Object.assign(M.tokens.ship2.props, { Effects: "[]", Breaches: "{}" }); delete M.tokens.ship2.props.Shields;
    await A.loadAll();
    const snapS = A.remoteSnapshot("c1");
    ok(snapS.shipTargets.map(x => x.id).join() === "ship2" && snapS.ship.weapons.length === 2 && snapS.ship.weapons.every(w => w.damage > 0), "the snapshot lists the ships players can see as targets, and the active ship's weapons");
    let es = ""; try { await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Security", difficulty: 2, actionId: "tac_fire_energy", atk: { target: "ship1", weapon: "Phaser Arrays" } }); } catch (e) { es = e.message; }
    ok(/target ship you can see/.test(es), "the ship can't fire on itself");
    es = ""; try { await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Security", difficulty: 2, actionId: "tac_fire_energy", atk: { target: "ship2", weapon: "Photon Torpedoes" } }); } catch (e) { es = e.message; }
    ok(/energy weapons/.test(es), "Fire: Energy Weapon can't fire a torpedo");
    M.tokens.ship1.props.Effects = JSON.stringify([{ key: "evasive", label: "Evasive Action" }]); await A.loadAll();
    const shields0 = A.tok("ship2").p.Shields;
    window.MockDice = [1, 2];
    const fr = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Security", difficulty: 2, actionId: "tac_fire_energy", atk: { target: "ship2", weapon: "Phaser Arrays", aos: "spread" } });
    ok(fr.success && fr.difficulty === 3 && /Evasive Action/.test(fr.diffParts.join()) && fr.attack && fr.attack.ship && fr.attack.canApply, "a weapons attack: +1 Difficulty for the ship's own Evasive Action, and Apply damage offered");
    ok(fr.spends.some(s => s.key === "devastating" && s.cost === 1) && fr.spends.some(s => s.key === "damage") && !fr.spends.some(s => s.key === "areaTarget"), "Arrays fired as Spread: Devastating Attack costs 1; no extra Area target");
    await A.remoteRunners.rollAction("c1", { rollId: fr.rollId, action: "spend", key: "devastating" });
    const fr2 = await A.remoteRunners.rollAction("c1", { rollId: fr.rollId, action: "spend", key: "devastating" });
    ok(fr2.attack.devastating === 2 && fr2.spends.some(s => s.key === "devastating"), "with Spread, Devastating Attack is Repeatable");
    window.MockDice = [5, 10, 15];   // the system hit, then one per Devastating Attack
    const fa = await A.remoteRunners.rollAction("c1", { rollId: fr.rollId, action: "attack" });
    await A.loadAll();
    ok(fa.attack.applied && fa.attack.result && fa.attack.result.damage > 0 && A.tok("ship2").p.Shields < shields0 && /fires on Klingon Bird-of-Prey/.test(M.log.map(l => l.html).join()),
      "Apply damage: the same hit as from the window (shields " + shields0 + " to " + A.tok("ship2").p.Shields + ")");
    ok(!fa.spends.some(s => s.key === "damage" || s.key === "devastating"), "no more damage spends once it's applied");
    es = ""; try { await A.remoteRunners.rollAction("c1", { rollId: fr.rollId, action: "attack" }); } catch (e) { es = e.message; }
    ok(/already been applied/.test(es), "...and it's applied once");
    await A.remoteRunners.rollAction("c1", { rollId: fr.rollId, action: "finish" });
    M.tokens.ship1.props.Effects = "[]"; M.lib.Threat = 6; await A.loadAll();
    window.MockDice = [1, 2];
    const tr = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Security", difficulty: 3, actionId: "tac_fire_torpedo", atk: { target: "ship2", weapon: "Photon Torpedoes", salvo: true, aos: "area" } });
    ok(M.lib.Threat === 9 && tr.attack.salvo && tr.spends.some(s => s.key === "areaTarget") && tr.spends.some(s => s.key === "devastating" && s.cost === 2),
      "a torpedo salvo adds 3 Threat; fired as Area it offers the extra target, and Devastating Attack costs 2 (Threat " + M.lib.Threat + ")");
    await A.remoteRunners.rollAction("c1", { rollId: tr.rollId, action: "finish" });
    Object.assign(M.tokens.ship2.props, { Effects: "[]", Breaches: "{}" }); delete M.tokens.ship2.props.Shields; M.lib.Threat = 6; await A.loadAll();
    // 0.9.4: assists from the phone
    M.lib.Assists = {}; M.lib.Momentum = 3; M.lib.Settings = {}; await A.loadAll();
    const atg = A.remoteSnapshot("c1").assistTargets;
    ok(atg.some(x => x.id === "pc2") && atg.some(x => x.id === "ship1" && x.ship) && !atg.some(x => x.id === "npc1"), "the snapshot lists who can be assisted: characters and ships players can see, not the GM's NPCs");
    window.MockDice = [1];
    const asv = await A.remoteRunners.roll("c1", { mode: "assist", tokenId: "pc1", attr: "Control", dept: "Engineering", assistFor: ["pc2"], actionId: "any_assist" });
    const bk = ((M.lib.Assists || {}).pc2 || [])[0];
    ok(asv.assist && asv.assist.successes === 2 && !asv.open && bk && bk.fromId === "pc1" && bk.dice.join() === "1" && bk.tn === 14 && /banked to help Dr\. Yilil/.test(M.log[M.log.length - 1].html),
      "an assist from the phone rolls 1d20 and banks it for Dr. Yilil's next task");
    es = ""; try { await A.remoteRunners.roll("c1", { mode: "assist", tokenId: "pc1", attr: "Control", dept: "Engineering", assistFor: ["pc2"], buy: 1 }); } catch (e) { es = e.message; }
    ok(/Assistants roll 1d20/.test(es), "buying dice for an assist needs the GM's setting");
    es = ""; try { await A.remoteRunners.roll("c1", { mode: "assist", tokenId: "pc1", attr: "Control", dept: "Engineering", assistFor: ["pc2", "ship1"], actionId: "any_assist" }); } catch (e) { es = e.message; }
    ok(/one character/.test(es), "Assist helps one character");
    window.MockDice = [5, 6];
    await A.remoteRunners.roll("c1", { mode: "assist", tokenId: "pc1", attr: "Control", dept: "Command", assistFor: ["pc2", "ship1"], actionId: "cmd_assist" });
    ok(M.lib.Assists.pc2.length === 2 && (M.lib.Assists.ship1 || []).length === 1, "Assist (Command) can help two");
    window.MockDice = [5];
    await A.remoteRunners.roll("c1", { mode: "assist", tokenId: "pc1", attr: "Control", dept: "Command", assistFor: ["pc2"], actionId: "cmd_direct" });
    ok(M.lib.Momentum === 2 && M.lib.Assists.pc2.length === 3, "Direct costs 1 Momentum (pool " + M.lib.Momentum + ")");
    M.lib.Settings = { assistBuyDice: true }; M.lib.Momentum = 3; await A.loadAll(); window.MockDice = [7, 8];
    const ab2 = await A.remoteRunners.roll("c1", { mode: "assist", tokenId: "pc1", attr: "Control", dept: "Engineering", assistFor: ["pc2"], buy: 1 });
    ok(ab2.dice.length === 2 && M.lib.Momentum === 2, "with the GM's setting, an assistant can buy a die");
    M.lib.Assists = {}; M.lib.Settings = {}; await A.loadAll();
    // 0.8.2: awards that always apply (Exploration Guide p.17) have nothing to use
    M.tokens.pc1.props.Awards = JSON.stringify([held("RigelCup")]); await A.loadAll();
    const rc = A.remoteSnapshot("c1").characters[0].awards[0];
    err = ""; try { await A.remoteRunners.award("c1", { tokenId: "pc1", key: "RigelCup" }); } catch (e) { err = e.message; }
    ok(rc.passive === true && rc.left === 0 && rc.source === "EXP" && /always applies/.test(err), "the Rigel Cup is marked as always applying, and Use is refused");
    M.tokens.pc1.props.Awards = "[]"; await A.loadAll();
    // 0.8.1: re-rolls come first; the snapshot carries the dice house rule; an old STA 2E add-on is flagged
    M.lib.Threat = 6; M.lib.Momentum = 0; window.MockDice = [1, 20];
    const rr = await A.remoteRunners.roll("c1", { tokenId: "pc1", attr: "Control", dept: "Engineering", difficulty: 1 });
    await A.remoteRunners.rollAction("c1", { rollId: rr.rollId, action: "avoid", index: 0 });
    err = ""; try { await A.remoteRunners.rollAction("c1", { rollId: rr.rollId, action: "reroll", dice: [1], source: "free" }); } catch (e) { err = e.message; }
    ok(/Re-roll first/.test(err) && M.lib.Threat === 8, "no re-roll after a complication is avoided (Threat " + M.lib.Threat + ")");
    await A.remoteRunners.rollAction("c1", { rollId: rr.rollId, action: "finish" });
    M.lib.Settings = { freeDiceCheap: true }; await A.loadAll();
    ok(A.remoteSnapshot("c1").settings.freeDiceCheap === true, "the snapshot says the GM's free-dice house rule is on");
    M.lib.Settings = {}; await A.loadAll();
    ok(A.remoteSnapshot("c1").settings.freeDiceCheap === false, "...and off");
    return out;
  });
  r2.forEach(l => console.log(l));

  // Remote window against a real copy of the relay (src/STA2e-Relay) run by PHP's built-in server.
  let r3 = [];
  const hasPhp = spawnSync("php", ["-v"]).status === 0;
  if (!hasPhp) console.log("SKIP relay tests: php isn't installed");
  else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-relay-"));
    fs.cpSync(path.join(ROOT, "src/STA2e-Relay"), dir, { recursive: true });
    // The test page is a file:// page, whose origin is "null".
    fs.writeFileSync(path.join(dir, "config.php"), "<?php\nconst STA_CREATE_KEY = '';\nconst STA_DATA_DIR = __DIR__ . '/data';\n" +
      "const STA_COMMAND_TTL = 60;\nconst STA_ONLINE_WINDOW = 30;\nconst STA_ALLOW_ORIGIN = 'null';\n");
    const port = 18000 + Math.floor(Math.random() * 1000);
    const php = spawn("php", ["-S", "127.0.0.1:" + port, "-t", dir], { stdio: "ignore" });
    await new Promise(r => setTimeout(r, 800));
    relayPhase = true;
    try {
      r3 = await p2.evaluate(async (url) => {
        const A = App, X = A.X, out = [];
        const ok = (c, n) => out.push((c ? "PASS " : "FAIL ") + "relay: " + n);
        const until = async (f, ms = 8000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) return false; await new Promise(r => setTimeout(r, 50)); } return true; };
        const btn = (re) => [...document.querySelectorAll("button")].find(b => re.test(b.textContent));
        const post = (body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
        A.render();
        X.setup.server = url; X.setup.name = "Relay test"; A.render();
        btn(/^Set up$/).click();
        ok(await until(() => X.cfg.gmKey && X.cfg.linkOn && X.status === "ok"), "set up a campaign on the relay (" + X.status + " " + X.statusText + ")");
        const ping = await post({ action: "ping" });
        ok(ping.version === 4, "relay reports version 4");
        // The lobby: nothing listed until the GM ticks it; then connections without characters' names.
        const inLobby = async () => ((await post({ action: "lobby.list" })).campaigns || []).filter(c => c.campaign === X.cfg.campaign)[0];
        ok(!(await inLobby()), "a new game isn't in the public lobby");
        ok(X.lobby && X.lobby.listed === false && X.lobby.requests === true, "the Remote window shows the lobby settings from the relay (listed off, requests on)");
        const lobbyBox = () => [...document.querySelectorAll("label")].find(l => /List this game in the lobby/.test(l.textContent)).querySelector("input");
        lobbyBox().click();
        ok(await until(() => X.lobby && X.lobby.listed), "ticking List this game in the lobby turns it on");

        const k1 = X.cfg.gmKey;
        btn(/^New GM key$/).click(); A.render();
        ok(!!btn(/^Really issue a new GM key\?$/), "New GM key asks to confirm");
        btn(/^Really issue a new GM key\?$/).click();
        ok(await until(() => X.cfg.gmKey && X.cfg.gmKey !== k1), "a new key replaces the old one");
        ok(RemoteMock.lib.Config && RemoteMock.lib.Config.gmKey === X.cfg.gmKey, "the new key is saved in the campaign");
        const old = await post({ action: "gm.rename", campaign: X.cfg.campaign, gmKey: k1, name: "x" });
        ok(old.error === "badKey", "the old key is refused by the relay");
        await new Promise(r => setTimeout(r, 2500));
        ok(X.cfg.linkOn && X.status !== "error", "the link keeps syncing with the new key (" + X.status + ")");

        X.newName = "Ann"; A.render();
        btn(/^New connection$/).click();
        ok(await until(() => X.conns.some(c => c.name === "Ann") && Object.keys(X.assign).length === 1), "a connection with a join link");
        const cid = Object.keys(X.assign)[0], join1 = X.assign[cid].join, t1 = join1.split("#t=")[1];
        X.assign[cid].tokens = [{ id: "pc1", map: "Bridge" }]; X.lastSnapAt = 0; X.sentSnaps = {};
        await new Promise(r => setTimeout(r, 2600));
        const listed = await inLobby();
        ok(listed && listed.connections.length === 1 && listed.connections[0].name === "Ann" && !("characters" in listed.connections[0]),
          "listed: the lobby shows the connection's name, not its characters");
        const ask = () => post({ action: "lobby.request", campaign: X.cfg.campaign, conn: cid, name: "Visitor" });
        const a1 = await ask(), a2 = await ask(), a3 = await ask();
        ok(a1.ok && a2.ok && a3.error === "busy", "two join requests wait from one address; a third is refused (" + a3.error + ")");
        await until(() => X.requests.length === 2, 6000);
        for (let i = 0; i < 4 && X.requests.length; i++) { const n = X.requests.length; btn(/^Deny$/).click(); await until(() => X.requests.length < n, 4000); }
        const reqBox = () => [...document.querySelectorAll("label")].find(l => /Players can ask to join/.test(l.textContent)).querySelector("input");
        reqBox().click();
        ok(await until(() => X.lobby && X.lobby.requests === false), "the GM can turn join requests off");
        ok((await ask()).error === "requestsOff" && (await inLobby()).requests === false, "...and the relay refuses them, saying so in the list");
        reqBox().click(); await until(() => X.lobby && X.lobby.requests === true);
        lobbyBox().click();
        ok(await until(() => X.lobby && !X.lobby.listed) && !(await inLobby()), "unticking takes the game off the list");
        const joinUnlisted = await post({ action: "lobby.join", campaign: X.cfg.campaign, conn: cid, pin: "1234" });
        ok(joinUnlisted.error === "notOnline", "an unlisted game can't be joined from the lobby");
        ok((await post({ action: "player.state", token: t1 })).ok, "the first link works");
        btn(/^New link$/).click(); A.render();
        btn(/^Really\? Their old link stops working$/).click();
        ok(await until(() => X.assign[cid].join && X.assign[cid].join !== join1), "New link replaces the link");
        const t2 = X.assign[cid].join.split("#t=")[1];
        ok((await post({ action: "player.state", token: t1 })).error === "badToken", "the old link is refused");
        ok((await post({ action: "player.state", token: t2 })).ok, "the new link works");
        ok(RemoteMock.lib.Assign.conns[cid].join === X.assign[cid].join, "the new link is saved in the campaign");

        // Another GM's window issues a new key and saves it; this window still has the old one.
        const k3 = (await post({ action: "gm.rotateKey", campaign: X.cfg.campaign, gmKey: X.cfg.gmKey })).gmKey;
        RemoteMock.lib.Config = Object.assign({}, RemoteMock.lib.Config, { gmKey: k3 });
        ok(await until(() => X.cfg.gmKey === k3 && X.status === "ok", 10000) && X.cfg.linkOn,
          "a key changed in another window is picked up; the link stays on (" + X.status + " " + X.statusText + ")");
        ok(RemoteMock.lib.Config.gmKey === k3, "...and this window doesn't save its old key over it");
        return out;
      }, "http://127.0.0.1:" + port + "/api.php");
      r3.forEach(l => console.log(l));

      // The player page itself, joined from the connection's link, with this Remote window running its commands.
      const rp = [];
      const okp = (c, n) => { rp.push((c ? "PASS " : "FAIL ") + "player page: " + n); };
      const p3 = await browser.newPage();
      p3.on("pageerror", e => errors.push("player page: " + e.message));
      const join = await p2.evaluate(() => {
        const X = App.X, M = MockBackend, cid = Object.keys(X.assign)[0];
        X.assign[cid].tokens = [{ id: "pc1", map: "Bridge" }];
        const held = (k) => ({ key: k, name: Rules.awardByKey(k).name, detail: "", count: 1 });
        M.tokens.pc1.props.Awards = JSON.stringify([held("StarCross"), held("LegionOfHonor"), held("KaragiteOrderOfHeroism"), held("GrankiteOrderOfTactics"), held("RigelCup")]);
        M.tokens.pc1.props.AwardUses = "{}"; M.lib.Mission = 7; M.lib.Momentum = 2;
        M.tokens.pc1.props.Injuries = JSON.stringify([{ id: "inj-pp", name: "Disruptor", severity: 3, kind: "stun", treated: false, prevDefeated: 0, pending: 1 }]);
        M.lib.Hits = { pp: { tokenId: "pc1", map: "Bridge", injuryId: "inj-pp", target: "Lt. Jordan Vale", by: "Jem'Hadar" } };
        X.lastSnapAt = 0;
        return X.assign[cid].join;
      });
      const gm = (fn, arg) => p2.evaluate(fn, arg);
      const waitFor = async (fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 250)); } return false; };
      const text = () => p3.evaluate(() => document.body.textContent);
      await p3.goto(join);
      okp(await waitFor(async () => /Lt\. Jordan Vale is hit/.test(await text())), "the hit card appears, with the awards on the sheet");
      okp(/Avoid free: Karagite Order of Heroism/.test(await text()) && /Grankite Order of Tactics/.test(await text()), "...offering the Karagite Order, and listing the awards");
      okp(await p3.evaluate(() => { const r = [...document.querySelectorAll(".row.award")].find(x => /Rigel Cup/.test(x.textContent)); return !!r && /Always applies/.test(r.textContent) && !r.querySelector(".btn"); }),
        "an award that always applies shows so, with no Use button");
      await p3.click("text=Avoid free: Karagite Order of Heroism");
      okp(await waitFor(() => gm(() => !Object.keys(MockBackend.lib.Hits).length && JSON.parse(MockBackend.tokens.pc1.props.Injuries).length === 0)), "Karagite: the hit is answered from the phone, no Stress taken");
      okp(await gm(() => Number(MockBackend.tokens.pc1.props.Stress) === 0), "...Stress still 0");
      // A roll with Star Cross, then the Legion of Honor ignores its complication.
      const sc = await gm(() => { const t = App.tok("pc1"); window.MockDice = [2 * t.p.Engineering, 20]; App.X.lastSnapAt = 0; return { focus: t.p.Focuses[0] }; });
      await waitFor(async () => !/is hit/.test(await text()));
      await p3.click(".grid.attrs .tile:has-text('Control')");
      await p3.click(".grid.depts .tile:has-text('Engineering')");
      await p3.selectOption("label.field:has-text('Focus') select", sc.focus);
      await p3.check("label.check:has-text('Star Cross') input");
      await p3.click("button.btn.primary.big");
      okp(await waitFor(async () => /Award: Star Cross/.test(await text())), "Star Cross roll: the result says the award was used");
      okp(await waitFor(async () => /Legion of Honor: ignore a complication/.test(await text())), "the result offers the Legion of Honor");
      await p3.click("text=Legion of Honor: ignore a complication");
      okp(await waitFor(async () => /Ignored \(Legion of Honor\)/.test(await text())), "Legion of Honor: the complication shows as ignored");
      await p3.click("button.btn.go.big");
      okp(await waitFor(() => gm(() => !App.X.open[Object.keys(App.X.assign)[0]])), "Done closes the roll");
      // Use from the sheet
      await gm(() => { App.X.lastSnapAt = 0; });
      await waitFor(async () => /Ready/.test(await text()));
      await p3.click(".row.award:has-text('Grankite Order of Tactics') button.btn");
      okp(await waitFor(() => gm(() => (JSON.parse(MockBackend.tokens.pc1.props.AwardUses).used || {}).GrankiteOrderOfTactics === 1)), "Use on the sheet ticks off the Grankite Order");
      const uses = await gm(() => JSON.parse(MockBackend.tokens.pc1.props.AwardUses));
      okp(uses.mission === 7 && uses.used.StarCross === 1 && uses.used.LegionOfHonor === 1 && uses.used.KaragiteOrderOfHeroism === 1, "all four uses recorded for mission 7");
      // 0.9.0: the actions list reaches the page, and the Actions tab posts a ship effect; the price follows the GM's house rule
      okp(await waitFor(() => p3.evaluate(() => [...document.querySelectorAll("nav button")].some(b => /^Actions$/.test(b.textContent.trim())))), "the Actions tab appears once the remote add-on sends the actions list");
      await gm(() => { MockBackend.lib.ActiveShip = { id: "ship1", map: "Space" }; MockBackend.tokens.ship1.props.Effects = "[]"; App.X.lastSnapAt = 0; });
      await p3.click("nav button:has-text('Actions')");
      await p3.click("nav.tabs.wrap button:has-text('Helm')");
      await waitFor(async () => /Evasive Action/.test(await text()));
      await p3.click("section.card.action:has(b:text-is('Evasive Action')) button:has-text('Use')");
      okp(await waitFor(() => gm(() => /evasive/.test(MockBackend.tokens.ship1.props.Effects || ""))), "Use on Evasive Action puts it on the active ship");
      await gm(() => { MockBackend.tokens.ship1.props.Effects = "[]"; App.X.lastSnapAt = 0; });
      await p3.click("nav.tabs.wrap button:has-text('Personal Combat')");
      await p3.click("section.card.action:has(b:text-is('Ranged Attack')) button:has-text('Roll')");
      okp(await waitFor(() => p3.evaluate(() => { const l = [...document.querySelectorAll("label.field")].find(x => /^Target/.test(x.textContent)); return !!l && [...l.querySelectorAll("option")].some(o => /Jem'Hadar/.test(o.textContent)); })),
        "Ranged Attack from the Actions tab asks for a target players can see");
      await p3.evaluate(() => { window.STAPlayer.S.roll.attack = null; window.STAPlayer.S.roll.actionId = ""; });
      await gm(() => { MockBackend.lib.Settings = { freeDiceCheap: true }; MockBackend.lib.Momentum = 2; App.X.lastSnapAt = 0; });
      await waitFor(() => p3.evaluate(() => !!(window.STAPlayer.S.snap && window.STAPlayer.S.snap.settings && window.STAPlayer.S.snap.settings.freeDiceCheap)));
      await p3.click(".grid.attrs .tile:has-text('Control')");
      await p3.click(".grid.depts .tile:has-text('Engineering')");
      await p3.click(".row:has-text('Bonus dice') .stepper button:has-text('+')");
      await p3.click(".seg button:has-text('+1d20')");
      okp(/Pay 1 Momentum/.test(await text()), "1 free die + 1 bought with the house rule on: the page says 1 Momentum, as charged");
      await gm(() => { MockBackend.lib.Settings = {}; App.X.lastSnapAt = 0; });
      // 0.9.3: a challenge under a time limit, from the phone
      await gm(async () => { const M = MockBackend; M.lib.Momentum = 0; M.lib.Threat = 6;
        M.lib.Extended = { list: [{ id: "pch", kind: "challenge", name: "Hold the line", track: 2, progress: 0, difficulty: 1, resistance: 0, breakthroughs: false, log: [],
          keyTasks: [{ name: "Divert power", done: false }, { name: "Seal the doors", done: false }], timeLimit: 4, timeUsed: 0, interval: "round", perTask: 2 }] };
        await App.loadAll(); App.X.lastSnapAt = 0; });
      await p3.evaluate(() => { const r = window.STAPlayer.S.roll; r.bonusDice = 0; r.buy = 0; window.STAPlayer.render(); });
      okp(await waitFor(() => p3.evaluate(() => [...document.querySelectorAll("option")].some(o => /^Hold the line \(2 key tasks left, Diff 1, 4 rounds left\)$/.test(o.textContent)))),
        "the roll card lists the challenge with its key tasks and time left");
      await p3.selectOption("label.field:has-text('Toward extended task') select", "pch");
      // (The challenge's option says "2 key tasks left", so pick the Key task field by its own label.)
      await p3.evaluate(() => { const l = [...document.querySelectorAll("label.field")].find(x => x.firstChild && x.firstChild.textContent === "Key task");
        const s = l.querySelector("select"); s.value = "1"; s.dispatchEvent(new Event("change")); });
      okp(/This task takes 2 rounds/.test(await text()), "...and says how long a task takes");
      await gm(() => { window.MockDice = [1, 2]; });
      await p3.click("button.btn.primary.big");
      okp(await waitFor(async () => /Challenge: Hold the line/.test(await text()) && /Done: complete Seal the doors, record 2 rounds/.test(await text())),
        "the result shows the challenge; Done says which key task it completes and the time");
      await p3.click("button:has-text('Faster: \u22121 round')");
      okp(await waitFor(async () => /record 1 round(?!s)/.test(await text())), "Faster from the phone: 1 round");
      await p3.click("button.btn.go.big");
      okp(await waitFor(() => gm(() => { const x = MockBackend.lib.Extended.list[0]; return x.keyTasks[1].done && x.timeUsed === 1; })), "Done completes Seal the doors and records 1 round");
      await gm(() => { MockBackend.lib.Extended = { list: [] }; return App.loadAll(); });
      // 0.9.4: a weapons attack from the phone
      await gm(async () => { const M = MockBackend; M.lib.ActiveShip = { id: "ship1", map: "Space" }; Object.assign(M.tokens.ship1.props, { Effects: "[]", WeaponsArmed: 1 });
        Object.assign(M.tokens.ship2.props, { Effects: "[]", Breaches: "{}" }); delete M.tokens.ship2.props.Shields; M.lib.Momentum = 2; M.lib.Threat = 6; await App.loadAll(); App.X.lastSnapAt = 0; });
      await waitFor(() => p3.evaluate(() => !!(window.STAPlayer.S.snap && window.STAPlayer.S.snap.shipTargets && window.STAPlayer.S.snap.shipTargets.length)));
      await p3.click("nav button:has-text('Actions')");
      await p3.click("nav.tabs.wrap button:has-text('Tactical')");
      await p3.click("section.card.action:has(b:text-is('Fire: Energy Weapon')) button:has-text('Roll')");
      okp(await waitFor(() => p3.evaluate(() => { const l = [...document.querySelectorAll("label.field")].find(x => /^Target ship/.test(x.textContent)); return !!l && [...l.querySelectorAll("option")].some(o => /Klingon Bird-of-Prey/.test(o.textContent)); })),
        "Fire: Energy Weapon asks for a target ship players can see, and a weapon");
      await p3.selectOption("label.field:has-text('Target ship') select", "ship2");
      await gm(() => { window.MockDice = [1, 2, 3, 4]; });
      await p3.click("button.btn.primary.big");
      okp(await waitFor(async () => /Firing on Klingon Bird-of-Prey/.test(await text())), "the result shows the attack, with Apply damage");
      await p3.click("button:has-text('Apply damage')");
      okp(await waitFor(() => gm(() => /fires on Klingon Bird-of-Prey/.test(MockBackend.log.map(l => l.html).join()))) && await waitFor(async () => /Damage applied: \d+ to Klingon Bird-of-Prey/.test(await text())),
        "Apply damage from the phone hits the target");
      await p3.click("button.btn.go.big");
      await gm(async () => { const M = MockBackend; Object.assign(M.tokens.ship2.props, { Effects: "[]", Breaches: "{}" }); delete M.tokens.ship2.props.Shields; await App.loadAll(); });
      // 0.9.4: an assist from the phone
      await gm(async () => { MockBackend.lib.Assists = {}; await App.loadAll(); App.X.lastSnapAt = 0; });
      await waitFor(() => p3.evaluate(() => !!(window.STAPlayer.S.snap && window.STAPlayer.S.snap.assistTargets)));
      await p3.click("nav button:has-text('Actions')");
      await p3.click("nav.tabs.wrap button:has-text('Any Station')");
      await p3.click("section.card.action:has(b:text-is('Assist')) button:has-text('Roll')");
      await p3.click(".grid.attrs .tile:has-text('Control')");
      await p3.click(".grid.depts .tile:has-text('Engineering')");
      await p3.selectOption("label.field:has-text('Assisting') select", "pc2");
      await gm(() => { window.MockDice = [3]; });
      await p3.click("button.btn.primary.big");
      okp(await waitFor(async () => /BANKED/.test(await text()) && /banked to help Dr\. Yilil/.test(await text())), "an assist from the phone: the result says it's banked for Dr. Yilil");
      okp(await gm(() => ((MockBackend.lib.Assists || {}).pc2 || []).length === 1), "...and the die waits for Dr. Yilil's next task");
      await gm(async () => { MockBackend.lib.Assists = {}; await App.loadAll(); });
      await p3.close();
      await gm(() => { const M = MockBackend; M.tokens.pc1.props.Awards = "[]"; M.tokens.pc1.props.AwardUses = "{}"; M.tokens.pc1.props.Injuries = "[]"; M.lib.Hits = {};
        const chk = document.querySelector("input[type=checkbox]"); if (chk && chk.checked) chk.click(); });
      rp.forEach(l => console.log(l));
      r3 = r3.concat(rp);
    } finally {
      relayPhase = false;
      php.kill();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  const all = results.concat(r2, r3);
  const failed = all.filter(l => !l.startsWith("PASS")).length;
  console.log((all.length - failed) + " passed, " + failed + " failed" + (errors.length ? ", " + errors.length + " page errors" : ""));
  process.exit(failed || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
