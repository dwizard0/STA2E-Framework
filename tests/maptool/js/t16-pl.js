// Player, 1.12.0: Aleek-Om fails a roll toward the GM's challenge at Difficulty 3 (a complication adds a round), cuts
// his losses for 2 Threat, and Done records the time through the player's api/extendedPatch: 1 + 2 = 3 rounds of 3,
// out of time, with no key task done.
await A.reload();
const x = (S.lib.Extended || []).filter(y => y.name === "Harness challenge")[0];
if (!x) return { error: "no Harness challenge: run t16-gm first" };
const offered = (A.activeExtended() || []).some(y => y.id === x.id);
const threat0 = S.lib.Threat;
A.startExtended(x.id); Object.assign(S.r, { tokenId: ALEEK, attr: "Control", dept: "Engineering", baseDiff: 3 }); A.render();
dice([20, 19]); await A.doRoll(); A.render();
const res = S.r.result;
const before = (document.body.textContent.match(/this task takes \d+ rounds?/) || [""])[0];
const cut = btn(/^Cut losses \(\+2 Threat\)$/);
if (cut) { cut.click(); await until(() => res.extra.cut === 1, 8000); }
A.render();
const afterCut = (document.body.textContent.match(/this task takes \d+ rounds?/) || [""])[0];
await A.refreshPools();
const threat1 = S.lib.Threat;
btn(/^Done/).click(); await until(() => !S.r.result, 8000); await sleep(1000);
await A.reload();
const y = (S.lib.Extended || []).filter(z => z.id === x.id)[0];
return { offered: offered, success: res.success, comps: res.comps, before: before, afterCut: afterCut, threatAdded: threat1 - threat0,
  after: y ? { timeUsed: y.timeUsed, keyTasks: y.keyTasks, done: y.done, log: y.log } : null, toasts: toasts() };
