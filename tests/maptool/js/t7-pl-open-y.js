// Player: a success on Probe Y; leave the result open.
await A.reload();
A.startExtended("probeY"); Object.assign(S.r, { tokenId: ALEEK, attr: "Control", dept: "Engineering" }); S.tab = "roll"; A.render();
dice([1, 2]);
await A.doRoll();
window.__left = S.r.result.rollLeft; window.__pool = S.lib.Momentum;
return { open: !!S.r.result, success: S.r.result.success, rollLeft: S.r.result.rollLeft, pool: S.lib.Momentum };
