// Either client: the add-on version, who's asking, the tokens the window sees, the pools and the settings.
for (let i = 0; i < 80 && (S.loading || !S.order || !S.order.length); i++) await sleep(250);
return { version: A.VERSION, gm: S.ctx.isGM, ctx: S.ctx, tokens: S.order.map(id => { const t = A.tok(id); return id.slice(0, 6) + " " + t.name + (t.isShip ? " [ship " + (t.p.CrewQuality || "PC") + "]" : " [" + t.p.Kind + "]") + (t.owner ? " (owned)" : ""); }), momentum: S.lib.Momentum, threat: S.lib.Threat, settings: S.lib.Settings, hits: S.lib.Hits, tab: S.tab, roller: S.r && S.r.tokenId };
