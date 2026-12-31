// GM, 1.11.0: Personal Threat on Test A (Notable NPC) in real MapTool, where the campaign's token type may not have
// the property yet: the default 3, a bought die from it, End scene filling it again; an allied NPC buying with Momentum.
await A.reload();
await A.saveToken(tk(TESTA), { Kind: "Notable NPC", PersonalThreat: "", PersonalThreatMax: "", Allied: 0, Defeated: 0, Injuries: [] });
await A.saveLib({ Threat: 6, Momentum: 3 });
await A.reload();
const start = { pt: P(TESTA).PersonalThreat, max: P(TESTA).PersonalThreatMax };
S.tab = "roll"; A.newRoll(TESTA); Object.assign(S.r, { attr: "Daring", dept: "Security", baseDiff: 1, buy: [2, 0, 0] }); A.render();
dice([5, 5, 5]); await A.doRoll(); S.r.result = null;
await A.reload();
const afterDie = { pt: P(TESTA).PersonalThreat, threat: S.lib.Threat };
await A.saveToken(tk(TESTA), { Allied: 1 }); await A.reload();
A.newRoll(TESTA); Object.assign(S.r, { attr: "Daring", dept: "Security", baseDiff: 1, buy: [1, 0, 0] }); A.render();
dice([5, 5, 5]); await A.doRoll(); S.r.result = null;
await A.reload();
const allied = { momentum: S.lib.Momentum, pt: P(TESTA).PersonalThreat };
await A.saveToken(tk(TESTA), { Allied: 0 }); await A.reload();
await A.endScene(null, false); await sleep(1500); await A.reload();
S.tab = "roll"; A.newRoll(TESTB); A.render();
return { version: A.VERSION, start: start, afterDie: afterDie, allied: allied, afterEndScene: P(TESTA).PersonalThreat, raw: tk(TESTA).raw.PersonalThreat };
