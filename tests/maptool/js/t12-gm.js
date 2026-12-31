// GM, 1.10.0: a Reputation roll for Aleek-Om, kept in the add-on's data; then give Aleek-Om the Daystrom Award for their first focus.
await A.reload();
await A.saveToken(tk(ALEEK), { Reputation: 3, Reprimands: 0, Defeated: 0, Injuries: [] });
await A.saveLib({ RepRolls: {} });
await A.reload();
S.tab = "gm"; S.rep = null; A.render();
const card = () => [...document.querySelectorAll(".card")].find(c => /^Mission end: Reputation rolls/.test((c.querySelector("h3") || {}).textContent || ""));
[...card().querySelectorAll("button")].find(b => /^Aleek-Om/.test(b.textContent)).click();
const tick = (i) => { const b = [...card().querySelectorAll("input[type=checkbox]")][i]; b.checked = true; b.dispatchEvent(new Event("change")); };
[0, 1].forEach(tick); tick(7);
const setup = (card().querySelector(".notice.info") || {}).textContent;
dice([3, 8]);
[...card().querySelectorAll("button")].find(b => /^Roll 2d20 for Aleek-Om$/.test(b.textContent)).click();
await until(() => !!((S.lib.RepRolls || {}).rolls || {})[ALEEK], 15000);
await sleep(1500);
await A.refreshPools();
const saved = ((S.lib.RepRolls || {}).rolls || {})[ALEEK];
const f = (P(ALEEK).Focuses || [])[0] || "";
await A.saveToken(tk(ALEEK), { Awards: [{ key: "DaystromAward", name: "Daystrom Award (" + f + ")", detail: f, count: 1 }, { key: "RigelCup", name: "Rigel Cup", detail: "", count: 1 }], AwardUses: {} });
await A.reload();
return { version: A.VERSION, setup: setup, saved: saved ? { mission: S.lib.RepRolls.mission, successes: saved.successes, difficulty: saved.difficulty, acclaim: saved.acclaim, dice: saved.dice } : null,
  daystromFocus: f, awards: P(ALEEK).Awards.map(a => a.name) };
