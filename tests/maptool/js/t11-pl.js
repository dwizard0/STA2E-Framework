// Player, 1.9.1: hidden extended items are left out by libGet and extendedPatch; creating and removing are refused.
await A.reload();
const lg = await A.api("libGet", { keys: ["Extended"] });
const hp = await A.api("extendedPatch", { id: "p11h", patch: { progress: 3 } });
const vp = await A.api("extendedPatch", { id: "p11v", patch: { progress: 2 } });
const cr = await A.api("extendedPatch", { create: { id: "p11x", kind: "task", name: "x", track: 4, progress: 0 } });
const rm = await A.api("extendedPatch", { id: "p11v", remove: 1 });
const windowList = (A.activeExtended ? A.activeExtended() : []).map(x => x.id).filter(i => /^p11/.test(i));
return { version: A.VERSION, playerSees: (lg.Extended.list || []).map(x => x.id).filter(i => /^p11/.test(i)), windowList: windowList,
  hiddenPatch: { ok: hp.ok, found: hp.found, listHasHidden: (hp.list || []).some(x => x.hidden) },
  visiblePatch: { ok: vp.ok, found: vp.found, listHasHidden: (vp.list || []).some(x => x.hidden) },
  create: { ok: cr.ok, refused: cr.refused }, remove: { ok: rm.ok, refused: rm.refused } };
