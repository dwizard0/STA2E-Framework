// GM: accept Test A's hit, then Test A shoots Aleek-Om (a player's Main character).
btn(/^Accept the Injury$/) && hitCard("Test A").querySelector("button:last-child").click();
await until(() => !hitCard("Test A"), 5000);
await A.reload();
const testADefeated = P(TESTA).Defeated;
S.tab = "roll"; A.newRoll(TESTA); A.startAction(A.actionById("pc_ranged"));
Object.assign(S.r, { attr: "Control", dept: "Security" });
S.r.atk.target = ALEEK; A.render();
dice([1, 2]);
await A.doRoll();
const res = S.r.result;
await A.applyPersonalAttack();
await sleep(500); await A.reload();
const r = { testADefeatedAfterAccept: testADefeated, success: res && res.success, aleekInjuries: (P(ALEEK).Injuries || []).map(i => i.name + (i.pending ? " (pending)" : "")), hits: Object.values(S.lib.Hits || {}).map(h => h.target) };
S.r.result = null; S.tab = "roll"; A.newRoll(TESTB); A.render();
return r;
