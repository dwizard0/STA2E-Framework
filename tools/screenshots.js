// Screenshots for the README, taken from the pages running on their built-in mock MapTool.
//   node tools/screenshots.js
// Writes docs/images/*.png. The player-page shot needs PHP (it runs a local copy of the relay).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn, spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs/images");
const APP = "file://" + path.join(ROOT, "src/STA2e/library/public/app.html");
const REMOTE = "file://" + path.join(ROOT, "src/STA2e-Remote/library/public/remote.html");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 780, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(APP);
  await page.waitForFunction(() => window.App && !App.S.loading && App.S.order.length > 0);

  // Setting the scene: awards on the engineer, a damaged ship, a roll with the ship assisting.
  await page.evaluate(async () => {
    const A = App, M = MockBackend, j = JSON.stringify;
    const held = (k, d) => ({ key: k, name: Rules.awardName(Rules.awardByKey(k).name, d || ""), detail: d || "", count: 1 });
    M.tokens.pc1.props.Awards = j([held("CochraneMedalOfExcellence", "Warp Field Mechanics"), held("StarCross"), held("LegionOfHonor")]);
    M.tokens.pc1.props.AwardUses = j({ mission: 1, used: { LegionOfHonor: 1 } });
    M.tokens.pc1.props.Reputation = 4;
    M.tokens.ship1.props.Shields = 11;
    M.tokens.ship1.props.Breaches = j({ Sensors: { count: 1, patched: false } });
    M.lib.Momentum = 3; M.lib.Threat = 5;
    M.log.length = 0;
    await A.reload();
  });

  // 1. Roll tab: a result with the ship's assist die and Momentum to spend.
  await page.evaluate(async () => {
    const A = App, S = A.S;
    A.newRoll("pc1");
    Object.assign(S.r, { attr: "Control", dept: "Engineering", focus: "Starship Propulsion", baseDiff: 2 });
    S.r.ship = { use: true, id: "ship1", system: "Engines", dept: "Engineering" };
    window.MockDice = [3, 14, 6];
    await A.doRoll();
    window.scrollTo(0, 0);
  });
  await page.evaluate(() => { MockBackend.log.length = 0; App.render(); });
  await page.addStyleTag({ content: ".mocklog { display: none !important; }" });
  const bottom = await page.evaluate(() => Math.ceil(document.querySelector("main").getBoundingClientRect().bottom) + 4);
  await page.screenshot({ path: path.join(OUT, "roll-result.png"), clip: { x: 0, y: 0, width: 780, height: Math.min(900, bottom) } });

  // 2. Character tab: Stress, Determination and the awards card.
  await page.evaluate(() => { const A = App, S = A.S; S.r.result = null; S.tab = "character"; S.charId = "pc1"; A.render(); });
  const awards = await page.$(".card:has(h3:text('Reputation and awards'))");
  await awards.scrollIntoViewIfNeeded();
  await page.evaluate(() => { const el = [...document.querySelectorAll(".card h3")].find(h => /Stress/.test(h.textContent)); if (el) el.closest(".card").scrollIntoView(); window.scrollBy(0, -8); });
  await page.screenshot({ path: path.join(OUT, "character.png") });

  // 3. Ship tab: shields with the 50% and 25% marks, breaches and the damage tools.
  await page.evaluate(() => { const A = App, S = A.S; S.tab = "ship"; S.shipId = "ship1"; A.render(); window.scrollTo(0, 0); });
  await page.screenshot({ path: path.join(OUT, "ship.png") });

  // 4. The player page on a phone, joined through a local copy of the relay.
  if (spawnSync("php", ["-v"]).status !== 0) console.log("SKIP player page: php isn't installed");
  else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-shots-"));
    fs.cpSync(path.join(ROOT, "src/STA2e-Relay"), dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "config.php"), "<?php\nconst STA_CREATE_KEY = '';\nconst STA_DATA_DIR = __DIR__ . '/data';\n" +
      "const STA_COMMAND_TTL = 60;\nconst STA_ONLINE_WINDOW = 30;\nconst STA_ALLOW_ORIGIN = 'null';\n");
    const port = 18500 + Math.floor(Math.random() * 400);
    const php = spawn("php", ["-S", "127.0.0.1:" + port, "-t", dir], { stdio: "ignore" });
    try {
      await new Promise(r => setTimeout(r, 800));
      const gm = await browser.newPage();
      await gm.goto(REMOTE);
      await gm.waitForFunction(() => window.App && App.X && !App.S.loading);
      const join = await gm.evaluate(async (url) => {
        const A = App, X = A.X, M = MockBackend, j = JSON.stringify;
        const until = async (f, ms = 8000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) return false; await new Promise(r => setTimeout(r, 50)); } return true; };
        const btn = (re) => [...document.querySelectorAll("button")].find(b => re.test(b.textContent));
        const held = (k) => ({ key: k, name: Rules.awardByKey(k).name, detail: "", count: 1 });
        M.tokens.pc1.props.Awards = j([held("StarCross"), held("LegionOfHonor")]);
        M.tokens.pc1.props.Stress = 3; M.lib.Momentum = 3; M.lib.Threat = 5; M.lib.Mission = 1;
        X.setup.server = url; X.setup.name = "USS Veritas"; A.render();
        btn(/^Set up$/).click();
        await until(() => X.cfg.gmKey && X.status === "ok");
        X.newName = "Jordan's player"; A.render(); btn(/^New connection$/).click();
        await until(() => Object.keys(X.assign).length === 1);
        const cid = Object.keys(X.assign)[0];
        X.assign[cid].tokens = [{ id: "pc1", map: "Bridge" }];
        X.lastSnapAt = 0;
        return X.assign[cid].join;
      }, "http://127.0.0.1:" + port + "/api.php");
      const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
      await phone.goto(join);
      await phone.waitForFunction(() => /Lt\. Jordan Vale/.test(document.body.textContent), null, { timeout: 20000 });
      await phone.click(".grid.attrs .tile:has-text('Control')");
      await phone.click(".grid.depts .tile:has-text('Engineering')");
      await phone.evaluate(() => window.scrollTo(0, 0));
      await phone.screenshot({ path: path.join(OUT, "player-page.png") });
      await gm.close();
    } finally {
      php.kill();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  await browser.close();
  fs.readdirSync(OUT).forEach(f => console.log("wrote docs/images/" + f + " (" + Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + " KB)"));
})().catch(e => { console.error(e); process.exit(1); });
