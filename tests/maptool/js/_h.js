// Helpers that run.sh puts in front of every check. The checks run as the body of an async function in the
// client's STA 2E window: return a value and ask.sh prints it as JSON.
//
// The ids below are tokens in the test campaign the checks were written for: Aleek-Om (a Main character owned
// by the player "Ann", with a ranged weapon and a focus), Test A and Test B (an NPC and a Main character on
// the GM's side), Jalik Trennet (a Minor NPC on the Veritas's bridge), Romulan Uhlan (a token hidden from
// players) and the USS Veritas (the players' ship, map "Galaxy bridge"). For another campaign, run
// `run.sh gm ids` and paste what it prints over these lines.
const A = App, S = A.S;
const ALEEK = "1795FBC677D94542BDF6CEE570CFFD6F", TESTA = "CE65D60708E84F0C9A85B529FDFF29AA", TESTB = "7953C33B47DC42EA9BF6D7F1391C31A9";
const JALIK = "694FBD8E1F0E4745898582343F61BCF7", UHLAN = "0632FA3B09AD4238B8E853108E036E39", VERITAS = "2A423C9863034740884FC9AC1472FCC5";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 3000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) return false; await sleep(100); } return true; };
const dice = (arr) => { const q = arr.slice(); A.rollDice = (n) => { const o = []; for (let i = 0; i < n; i++) o.push(q.length ? q.shift() : 10); return Promise.resolve(o); }; };
const btn = (re) => [...document.querySelectorAll("button")].find(b => re.test(b.textContent));
const cardTitles = () => [...document.querySelectorAll(".card h3")].map(h => h.textContent.trim());
const hitCard = (name) => [...document.querySelectorAll(".card")].find(c => ((c.querySelector("h3") || {}).textContent || "").indexOf(name + " is hit") === 0);
const toasts = () => [...document.querySelectorAll(".toast")].map(t => t.textContent);
const tk = (id) => A.tok(id);
const P = (id) => { const t = A.tok(id); return t ? t.p : null; };
const out = [];
const ok = (c, name) => out.push((c ? "PASS " : "FAIL ") + name);
const note = (s) => out.push("     " + s);
