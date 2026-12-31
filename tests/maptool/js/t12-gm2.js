// GM, 1.10.0: End scene lists and clears a Stun Injury on Test B; Evasive Action and Attack Pattern in an attack's Difficulty.
await A.reload();
await A.saveToken(tk(TESTB), { Injuries: [{ id: "s12", name: "Probe stun", severity: 2, kind: "stun", treated: false }], Defeated: 0 });
await A.reload(); S.tab = "gm"; S.endScenePrep = false; S.clearStun = undefined; A.render();
btn(/^End scene\u2026$/).click();
const panel = /Remove the Stun Injuries of Test B/.test(document.body.textContent);
btn(/^End the scene$/).click();
await sleep(4000); await A.reload();
const res = { endScenePanel: panel, stunCleared: (P(TESTB).Injuries || []).length === 0 };
const foe = S.order.map(A.tok).find(t => t && t.isShip && t.id !== VERITAS);
if (foe) {
  await A.saveToken(tk(VERITAS), { Effects: [{ key: "evasive", label: "Evasive Action" }], WeaponsArmed: 1 });
  await A.saveToken(foe, { Effects: [{ key: "attackPattern", label: "Attack Pattern" }] });
  await A.saveLib({ ActiveShip: { id: VERITAS, map: tk(VERITAS).map || "Galaxy bridge" } });
  await A.reload();
  S.tab = "roll"; A.newRoll(JALIK); A.startAction(A.actionById("tac_fire_energy")); S.r.atk.target = foe.id; A.render();
  res.foe = foe.name;
  res.difficultyParts = ([...document.querySelectorAll(".card")].find(c => /^Difficulty/.test((c.querySelector("h3") || {}).textContent || "")) || {}).textContent;
  res.helmModifiers = /\+1 Evasive Action/.test(res.difficultyParts || "") && /-1 Attack Pattern/.test(res.difficultyParts || "");
  await A.saveToken(tk(VERITAS), { Effects: [] }); await A.saveToken(foe, { Effects: [] });
  S.tab = "roll"; A.newRoll(TESTB); A.render();
}
return res;
