// GM, 1.9.1: extended items created through api/extendedPatch, one of them hidden; the GM sees both.
await A.reload();
const xt = (id, extra) => Object.assign({ id: id, kind: "task", name: "Probe " + id, track: 10, progress: 0, difficulty: 2, resistance: 0, impact: 3,
  breakthroughs: false, notes: [], hidden: false, log: [], done: false, bonusNext: 0 }, extra || {});
for (const x of (S.lib.Extended || []).filter(x => /^p11/.test(x.id))) await A.removeExtended(x.id);
const c1 = await A.api("extendedPatch", { create: xt("p11v") });
const c2 = await A.api("extendedPatch", { create: xt("p11h", { kind: "consequence", hidden: true }) });
const lg = await A.api("libGet", { keys: ["Extended"] });
return { version: A.VERSION, created: [c1.ok, c2.ok], refused: [c1.refused, c2.refused],
  gmSees: (lg.Extended.list || []).filter(x => /^p11/.test(x.id)).map(x => x.id + (x.hidden ? " (hidden)" : "")) };
