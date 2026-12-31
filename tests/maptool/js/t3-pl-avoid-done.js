// Player: Avoid the hit, then press Done twice in a row on the open result.
[...hitCard("Aleek-Om").querySelectorAll("button")].find(b => /^Avoid/.test(b.textContent)).click();
await until(() => !hitCard("Aleek-Om"), 6000);
await A.reload();
const avoid = { stress: P(ALEEK).Stress, injuries: (P(ALEEK).Injuries || []).length, defeated: P(ALEEK).Defeated, hits: Object.keys(S.lib.Hits || {}).length };
const left = S.r.result ? S.r.result.rollLeft : null;
const before = S.lib.Momentum;
const done = btn(/^Done/);
done.click(); done.click();
await until(() => !S.r.result, 6000);
await sleep(1500);
await A.reload();
return { avoid: avoid, rollLeft: left, poolBefore: before, poolAfter: S.lib.Momentum, expected: before + left, resultClosed: !S.r.result, toasts: toasts() };
