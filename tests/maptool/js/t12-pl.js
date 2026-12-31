// Player, 1.10.0: Reputation instead of the department, then the Daystrom Award on a success with its focus; the Rigel Cup has no Use.
await A.reload();
const p = P(ALEEK), focus = (p.Focuses || [])[0];
S.tab = "roll"; A.newRoll(ALEEK); Object.assign(S.r, { attr: "Presence", dept: "Command", focus: focus, baseDiff: 1, useRep: true }); A.render();
const offered = /Use Reputation \(3\) instead of the department/.test(document.body.textContent);
dice([4, 5]); await A.doRoll();
const res = S.r.result;
const day = !!btn(/^Daystrom Award: \+3 bonus Momentum$/);
if (day) { btn(/^Daystrom Award: \+3 bonus Momentum$/).click(); await until(() => res.bonusLeft >= 3, 8000); }
const bonus = res.bonusLeft;
btn(/^Done/).click(); await until(() => !S.r.result, 8000); await sleep(800);
await A.reload();
S.tab = "character"; S.charId = ALEEK; A.render();
const rigel = [...document.querySelectorAll(".awardrow")].find(r => /Rigel Cup/.test(r.textContent));
const out2 = { offered: offered, tn: res.tn, presencePlusRep: p.Presence + p.Reputation, useRep: res.useRep, success: res.success, daystromOffered: day, bonusLeft: bonus,
  daystromLeft: A.awardLeft(tk(ALEEK), "DaystromAward"), rigelRow: rigel ? rigel.textContent.replace(/\s+/g, " ") : null, toasts: toasts() };
S.tab = "roll"; A.render();
return out2;
