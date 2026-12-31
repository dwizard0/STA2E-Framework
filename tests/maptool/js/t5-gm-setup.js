// GM: house rule off, Momentum 10, Test B has 2 Stress (Aleek-Om already has 3 from the avoid).
await A.saveLib({ Momentum: 10, Settings: {} });
await A.saveToken(tk(TESTB), { Stress: 2 });
await A.reload();
return { momentum: S.lib.Momentum, aleek: P(ALEEK).Stress, testB: P(TESTB).Stress };
