// GM, 1.12.0: a weapons attack from the window through the shared ship hit (A.applyShipHit, also used by the remote
// add-on) in real MapTool. Jalik Trennet fires the Veritas's energy weapon at the other ship: the calibrated weapons
// add 1 and are used up, the target's weakness adds 2 and is used up, and the damage comes off its shields.
await A.reload();
const foe = S.order.map(A.tok).find(t => t && t.isShip && t.id !== VERITAS);
if (!foe) return { error: "no other ship on the maps" };
await A.saveToken(tk(VERITAS), { Effects: [{ key: "calibrateWeapons", label: "Weapons calibrated" }], WeaponsArmed: 1 });
await A.saveToken(foe, { Effects: [{ key: "weakness", label: "Weakness found" }], Breaches: {}, Shields: Rules.shieldsMax(P(foe.id)) });
await A.saveLib({ ActiveShip: { id: VERITAS, map: tk(VERITAS).map || "Galaxy bridge" } });
await A.reload();
const before = { shields: P(foe.id).Shields, max: Rules.shieldsMax(P(foe.id)) };
S.tab = "roll"; A.newRoll(JALIK); A.startAction(A.actionById("tac_fire_energy")); S.r.atk.target = foe.id; A.render();
dice([1, 1, 1, 10]);   // Jalik's two dice and the ship's, then the system hit
await A.doRoll(); A.render();
const res = S.r.result;
const apply = btn(/^Apply damage$/);
if (apply) { apply.click(); await until(() => res.applied, 10000); }
await sleep(1500); await A.reload();
const after = { shields: P(foe.id).Shields, breaches: P(foe.id).Breaches, foeEffects: (P(foe.id).Effects || []).map(e => e.key), myEffects: (P(VERITAS).Effects || []).map(e => e.key) };
const done = btn(/^Done/); if (done) { done.click(); await until(() => !S.r.result, 8000); }
await A.saveToken(foe, { Shields: Rules.shieldsMax(P(foe.id)), Breaches: {}, Effects: [] });
await A.saveToken(tk(VERITAS), { Effects: [] });
await A.reload(); S.tab = "roll"; A.newRoll(TESTB); A.render();
return { foe: foe.name, success: res.success, applied: !!res.applied, applyOffered: !!apply, before: before, after: after, toasts: toasts() };
