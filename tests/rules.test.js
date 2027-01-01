// Rules-engine tests. Loads the rules.js and ops.js sections straight out of each page and checks them in Node.
//   node tests/rules.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const PAGES = [
  "src/STA2e/library/public/app.html",
  "src/STA2e-Remote/library/public/remote.html",
];

function section(file, name) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  const s = html.indexOf("/* ---- " + name + " ---- */");
  const e = html.indexOf("/* ---- ", s + 10);
  if (s < 0 || e < 0) throw new Error(file + ": " + name + " section not found");
  return html.slice(s, e);
}
function loadRules(file) {
  const mod = { exports: {} };
  new Function("module", "exports", section(file, "rules.js"))(mod, mod.exports);
  return mod.exports;
}
// The shared operations, with this page's rules as require("./rules.js").
function loadOps(file, R) {
  const mod = { exports: {} };
  new Function("module", "exports", "require", section(file, "ops.js"))(mod, mod.exports, () => R);
  return mod.exports;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const opsTests = [];
const opsTest = (name, fn) => opsTests.push({ name: "ops: " + name, fn });

// ---- Reroute Power (p.185): every complication rolled on the task counts as two ----
const base = { difficulty: 2, compRange: 1, leader: { tn: 12, critMax: 1, dice: [5, 20] } };
test("no reroute: one complication from the leader's 20", (R) => {
  const ev = R.evaluateTask(Object.assign({}, base, { ship: { tn: 12, critMax: 3, dice: [9], rerouted: false } }));
  assert.strictEqual(ev.complications, 1);
});
test("reroute: ship die counts as a 1 and the leader's complication counts as two", (R) => {
  const ev = R.evaluateTask(Object.assign({}, base, { ship: { tn: 12, critMax: 3, dice: [1], rerouted: true } }));
  assert.strictEqual(ev.complications, 2);
  assert.strictEqual(ev.successes, 1 + 2);
});
test("reroute: an assistant's complication doubles too", (R) => {
  const ev = R.evaluateTask(Object.assign({}, base, {
    assists: [{ name: "A", tn: 10, critMax: 1, dice: [20] }],
    ship: { tn: 12, critMax: 3, dice: [1], rerouted: true },
  }));
  assert.strictEqual(ev.complications, 4);
});
test("reroute: no complications rolled stays 0", (R) => {
  const ev = R.evaluateTask({ difficulty: 1, compRange: 1, leader: { tn: 12, critMax: 1, dice: [3, 4] }, ship: { tn: 12, critMax: 3, dice: [1], rerouted: true } });
  assert.strictEqual(ev.complications, 0);
});

// ---- Shaken (p.308-309) ----
test("Shaken table: 1-6 Brace, 7-12 Losing Power, 13-18 Casualties, 19-20 Roll Again", (R) => {
  assert.deepStrictEqual([1, 6, 7, 12, 13, 18, 19, 20].map((d) => R.shakenFromD20(d).key),
    ["brace", "brace", "power", "power", "casualties", "casualties", "again", "again"]);
});
test("Shaken: a picked result matches the table", (R) => {
  ["brace", "power", "casualties"].forEach((k) => assert.strictEqual(R.shakenResult(k).key, k));
});
test("ship damage: crossing 50% shakes once; crossing 25% on the same attack is a breach instead", (R) => {
  const ship = { Structure: 9, Security: 3, Scale: 4, Shields: 16, ShieldsRaised: 1 };
  const max = R.shieldsMax(ship);
  const half = R.applyShipDamage(Object.assign({}, ship, { Shields: max }), { damage: Math.ceil(max * 0.6) + R.resistance(ship) });
  assert.strictEqual(half.shakenCount, 1);
  assert.strictEqual(half.breaches, 0);
  const deep = R.applyShipDamage(Object.assign({}, ship, { Shields: max }), { damage: max - 1 + R.resistance(ship) });
  assert.strictEqual(deep.shakenCount, 1);
  assert.strictEqual(deep.breaches, 1);
});
test("ship damage: Depleting can't cause Shaken (p.227)", (R) => {
  const ship = { Structure: 9, Security: 3, Scale: 4, Shields: 16, ShieldsRaised: 1 };
  const max = R.shieldsMax(ship);
  const out = R.applyShipDamage(Object.assign({}, ship, { Shields: max }), { damage: Math.ceil(max * 0.6) + R.resistance(ship), depleting: true });
  assert.strictEqual(out.shakenCount, 0);
});

// ---- Momentum pool (p.261) ----
test("Momentum cap is 6", (R) => {
  assert.strictEqual(R.MOMENTUM_CAP, 6);
});

// ---- Buying dice (p.255): 1, 2, 3 Momentum; a free bonus die uses the first slot ----
test("buying dice costs 1, then 2, then 3", (R) => {
  assert.deepStrictEqual([0, 1, 2, 3].map((n) => R.purchaseCost(n)), [0, 1, 3, 6]);
});
test("a free bonus die makes the next bought die cost 2", (R) => {
  assert.strictEqual(R.purchaseCost(1, 1), 2);
  assert.strictEqual(R.purchaseCost(2, 1), 5);
  assert.strictEqual(R.purchaseCost(1, 2), 3);
  assert.strictEqual(R.purchaseCost(2, 0), 3);
});

// ---- Protection from talents and species abilities (Core Rulebook; Species Sourcebook) ----
const prot = (R, list) => R.protectionFromTalents(list);
test("core talents still add up: Durability 2 + Brak'lul 1", (R) => {
  assert.strictEqual(prot(R, ["Durability", "Brak'lul"]).protection, 3);
});
test("a species ability's flat Protection counts", (R) => {
  assert.strictEqual(prot(R, ["Rock Hard (Species Ability)"]).protection, 2);
  assert.strictEqual(prot(R, ["Silicon-Based Burrower (Species Ability)"]).protection, 3);
  assert.strictEqual(prot(R, ["Scaly Hide/Carapace (Species Ability)"]).protection, 1);
});
test("talents that raise the species ability set it, they don't add to it", (R) => {
  assert.strictEqual(prot(R, ["Rock Hard (Species Ability)", "Ablative Hide"]).protection, 3);   // Brikar: 2 -> 3
  assert.strictEqual(prot(R, ["Atavistic Defenses (Species Ability)", "Defensive Posture"]).protection, 2);   // Chelon: 1 -> 2
});
test("+1 talents stack with the species ability", (R) => {
  assert.strictEqual(prot(R, ["Synthetic Life-Form (Species Ability)", "Duranium Polyalloy Construction"]).protection, 1);
  assert.strictEqual(prot(R, ["Perfect Soldier (Species Ability)", "Exo-Plating"]).protection, 2);
});
test("Mobile Emitter takes 1 off a hologram's 2, never below 0", (R) => {
  assert.strictEqual(prot(R, ["Photonic (Species Ability)", "Mobile Emitter"]).protection, 1);
  assert.strictEqual(prot(R, ["Mobile Emitter"]).protection, 0);
});
test("stun-only and situational Protection is a warning, not a number", (R) => {
  const r = prot(R, ["Synthetic Life-Form (Species Ability)", "Hardened For Battle"]);
  assert.strictEqual(r.protection, 0);
  assert.strictEqual(r.notes.length, 2);
  const d = prot(R, ["Durable Physiology (Species Ability)"]);
  assert.strictEqual(d.protection, 1);
  assert.ok(/3 against Stun/.test(d.notes[0]));
});
test("ranked names still match: Exo-Plating [x2] counts once per name", (R) => {
  assert.strictEqual(prot(R, ["Exo-Plating [x2]"]).protection, 1);
});

// ---- Starfleet awards (Core Rulebook pp.173-175), as the STA builder exports them ----
test("the Core Rulebook's eleven awards, the same keys and costs as the builder", (R) => {
  assert.strictEqual(R.AWARDS.filter((a) => a.source !== "EXP").length, 11);
  assert.strictEqual(R.awardByKey("MedalOfHonor").cost, 5);
  assert.strictEqual(R.awardByKey("MedalOfHonor").repeatable, true);
  assert.strictEqual(R.awardByKey("PalmLeafPeaceMission").needsDetail, true);
  assert.strictEqual(R.awardSource(R.awardByKey("StarCross")), "Core Rulebook p.174");
});
test("the Exploration Guide's awards (p.17): costs, focus details, and the two that always apply", (R) => {
  const exp = R.AWARDS.filter((a) => a.source === "EXP").map((a) => a.key + ":" + a.cost);
  assert.deepStrictEqual(exp, ["CarringtonNominee:2", "CarringtonWinner:5", "DaystromAward:4", "NobelPrize:3", "RigelCup:3", "ZeeMagneesPrize:4"]);
  assert.strictEqual(R.awardByKey("DaystromAward").needsDetail, true);
  assert.strictEqual(R.awardPassive("RigelCup"), true);
  assert.strictEqual(R.awardPassive("CarringtonWinner"), true);
  assert.strictEqual(R.awardPassive("DaystromAward"), false);
  assert.strictEqual(R.awardSource(R.normalizeAwards([{ key: "NobelPrize", detail: "Physics" }])[0]), "Exploration Guide p.17");
});

// ---- Reputation roll (pp.171-172) ----
test("Reputation roll: TN 7 + Reputation, 2 successes at or under Reputation, Acclaim over the Difficulty", (R) => {
  const ev = R.evaluateReputation({ reputation: 3, reprimands: 0, dice: [2, 10, 11, 20], difficulty: 2 });
  assert.strictEqual(ev.tn, 10);
  assert.deepStrictEqual(ev.dice.map((d) => d.successes), [2, 1, 0, 0]);
  assert.strictEqual(ev.successes, 3);
  assert.strictEqual(ev.success, true);
  assert.strictEqual(ev.acclaim, 1);
  assert.strictEqual(ev.reprimands, 0);
  assert.strictEqual(ev.complications, 1);   // a 20 only matters on a failure
});
test("Reputation roll failed: a Reprimand per success short, plus one per complication", (R) => {
  const ev = R.evaluateReputation({ reputation: 2, reprimands: 0, dice: [5, 20], difficulty: 4 });
  assert.strictEqual(ev.successes, 1);
  assert.strictEqual(ev.success, false);
  assert.strictEqual(ev.acclaim, 0);
  assert.strictEqual(ev.reprimands, 3 + 1);
});
test("Reprimands left over widen the complication range, at most 15-20 (p.172)", (R) => {
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 9].map(R.reprimandFloor), [20, 19, 18, 17, 16, 15, 15]);
  const ev = R.evaluateReputation({ reputation: 3, reprimands: 2, dice: [18, 17], difficulty: 1 });
  assert.strictEqual(ev.complications, 1);
  assert.strictEqual(ev.reprimands, 1 + 1);
});
test("Reputation roll with no positive influences: no dice, a failure if any are negative", (R) => {
  assert.strictEqual(R.evaluateReputation({ reputation: 3, dice: [], difficulty: 0 }).success, true);
  const ev = R.evaluateReputation({ reputation: 3, dice: [], difficulty: 2 });
  assert.strictEqual(ev.success, false);
  assert.strictEqual(ev.reprimands, 2);
});
test("Reputation 0 never scores 2 successes; spend lists cover pp.172 and 175", (R) => {
  assert.deepStrictEqual(R.evaluateReputation({ reputation: 0, dice: [1, 7, 8], difficulty: 0 }).dice.map((d) => d.successes), [1, 1, 0]);
  assert.strictEqual(R.REPUTATION_POSITIVE.length, 7);
  assert.strictEqual(R.REPUTATION_NEGATIVE.length, 10);
  assert.deepStrictEqual(R.ACCLAIM_SPENDS.map((s) => s.key), ["reputation", "award", "commend", "promotion", "elevation", "status", "favor"]);
  assert.strictEqual(R.REPRIMAND_SPENDS.filter((s) => s.key === "courtMartial")[0].cost, 5);
});
test("a ship is destroyed by a breach after critical damage (p.311)", (R) => {
  const ship = (n) => ({ Scale: 4, Breaches: { Structure: { count: n } } });
  assert.deepStrictEqual([4, 5, 6].map((n) => [R.criticalDamage(ship(n)), R.shipDestroyed(ship(n))]), [[false, false], [true, false], [true, true]]);
});
test("award names take their detail", (R) => {
  assert.strictEqual(R.awardName("Palm Leaf of (X) Peace Mission", "Axanar"), "Palm Leaf of Axanar Peace Mission");
  assert.strictEqual(R.awardName("Cochrane Medal of Excellence", "Warp Theory"), "Cochrane Medal of Excellence (Warp Theory)");
});
test("builder awards are cleaned up: (x2) comes off the name, text fills in from the key", (R) => {
  const a = R.normalizeAwards([{ key: "MedalOfHonor", name: "Starfleet Medal of Honor (x2)", detail: "", count: 2 }, { name: "" }, "junk"]);
  assert.strictEqual(a.length, 1);
  assert.strictEqual(a[0].name, "Starfleet Medal of Honor");
  assert.strictEqual(a[0].count, 2);
  assert.ok(/per medal held/i.test(a[0].benefit));
});
test("a custom award keeps its own name and no key", (R) => {
  const a = R.normalizeAwards([{ key: "NotAnAward", name: "Klingon Order of the Bat'leth", count: 1 }]);
  assert.strictEqual(a[0].key, "");
  assert.strictEqual(a[0].name, "Klingon Order of the Bat'leth");
});
test("uses per mission: once per award, once per medal for the Medal of Honor, reset by a new mission", (R) => {
  const aw = [{ key: "MedalOfHonor", name: "Starfleet Medal of Honor", count: 2 }, { key: "StarCross", name: "Star Cross", count: 1 }];
  let u = {};
  assert.strictEqual(R.awardLeft(aw, u, 3, "MedalOfHonor"), 2);
  u = R.useAwardUses(u, 3, "MedalOfHonor");
  assert.strictEqual(R.awardLeft(aw, u, 3, "MedalOfHonor"), 1);
  u = R.useAwardUses(u, 3, "StarCross");
  assert.strictEqual(R.awardLeft(aw, u, 3, "StarCross"), 0);
  assert.strictEqual(R.awardLeft(aw, u, 4, "StarCross"), 1);   // next mission
  assert.strictEqual(R.awardLeft(aw, u, 3, "LegionOfHonor"), 0);   // not held
});

