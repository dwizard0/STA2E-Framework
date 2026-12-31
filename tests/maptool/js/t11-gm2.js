// GM, 1.9.1: what the player changed (and didn't), the double-click guard on Create, and removing through api/extendedPatch.
await A.refreshPools();
const get = (id) => (S.lib.Extended || []).filter(x => x.id === id)[0] || null;
const res = { visibleProgress: (get("p11v") || {}).progress, hiddenProgress: (get("p11h") || {}).progress, extraCreated: !!get("p11x") };
S.tab = "extended"; S.xForm = null; A.render();
S.xForm.name = "Probe double"; A.render();
const b = btn(/^Create$/); b.click(); b.click();
await sleep(2500); await A.refreshPools();
res.doubleCreated = (S.lib.Extended || []).filter(x => x.name === "Probe double").length;
for (const x of (S.lib.Extended || []).filter(x => /^p11/.test(x.id) || x.name === "Probe double")) await A.removeExtended(x.id);
await A.refreshPools();
res.leftAfterRemove = (S.lib.Extended || []).filter(x => /^p11/.test(x.id) || x.name === "Probe double").length;
S.tab = "roll"; A.render();
return res;
