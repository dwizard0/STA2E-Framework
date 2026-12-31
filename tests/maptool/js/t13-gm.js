// GM, 1.10.0: api/ctx marks which tokens players can see (pv), for remote players' attack targets.
await A.reload();
return { version: A.VERSION, pv: S.order.map(id => tk(id).name + ": " + tk(id).pv) };
