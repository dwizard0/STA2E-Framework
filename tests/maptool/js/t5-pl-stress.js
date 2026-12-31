// Player: a success, then buy Recover 1 Stress four times and hand it out.
await A.reload();
S.tab = "roll"; A.newRoll(ALEEK); Object.assign(S.r, { attr: "Control", dept: "Engineering", baseDiff: 1 }); A.render();
dice([1, 2]);
await A.doRoll();
const pick = (sel, v) => { sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); };
const sel = () => [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === ALEEK || o.value === TESTB));
const opts = () => sel() ? [...sel().options].filter(o => o.value).map(o => o.textContent.trim()) : [];
for (let i = 1; i <= 3; i++) { btn(/^Recover 1 Stress/).click(); await until(() => S.r.result.extra.stressBought === i, 6000); }
const offered1 = opts();
pick(sel(), ALEEK);
await until(() => S.r.result.extra.stressFix === 0, 6000); await sleep(500);
const afterAleek = { fix: S.r.result.extra.stressFix, line: ([...document.querySelectorAll(".small.muted")].find(x => /Recover Stress/.test(x.textContent)) || {}).textContent };
btn(/^Recover 1 Stress/).click(); await until(() => S.r.result.extra.stressBought === 4, 6000);
const offered2 = opts();
pick(sel(), TESTB);
await until(() => S.r.result.extra.stressFix === 0, 6000); await sleep(500);
await A.reload();
const r = { offeredFirst: offered1, afterAleek: afterAleek, offeredForTheFourth: offered2, aleekStress: P(ALEEK).Stress, testBStress: P(TESTB).Stress, buyStillEnabled: !btn(/^Recover 1 Stress/).disabled, toasts: toasts() };
btn(/^Done/).click(); await until(() => !S.r.result, 6000);
return r;