// ---- shared operations (ops.js): what a roll, an award or a hit does, for the window and remote players alike ----
const plainEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const awardsHeld = (keys) => keys.map((k) => ({ key: k, name: k, count: 1 }));

opsTest("free bonus dice take the cheapest purchase slots unless the house rule says otherwise", (O, R) => {
  assert.strictEqual(O.freeSlots(2, {}), 2);
  assert.strictEqual(O.freeSlots(2, { freeDiceCheap: true }), 0);
  assert.strictEqual(O.buyCost(1, 0, {}), R.purchaseCost(1, 0));
  assert.strictEqual(O.buyCost(1, 1, {}), R.purchaseCost(1, 1));
  assert.ok(O.buyCost(1, 1, {}) > O.buyCost(1, 1, { freeDiceCheap: true }));
});
opsTest("Difficulty: base, GM modifiers, one-time use, Fatigued", (O) => {
  const d = O.taskDifficulty({ base: 2, persistent: { value: 1, reason: "Dark" }, oneTime: { value: -1, reason: "Help" }, useMods: true, fatigued: true });
  assert.strictEqual(d.total, 3);
  assert.deepStrictEqual(d.parts, ["Base 2", "+1 Dark", "-1 Help (one-time)", "+1 Fatigued"]);
  assert.strictEqual(d.oneTimeUsed, true);
  const off = O.taskDifficulty({ base: 2, persistent: { value: 1 }, oneTime: { value: 2 }, useMods: false });
  assert.strictEqual(off.total, 2);
  assert.strictEqual(off.oneTimeUsed, false);
  assert.strictEqual(O.taskDifficulty({ base: 0, persistent: { value: -2 }, useMods: true }).total, 0);   // never below 0
  assert.strictEqual(O.taskDifficulty({ base: 3, baseLabel: "Opposed 3 (Kor)" }).parts[0], "Opposed 3 (Kor)");
});
opsTest("situational modifiers such as Evasive Action and Attack Pattern (p.302)", (O) => {
  const d = O.taskDifficulty({ base: 2, extra: [{ value: 1, reason: "Evasive Action (Veritas)" }, { value: -1, reason: "Attack Pattern (Warbird)" }] });
  assert.strictEqual(d.total, 2);
  assert.deepStrictEqual(d.parts, ["Base 2", "+1 Evasive Action (Veritas)", "-1 Attack Pattern (Warbird)"]);
  assert.strictEqual(O.taskDifficulty({ base: 0, extra: [{ value: -1, reason: "Attack Pattern" }] }).total, 0);
});
opsTest("Surgeons' Decoration: -2, minimum 1, only above 1 (p.175)", (O) => {
  const a = O.taskDifficulty({ base: 4, surgeons: true });
  assert.strictEqual(a.total, 2);
  assert.strictEqual(a.surgeonsApplied, true);
  const b = O.taskDifficulty({ base: 2, surgeons: true });
  assert.strictEqual(b.total, 1);
  assert.ok(b.parts.indexOf("-1 Surgeons\u2019 Decoration") >= 0);
  const c = O.taskDifficulty({ base: 1, surgeons: true });
  assert.strictEqual(c.total, 1);
  assert.strictEqual(c.surgeonsApplied, false);
});
opsTest("an award use is refused once none is left this mission", (O) => {
  const p = { Awards: [{ key: "MedalOfHonor", name: "Starfleet Medal of Honor", count: 2 }], AwardUses: {} };
  const u1 = O.awardUseChange(p, 1, "MedalOfHonor");
  assert.ok(u1);
  const u2 = O.awardUseChange(Object.assign({}, p, { AwardUses: u1 }), 1, "MedalOfHonor");
  assert.ok(u2);   // a second medal, a second use
  assert.strictEqual(O.awardUseChange(Object.assign({}, p, { AwardUses: u2 }), 1, "MedalOfHonor"), null);
  assert.ok(O.awardUseChange(Object.assign({}, p, { AwardUses: u2 }), 2, "MedalOfHonor"));   // a new mission
  assert.strictEqual(O.awardUseChange(p, 1, "StarCross"), null);   // not held
  assert.strictEqual(O.awardName(p, "MedalOfHonor"), "Starfleet Medal of Honor");
});
opsTest("awards before a roll: Star Cross with a focus, Surgeons' on Medicine, Pike on a Direct assist", (O) => {
  const p = { Awards: awardsHeld(["StarCross", "SurgeonsDecoration", "PikeMedalOfValor"]), AwardUses: {} };
  const keys = (c) => O.preRollAwards(p, 1, c).map((x) => x.key);
  assert.deepStrictEqual(keys({ mode: "task", focus: true, dept: "Medicine", deptValue: 3 }), ["StarCross", "SurgeonsDecoration"]);
  assert.deepStrictEqual(keys({ mode: "task", focus: false, dept: "Science", deptValue: 3 }), []);
  assert.deepStrictEqual(keys({ mode: "assist", direct: true }), ["PikeMedalOfValor"]);
  assert.deepStrictEqual(keys({ mode: "assist", direct: false }), []);
  assert.ok(/dice up to 6/.test(O.preRollAwards(p, 1, { mode: "task", focus: true, dept: "Science", deptValue: 3 })[0].note));
  const used = Object.assign({}, p, { AwardUses: O.awardUseChange(p, 1, "StarCross") });
  assert.deepStrictEqual(O.preRollAwards(used, 1, { mode: "task", focus: true, dept: "Science", deptValue: 3 }), []);
  assert.deepStrictEqual(O.preRollAwards({ Awards: [] }, 1, { mode: "task", focus: true }), []);
});
opsTest("awards on a result: Legion of Honor and Medal of Honor", (O) => {
  const p = { Awards: awardsHeld(["LegionOfHonor", "MedalOfHonor"]), AwardUses: {} };
  const offer = (res) => O.resultAwards(p, 1, res).map((x) => x.key + ":" + x.how);
  assert.deepStrictEqual(offer({ success: true, comps: ["open"] }), ["LegionOfHonor:momentum", "LegionOfHonor:ignore", "MedalOfHonor:momentum"]);
  assert.deepStrictEqual(offer({ success: false, comps: ["open"] }), ["LegionOfHonor:ignore"]);
  assert.deepStrictEqual(offer({ success: true, sac: true, comps: [] }), []);   // success at a cost is not a success
  assert.deepStrictEqual(offer({ success: true, comps: [], awardResult: { MedalOfHonor: true } }), ["LegionOfHonor:momentum"]);
  assert.deepStrictEqual(offer({ mode: "assist", success: true, comps: ["open"] }), []);
});
opsTest("the Daystrom Award: +3 bonus Momentum on a success with its focus (Exploration Guide p.17)", (O) => {
  const p = { Awards: [{ key: "DaystromAward", name: "Daystrom Award (Warp Theory)", detail: "Warp Theory", count: 1 }], AwardUses: {} };
  const offer = (res) => O.resultAwards(p, 1, res).map((x) => x.key);
  assert.deepStrictEqual(offer({ success: true, focus: "warp theory", comps: [] }), ["DaystromAward"]);
  assert.deepStrictEqual(offer({ success: true, focus: "Xenobiology", comps: [] }), []);
  assert.deepStrictEqual(offer({ success: true, focus: "", comps: [] }), []);
  assert.deepStrictEqual(offer({ success: false, focus: "Warp Theory", comps: [] }), []);
  const res = { success: true, focus: "Warp Theory", comps: [], bonusLeft: 0 };
  assert.strictEqual(O.applyResultAward(res, "DaystromAward", "momentum"), "gains 3 bonus Momentum");
  assert.strictEqual(res.bonusLeft, 3);
  const used = Object.assign({}, p, { AwardUses: O.awardUseChange(p, 1, "DaystromAward") });
  assert.deepStrictEqual(O.resultAwards(used, 1, { success: true, focus: "Warp Theory", comps: [] }), []);
});
opsTest("applying a result award changes the result once", (O) => {
  const res = { success: true, comps: ["bought", "open"], bonusLeft: 1 };
  assert.strictEqual(O.applyResultAward(res, "LegionOfHonor", "ignore"), "ignores a complication");
  assert.deepStrictEqual(res.comps, ["bought", "ignored"]);
  assert.strictEqual(O.applyResultAward(res, "LegionOfHonor", "ignore"), "");   // nothing left to ignore
  assert.strictEqual(O.applyResultAward(res, "MedalOfHonor", "momentum"), "gains 2 bonus Momentum");
  assert.strictEqual(res.bonusLeft, 3);
  assert.strictEqual(res.awardBonus, 2);
  assert.deepStrictEqual(res.awardResult, { LegionOfHonor: true, MedalOfHonor: true });
  assert.strictEqual(O.applyResultAward({ success: false, comps: [] }, "MedalOfHonor", "momentum"), "");
});
opsTest("re-rolls come before anything else is done with the result", (O) => {
  assert.strictEqual(O.canReroll({ spentLog: [], comps: ["open"] }), true);
  assert.strictEqual(O.canReroll({ spentLog: ["Create Advantage"], comps: [] }), false);
  assert.strictEqual(O.canReroll({ spentLog: [], comps: ["bought"] }), false);
  assert.strictEqual(O.canReroll({ spentLog: [], comps: ["ignored"] }), false);
  assert.strictEqual(O.canReroll({ spentLog: [], comps: [], awardResult: { MedalOfHonor: true } }), false);
  assert.strictEqual(O.canReroll({ spentLog: [], comps: [], applied: true }), false);
  assert.strictEqual(O.canReroll(null), false);
});
opsTest("Recover Stress: at most 3 per character from one task, and no more than they have (p.278)", (O) => {
  assert.strictEqual(O.STRESS_CAP, 3);
  assert.strictEqual(O.stressRoom({}, "a", 5), 3);
  assert.strictEqual(O.stressRoom({ a: 2 }, "a", 5), 1);
  assert.strictEqual(O.stressRoom({ a: 3 }, "a", 5), 0);
  assert.strictEqual(O.stressRoom({}, "a", 1), 1);
  assert.strictEqual(O.stressRoom(null, "a", 2), 2);
});
opsTest("outcome card: Momentum saved and lost, bonus unspent, complications", (O, R) => {
  const rows = O.outcomeRows({ spentLog: ["<b>Obtain Information</b>"], rollLeft: 3, banked: 2, bonusLeft: 2, comps: ["bought", "ignored", "open", "open"] }, plainEsc);
  assert.deepStrictEqual(rows, [
    "Spent: &lt;b&gt;Obtain Information&lt;/b&gt;",
    "2 Momentum saved to the group pool (1 lost: pool is full at " + R.MOMENTUM_CAP + ").",
    "2 bonus Momentum unspent (can't be saved).",
    "1 complication avoided (+" + R.COMPLICATION_BUYOFF + " Threat).",
    "1 complication ignored (Legion of Honor).",
    "2 complications for the GM to apply.",
  ]);
  assert.deepStrictEqual(O.outcomeRows({ spentLog: [], rollLeft: 2, npc: true, comps: ["bought", "bought"] }, plainEsc),
    ["2 unspent Momentum added to Threat.", "2 complications bought off with Threat."]);
  assert.deepStrictEqual(O.outcomeRows({ spentLog: [], rollLeft: 2, banked: 2, comps: [] }, plainEsc), ["2 Momentum saved to the group pool."]);
});
const hurt = (over) => Object.assign({ Kind: "Main", Fitness: 9, Stress: 1, Defeated: 0, AwardUses: {},
  Awards: awardsHeld(["KaragiteOrderOfHeroism", "DecorationOfGallantry"]),
  Injuries: [{ id: "i1", name: "Phaser", kind: "stun", severity: 3, pending: 1 }] }, over || {});
