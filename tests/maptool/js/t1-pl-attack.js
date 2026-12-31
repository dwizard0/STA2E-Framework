// Player: Aleek-Om fires at Test A (Notable NPC). The hit should wait for the GM's choice.
await A.reload();
S.tab = "roll"; A.newRoll(ALEEK); A.startAction(A.actionById("pc_ranged"));
Object.assign(S.r, { attr: "Control", dept: "Security" });
S.r.atk.target = TESTA;
A.render();
const weaponSel = S.r.atk.weapon;
dice([1, 2]);
await A.doRoll();
const res = S.r.result;
if (!res) return { error: "no result", toasts: toasts() };
await A.applyPersonalAttack();
await sleep(500);
await A.reload();
const inj = P(TESTA).Injuries || [];
const r = { weapon: weaponSel, success: res.success, applied: res.applied, injuries: inj.map(i => i.name + (i.pending ? " (pending)" : "")), defeated: P(TESTA).Defeated, hits: Object.values(S.lib.Hits || {}).map(h => h.target + " by " + h.by), toasts: toasts() };
S.r.result = null; A.render();
return r;
