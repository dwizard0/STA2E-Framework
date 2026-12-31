// Player: 1 free bonus die, buy two more with Momentum.
await A.reload();
S.tab = "roll"; A.newRoll(ALEEK); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1, bonusDice: 1, buy: [1, 1, 0] }); A.render();
const labels = [...document.querySelectorAll(".buyslot")].map(x => x.textContent.replace(/\s+/g, " ").trim());
const costLine = ([...document.querySelectorAll(".notice.info")].find(n => /^Cost:/.test(n.textContent)) || {}).textContent;
const before = S.lib.Momentum;
dice([9, 9, 9, 9, 9]);
await A.doRoll();
await A.reload();
const r = { settings: S.lib.Settings, labels: labels, costLine: costLine, dice: S.r.result && S.r.result.dice.length, paid: before - S.lib.Momentum + (S.r.result ? 0 : 0) };
if (S.r.result) { S.r.result = null; A.newRoll(ALEEK); A.render(); }
return r;
