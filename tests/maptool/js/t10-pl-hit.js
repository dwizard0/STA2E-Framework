// Player: the hit card offers the Karagite Order; use it.
// Re-read the shared data while waiting (t2-pl-wait checks that the card appears without this).
let seen = false;
for (let i = 0; i < 20 && !seen; i++) { seen = !!hitCard("Aleek-Om"); if (!seen) { await A.refreshPools(); A.render(); await sleep(1000); } }
const buttons = seen ? [...hitCard("Aleek-Om").querySelectorAll("button")].map(b => b.textContent) : [];
const k = btn(/^Avoid free: Karagite Order of Heroism$/);
if (k) k.click();
await until(() => !hitCard("Aleek-Om"), 8000); await sleep(800);
await A.reload();
return { seen: seen, buttons: buttons, stress: P(ALEEK).Stress, injuries: (P(ALEEK).Injuries || []).length, karagiteLeft: A.awardLeft(tk(ALEEK), "KaragiteOrderOfHeroism"), toasts: toasts() };
