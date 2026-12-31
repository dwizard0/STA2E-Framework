// Player: roll a task and leave the result open.
await A.reload();
S.tab = "roll"; A.newRoll(ALEEK); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); A.render();
dice([3, 4]);
await A.doRoll();
return { open: !!S.r.result, success: S.r.result && S.r.result.success };
