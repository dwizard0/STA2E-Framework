// GM, 1.11.0: the turn tracker, kept in the add-on's data in real MapTool. Jalik Trennet's Evasive Action ends when he
// takes his next turn; the Veritas's calibrated weapons stay for the next attack.
await A.reload();
await A.saveToken(tk(VERITAS), { Effects: [{ key: "evasive", label: "Evasive Action", by: "Jalik Trennet" }, { key: "calibrateWeapons", label: "Weapons calibrated", by: "Jalik Trennet" }] });
await A.saveLib({ Turns: {} });
await A.reload();
S.tab = "gm"; A.render();
const card = () => [...document.querySelectorAll(".card")].find(c => /^Turns/.test((c.querySelector("h3") || {}).textContent || ""));
btn(/^Start round 1$/).click(); await until(() => Number((S.lib.Turns || {}).round || 0) === 1, 8000); await sleep(800);
const listed = [...card().querySelectorAll(".row")].map(r => r.textContent).filter(t => /turn/.test(t)).map(t => t.replace(/(Players|GM).*/, "").trim());
[...card().querySelectorAll(".row")].find(r => r.textContent.indexOf("Jalik Trennet") === 0).querySelector("button").click();
await sleep(2500); await A.reload();
const fx = (P(VERITAS).Effects || []).map(e => e.key);
const round1 = { round: S.lib.Turns.round, acted: S.lib.Turns.acted };
btn(/^Next round$/).click(); await sleep(2000); await A.refreshPools();
const round2 = { round: S.lib.Turns.round, acted: Object.keys(S.lib.Turns.acted || {}).length };
btn(/^Stop tracking$/).click(); await sleep(1500); await A.refreshPools();
await A.saveToken(tk(VERITAS), { Effects: [] });
S.tab = "roll"; A.render();
return { listed: listed, round1: round1, effectsAfterTurn: fx, round2: round2, stopped: Number((S.lib.Turns || {}).round || 0) === 0 };
