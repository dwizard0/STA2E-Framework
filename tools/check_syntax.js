// The add-on pages run in MapTool's built-in browser, so their scripts must stay within ES2017.
// This parses every script in the pages (and the player page) at that level and fails on newer syntax.
//   node tools/check_syntax.js
const fs = require("fs");
const path = require("path");
const acorn = require("acorn");

const ROOT = path.resolve(__dirname, "..");
const ECMA = 2017;
const HTML = [
  "src/STA2e/library/public/app.html",
  "src/STA2e-Remote/library/public/remote.html",
  "STA2e-preview.html"
];
const JS = ["src/STA2e-Relay/player/app.js"];

let failed = 0;
function check(file, code, firstLine) {
  try {
    acorn.parse(code, { ecmaVersion: ECMA, sourceType: "script" });
  } catch (e) {
    const line = (e.loc ? e.loc.line : 1) + firstLine - 1;
    console.log("FAIL " + file + ":" + line + ": " + e.message.replace(/\s*\(\d+:\d+\)$/, "") + " (scripts must be ES" + ECMA + ")");
    failed++;
    return false;
  }
  return true;
}

HTML.forEach(function (rel) {
  const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m, n = 0, ok = true;
  while ((m = re.exec(text))) {
    if (/\ssrc=/i.test(m[1] || "")) continue;
    n++;
    const firstLine = text.slice(0, m.index + m[0].indexOf(">") + 1).split("\n").length;
    ok = check(rel, m[2], firstLine) && ok;
  }
  if (ok) console.log("PASS " + rel + ": " + n + " script" + (n === 1 ? "" : "s") + " parse as ES" + ECMA);
});
JS.forEach(function (rel) {
  if (check(rel, fs.readFileSync(path.join(ROOT, rel), "utf8"), 1)) console.log("PASS " + rel + " parses as ES" + ECMA);
});
process.exit(failed ? 1 : 0);
