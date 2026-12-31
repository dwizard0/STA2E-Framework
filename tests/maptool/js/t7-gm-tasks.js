// GM: two extended tasks, and players may choose Succeed at Cost. window.__remove deletes task Y instead.
if (window.__remove) {
  await A.reload();
  await A.removeExtended("probeY");
  await A.reload();
  return { left: S.lib.Extended.map(x => x.name + " " + x.progress + "/" + x.track) };
}
await A.saveLib({ Settings: { sacPlayers: true }, Momentum: 2, Extended: { list: [
  { id: "probeX", kind: "task", name: "Probe X (SAC)", track: 10, progress: 0, difficulty: 4, resistance: 0, breakthroughs: false, log: [] },
  { id: "probeY", kind: "task", name: "Probe Y (removed)", track: 10, progress: 0, difficulty: 0, resistance: 0, breakthroughs: false, log: [] }] } });
await A.reload();
return { tasks: S.lib.Extended.map(x => x.name), settings: S.lib.Settings };
