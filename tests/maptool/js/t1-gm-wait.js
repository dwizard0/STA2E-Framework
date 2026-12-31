// GM: still rolling as Test B, never pressed reload. Does "Test A is hit" appear by itself?
const t0 = Date.now();
const seen = await until(() => !!hitCard("Test A"), 15000);
return { seen: seen, afterMs: Date.now() - t0, roller: tk(S.r.tokenId).name, tab: S.tab, buttons: seen ? [...hitCard("Test A").querySelectorAll("button")].map(b => b.textContent) : [], titles: cardTitles().slice(0, 4) };
