// GM, 1.12.0: a challenge with a time limit, created from the Extended tab and stored by api/extendedPatch in real
// MapTool. Test B (on the GM's side) completes its second key task with a success, spending Faster: 1 round.
await A.reload();
const old = (S.lib.Extended || []).filter(x => x.name === "Harness challenge");
for (const x of old) await A.removeExtended(x.id);
await A.reload();
S.tab = "extended"; S.xForm = null; A.render();
Object.assign(S.xForm, { kind: "challenge", name: "Harness challenge", keys: "Divert power\nSeal the doors", difficulty: 0, timeLimit: 3, interval: "round", perTask: 2 });
A.render(); btn(/^Create$/).click();
await until(() => (S.lib.Extended || []).some(x => x.name === "Harness challenge"), 8000); await sleep(800);
await A.reload();
const made = (S.lib.Extended || []).filter(x => x.name === "Harness challenge")[0];
window.__chId = made ? made.id : "";
const stored = made ? { kind: made.kind, keyTasks: made.keyTasks, timeLimit: made.timeLimit, timeUsed: made.timeUsed, interval: made.interval, perTask: made.perTask, track: made.track } : null;
// Test B rolls toward it: 2 successes on Difficulty 0 make 2 Momentum, spent on Faster.
A.startExtended(made.id); Object.assign(S.r, { tokenId: TESTB, attr: "Control", dept: "Engineering" }); A.render();
dice([1, 2]); await A.doRoll(); A.render();
const res = S.r.result;
const asked = /Key task this roll completes/.test(document.body.textContent), noProgress = !btn(/^Additional Progress/);
const fast = btn(/^Faster: -1 round/);
if (fast) { fast.click(); await until(() => res.extra.faster === 1, 8000); }
res.keyTask = 1; A.render();
btn(/^Done/).click(); await until(() => !S.r.result, 8000); await sleep(1000);
await A.reload();
const after = (S.lib.Extended || []).filter(x => x.id === window.__chId)[0];
S.tab = "extended"; A.render();
const cardText = [...document.querySelectorAll(".card")].map(c => c.textContent).find(t => /Harness challenge/.test(t)) || "";
S.tab = "roll"; A.render();
return { stored: stored, success: res.success, askedKeyTask: asked, noAdditionalProgress: noProgress, fasterOffered: !!fast, spentLog: res.spentLog,
  after: after ? { keyTasks: after.keyTasks, doneType: typeof (after.keyTasks[1] || {}).done, timeUsed: after.timeUsed, done: after.done, log: after.log } : null,
  card: cardText.replace(/\s+/g, " ").slice(0, 240), toasts: toasts() };
