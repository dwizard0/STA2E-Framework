// GM: Test A (a Notable NPC here) shoots Aleek-Om; the hit waits for Ann's choice.
await A.reload();
await A.saveToken(tk(TESTA), { Kind: "Notable NPC" });
await A.reload();
S.tab = "roll"; A.newRoll(TESTA); A.startAction(A.actionById("pc_ranged"));
Object.assign(S.r, { attr: "Control", dept: "Security" }); S.r.atk.target = ALEEK; A.render();
dice([1, 2]); await A.doRoll(); await A.applyPersonalAttack(); await sleep(500);
const r = { hit: !!S.r.result && S.r.result.success, applied: !!S.r.result && S.r.result.applied, injuries: (P(ALEEK).Injuries || []).length,
  waitingHits: Object.keys(S.lib.Hits || {}).length, toasts: toasts() };
S.r.result = null; A.newRoll(TESTB); A.render();
return r;
