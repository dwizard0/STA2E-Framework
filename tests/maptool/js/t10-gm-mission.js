// GM: Mission start; then every award is available again.
const m0 = S.lib.Mission;
await A.startMission(); await A.reload();
return { missionBefore: m0, missionAfter: S.lib.Mission, starCrossLeft: A.awardLeft(tk(ALEEK), "StarCross"), medalLeft: A.awardLeft(tk(ALEEK), "MedalOfHonor"), karagiteLeft: A.awardLeft(tk(ALEEK), "KaragiteOrderOfHeroism") };
