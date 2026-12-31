// GM: create an NPC-crewed copy of the Veritas, make the Veritas active, then ram the copy with it.
await A.reload();
let foe = S.order.map(A.tok).find(t => t.name === "Probe Warbird");
if (!foe) {
  const c = await A.api("tokenCreate", { name: "Probe Warbird", type: "STA2e Ship", image: "lib://" + A.NS + "/images/ship.png", pc: 0 });
  await A.reload();
  foe = A.tok(c.id);
  const copy = Object.assign({}, tk(VERITAS).p, { CrewQuality: "Talented", Effects: [], Breaches: {}, Shields: undefined });
  delete copy.Shields;
  await A.saveToken(foe, copy);
}
const v = tk(VERITAS);
const max = Rules.shieldsMax(v.p);
await A.saveToken(v, { Shields: Math.ceil(max / 2), Effects: [], Breaches: {}, ReservePower: 1 });
await A.saveToken(foe, { Shields: Rules.shieldsMax(foe.p), Effects: [], Breaches: {} });
await A.saveLib({ ActiveShip: { id: VERITAS, map: v.map || "Galaxy bridge" } });
await A.reload();
foe = S.order.map(A.tok).find(t => t.name === "Probe Warbird");
const before = { veritas: P(VERITAS).Shields + "/" + max, foe: P(foe.id).Shields + "/" + Rules.shieldsMax(foe.p) };
S.tab = "roll"; A.newRoll(JALIK); A.startAction(A.actionById("helm_ram")); S.r.atk.target = foe.id; S.r.atk.zones = 8; A.render();
dice([1, 1, 1]);
await A.doRoll();
const res = S.r.result;
if (!res) return { error: "no result", toasts: toasts(), activeShip: S.lib.ActiveShip };
await A.applySimpleEffect();
await sleep(500); await A.reload();
const fx = (id) => (P(id).Effects || []).map(e => e.label || e.key);
const r = { before: before, success: res.success, after: { veritas: P(VERITAS).Shields, foe: P(foe.id).Shields }, effects: { veritas: fx(VERITAS), foe: fx(foe.id) }, toasts: toasts() };
S.r.result = null; A.newRoll(TESTB); A.render();
return r;
