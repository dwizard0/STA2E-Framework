// GM: set Momentum to 6 and the house rule as given in window.__cheap (default off).
await A.saveLib({ Momentum: 6, Settings: Object.assign({}, S.lib.Settings || {}, { freeDiceCheap: !!window.__cheap }) });
await A.reload();
return { momentum: S.lib.Momentum, settings: S.lib.Settings };