opsTest("a hit accepted: the Injury stays and the character is Defeated", (O) => {
  const r = O.answerHit("Kira", hurt(), "i1", "accept", 1);
  assert.strictEqual(r.accepted, true);
  assert.strictEqual(r.ch.Defeated, 1);
  assert.strictEqual(r.ch.Injuries[0].pending, 0);
  assert.strictEqual(r.msg, "Kira accepts a Stun Injury, severity 3, and is Defeated.");
});
opsTest("a hit avoided with Stress, with the Decoration of Gallantry, or for free with the Karagite Order", (O) => {
  const s = O.answerHit("Kira", hurt(), "i1", "stress", 1);
  assert.strictEqual(s.accepted, false);
  assert.strictEqual(s.ch.Stress, 4);
  assert.deepStrictEqual(s.ch.Injuries, []);
  assert.ok(!("Defeated" in s.ch));   // a waiting hit never Defeated them
  assert.ok(/taking 3 Stress \(4\/9\)\.$/.test(s.msg));
  const g = O.answerHit("Kira", hurt(), "i1", "gallantry", 1);
  assert.strictEqual(g.ch.Stress, 3);   // Severity 3 halved, rounding up, to 2
  assert.ok(/Severity 3 halved to 2\./.test(g.msg));
  assert.ok(g.ch.AwardUses);
  const k = O.answerHit("Kira", hurt(), "i1", "karagite", 1);
  assert.ok(!("Stress" in k.ch));
  assert.ok(/for free/.test(k.msg));
  assert.throws(() => O.answerHit("Kira", hurt({ AwardUses: k.ch.AwardUses }), "i1", "karagite", 1), /already been used this mission/);
});
opsTest("a hit answered twice, or one that can't be avoided with Stress", (O) => {
  assert.throws(() => O.answerHit("Kira", hurt(), "nope", "stress", 1), /already been answered/);
  assert.throws(() => O.answerHit("Kira", hurt({ Stress: 9 }), "i1", "stress", 1), /Fatigued/);
  assert.throws(() => O.answerHit("Guard", hurt({ Kind: "Minor NPC" }), "i1", "stress", 1), /Minor NPCs/);
  const t = O.answerHit("Kor", hurt({ Kind: "Major NPC" }), "i1", "threat", 1);
  assert.ok(/GM spends 3 Threat/.test(t.msg));
  assert.ok(!("Stress" in t.ch));
});
opsTest("avoiding an Injury already accepted puts Defeated back as it was (p.292)", (O) => {
  const two = [{ id: "i0", kind: "stun", severity: 1 }, { id: "i1", kind: "stun", severity: 2, pending: 0, prevDefeated: 0 }];
  assert.strictEqual(O.answerHit("Kira", hurt({ Defeated: 1, Injuries: two }), "i1", "karagite", 1).ch.Defeated, 0);
  const one = [{ id: "i1", kind: "stun", severity: 2, pending: 0 }];
  assert.strictEqual(O.answerHit("Kira", hurt({ Defeated: 1, Injuries: one }), "i1", "karagite", 1).ch.Defeated, 0);
});

