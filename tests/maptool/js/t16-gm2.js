// GM, 1.12.0: the challenge's card shows Out of time; the GM ticks the last key task by hand, then deletes it.
await A.reload();
const x = (S.lib.Extended || []).filter(y => y.name === "Harness challenge")[0];
if (!x) return { error: "no Harness challenge" };
S.tab = "extended"; A.render();
const card = () => [...document.querySelectorAll(".card")].find(c => /Harness challenge/.test(c.textContent));
const outOfTime = /Out of time/.test(card().textContent);
const box = [...card().querySelectorAll("label")].find(l => /Divert power/.test(l.textContent)).querySelector("input");
box.checked = true; box.dispatchEvent(new Event("change"));
await until(() => ((S.lib.Extended || []).filter(y => y.id === x.id)[0] || {}).done === true, 8000); await sleep(800);
await A.reload();
const y = (S.lib.Extended || []).filter(z => z.id === x.id)[0];
const ticked = y ? { keyTasks: y.keyTasks, done: y.done } : null;
await A.removeExtended(x.id); await A.reload();
S.tab = "roll"; A.render();
return { outOfTime: outOfTime, ticked: ticked, removed: !(S.lib.Extended || []).some(z => z.id === x.id) };
