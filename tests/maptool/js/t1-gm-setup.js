// GM: Test A becomes a Notable NPC, everyone unhurt, pools set, GM window on the Roll tab as Test B.
await A.reload();
const fresh = { Stress: 0, Defeated: 0, Injuries: [] };
await A.saveToken(tk(TESTA), Object.assign({ Kind: "Notable NPC" }, fresh));
await A.saveToken(tk(ALEEK), fresh);
await A.saveToken(tk(TESTB), fresh);
await A.saveLib({ Hits: {}, NpcAvoidUsed: {}, Momentum: 3, Threat: 6, Settings: {}, Opposed: null });
await A.reload();
S.tab = "roll"; A.newRoll(TESTB); A.render();
const a = P(ALEEK), ta = P(TESTA);
return { aleek: { kind: a.Kind, stress: a.Stress, stressMax: Rules.stressMax(a), weapons: (a.Weapons || []).map(w => w.name), values: (a.Values || []).length },
  testA: { kind: ta.Kind, weapons: (ta.Weapons || []).map(w => w.name) }, lib: { m: S.lib.Momentum, t: S.lib.Threat, hits: S.lib.Hits }, gmRoller: tk(S.r.tokenId).name };
