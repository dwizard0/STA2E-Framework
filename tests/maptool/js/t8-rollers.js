// "Rolling as": the players' ship shouldn't be offered; an NPC-crewed ship should. Then try to force the Veritas.
await A.reload();
S.tab = "roll"; S.r.result = null; A.newRoll(ALEEK); A.render();
const sel = [...document.querySelectorAll("select")][0];
const listed = [...sel.options].map(o => o.textContent.trim());
A.newRoll(VERITAS); A.render();
const forced = { tokenId: tk(S.r.tokenId).name, crewCard: cardTitles().some(t => /NPC ship crew/.test(t)) };
A.newRoll(ALEEK); A.render();
return { gm: S.ctx.isGM, listed: listed, whenForcedToVeritas: forced };
