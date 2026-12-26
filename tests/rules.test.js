// Rules-engine tests. Loads the rules.js section straight out of each page and checks it in Node.
//   node tests/rules.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const PAGES = [
  "src/STA2e/library/public/app.html",
  "src/STA2e-Remote/library/public/remote.html",
];

function loadRules(file) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  const s = html.indexOf("/* ---- rules.js ---- */");
  const e = html.indexOf("/* ---- ", s + 10);
  if (s < 0 || e < 0) throw new Error(file + ": rules.js section not found");
  const mod = { exports: {} };
  new Function("module", "exports", html.slice(s, e))(mod, mod.exports);
  return mod.exports;
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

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
test("eleven awards, the same keys and costs as the builder", (R) => {
  assert.strictEqual(R.AWARDS.length, 11);
  assert.strictEqual(R.awardByKey("MedalOfHonor").cost, 5);
  assert.strictEqual(R.awardByKey("MedalOfHonor").repeatable, true);
  assert.strictEqual(R.awardByKey("PalmLeafPeaceMission").needsDetail, true);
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

let failed = 0, passed = 0;
for (const page of PAGES) {
  let R;
  try { R = loadRules(page); } catch (e) { console.log("FAIL " + page + ": " + e.message); failed++; continue; }
  for (const t of tests) {
    try { t.fn(R); passed++; console.log("PASS " + path.basename(page) + ": " + t.name); }
    catch (e) { failed++; console.log("FAIL " + path.basename(page) + ": " + t.name + "\n     " + e.message); }
  }
}
console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
