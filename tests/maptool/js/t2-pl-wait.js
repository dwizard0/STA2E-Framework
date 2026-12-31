// Player, result still open: does "Aleek-Om is hit" appear above it by itself?
const t0 = Date.now();
const seen = await until(() => !!hitCard("Aleek-Om"), 15000);
return { seen: seen, afterMs: Date.now() - t0, resultStillOpen: !!S.r.result, buttons: seen ? [...hitCard("Aleek-Om").querySelectorAll("button")].map(b => b.textContent) : [], titles: cardTitles().slice(0, 3) };
