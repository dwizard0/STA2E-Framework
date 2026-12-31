// GM: the ids of the campaign's tokens the checks use, as lines to paste into js/_h.js. Run it in the GM
// client, which sees hidden tokens too. Rename the tokens below if yours are called something else.
await A.reload();
const want = { ALEEK: "Aleek-Om", TESTA: "Test A", TESTB: "Test B", JALIK: "Jalik Trennet", UHLAN: "Romulan Uhlan", VERITAS: "USS Veritas" };
const byName = {};
S.order.forEach(id => { byName[tk(id).name] = id; });
const missing = Object.keys(want).filter(k => !byName[want[k]]).map(k => want[k]);
const line = (keys) => "const " + keys.map(k => k + " = \"" + (byName[want[k]] || "") + "\"").join(", ") + ";";
return { lines: [line(["ALEEK", "TESTA", "TESTB"]), line(["JALIK", "UHLAN", "VERITAS"])], missing: missing };
