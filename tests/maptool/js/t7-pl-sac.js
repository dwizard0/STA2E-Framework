// Player: fail a roll on Probe X, Succeed at Cost, press Done (not Mark).
await A.reload();
A.startExtended("probeX"); Object.assign(S.r, { tokenId: ALEEK, attr: "Control", dept: "Engineering" }); S.tab = "roll"; A.render();
dice([15, 16]);
await A.doRoll();
const failed = S.r.result && !S.r.result.success;
await until(() => !!btn(/^Succeed at Cost$/), 8000);
btn(/^Succeed at Cost$/).click();
await until(() => S.r.result.sac, 4000);
const markOffered = !!btn(/^Mark \d+ space/);
btn(/^Done/).click();
await until(() => !S.r.result, 8000); await sleep(800);
await A.reload();
const x = S.lib.Extended.find(t => t.id === "probeX");
return { failed: failed, markOffered: markOffered, closed: !S.r.result, progress: x.progress + "/" + x.track, toasts: toasts() };
