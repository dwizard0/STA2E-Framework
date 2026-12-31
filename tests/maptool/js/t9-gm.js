// GM, 1.8.3: the GM still sees everything, and can move anything.
await A.reload();
const names = S.order.map(id => tk(id).name);
S.tab = "roll"; A.newRoll(TESTA); A.render();
const rollAs = [...[...document.querySelectorAll("select")][0].options].map(o => o.textContent.trim()).filter(Boolean);
const moveHidden = await A.api("tokenMove", { id: UHLAN, map: "Galaxy bridge" });
return { version: A.VERSION, tokensInWindow: names, rollAs: rollAs, tokenMoveHidden: moveHidden };
