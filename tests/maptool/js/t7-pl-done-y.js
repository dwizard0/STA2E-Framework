// Player: the GM removed Probe Y meanwhile. Press Done.
btn(/^Done/).click();
const closed = await until(() => !S.r.result, 8000);
await sleep(800); await A.reload();
return { closed: closed, poolBefore: window.__pool, rollLeft: window.__left, poolAfter: S.lib.Momentum, toasts: toasts() };
