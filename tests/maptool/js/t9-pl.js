// Player, 1.8.3: what Ann's window shows, and what the macros let her do to hidden tokens.
await A.reload();
const names = S.order.map(id => tk(id).name);
S.tab = "roll"; A.newRoll(ALEEK); A.render();
const rollAs = [...[...document.querySelectorAll("select")][0].options].map(o => o.textContent.trim()).filter(Boolean);
S.tab = "character"; A.render();
const charSel = [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === ALEEK));
const charList = charSel ? [...charSel.options].map(o => o.textContent.trim()).filter(Boolean) : [];
S.tab = "ship"; A.render();
const shipSel = [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === VERITAS));
const shipList = shipSel ? [...shipSel.options].map(o => o.textContent.trim()).filter(Boolean) : [];
const get = await A.api("tokenGet", { tokens: [{ id: UHLAN, map: "Galaxy bridge" }, { id: TESTB, map: "Galaxy bridge" }, { id: JALIK, map: "Galaxy bridge" }], props: ["Stress"] });
const setHidden = await A.api("tokenSet", { id: UHLAN, map: "Galaxy bridge", props: { Stress: 2 } });
const setVisibleNpc = await A.api("tokenSet", { id: JALIK, map: "Galaxy bridge", props: { Stress: 0 } });
const moveHidden = await A.api("tokenMove", { id: UHLAN, map: "Galaxy bridge" });
const moveNpc = await A.api("tokenMove", { id: JALIK, map: "Galaxy bridge" });
const moveOwn = await A.api("tokenMove", { id: ALEEK, map: "Galaxy bridge" });
S.tab = "roll"; A.render();
return { version: A.VERSION, tokensInWindow: names, rollAs: rollAs, characterTab: charList, shipTab: shipList,
  tokenGetReturned: Object.keys(get).map(id => get[id].name), tokenSetHidden: setHidden, tokenSetVisibleNpc: setVisibleNpc,
  tokenMoveHidden: moveHidden, tokenMoveNpc: moveNpc, tokenMoveOwn: moveOwn };