// ---- Time pressure and challenges (pp.268-270) ----
opsTest("time: 2 intervals a task by default; Momentum or Threat takes 1 off, to a minimum of 1; complications add 1 each", (O) => {
  assert.strictEqual(O.timeTaken({}), 2);
  assert.strictEqual(O.timeTaken({ perTask: 2, faster: 1 }), 1);
  assert.strictEqual(O.timeTaken({ perTask: 2, faster: 3 }), 1, "never below 1");
  assert.strictEqual(O.timeTaken({ perTask: 4, cut: 2 }), 2);
  assert.strictEqual(O.timeTaken({ perTask: 2, faster: 1, comps: 2 }), 3, "complications add after the minimum");
  assert.strictEqual(O.timeTaken({ perTask: 0 }), 1, "a task takes at least 1 interval");
});
opsTest("time state: limit, used, left and out of time", (O) => {
  assert.deepStrictEqual(O.timeState({ timeLimit: 6, timeUsed: 4, interval: "minute", perTask: 2 }),
    { limit: 6, used: 4, left: 2, out: false, interval: "minute", perTask: 2 });
  const out = O.timeState({ timeLimit: 6, timeUsed: 7 });
  assert.ok(out.out && out.left === 0 && out.interval === "interval" && out.perTask === 2);
  assert.strictEqual(O.timeState({}).limit, 0, "no limit: untimed");
  assert.strictEqual(O.timeState({}).out, false);
});
opsTest("a challenge is done when every key task is (p.268)", (O) => {
  assert.strictEqual(O.keyTasksLeft({ keyTasks: [{ name: "a", done: true }, { name: "b" }, { name: "c", done: false }] }), 2);
  assert.strictEqual(O.keyTasksLeft({ keyTasks: [{ name: "a", done: true }] }), 0);
  assert.strictEqual(O.keyTasksLeft({}), 0);
});

let failed = 0, passed = 0;
for (const page of PAGES) {
  let R, O;
  try { R = loadRules(page); O = loadOps(page, R); } catch (e) { console.log("FAIL " + page + ": " + e.message); failed++; continue; }
  for (const t of tests) {
    try { t.fn(R); passed++; console.log("PASS " + path.basename(page) + ": " + t.name); }
    catch (e) { failed++; console.log("FAIL " + path.basename(page) + ": " + t.name + "\n     " + e.message); }
  }
  for (const t of opsTests) {
    try { t.fn(O, R); passed++; console.log("PASS " + path.basename(page) + ": " + t.name); }
    catch (e) { failed++; console.log("FAIL " + path.basename(page) + ": " + t.name + "\n     " + e.message); }
  }
}
console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
