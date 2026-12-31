// GM, 1.9.0: give Aleek-Om awards as the builder exports them; read them back from MapTool.
await A.reload();
const held = (k, n) => ({ key: k, name: Rules.awardByKey(k).name, detail: "", count: n || 1 });
await A.saveToken(tk(ALEEK), { Awards: [held("StarCross"), held("LegionOfHonor"), held("MedalOfHonor", 2), held("KaragiteOrderOfHeroism"), held("DecorationOfGallantry")],
  AwardUses: {}, Reputation: 4, Reprimands: 1, Stress: 0, Injuries: [], Defeated: 0 });
await A.saveLib({ Hits: {}, Momentum: 2, Threat: 6 });
await A.reload();
const p = P(ALEEK);
return { version: A.VERSION, mission: S.lib.Mission, rawAwardsType: typeof tk(ALEEK).raw.Awards, awards: p.Awards.map(a => a.name + " x" + a.count), reputation: p.Reputation, reprimands: p.Reprimands,
  starCrossLeft: A.awardLeft(tk(ALEEK), "StarCross"), medalLeft: A.awardLeft(tk(ALEEK), "MedalOfHonor") };
